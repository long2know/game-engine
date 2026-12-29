import * as THREE from 'three';
import { Fixtures, type Point } from '../football/stadium-geometry';
import type { Frame } from './match';

function net(scene: THREE.Scene, side: number, reduced: boolean) {
  const x = side < 0 ? 0 : 40;
  const knots: number[] = [], indices: number[] = [];
  function sheet(w: number, h: number, point: (u: number, v: number) => Point) {
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const n = knots.length / 3;
      knots.push(...point(i / w, j / h));
      if (i) indices.push(n - 1, n);
      if (j) indices.push(n - w - 1, n);
    }
  }
  function knot(u: number, v: number, d: number): Point {
    const tuck = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    const depth = (.79 + .36 * (1 - v) + .085 * tuck) * d;
    return [x + side * depth, .04 + 1.96 * v - .069 * Math.sin(Math.PI * d) * v, (u - .5) * 3.05];
  }
  sheet(22, 14, (u, v) => knot(u, v, 1));
  sheet(22, 6, (u, d) => knot(u, 1, d));
  for (const edge of [0, 1]) sheet(7, 14, (d, v) => knot(edge, v, d));
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  const position = new THREE.Float32BufferAttribute(knots, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0xeafaff, toneMapped: false, transparent: true, opacity: .53, depthWrite: false,
  }));
  scene.add(mesh);
  let pulse = false, y = 0, z = 0;
  return (s: Frame) => {
    if (reduced) return;
    const struck = s.phase === 'goal' && s.homePossession === (side > 0) && s.phaseTick < s.hz;
    if (!struck && !pulse) return;
    if (struck && !pulse) {
      y = s.ballY;
      z = s.ballZ;
    }
    pulse = struck;
    for (let i = 0; i < position.count; i++) {
      const base = knots[3 * i], h = knots[3 * i + 1], across = knots[3 * i + 2];
      const d = Math.hypot(h - y, across - z);
      const t = Math.max(0, s.phaseTick / s.hz - d * .043);
      const stretch = Math.min(1, Math.abs(base - x) * 1.24) * Math.min(1, h * 3);
      const displacement = struck ? stretch * .62 * Math.sin(21 * t) * Math.exp(-5.3 * t - 1.35 * d) : 0;
      position.setX(i, base + side * displacement);
    }
    position.needsUpdate = true;
  };
}

export function goals(scene: THREE.Scene, low: boolean, reduced: boolean) {
  const frame = new Fixtures(), nets: ReturnType<typeof net>[] = [];
  const red = 0xf22032, white = 0xfffffb, steel = 0x9baabb, rubber = 0x162141;
  for (const side of [-1, 1]) {
    const at = (d: number, y: number, z: number): Point => [side < 0 ? -d : 40 + d, y, z];
    for (const sign of [-1, 1]) {
      const post = sign * 1.55;
      for (let i = 0; i < 10; i++)
        frame.box(i % 2 ? white : red, at(.027, .1 + .2 * i, post), .106, .201, .1);
      frame.box(rubber, at(.56, .034, post), 1.18, .068, .081);
      frame.rod(steel, at(1.15, .03, post), at(.79, 2, post), .021);
      frame.rod(steel, at(.078, 2, post), at(.79, 2, post), .025);
      frame.rod(rubber, at(.08, 1.66, post), at(.48, 2, post), .021);
      frame.oval(rubber, at(1.12, .058, post), .089, .054, .079);
    }
    frame.box(rubber, at(1.15, .034, 0), .078, .068, 3.1);
    frame.rod(steel, at(.79, 2, -1.55), at(.79, 2, 1.55), .022);
    for (let i = 0; i < 15; i++)
      frame.box(i % 2 ? white : red, at(.027, 2.05, (i - 7) * 3.2 / 15), .106, .1, 3.2 / 15 + .001);
    nets.push(net(scene, side, reduced));
  }
  frame.add(scene, low, true);
  return (s: Frame) => nets.forEach(update => update(s));
}
