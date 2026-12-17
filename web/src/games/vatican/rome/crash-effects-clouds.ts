import * as THREE from 'three';
import type { Studio } from '../art';
import type { EffectsVehicle } from './crash-effects';
import { ignitionDelay, type VehicleDamage } from './damage';

const { smoothstep } = THREE.MathUtils;

// The same soft billows carry steam, soot and fire. Face each camera in the
// shader so the mirrors can use the same instances as the driver's view.
export function cloudBatch(s: Studio, name: string, capacity: number, reserve = 0) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  function field(name: string, size: number) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(size * capacity), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  }
  const origin = field('origin', 4), extent = field('extent', 2), vapour = field('vapour', 3);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    name, transparent: true, depthWrite: false,
    defines: { FIRE_DETAIL: s.high ? 1 : 0 },
    vertexShader: /* glsl */`
      attribute vec4 origin;
      attribute vec2 extent;
      attribute vec3 vapour;
      varying vec3 field, layer;
      void main() {
        vec4 eye = modelViewMatrix * vec4(origin.xyz, 1.);
        eye.xy += position.xy * extent;
        if (vapour.z > 0.) eye.x += .19 * (1. + position.y) * extent.y * vapour.y * sin(.82 * origin.w);
        field = vec3(position.xy, origin.w);
        layer = vapour;
        layer.x *= smoothstep(.28, .92 + extent.x * .54, -eye.z);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 field, layer;
      float grain(vec2 p) {
        vec2 q = fract(p * vec2(.1371, .1733));
        q += dot(q, q.yx + 8.27);
        return fract((q.x + q.y) * q.y);
      }
      float eddy(vec2 p) {
        vec2 q = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(grain(q), grain(q + vec2(1., 0.)), f.x),
                   mix(grain(q + vec2(0., 1.)), grain(q + 1.), f.x), f.y);
      }
      void main() {
        vec2 p = field.xy;
        float rim = 1. - dot(p, p);
        if (rim <= 0.) discard;
        float a = layer.x * smoothstep(.0, .32, rim);
        vec3 rgb;
        if (layer.z < 0.) {
          rgb = layer.z < -1.5 ? vec3(1.31, .53, .121) : mix(vec3(.29, .53, .92), vec3(1.22, .18, .012), layer.y);
          a *= exp(-4.3 * dot(p, p));
        } else if (layer.z > 0.) {
          // Warp the rising flow before sampling the smaller folds. The quad
          // bounds only feather the outer fringe, not the shape of each flame.
          float jet = layer.y;
          vec2 q = p * vec2(2.6, 2.7 - .94 * jet) + vec2(.13, -.92) * field.z;
          float roll = eddy(q) - .5;
          vec2 fold = vec2(q.x - q.y, q.x + q.y) * 1.87 + vec2(3.2, -2.7) * roll;
          float curl = eddy(fold) - .5;
          #if FIRE_DETAIL
            curl += .47 * (eddy(q * 7.3 + vec2(3.9, 2.6) * curl - 3.1 * roll) - .5);
          #endif
          p.x += (.24 + .43 * jet) * roll + .19 * curl;
          float fuel = mix(.58 - dot(p, p), .38 - 1.21 * p.x * p.x - .44 * p.y * p.y - .36 * p.y, jet);
          fuel += .69 * roll + .49 * curl;
          float vein = 1. - smoothstep(.012, .14, abs(.54 * roll - curl));
          float heat = layer.z * (.12 + .72 * smoothstep(.0, .69, fuel) + .24 * vein);
          rgb = mix(vec3(.69, .015, .001), vec3(2.46, .27, .004), smoothstep(.08, .63, heat));
          rgb = mix(rgb, vec3(4.9, 1.47, .11), smoothstep(.55, 1., heat));
          a *= .12 * smoothstep(-.36, .19, fuel) + .88 * smoothstep(-.06, .13, fuel);
        } else {
          vec2 wind = vec2(.43, -1.) * field.z;
          float roll = eddy(p * 2.4 + wind);
          float curl = .69 * roll + .31 * eddy(p * 6.1 + roll - wind.yx) - .5;
          rgb = mix(vec3(.72, .71, .67), vec3(.021, .022, .026), layer.y);
          rgb *= 1. + .78 * curl + .18 * (p.y - p.x);
          a *= smoothstep(.03, .96, rim + .63 * curl);
        }
        gl_FragColor = vec4(rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = mesh.material.name;
  mesh.userData.cameraIgnore = true;
  mesh.raycast = () => {};
  mesh.frustumCulled = mesh.visible = false;
  g.instanceCount = 0;
  s.root.add(mesh);

  // Profile controls soot in cold puffs, and the transition from fireball to jet in hot ones.
  function puff(x: number, y: number, z: number, rx: number, ry: number, phase: number, alpha: number, profile: number, heat = 0) {
    if (alpha < .006 || g.instanceCount >= (heat ? capacity : capacity - reserve)) return;
    const i = g.instanceCount++;
    origin.setXYZW(i, x, y, z, phase);
    extent.setXY(i, rx, ry);
    vapour.setXYZ(i, alpha, profile, heat);
  }

  function begin() { g.instanceCount = 0; }
  function finish() {
    mesh.visible = g.instanceCount > 0;
    if (mesh.visible) origin.needsUpdate = extent.needsUpdate = vapour.needsUpdate = true;
  }
  return { begin, puff, finish };
}

export function crashClouds(s: Studio, ground: (x: number, z: number) => number) {
  const { begin, puff, finish } = cloudBatch(s, 'Roma / fumo e fiamme', s.high ? 192 : 96, s.high ? 40 : 22);

  // Skids retain the individual contact wisps. Only build a wake on a sustained slide.
  function drift(v: EffectsVehicle, tick: number) {
    const load = smoothstep(Math.abs(v.slip), 4, 9);
    if (!load || Math.abs(v.speed) < 4 || Math.abs(v.y - ground(v.x, v.z)) > .12) return;
    const forward = Math.sign(v.speed) * Math.sqrt(Math.max(0, v.speed ** 2 - v.slip ** 2));
    const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), count = s.high ? 11 : 6;
    for (let wheel = 0; wheel < (v.bike ? 1 : 2); wheel++) {
      const clock = tick * count / 24 + wheel * .5;
      for (let i = 0; i < count; i++) {
        const birth = Math.floor(clock) - i, t = (clock - birth) / count, phase = birth % 127 * 2.4;
        const trail = (.32 + .68 * t) * t * .22;
        const u = (v.bike ? 0 : (wheel - .5) * (v.width - .37)) - v.slip * trail + .31 * t * Math.sin(phase);
        const w = (v.bike ? .63 : .3 * v.length) + forward * trail;
        const x = v.x + c * u - sn * w, z = v.z + sn * u + c * w;
        const r = (.24 + .81 * t) * (s.high ? 1 : 1.18);
        const alpha = load * smoothstep(t, 0, .09) * (1 - t) * (s.high ? .45 : .57);
        puff(x, ground(x, z) + .12 + .68 * t, z, r, .77 * r, phase + 2 * t, alpha, .11);
      }
    }
  }

  function fumes(v: EffectsVehicle, d: VehicleDamage, tick: number, reduced: boolean, burn: number) {
    const wear = Math.max(d.damage, .72 * d.front, .55 * d[d.side]);
    const cooling = smoothstep(burn, 2.5, 10);
    if (wear <= .16 || cooling === 1) return;
    const load = smoothstep(wear, .16, .88) * (1 - .61 * cooling);
    const strength = smoothstep(wear, .16, .34) * (.19 + .55 * load) * (1 - cooling);
    const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), size = v.bike ? .64 : 1;
    const vent = v.bike ? .04 : (d.side === 'rear' ? .35 : -.33) * v.length;
    const shoulder = v.width * (d.side === 'left' ? -.36 : d.side === 'right' ? .36 : .13);
    const count = reduced ? 3 : s.high ? 13 : 7;
    const clock = reduced ? .4 : tick * count / 114 + d.id * 1.73;
    for (let i = 0; i < count; i++) {
      const birth = Math.floor(clock) - i, t = (clock - birth) / count, phase = birth % 97 * 2.4;
      const onset = reduced ? .56 : smoothstep(tick - d.hitTick - 114 * t, 0, 10);
      const opacity = strength * onset * smoothstep(t, 0, .08) * (1 - smoothstep(t, .17, 1));
      const u = shoulder + size * .36 * t * Math.cos(phase) - .17 * v.slip * t;
      const w = vent + .23 * v.speed * t * t + .23 * t * Math.sin(phase);
      const y = v.y + v.height * (v.bike ? .31 : .52) + size * t * (1.56 + 2.73 * load);
      const r = size * (.25 + (.69 + .73 * load) * t);
      puff(v.x + c * u - sn * w + .78 * t * t, y, v.z + sn * u + c * w, r, 1.12 * r,
        phase + 2.7 * t, opacity, .14 + .85 * load);
    }
  }

  function ignite(v: EffectsVehicle, d: VehicleDamage, age: number) {
    const size = v.bike ? .58 : .54 * v.width, c = Math.cos(v.yaw), sn = Math.sin(v.yaw);
    const burst = age / (v.bike ? .59 : .84), life = age / (v.bike ? 2.7 : 4.3);
    const base = v.y + v.height * (v.bike ? .27 : .53);
    const end = d.side === 'rear' ? 1 : -1;
    if (burst < 1) {
      const count = v.bike ? 3 : s.high ? 7 : 4;
      for (let i = 0; i < count; i++) {
        const a = 2.4 * i + d.id, delay = i ? .11 + .07 * Math.sin(a) : 0;
        const t = (burst - delay) / (1 - delay);
        if (t < 0) continue;
        const spread = 1 - (1 - t) ** 3;
        const u = i ? .47 * v.width * Math.cos(a) * spread : 0;
        const w = v.length * ((v.bike ? 0 : .32 * end) * (1 - spread) + (i ? .33 * Math.sin(a) * spread : 0));
        const r = size * (.25 + spread) * (i ? .81 + .19 * Math.cos(3 * a) : 1.28);
        const y = base + size * (.21 + 1.48 * t + .31 * spread * Math.sin(2 * a));
        const flash = (i ? 0 : .24) + .71 * smoothstep(t, 0, .16);
        puff(v.x + c * u - sn * w, y, v.z + sn * u + c * w,
          r, 1.12 * r, a + 3.1 * t, flash * (1 - smoothstep(t, .35, 1)), 0, 1 - .59 * t);
      }
    }
    if (life >= 1) return;
    const count = v.bike ? 4 : s.high ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const a = d.id + 2.4 * i, patch = .5 + .5 * Math.sin(3.4 * a);
      const delay = v.bike ? .12 : .11 + .24 * (1 - end * Math.sin(a));
      const start = smoothstep(age, delay, delay + .17 + .13 * patch);
      const fade = 1 - smoothstep(life, .29 + .17 * patch, .83 + .17 * patch);
      if (!start || !fade) continue;
      const phase = a + age * (3.4 + 1.44 * patch);
      const wave = .76 + .21 * Math.sin(2 * phase) + .12 * Math.sin(3.3 * phase + a);
      const u = (v.bike ? .26 : .41) * v.width * Math.cos(a);
      const w = v.length * (v.bike ? .17 * Math.sin(a) : .33 * Math.sin(a) + .056 * end);
      const h = size * wave * (.74 + .55 * patch) * start * fade;
      puff(v.x + c * u - sn * w, base + .62 * h, v.z + sn * u + c * w,
        size * (.54 - .16 * patch), 1.15 * h, phase, .86 * start * fade, .76 + .24 * patch, .95 * fade);
    }
  }

  return (tick: number, reduced: boolean, vehicles: readonly EffectsVehicle[]) => {
    begin();
    if (Number.isFinite(tick)) for (const v of vehicles) {
      const d = v.damage;
      if (!reduced && !d?.wreckTick) drift(v, tick);
      if (!d || tick < d.hitTick) continue;
      const burn = d.wreckTick > 0 ? (tick - d.wreckTick - ignitionDelay) / 60 : -Infinity;
      fumes(v, d, tick, reduced, burn);
      if (!reduced && burn >= 0 && burn < 4.3) ignite(v, d, burn);
    }
    finish();
  };
}
