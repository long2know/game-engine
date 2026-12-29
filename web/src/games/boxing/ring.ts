import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import type { Frame } from './match';
import { apron, canvasFloor, padCover } from './ring-art';

const limit = 3.05, edge = 3.49, steel = 0x768491;
const ropes = [0xd9dfdf, 0x1c5095, 0xf8eed9, 0xd6283c];
const { clamp, smoothstep } = THREE.MathUtils;

function ropesAndApron(scene: THREE.Scene, low: boolean, skirt: Panels, x: number, z: number) {
  const gear = new Fixtures(), angle = Math.atan2(x, z);
  const at = (u: number, y: number, d = limit): Point => [z * u + x * d, y, z * d - x * u];
  const n = low ? 8 : 16;
  for (const [i, color] of ropes.entries()) {
    const cord = (u: number) => at(u, .41 + i * .305 - (.038 - i * .004) * (1 - (u / limit) ** 2));
    for (let j = 0; j < n; j++) {
      const a = limit * (2 * j / n - 1);
      gear.rod(color, cord(a - .001), cord(a + 2 * limit / n + .001), .022);
    }
    for (const s of [-1, 1]) {
      gear.rod(0xf0ece2, cord(s * .985), cord(s * 1.053), .026);
      gear.rod(0x151d32, cord(s * 2.46), cord(s * 2.63), .024);
      for (const u of [2.48, 2.59]) gear.rod(0xe0b45e, cord(s * u), cord(s * (u + .014)), .025);
      gear.rod(0xd9dddf, cord(s * 2.76), cord(s * 2.93), .024);
    }
  }
  for (const s of [-1, 1]) {
    gear.box(0xdcdcd0, at(s * 1.02, .84), .047, .931, .018, angle);
    gear.box(0x1b2c43, at(s * 1.02, .83), .05, .08, .022, angle);
  }
  const ribs = low ? 24 : 64;
  for (let j = 0; j < ribs; j++) {
    const a = j / ribs, b = (j + 1) / ribs;
    const hem = (t: number) => at(edge * (t * 2 - 1), -.978 + .017 * Math.sin(t * 44),
      edge + .019 * Math.cos(135 * t));
    skirt.quad(hem(a), hem(b), at(edge * (2 * b - 1), 0, edge), at(edge * (2 * a - 1), 0, edge),
      0xffffff, .46, [a, 0, b, 1]);
  }

  // Cut only the rows above the camera-to-foot rays. The canvas still gets
  // the full rope shadow, and the high camera can see a closed ring.
  const clearance = { value: 2 };
  const rail = gear.add(scene, low, true);
  rail.transparent = true;
  rail.onBeforeCompile = shader => {
    shader.uniforms.clearance = clearance;
    shader.fragmentShader = 'uniform float clearance;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float height = cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz);
      if (height >= clearance) discard;
      diffuseColor.a *= smoothstep(0., .14, clearance - height);
      #include <opaque_fragment>
    `);
  };
  return (eye: THREE.Vector3, frame: Frame) => {
    clearance.value = 2;
    const depth = eye.x * x + eye.z * z, along = eye.x * z - eye.z * x;
    if (depth <= limit) return;
    for (const p of frame.players) {
      const down = p.pose === 'down' || p.pose === 'rise';
      const feet = Math.min(limit - .03, p.x * x + p.z * z + (down ? .96 : .38));
      const t = (depth - limit) / (depth - feet);
      const u = Math.abs(along * (1 - t) + (p.x * z - p.z * x) * t) - (down ? 1.03 : .68) * t;
      const y = eye.y * (1 - t) - .075 * t;
      clearance.value = Math.min(clearance.value, y + 2 * smoothstep(u, limit, limit + .26));
    }
  };
}

function corners(scene: THREE.Scene, low: boolean) {
  const vinyl = new RoundedBoxGeometry(.357, 1.215, .228, low ? 1 : 3, .073);
  const { uv, normal } = vinyl.attributes;
  for (let i = 0; i < uv.count; i++) if (Math.abs(normal.getZ(i)) < .69) uv.setX(i, .032);
  const blue = padCover('HARBOR', '#145592', '#ffd276');
  const red = padCover('MESA', '#bd1d32', '#fff6e9');
  const neutral = padCover('SIDELINE', '#dedfd7', '#163557');
  const pads: { a: number; b: number; facing: THREE.Material; hardware: THREE.Material }[] = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const color = a !== b ? 0xdadcd9 : a < 0 ? 0x1366aa : 0xc32839;
    const gear = new Fixtures(), post = (y: number, d = 3.275): Point => [a * d, y, b * d];
    gear.rod(0x1e2a3a, post(.005), post(1.514), .086);
    gear.rod(color, post(.05), post(1.47), .094);
    gear.rod(steel, post(0), post(.081), .147);
    gear.oval(0x303e54, post(1.512), .09, .026, .09);
    for (const i of ropes.keys()) {
      const h = .41 + i * .305;
      gear.rod(steel, post(h - .035), post(h + .035), .103);
      gear.rod(0x1b2534, post(h, 3.042), post(h, 3.24), .042);
      gear.rod(steel, post(h, 3.13), post(h, 3.198), .052);
    }
    const facing = new THREE.MeshStandardMaterial({
      map: a !== b ? neutral : a < 0 ? blue : red, roughness: .43, transparent: true,
    });
    const pad = new THREE.Mesh(vinyl, facing);
    pad.position.set(...post(.847, 3.023));
    pad.rotation.y = Math.atan2(-a, -b);
    pad.castShadow = pad.receiveShadow = !low;
    scene.add(pad);
    const hardware = gear.add(scene, low, true);
    hardware.transparent = true;
    pads.push({ a, b, facing, hardware });
  }
  return (eye: THREE.Vector3, frame: Frame) => {
    // On a high shot, test only the part of each sightline below the post cap.
    const start = eye.y > 1.56 ? 1 - 1.56 / eye.y : 0;
    for (const { a, b, facing, hardware } of pads) {
      let opacity = 1;
      const dx = a * 3.13 - eye.x, dz = b * 3.13 - eye.z;
      for (const p of frame.players) {
        const x = p.x - eye.x, z = p.z - eye.z;
        const t = clamp((x * dx + z * dz) / Math.max(.01, x * x + z * z), start, 1);
        if (t === 1) continue;
        const gap = Math.hypot(dx - x * t, dz - z * t) - t * (p.pose === 'down' || p.pose === 'rise' ? 1 : .65);
        opacity = Math.min(opacity, smoothstep(gap, .37, .64));
      }
      facing.opacity = hardware.opacity = opacity;
      facing.depthWrite = hardware.depthWrite = opacity === 1;
    }
  };
}

export function ring(scene: THREE.Scene, low: boolean) {
  canvasFloor(scene, edge, low);
  const skirt = new Panels(), pads = corners(scene, low);
  const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, z]) => ropesAndApron(scene, low, skirt, x, z));
  skirt.add(scene, apron());
  return (eye: THREE.Vector3, frame: Frame) => {
    pads(eye, frame);
    for (const side of sides) side(eye, frame);
  };
}
