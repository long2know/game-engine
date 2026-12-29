import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';

const dark = 0x142541, aqua = 0x00bfbd, amber = 0xffad26, ivory = 0xfffee9, coral = 0xf14238;

function nylon() {
  const ctx = canvas(64, 64);
  ctx.fillStyle = '#1a1632';
  ctx.fillRect(30, 0, 4, 64);
  ctx.fillRect(0, 30, 64, 4);
  ctx.fillRect(28, 28, 8, 8);
  ctx.fillStyle = '#85625b';
  ctx.fillRect(30, 0, 1, 64);
  ctx.fillRect(0, 30, 64, 1);
  const map = print(ctx, 8);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(84, 10);
  return map;
}

function net(scene: THREE.Scene, low: boolean) {
  const ctx = canvas(2048, 32);
  ctx.fillStyle = '#fffadf';
  ctx.fillRect(0, 0, 2048, 32);
  ctx.fillStyle = '#fbaa2d';
  ctx.fillRect(0, 0, 2048, 5);
  ctx.fillRect(0, 29, 2048, 3);
  ctx.font = 'italic 900 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#183450';
  for (let i = 0; i < 8; i++) ctx.fillText('S I D E L I N E', 128 + i * 256, 24);
  const tape = new THREE.MeshLambertMaterial({ map: print(ctx, 8), side: THREE.DoubleSide });
  const line = new THREE.MeshLambertMaterial({ color: 0xfff8da, side: THREE.DoubleSide });
  const mesh = new THREE.MeshBasicMaterial({
    map: nylon(), transparent: true, opacity: .89, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  mesh.forceSinglePass = true;
  for (const [material, height, center] of [[mesh, .92, 1.898], [tape, .092, 2.384], [line, .041, 1.438]] as const) {
    const g = new THREE.PlaneGeometry(8.48, height, 56, material === mesh ? 10 : 1).rotateY(-Math.PI / 2);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i), v = pos.getY(i) + center;
      pos.setY(i, v + (.05 + .025 * (2.43 - v)) * (z / 4.24) ** 2);
      pos.setX(i, .039 * Math.sin(v * 3.1 + .39 * z) * (1 - (z / 4.24) ** 2));
    }
    const ribbon = new THREE.Mesh(g, material);
    ribbon.castShadow = !low && material !== mesh;
    scene.add(ribbon);
  }
}

function palms(frame: Fixtures, leaves: Panels, low: boolean) {
  const rand = randomStream(451), { cos, sin, PI } = Math;
  for (const [x, z, height, lean] of [
    [-14.8, -7.7, 7.65, -1.8], [-11.1, -10.8, 7.9, 2.3], [-8.3, -11.2, 5.8, -1.4],
    [11.2, -5.1, 6.53, -1.6], [12.9, -4.6, 5.6, 1.6], [15.9, 4.72, 8.3, 2.65], [18.6, 8.7, 6.25, 1.3],
    [-4.64, -11.38, 5.46, -1.84],
  ]) {
    const trunk = (f: number): Point => [x + lean * f ** 1.38, height * f - .29, z + .57 * sin(PI * f) - .42 * f];
    for (let j = 0; j < 22; j++) {
      frame.rod(j % 3 ? 0x5c3935 : 0x734839, trunk(j / 22), trunk((j + 1.09) / 22), .175 - .004 * j);
    }
    const crown = trunk(1);
    for (let n = 0; n < 14; n++) {
      const theta = 2.4 * n + .26 * rand(), length = 1.92 + 1.35 * rand();
      const lift = .47 - .072 * n + .13 * rand();
      const spine = (t: number, side = 0): Point => [
        crown[0] + length * t * cos(theta) - side * sin(theta),
        crown[1] + length * (lift * t + .29 * sin(PI * t)) - Math.abs(side) * .73,
        crown[2] + length * t * sin(theta) + side * cos(theta),
      ];
      const steps = low ? 11 : 20;
      for (let i = 0; i < steps; i++) {
        const t = i / steps, end = (i + 1) / steps;
        const w = (.18 + .28 * sin(PI * t)) * (1 - t ** 2);
        for (const s of [-1, 1]) {
          const tip = Math.min(1, end + .128 * (1 - t));
          const color = n > 9 ? 0x102e3d : s === -1 ? 0x225044 : 0x18383e;
          leaves.quad(spine(t), spine(end + .006), spine(tip, s * w * (.9 + rand() * .21)),
            spine(tip - (.43 + .55 * rand()) / steps, s * w), color, .62, undefined, .83 + .37 * rand());
        }
      }
    }
  }
}

function shades(frame: Fixtures, fabric: Panels) {
  for (const [x, z, accent] of [[-9.8, -8.3, coral], [-6.1, -9.2, aqua], [10.55, -2, amber],
    [12.7, .7, coral], [13.65, 5.5, aqua], [17.1, 7.3, amber]]) {
    frame.rod(0x764439, [x, -.2, z], [x, 2.28, z], .033);
    for (let i = 0; i < 12; i++) {
      const rim = (j: number, r: number, y: number): Point => [x + r * Math.cos(j * Math.PI / 6), y, z + r * Math.sin(j * Math.PI / 6)];
      const color = i % 2 ? accent : ivory;
      fabric.quad(rim(i, 1.29, 1.83), rim(i + 1, 1.29, 1.83), rim(i + 1, 0, 2.28), rim(i, 0, 2.28), color, .63);
      fabric.quad(rim(i, 1.29, 1.68), rim(i + 1, 1.29, 1.68), rim(i + 1, 1.29, 1.83), rim(i, 1.29, 1.83), color, .41);
    }
    for (const side of [-1, 1]) {
      const seat = (d: number, y: number, w: number): Point => [x + side * .66 + w, y, z + d];
      for (const w of [-.31, .31]) {
        frame.rod(ivory, seat(-.36, .06, w), seat(.34, .45, w), .022);
        frame.rod(ivory, seat(.34, .06, w), seat(-.36, 1.12, w), .022);
      }
      fabric.quad(seat(.1, .4, -.31), seat(.1, .4, .31), seat(-.36, 1.12, .31), seat(-.36, 1.12, -.31), accent, .46);
      fabric.quad(seat(.34, .45, -.31), seat(.34, .45, .31), seat(.1, .4, .31), seat(.1, .4, -.31), ivory, .81);
    }
  }
}

function banners(scene: THREE.Scene, frame: Fixtures) {
  const boards = new Panels(), ctx = canvas(1024, 512);
  for (let i = 0; i < 3; i++) {
    const y = i * 170;
    ctx.fillStyle = ['#10223e', '#d73737', '#007585'][i];
    ctx.fillRect(0, y, 1024, 171);
    for (let j = 0; j < 8; j++) {
      ctx.fillStyle = i === 1 ? '#ffe87531' : '#27c9b531';
      ctx.beginPath();
      ctx.moveTo(126 * j, y + 164);
      ctx.lineTo(126 * j + 82, y);
      ctx.lineTo(126 * j + 137, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fff9df';
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 109px sans-serif';
    ctx.fillText(['SIDELINE', 'SUNSET OPEN', 'BEACH   2 × 2'][i], i ? 512 : 612, y + 122, 862);
    if (!i) breaker(ctx, 171, y + 89, 185);
    ctx.fillStyle = '#ffc34a';
    ctx.fillRect(0, y + 162, 1024, 8);
  }
  for (const [x, z, type, dx, dz] of [
    [-8.5, -6.77, 2, 1, 0], [-5.07, -6.77, 0, 1, 0], [4.36, -6.77, 1, 1, 0],
    [7.79, -6.77, 0, 1, 0], [10.15, .01, 2, 0, 1], [10.15, 3.44, 0, 0, 1],
  ]) {
    const at = (s: number, y: number): Point => [x + dx * s, y, z + dz * s];
    boards.quad(at(-1.69, .04), at(1.69, .04), at(1.69, .63), at(-1.69, .63), 0xffffff, .81,
      [.003, 1 - (type * 170 + 168) / 512, .997, 1 - (type * 170 + 2) / 512]);
    frame.box(dark, [x + dz * .074, .32, z - dx * .074], 3.41, .64, .13, dz * Math.PI / 2);
  }
  boards.add(scene, print(ctx), 0, true);
}

export function court(scene: THREE.Scene, low: boolean) {
  const frame = new Fixtures(), fabric = new Panels();
  for (const s of [-1, 1]) {
    frame.box(0x0369a4, [0, .009, s * 3.965], 16, .015, .07);
    frame.box(0x0369a4, [s * 7.965, .009, 0], .07, .015, 8);
    for (const end of [-1, 1]) frame.oval(ivory, [end * 7.962, .021, s * 3.965], .041, .011, .041);
    const z = s * 4.78;
    frame.rod(dark, [0, 0, z], [0, 2.67, z], .067);
    frame.rod(0x026780, [0, .02, z], [0, 2.14, z], .156);
    for (const y of [.16, 1.96]) frame.rod(aqua, [0, y, z], [0, y + .065, z], .158);
    frame.rod(amber, [0, 2.04, z], [0, 2.14, z], .159);
    frame.oval(amber, [0, 2.675, z], .069, .036, .069);
    for (const height of [1.49, 2.46]) {
      frame.rod(dark, [0, height, z], [0, height, s * 4.22], .014);
      frame.rod(ivory, [0, height, z], [0, height + .034, z], .082);
    }
    frame.box(ivory, [0, 1.993, s * 4.225], .012, .985, .04);
    frame.rod(ivory, [0, 1.47, s * 4], [0, 3.25, s * 4], .014);
    for (let i = 0; i < 9; i++) frame.rod(coral, [0, 1.55 + i * .2, s * 4], [0, 1.65 + i * .2, s * 4], .015);
    for (const end of [-1, 1]) {
      frame.rod(ivory, [0, 2.36, z], [end * 1.34, .03, s * 5.81], .008);
      frame.oval(amber, [end * 1.34, .045, s * 5.81], .08, .052, .08);
    }
  }
  net(scene, low);
  palms(frame, fabric, low);
  shades(frame, fabric);
  banners(scene, frame);
  frame.add(scene, low, true);
  fabric.add(scene, null, 0, true).castShadow = !low;
}
