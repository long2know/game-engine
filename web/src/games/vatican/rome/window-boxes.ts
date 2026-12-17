import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { seed } from '../museums-paint';
import { point } from '../piazza-stone';
import { streetSeed } from './sites';

const clay = [0xb85e40, 0xda8058, 0xbc6549, 0xcd7046];
const greens = [0x47703c, 0x729348, 0x598240, 0x385e35, 0x88a54e];
const petals = [0xf53e49, 0xff766e, 0xe52841, 0xfa708c];
const lobes = {
  leaf: [1, .82], bloom: [1, .6],
  ivy: [1, .8, 1.08, .52, .79, 1.24, .79, .52, 1.08, .8],
};

export function buildWindowBoxes(s: Studio, sills: readonly { at: Vec3; yaw: number; width: number }[]): void {
  const xyz: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d);

  for (const { at, yaw, width } of sills) {
    if (width < .24) continue;
    const p = point(at, yaw), address = streetSeed(at[0], at[2]);
    const random = seed(address), detail = seed(address ^ 0x7fad9b13);
    const span = Math.min(1.6, width * (.68 + .21 * random()));
    const pots = span > 1.33 || (span > .98 && random() < .52) ? 2 : 1;
    const length = (span + .057) / pots - .057;
    const earth = clay[Math.floor(random() * clay.length)];
    const flower = random() < .43 ? petals[Math.floor(random() * petals.length)] : 0;

    function vertex(x: number, y: number, z: number, color: number, gain = 1) {
      tint.setHex(color).multiplyScalar(gain);
      colors.push(tint.r, tint.g, tint.b);
      return xyz.push(...p(x, y, z)) / 3 - 1;
    }

    function stem([x, y, z]: Vec3, [u, v, w]: Vec3) {
      const green = 0x577139;
      quad(vertex(x - .003, y, z, green), vertex(x + .003, y, z, green),
        vertex(u + .003, v, w, green), vertex(u - .003, v, w, green));
      if (s.high) quad(vertex(x, y, z - .003, green), vertex(x, y, z + .003, green),
        vertex(u, v, w + .003, green), vertex(u, v, w - .003, green));
    }

    // Cup each blade around a raised centre; cut deeper notches for five-petalled florets.
    function fan([x, y, z]: Vec3, angle: number, size: number, reach: number, color: number,
      shape: keyof typeof lobes = 'leaf') {
      const dx = size * Math.sin(angle), dy = size * Math.cos(angle), twist = size * (detail() - .5);
      const center = vertex(x + dx * .49, y + dy * .49, z + reach * .5 + size * .17,
        color, shape === 'bloom' ? 1.6 : 1);
      const outline = lobes[shape], n = s.high ? 10 : 5;
      for (let i = 0; i < n; i++) {
        const a = i * Math.PI * 2 / n, r = s.high ? outline[i % outline.length] : 1;
        const t = .5 - .5 * r * Math.cos(a), side = .46 * r * Math.sin(a);
        const j = vertex(x + dx * t + dy * side, y + dy * t - dx * side,
          z + reach * t + twist * side, color, .42 + .85 * t + .29 * side);
        indices.push(center, j, i + 1 === n ? center + 1 : j + 1);
      }
    }

    for (let pot = 0; pot < pots; pot++) {
      const cx = (pot - (pots - 1) / 2) * (length + .057), h = .164 + .034 * random();
      // Flared clay, recessed neck and rolled lip. Even the lip stays on the stone.
      const profile = [[0, .064, .43], [h - .039, .078, .92], [h - .033, .087, .76],
        [h, .087, 1.23], [h, .069, .96], [h - .014, .069, .38]];
      if (s.high) {
        profile.splice(1, 0, [.011, .068, 1], [.023, .065, .75], [h - .049, .077, 1.04]);
        if (address % 2) profile.splice(3, 0, [.061, .069, .66], [.066, .075, 1.07], [.073, .071, 1]);
      }
      for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        let left = -1, right = -1;
        for (const [y, depth, gain] of profile) {
          const half = length / 2 + depth - .087;
          const corner = (side: number) =>
            vertex(cx + half * (nx + side * nz), y, .095 + depth * (nz - side * nx), earth, gain);
          const a = corner(-1), b = corner(1);
          if (left >= 0) quad(left, right, b, a);
          left = a; right = b;
        }
      }
      const soil = (side: number, z: number) => vertex(cx + side * (length / 2 - .018), h - .014, z, 0x402a1f);
      quad(soil(-1, .164), soil(1, .164), soil(1, .026), soil(-1, .026));

      const plants = Math.max(1, Math.round(length / .21)), spill = Math.floor(random() * plants);
      for (let i = 0; i < plants; i++) {
        const x = cx + ((i + .5) / plants - .5) * length, lift = .083 + random() * .081;
        const top: Vec3 = [x, h + lift, .118];
        stem([x, h - .014, .118], top);
        const leaves = s.high ? 16 : 8;
        for (let j = 0; j < leaves; j++) {
          const t = j / leaves, angle = (j % 2 ? 1 : -1) * (1.55 - t * 1.38 + detail() * .87);
          const base: Vec3 = [x, h + lift * (.36 + .64 * t), .118];
          fan(base, angle, .086 + .057 * detail(), .081 * Math.sin(j * 2.4),
            greens[Math.floor(detail() * greens.length)]);
        }
        if (i === spill || random() < .16) {
          const drop = .31 + .36 * random(), drift = .16 * (random() - .5);
          const steps = Math.ceil(drop / (s.high ? .046 : .076));
          let prev: Vec3 = [x, h + .046, .118];
          for (let j = 0; j <= steps; j++) {
            const t = j / steps, u = x + drift * t + .017 * Math.sin(t * 9);
            const node: Vec3 = [u, h + .027 - drop * t, .211 + .009 * Math.sin(t * 6)];
            stem(prev, node);
            fan(node, (j % 2 ? 1 : -1) * (2 + detail() * .66), (.104 - .051 * t) * (.8 + detail() * .4),
              .026, greens[Math.floor(detail() * greens.length)], 'ivy');
            prev = node;
          }
        }
        if (flower && i % 2 === 0) {
          const head: Vec3 = [x + .12 * (random() - .5), h + lift + .134 + .069 * random(), .144];
          stem(top, head);
          const count = s.high ? 7 : 4, phase = detail() * Math.PI * 2;
          for (let j = 0; j < count; j++)
            fan(head, phase + j * 2.4, .035 + .021 * detail(), .045 * (detail() - .35), flower, 'bloom');
        }
      }
    }
  }
  if (!indices.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Roma / fioriere dei Coronari';
  mesh.raycast = () => {};
  s.root.add(mesh);
}
