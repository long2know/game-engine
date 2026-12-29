import * as THREE from 'three';
import type { Shade } from '../football/stadium';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';
import { spectators } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { animateCrowd } from '../sideline/crowd';
import type { Frame } from './match';

function boards() {
  const ctx = canvas(1024, 512);
  const names = ['HARBOR  RFC', 'SIDELINE   RUGBY', 'MESA  RFC', 'T I D E   P A R K', 'SEVENS', 'HARBOR   •   7s'];
  ctx.font = 'italic 900 67px sans-serif';
  ctx.textAlign = 'center';
  for (const [i, label] of names.entries()) {
    ctx.setTransform(1, 0, 0, 1, 0, 84 * i);
    ctx.fillStyle = ['#073b4d', '#f8c652', '#bb332e', '#14c4af', '#1d3245', '#085157'][i];
    ctx.fillRect(0, 0, 1024, 84);
    for (const x of [8, 28, 48, 959, 979, 999]) {
      ctx.fillStyle = '#ffffff55';
      ctx.fill(new Path2D(`M${x} 0h11l-22 84h-11z`));
    }
    ctx.fillStyle = i === 1 || i === 3 ? '#082737' : '#fafff0';
    ctx.fillText(label, 512, 67, 715);
    for (const x of [116, 908]) {
      if (i === 0 || i === 5) breaker(ctx, x, 42, 96);
      else ctx.fillText('7', x, 67, 65);
    }
  }
  return print(ctx);
}

function scoreboards(scene: THREE.Scene, panels: Panels) {
  const ctx = canvas(1024, 384), texture = print(ctx);
  const screen = panels.add(scene, texture).material;
  let last = '';
  function score(s: Frame) {
    const seconds = Math.ceil(s.clock / s.hz);
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const key = `${s.homeScore} ${s.awayScore} ${clock}`;
    if (last === key) return;
    last = key;
    ctx.fillStyle = '#051d2a';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#70edd0';
    ctx.font = 'italic 900 44px sans-serif';
    ctx.fillText('S I D E L I N E    /    S E V E N S', 512, 61, 878);
    for (const side of [-1, 1]) {
      const x = 512 + side * 328;
      ctx.fillStyle = side < 0 ? '#036269' : '#b42e26';
      ctx.fillRect(x - 159, 88, 318, 259);
      ctx.fillStyle = '#fffde8';
      ctx.font = '900 55px sans-serif';
      ctx.fillText(side < 0 ? 'HARBOR' : 'MESA', x, 161);
      ctx.font = '900 150px sans-serif';
      ctx.fillText(`${side < 0 ? s.homeScore : s.awayScore}`, x, 313, 254);
    }
    ctx.fillStyle = '#ffca46';
    ctx.font = '900 108px monospace';
    ctx.fillText(clock, 512, 259, 282);
    ctx.fillStyle = '#04152332';
    for (let y = 0; y < 384; y += 4) ctx.fillRect(0, y, 1024, 1);
    texture.needsUpdate = true;
  }
  return { screen, score };
}

// Only pull back the foreground terrace the boom is passing through. The
// opposite supporters, in-goal and touchline signs stay rooted in place.
function sightline(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 p = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      vec3 offset = vec3(0.);
      if (viewMatrix[2].z > .25) offset.z = max(0., p.z - 39.) * 1.25;
      if (viewMatrix[0].z < -.25) offset.x = min(0., p.x + 12.) * 1.25;
      if (viewMatrix[0].z > .25) offset.x = max(0., p.x - 112.) * 1.25;
      mvPosition.xyz += mat3(viewMatrix) * offset;
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
}

export function terraces(scene: THREE.Scene, low: boolean, shade: Shade) {
  const concrete = new Panels(), fans = new Panels(), signs = new Panels(), screens = new Panels();
  const iron = new Fixtures(), random = randomStream(18171);
  const dark = 0x113845, silver = 0x9bb0b2, yellow = 0xffbf35;
  function sign(a: Point, b: Point, c: Point, d: Point, row: number) {
    signs.quad(a, b, c, d, 0xffffff, .85, [0, 1 - (row * 84 + 82) / 512, 1, 1 - (row * 84 + 2) / 512]);
  }
  for (const end of [true, false]) for (const side of [-1, 1]) {
    const at = (u: number, d: number, y: number): Point => end
      ? [50 + side * (66 + d), y, side * u] : [50 + side * u, y, -side * (42 + d)];
    const blocks = end ? 6 : 10, rows = end ? 12 : 18;
    for (let i = 0; i < blocks; i++) {
      const l = 11 * (i - blocks / 2), r = l + 11;
      const face = (d: number, bottom: number, top: number, ink: number, strength = .76) =>
        concrete.quad(at(l, d, bottom), at(r, d, bottom), at(r, d, top), at(l, d, top), ink, strength);
      face(0, -.2, 1.48, dark);
      face(0, 1.48, 1.61, 0x7db7ad);
      iron.rod(silver, at(l, .1, 2.2), at(r, .1, 2.2), .039);
      for (let k = 0; k < 5; k++) iron.rod(silver, at(l + 2.2 * k, .1, 1.6), at(l + 2.2 * k, .1, 2.2), .03);
      const row = (i + (side < 0 ? 2 : 0)) % 5;
      sign(at(l, -2.18, .04), at(r, -2.18, .04), at(r, -2.18, .97), at(l, -2.18, .97), row);
      iron.rod(silver, at(l, -2.1, .98), at(r, -2.1, .98), .041);
      for (let k = 0; k < 5; k++) iron.rod(dark, at(l + 2.2 * k, -2.11, .9), at(l + 2.2 * k, -1.65, 0), .047);
      shade.project(at(l, -2.1, .65), at(r, -2.1, .65), .22);

      const away = (end && side > 0) || (!end && side > 0 && i >= 8);
      for (let j = 0; j < rows; j++) {
        const d = .83 * j, y = 1.61 + .46 * j;
        concrete.quad(at(l, d, y), at(r, d, y), at(r, d + .83, y), at(l, d + .83, y), 0x839695, .65);
        face(d + .83, y, y + .46, 0x899493, .41);
        const u = Math.floor(random() * 46), v = Math.floor(random() * (away ? 2 : 6)) + (away ? 6 : 0);
        const light = end || j < 9 ? 1 : .66;
        fans.quad(at(l + .61, d + .39, y), at(r - .61, d + .39, y),
          at(r - .61, d + .59, y + 2.09), at(l + .61, d + .59, y + 2.09),
          0xffffff, .52, [u / 64, 1 - (v + .95) / 16, (u + 18) / 64, 1 - (v + .025) / 16], light);
        if (j % 3 === 0) iron.rod(yellow, at(l, d, y), at(l, d, y + .94), .035);
      }
      const back = rows * .83, height = 1.61 + rows * .46;
      face(back, height, height + 1.45, dark);
      iron.rod(yellow, at(l, 0, 2.55), at(l, back, height + .94), .035);
      if (end) {
        if (i === 2 || i === 3) continue;
        iron.rod(silver, at(l + 5.5, back, height), at(l + 5.5, back, height + 4.15), .049);
        concrete.quad(at(l + 5.5, back, height + 2.95), at(l + 7.35, back - .17, height + 2.65),
          at(l + 7.35, back - .17, height + 3.81), at(l + 5.5, back, height + 4.11), away ? 0xf24b39 : 0x20d4c4);
        continue;
      }
      // A scalloped tensile roof, suspended from paired rear masts.
      const sail = (t: number, d: number): Point =>
        at(l + t * 11, d, 12.15 + .135 * (15 - d) + 2.5 * (1 - Math.sin(t * Math.PI)));
      for (let j = 0; j < 10; j++) {
        const a = j / 10, b = (j + 1) / 10;
        concrete.quad(sail(a, 1), sail(b, 1), sail(b, 16), sail(a, 16), j < 5 ? 0xd3dfdc : 0xf7f5df, .86);
        iron.rod(0x284a50, sail(a, 1), sail(b, 1), .084);
      }
      iron.rod(silver, at(l, back, height), at(l, back, 20.5), .154);
      iron.rod(silver, sail(0, 1), at(l, back, 20.5), .055);
      iron.rod(0x40636b, sail(0, 1), sail(0, 16), .13);
      iron.rod(0x3d5861, at(l, back, height), sail(0, 7), .115);
      sign(at(l, back - .03, height + .1), at(r, back - .03, height + .1),
        at(r, back - .03, height + 1.12), at(l, back - .03, height + 1.12), i % 2 ? 3 : 5);
    }
    if (end) {
      iron.box(dark, at(0, 10.3, 12.8), .63, 7.47, 19.3);
      screens.quad(at(-9.3, 9.96, 9.32), at(9.3, 9.96, 9.32), at(9.3, 9.96, 16.28),
        at(-9.3, 9.96, 16.28), 0xffffff, 1, [0, 0, 1, 1]);
      for (const u of [-8, 8]) iron.rod(silver, at(u, 10, 6.7), at(u, 10, 11), .19);
    }
  }
  for (const x of [-10, 110]) for (const z of [-39, 39]) {
    for (const s of [-1, 1]) {
      iron.rod(silver, [x + 1.1 * s, 0, z], [x + .75 * s, 22.5, z], .126);
      for (let j = 0; j < 7; j++)
        iron.rod(dark, [x + s * (1.1 - .05 * j), j * 3, z], [x - s * (1.05 - .05 * j), j * 3 + 3, z], .047);
    }
    iron.box(dark, [x, 22.75, z], 6.15, 3.33, .52);
    const front = z - Math.sign(z) * .3;
    for (let j = 0; j < 8; j++) for (let k = 0; k < 4; k++) {
      const u = x - 2.8 + j * .72, y = 21.32 + k * .75;
      concrete.quad([u, y, front], [u + .59, y, front], [u + .59, y + .62, front],
        [u, y + .62, front], 0xfffce2, .88);
    }
  }
  for (const x of [34, 54]) {
    iron.box(dark, [x + 6, .43, -38.3], 10, .16, .55);
    for (let i = 0; i < 10; i++) {
      iron.box(x < 50 ? 0x0a7d80 : 0xbe2732, [x + i + 1.5, .74, -38.58], .88, .69, .1);
      if (i % 3 === 0) iron.box(0x1e2a35, [x + i + 1.5, .22, -38.3], .18, .45, .53);
    }
    iron.box(0xfa6828, [x, .34, -38], .85, .68, .59);
    iron.box(0xf3f2e9, [x, .7, -38], .9, .12, .625);
    shade.contact(x, -38, .64, .45);
    shade.contact(x + 6, -38.3, 5.8, .53);
  }
  const board = scoreboards(scene, screens), crowd = fans.add(scene, spectators(low), .37, true).material;
  for (const mat of [board.screen, crowd, concrete.add(scene, null, 0, true).material,
    signs.add(scene, boards()).material, iron.add(scene, low, false)]) sightline(mat);
  return { react: animateCrowd(crowd), score: board.score };
}
