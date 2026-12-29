import * as THREE from 'three';
import type { Studio } from '../art';

interface Pose {
  x: number; y: number; z: number; yaw: number;
  slip: number; speed: number; axle: number; track: number;
}

// Fixed rings of quads. Once laid down, a segment only needs the simulation clock to fade.
function batch(s: Studio, tick: { value: number }, capacity: number, life: number, fields: string[],
  shader: THREE.ShaderMaterialParameters) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const data = fields.map(name => {
    const field = new THREE.InstancedBufferAttribute(new Float32Array(4 * capacity), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, field);
    return field;
  });
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...shader, uniforms: { tick, life: { value: life } }, transparent: true, depthWrite: false, forceSinglePass: true,
  }));
  mesh.name = mesh.material.name;
  mesh.userData.cameraIgnore = true;
  mesh.raycast = () => {};
  mesh.frustumCulled = false;
  s.root.add(mesh);
  let cursor = 0, last = -Infinity;
  function clear() {
    last = -Infinity;
    g.instanceCount = cursor = 0;
    mesh.visible = false;
  }
  clear();
  function next() {
    if (tick.value !== last) for (const field of data) field.needsUpdate = true;
    last = tick.value;
    mesh.visible = true;
    g.instanceCount = Math.min(capacity, g.instanceCount + 1);
    const index = cursor;
    cursor = (cursor + 1) % capacity;
    return index;
  }
  return { data, next, clear, expire() { if (mesh.visible && tick.value - last >= life) clear(); } };
}

export function skids(s: Studio, ground: (x: number, z: number) => number) {
  const clock = { value: -1 };
  const marks = batch(s, clock, 896, 216, ['startPoint', 'endPoint', 'startWidth', 'endWidth'], {
    name: 'Roma / rubber', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */`
      uniform float tick, life;
      attribute vec4 startPoint, endPoint, startWidth, endWidth;
      varying vec4 print;
      void main() {
        vec4 path = mix(startPoint, endPoint, position.y);
        vec4 span = mix(startWidth, endWidth, position.y);
        vec3 p = path.xyz + position.x * span.xyz;
        p.y += .008;
        print = vec4(position.x, p.xz, path.w * (1. - smoothstep(.32, 1., (tick - span.w) / life)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec4 print;
      void main() {
        float x = abs(print.x);
        float grain = fract(41.73 * fract(dot(floor(print.yz * 31.), vec2(.211, .379))));
        float ribs = .61 + .39 * smoothstep(.026, .12, abs(x - .43));
        float a = (.45 + .23 * grain) * ribs * (1. - smoothstep(.64, 1., x));
        gl_FragColor = vec4(.018, .016, .015, print.w * a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mist = batch(s, clock, 40, 39, ['origin', 'drift'], {
    name: 'Roma / tyre mist',
    vertexShader: /* glsl */`
      uniform float tick, life;
      attribute vec4 origin, drift;
      varying vec4 wisp;
      void main() {
        float t = clamp((tick - origin.w) / life, 0., 1.);
        vec3 p = origin.xyz + vec3(drift.x, .53 + .19 * drift.z, drift.y) * t;
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        vec2 uv = vec2(position.x, 2. * position.y - 1.);
        eye.xy += uv * vec2(1.23, .83) * (.12 + t * .48);
        float a = drift.z * smoothstep(.55, 1.65, -eye.z) * smoothstep(0., .1, t) * (1. - t);
        wisp = vec4(uv, drift.w + t * 3., a);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */`
      varying vec4 wisp;
      void main() {
        vec2 p = wisp.xy;
        p.x += .16 * sin(5. * p.y + wisp.z);
        p.y += .12 * cos(7. * p.x - wisp.z);
        float cloud = max(0., 1. - dot(p, p));
        gl_FragColor = vec4(.66, .63, .57, .31 * cloud * cloud * wisp.w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const [start, end, startWidth, endWidth] = marks.data, [origin, drift] = mist.data;
  const wheels = [0, 1].map(() => ({ point: new THREE.Vector4(), width: new THREE.Vector4(), linked: false, puff: -Infinity }));
  let at = 0, px = 0, pz = 0, yaw = 0, axle = 0, track = 0;

  function lift() {
    for (const wheel of wheels) wheel.linked = false;
  }

  function contact(x: number, z: number, angle: number, tick: number, slip: number, strength: number, reduced: boolean) {
    const c = Math.cos(angle), sn = Math.sin(angle), half = track ? .116 : .076;
    const dx = c * half, dz = sn * half, centre = ground(x, z);
    for (let j = 0; j < (track ? 2 : 1); j++) {
      const wheel = wheels[j], { point, width } = wheel, side = (j - .5) * track;
      const u = x - sn * axle + c * side, v = z + c * axle + sn * side;
      const left = ground(u - dx, v - dz), right = ground(u + dx, v + dz);
      const h = (left + right) / 2, middle = ground((x + u) / 2, (z + v) / 2);
      // Test the midpoint against a linear grade so a curb doesn't become a sloping decal.
      if (!Number.isFinite(centre + left + right + middle) || Math.abs(left - right) > .061 ||
          Math.abs(centre + h - 2 * middle) > .067) {
        wheel.linked = false;
        continue;
      }
      if (wheel.linked && Math.abs(point.y + h - 2 * ground((point.x + u) / 2, (point.z + v) / 2)) < .067) {
        const i = marks.next();
        point.toArray(start.array, i * 4);
        width.toArray(startWidth.array, i * 4);
        end.setXYZW(i, u, h, v, strength);
        endWidth.setXYZW(i, dx, (right - left) / 2, dz, tick);
        if (!reduced && strength > .42 && tick - wheel.puff >= (s.high ? 2 : 4)) {
          const n = mist.next(), phase = n * 2.4;
          const lateral = .067 * slip + .18 * Math.sin(phase);
          origin.setXYZW(n, u, h + .078, v, tick);
          drift.setXYZW(n, c * lateral + .24 * sn, sn * lateral - .24 * c, strength, phase);
          wheel.puff = tick;
        }
      }
      point.set(u, h, v, strength);
      width.set(dx, (right - left) / 2, dz, tick);
      wheel.linked = true;
    }
  }

  return (pose: Pose | undefined, tick: number, reduced: boolean) => {
    const elapsed = tick - clock.value;
    clock.value = tick;
    const distance = pose ? Math.hypot(pose.x - px, pose.z - pz) : 0;
    if (!elapsed && pose && pose.track === track && pose.axle === axle && distance < .4) {
      if (reduced) mist.clear();
      return;
    }
    // Fractional 60 Hz ticks stop on pause. Never bridge a visit, vehicle change or teleport.
    if (!pose || !(elapsed > 0 && elapsed <= 15) || pose.track !== track || pose.axle !== axle || distance > .4 + .7 * elapsed) {
      marks.clear();
      mist.clear();
      lift();
      for (const wheel of wheels) wheel.puff = -Infinity;
      if (!pose || !Number.isFinite(tick) || !elapsed) return;
    }
    marks.expire();
    if (reduced) mist.clear();
    else mist.expire();
    const { x, z, slip } = pose;
    const y = pose.y - s.root.position.y;
    axle = pose.axle;
    track = pose.track;
    const strength = Math.sqrt(Math.min(1, Math.max(0, (Math.abs(slip) - .3) / 5)));
    if (!strength || Math.abs(pose.speed) < 2 || Math.abs(y - ground(x, z)) > .055) lift();
    else {
      const linked = wheels[0].linked || wheels[1].linked;
      if (linked && distance < .32) return;
      const steps = linked ? Math.ceil(distance / .72) : 1;
      const turn = Math.atan2(Math.sin(pose.yaw - yaw), Math.cos(pose.yaw - yaw));
      for (let step = steps - 1; step >= 0; step--) {
        const back = step / steps;
        contact(x + back * (px - x), z + back * (pz - z), pose.yaw - back * turn,
          tick + back * (at - tick), slip, strength, reduced);
      }
    }
    at = tick;
    px = x;
    pz = z;
    yaw = pose.yaw;
  };
}
