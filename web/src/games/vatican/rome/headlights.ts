import * as THREE from 'three';
import { trafficStride, type Ride } from '../ride';
import type { buildFleet } from './traffic';

const count = 3;
type Traffic = Pick<Awaited<ReturnType<typeof buildFleet>>, 'poses' | 'movingCount' | 'info'>;

export function headlights() {
  const lamps = Array.from({ length: count }, () => ({ nose: new THREE.Vector4(0, 0, 0, 0), axis: new THREE.Vector3() }));
  const nearby: number[] = [];
  function update(eye: THREE.Vector3, traffic: Traffic, ride: Ride) {
    const { poses, movingCount, info } = traffic;
    const distance = (id: number) => {
      const k = id * trafficStride;
      return (poses[k] - eye.x) ** 2 + (poses[k + 2] - eye.z) ** 2;
    };
    nearby.length = 0;
    if (ride.car?.driving) nearby.push(ride.car.id);
    for (let i = 0; i < movingCount; i++) {
      if (ride.taken.includes(i) || distance(i) >= 42 ** 2) continue;
      const damage = ride.damageById.get(i);
      if (!damage?.wreckTick && (damage?.front ?? 0) < .52) nearby.push(i);
    }
    nearby.sort((a, b) => distance(a) - distance(b));
    const limit = nearby.length > count ? distance(nearby[count]) : 42 ** 2;
    for (const [index, { nose, axis }] of lamps.entries()) {
      nose.w = 0;
      if (index >= nearby.length) continue;
      const id = nearby[index], k = id * trafficStride, damage = ride.damageById.get(id);
      if (damage?.wreckTick) continue;
      const { length, width } = info(id);
      const sn = Math.sin(poses[k + 3]), cs = Math.cos(poses[k + 3]);
      const spread = 1 - THREE.MathUtils.smoothstep(distance(id), .57 * limit, limit);
      nose.set(poses[k] + sn * length / 2, poses[k + 1] + .62, poses[k + 2] - cs * length / 2,
        spread * (1 - THREE.MathUtils.smoothstep(damage?.front ?? 0, .19, .52)));
      axis.set(sn, -cs, width * .354);
    }
  }
  return { lamps, update };
}

export const beams = /* glsl */`
  struct Headlights { vec4 nose; vec3 axis; };
  uniform Headlights headlights[${count}];
  vec3 dippedBeams(vec3 p, vec3 light) {
    float gain = .0;
    for (int i = 0; i < ${count}; i++) {
      vec3 delta = p - headlights[i].nose.xyz;
      vec3 axis = headlights[i].axis;
      float run = dot(delta.xz, axis.xy);
      if (headlights[i].nose.w <= .0 || run <= .0 || run > 15. || abs(delta.y) > 1.71) continue;
      float side = dot(delta.xz, vec2(-axis.y, axis.x));
      float across = abs(side) - axis.z;
      float width = .23 + .196 * run;
      float reach = smoothstep(.0, 2.21, run) * (1. - smoothstep(4.4, 15., run));
      float spot = exp(-across * across / (width * width));
      gain += headlights[i].nose.w * spot * reach;
    }
    return gain * (light + vec3(.063, .063, .054)) * vec3(1.83, 1.53, 1.06);
  }
`;
