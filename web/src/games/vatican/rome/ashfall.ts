import * as THREE from 'three';
import type { PlacedObject } from '../../../scene';
import { position, type Studio } from '../art';
import { seed } from '../museums-paint';
import { shopLights } from '../piazza-shopfronts';
import { level } from '../route';
import { cloudBatch } from './crash-effects-clouds';
import type { StreetEdges } from './edges';
import { embers } from './rubble';
import { avenueAxis, castel, colosseum, navona, offset, pantheon, sheltered, streetSeed, trevi, type Site } from './sites';

// Wrap rain and flecks around the observer in world space, not on the screen.
function flecks(s: Studio, lights: THREE.Vector4[]) {
  const random = seed(431), count = s.high ? 4608 : 2048;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('flake', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, random), 4));
  g.instanceCount = count;
  const clock = { value: 0 }, drizzle = { value: false };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    name: 'Roma / cenere e pioggia', transparent: true, depthWrite: false,
    uniforms: { clock, drizzle, lamps: { value: lights } },
    vertexShader: /* glsl */`
      uniform float clock;
      uniform bool drizzle;
      uniform vec4 lamps[${lights.length}];
      attribute vec4 flake;
      varying vec4 dust;
      varying vec2 coord;
      void main() {
        coord = position.xy;
        bool rain = drizzle || flake.z > .072;
        float phase = flake.w * 247. + clock * (1. + 1.6 * flake.z);
        vec3 wind = vec3(1.13 + .58 * flake.y, -.38 - .76 * flake.w, -.42);
        if (rain) wind.y -= 6.8 + 1.4 * flake.z;
        vec3 swirl = vec3(.29 * sin(phase), .16 * cos(phase), .31 * cos(.68 * phase));
        vec3 box = vec3(26., 13., 26.);
        vec3 delta = mod(box * flake.xyz + wind * clock + swirl - cameraPosition, box) - .5 * box;
        float d = length(delta);
        float fade = smoothstep(1.4, 2.7, d) * (1. - smoothstep(8., 13., d));
        fade *= 1. - smoothstep(5., 6.5, abs(delta.y));
        float c = cos(phase), s = sin(phase);
        vec4 eye = viewMatrix * vec4(cameraPosition + delta, 1.);
        if (rain) {
          vec3 streak = mat3(viewMatrix) * wind;
          float span = length(streak.xy);
          vec2 across = vec2(-streak.y, streak.x) / max(.001, span);
          float exposure = drizzle ? .67 : 1.;
          eye.xy += exposure * (across * position.x * (.0024 + .0012 * d) - streak.xy * position.y * (.008 + .008 * flake.x));
          dust = vec4(.38, .53, .68, fade * (.056 + .124 * flake.w) * smoothstep(.0, 3., span));
          if (drizzle) {
            for (int i = 0; i < lamps.length(); i++) {
              vec3 offset = lamps[i].xyz - (cameraPosition + delta);
              dust.rgb += vec3(.94, .416, .097) * lamps[i].w / (2. + dot(offset, offset));
            }
            dust.a *= .79;
          }
        } else {
          eye.xy += mat2(c, s, -s, c) * position.xy * vec2(.004 + .005 * abs(c), .013) * (.61 + flake.w);
          dust = vec4(.55, .433, .317, fade * (.21 + .33 * abs(s)));
        }
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec4 dust;
      varying vec2 coord;
      void main() {
        gl_FragColor = vec4(dust.rgb, dust.a * max(.0, 1. - dot(coord, coord)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  s.root.add(mesh);
  return (time: number, visible: boolean, dusk: boolean) => {
    mesh.visible = visible;
    drizzle.value = dusk;
    clock.value = time;
  };
}

interface Source {
  x: number; y: number; z: number; power: number;
  fire?: boolean;
  halo?: boolean;
}

export function buildAshfall(s: Studio, buildings: PlacedObject[], edges: StreetEdges, lights: THREE.Vector4[],
  facades: readonly Source[]) {
  const air = position(s, [0, 0, 0]);
  air.root.visible = false;
  air.root.userData.cameraIgnore = true;
  const ash = flecks(air, lights);
  const count = s.high ? 15 : 9;
  const { begin, puff, finish } = cloudBatch(air, 'Roma / fumo sui tetti', count * 10 + 90);
  const vents = [
    { x: 25, y: 21, z: 343, height: 39 },
    { x: -17, y: 15, z: 393, height: 57 },
    { x: avenueAxis(517) + 23, y: 18, z: 517, height: 32 },
  ];
  const sources: Source[] = [
    { x: 20.97, y: 5.14, z: 310.9, power: 16, fire: true },
    { x: -20.97, y: 5.14, z: 349.08, power: 18, fire: true },
  ];
  const evening: Source[] = [...facades, ...shopLights()];
  for (const [x, z] of embers) if (edges.open(x, z))
    sources.push({ x, y: edges.ground(x, z) + .04, z, power: 10, fire: true });
  function lamp(site: Site, u: number, v: number, height: number, power: number) {
    const [x, z] = offset(site, u, v);
    sources.push({ x, y: site.height + height, z, power });
    if (site === castel) evening.push({ x, y: site.height + height, z, power: 14, halo: true });
  }
  for (const side of [-1, 1]) {
    for (const u of [-210.375, -183.5, -158.5, -133.5, -108.5]) lamp(castel, u, side * 5.183, 4.053, 6);
    lamp(trevi, side * 14.2, 4, 6, 17);
    lamp(pantheon, 42.5, side * 12, 4.4, 17);
    lamp(colosseum, side * 16, -95, 5.3, 30);
    lamp(navona, side * 8, 4.8, 1.4, 9);
  }
  for (const { id, at: [x, y, z], size: [w, h], yaw = 0 } of buildings) {
    if (id.startsWith('Via / lamp ')) {
      sources.push({ x, y: 10.54, z, power: -22, halo: true });
      evening.push({ x, y: 10.54, z, power: 37, halo: true });
    }
    if (id.startsWith('Trevi candelabrum ')) evening.push({ x, y: y - level.street + 2.42, z, power: 21, halo: true });
    if (!id.startsWith('Rione ') || w < 7) continue;
    const key = streetSeed(x, z), sn = Math.sin(yaw), cs = Math.cos(yaw);
    if (key % 29 === 0) vents.push({ x: x - 2 * sn, y: y + h / 2 - level.street, z: z - 2 * cs,
      height: 21 + streetSeed(z, x) % 26 });
    if (key % 4 === 0) sources.push({ x: x + .81 * sn, y: y - h / 2 - level.street + 6.3,
      z: z + .81 * cs, power: key % 12 ? 7 : -9 });
  }
  const { smoothstep } = THREE.MathUtils;
  const nearby: typeof sources = [];
  return (eye: THREE.Vector3, seconds: number, reduced: boolean, outbreak: boolean, dusk: boolean) => {
    air.root.visible = outbreak || dusk;
    if (!air.root.visible) return;
    const { x, y, z } = eye, time = reduced ? 0 : seconds;
    ash(time, !reduced && !sheltered(x, y - level.street, z), dusk);
    begin();
    nearby.length = 0;
    const distance = (p: typeof sources[number]) => (p.x - x) ** 2 + (p.z - z) ** 2;
    for (const source of dusk ? evening : sources) if (distance(source) < 93 ** 2) nearby.push(source);
    nearby.sort((a, b) => distance(a) - distance(b));
    // Fade the last pool before its uniform is recycled. The flame itself
    // stays visible through the haze well beyond the light's reach.
    const edge = nearby.length > lights.length ? distance(nearby[lights.length]) : 54 ** 2;
    for (const light of lights) light.w = 0;
    for (const [i, p] of nearby.entries()) {
      const phase = p.x + p.z;
      const intensity = p.fire ? .9 + .14 * Math.sin(phase + time * 5.38) + .12 * Math.cos(phase * 3 + time * 13.1) : 1;
      if (i < lights.length) {
        const gain = 1 - smoothstep(distance(p), edge * .69, edge);
        lights[i].set(p.x, level.street + p.y + (p.fire ? .81 : 0), p.z, gain * p.power * intensity);
      }
      const strength = 1 - smoothstep(distance(p), 63 ** 2, 93 ** 2);
      if (p.halo) puff(p.x, p.y, p.z, 1.8, 1.8, 0, .18 * strength, 0, dusk ? -2 : -1);
      if (!p.fire) continue;
      puff(p.x, p.y + .68, p.z, 2.7, 2.24, 0, .34 * strength * intensity, 1, -1);
      for (let j = 0; j < 6; j++) {
        const a = phase + j * 3.95, flicker = reduced ? 0 : .17 * Math.sin(time * 7.2 + a);
        const width = .47 + .14 * Math.cos(a);
        puff(p.x + .36 * Math.cos(a), p.y + .57 + flicker, p.z + .41 * Math.sin(a),
          width, .78 + .39 * Math.sin(a) + flicker, a + time * 3.1, .83 * strength, .91, intensity);
      }
      for (let j = 0; j < 7; j++) {
        const age = (time * .27 + j / 7) % 1;
        const opacity = .47 * strength * smoothstep(age, 0, .2) * (1 - smoothstep(age, .48, 1));
        const r = .55 + 1.79 * age;
        puff(p.x + 3.6 * age ** 2, p.y + 1.1 + 7.3 * age, p.z - age, r, 1.43 * r,
          phase + j * 2.4 + time * .43, opacity, .995);
      }
    }
    if (dusk) return finish();
    for (const vent of vents) {
      const d2 = (vent.x - x) ** 2 + (vent.z - z) ** 2;
      if (d2 > 245 ** 2) continue;
      const reach = 1 - smoothstep(d2, 86 ** 2, 245 ** 2);
      const clock = time * .148 + (streetSeed(vent.x, vent.z) % 271) / 271;
      for (let i = 0; i < count; i++) {
        const birth = Math.floor(clock * count) - i, age = clock - birth / count;
        const phase = birth * 2.4, h = vent.height;
        const r = h * (.073 + .21 * age);
        const u = vent.x + h * (.94 * age ** 2 + .027 * Math.sin(phase));
        const v = vent.z - h * (.17 * age + .049 * Math.cos(phase));
        const alpha = reach * smoothstep(age, 0, .08) * (1 - smoothstep(age, .24, 1));
        puff(u, vent.y - .045 * h + age * h, v, r, r * 1.24, phase + time * .27,
          alpha * (s.high ? .62 : .85), .999);
      }
    }
    finish();
  };
}
