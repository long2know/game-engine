import * as THREE from 'three';
import { line, oval, seed } from '../museums-paint';
import { plaque, saint, sides, workshop } from '../piazza-stone';
import { half, type Site, turn } from './imperial-stone';

// A small original relief, tiled *along* the rising ribbon. Relief figures
// remain legible close up without tessellating thousands of tiny silhouettes.
function procession() {
  const mat = plaque('Colonna Traiana / rilievo', 1536, 160, g => {
    const random = seed(113);
    g.fillStyle = '#b69d7f';
    g.fillRect(0, 0, 1536, 160);
    for (let i = 0; i < 3600; i++) {
      g.fillStyle = i % 2 ? '#624f371f' : '#fffbee38';
      g.fillRect(random() * 1536, random() * 160, 2 + random() * 8, 1 + random() * 3);
    }
    for (const x of [164, 804, 1392]) {
      line(g, [[x - 42, 40], [x, 9], [x + 42, 40]], '#7d684e', 3, '#eadac3');
      for (let k = -2; k <= 2; k++) {
        g.fillStyle = '#d3c0a4';
        g.fillRect(x + 17 * k - 5, 40, 10, 44);
      }
    }
    for (const row of [0, 1]) for (let i = 0; i < 35; i++) {
      const x = (i + .5) * 1536 / 35, y = (row ? 64 : 29) + random() * 19;
      if (!row && [164, 804, 1392].some(u => Math.abs(u - x) < 49)) continue;
      g.save();
      g.translate(x, y);
      g.scale(i > 18 && i < 27 ? -1 : 1, .9 + random() * .22);
      const shade = row ? '#806448' : '#856e50', light = row ? '#eddfc9' : '#d9c6ab';
      const stride = random() * 17;
      for (const side of sides) {
        for (const w of [13, 8]) line(g, [[3 * side, 37], [side * stride - 3, 60],
          [side * stride + 5, 62]], w === 13 ? shade : light, w);
      }
      line(g, [[-10, 7], [9, 5], [12, 19], [17, 43], [-15, 40], [-10, 20]], shade, 3, light);
      for (const dx of [-6, 0, 6]) line(g, [[dx + 6, 12], [dx - 3, 28], [dx, 38]], '#b79d7e', 2);
      oval(g, 1, -5, 11, 13, shade);
      oval(g, 2, -6, 8, 11, light);
      oval(g, -1, -12, 10, 5, '#c5ad8c');
      if (i % 3) {
        oval(g, -12, 24, 11, 17, shade, .24);
        oval(g, -13, 23, 9, 15, light, .24);
        oval(g, -13, 23, 4, 5, '#bba380');
      }
      line(g, [[7, 10], [14, 22], [20, i % 4 ? 17 : -3]], '#af9272', 10);
      line(g, [[7, 9], [14, 20], [20, i % 4 ? 15 : -5]], light, 6);
      g.restore();
    }
    g.fillStyle = '#725e4b';
    g.fillRect(0, 0, 1536, 7);
    g.fillStyle = '#e9dfc9';
    g.fillRect(0, 154, 1536, 6);
  });
  mat.map!.wrapS = mat.map!.wrapT = THREE.RepeatWrapping;
  mat.bumpMap = mat.map;
  mat.bumpScale = .064;
  mat.userData.finish = 'marble';
  mat.userData.noShadow = false;
  return mat;
}

function pedestal(p: Site) {
  const { m } = p;
  for (const [y, h, w] of [[-.1, .53, 6.18], [.43, .34, 5.99], [.77, .29, 5.68],
    [1.06, .29, 5.94], [1.35, 2.95, 5.52], [4.3, .22, 5.7], [4.52, .32, 6.06], [4.84, .45, 6.18],
    [5.29, .87, 5.22]]) p.block(w === 5.52 ? m.stone : m.pale, 0, y, 0, w, h, w);
  p.solid(0, -.1, 0, 6.18, 5.39, 6.18);
  for (let i = 0; i < 4; i++) {
    const f = p.at(0, 0, i * half);
    for (let j = -4; j <= 4; j++) {
      if (!i && Math.abs(j) < 2) continue;
      const h = i ? 3 : 1.42;
      const tile = new THREE.IcosahedronGeometry(1, 0).scale(.43, h * .46, .17).rotateZ(.4 * Math.sin(j * 4));
      f.mesh(j % 3 ? m.pale : m.white, tile, j * .57, 1.47 + h * .45, 2.78);
      f.mesh(m.stone, new THREE.IcosahedronGeometry(.209, 0), j * .57, 1.46 + h * .45, 2.902);
    }
    for (let j = -5; j <= 5; j++)
      f.mesh(m.white, new THREE.IcosahedronGeometry(1, 0).scale(.338, .24, .213),
        j * .45, 5.49 + .424 * (j / 5) ** 2, 2.64);
  }
  p.block(m.shadow, 0, .11, 3.086, 1.33, 2.37, .087);
  for (const side of sides) {
    p.block(m.iron, side * .27, .21, 3.14, .519, 2.04, .059);
    for (let j = 0; j < 3; j++) p.block(m.dark, side * .269, .302 + .65 * j, 3.176, .38, .53, .037);
  }
  p.block(m.white, 0, 2.52, 2.918, 4.34, 1.69, .354);
  const inscription = plaque('Senatus Populusque Romanus', 1024, 384, g => {
    const text = ['SENATVS·POPVLVSQVE·ROMANVS', 'IMP·CAESARI·DIVI·NERVAE·F·NERVAE',
      'TRAIANO·AVG·GERM·DACICO·PONTIF', 'MAXIMO·TRIB·POT·XVII·IMP·VI·COS·VI·P·P',
      'AD·DECLARANDVM·QVANTAE·ALTITVDINIS', 'MONS·ET·LOCVS·TANTIS·OPERIBVS·SIT·EGESTVS'];
    g.font = '59px "Times New Roman", serif';
    g.textAlign = 'center';
    for (const [i, row] of text.entries()) {
      g.fillStyle = '#fffdf0';
      g.fillText(row, 512, 56 + i * 62, 1000);
      g.fillStyle = '#554534';
      g.fillText(row, 512, 53 + i * 62, 1000);
    }
  });
  p.yard.b.plane(inscription, p.p(0, 3.363, 3.101), [4.2, 1.52], p.yaw);
  p.profile(m.white, 0, 6.16, 0,
    [[2.45, 0], [2.45, .12], [2.11, .22], [2.28, .39], [2.22, .623], [1.89, .74], [1.846, .83]], 40);
}

// Wilson Jones / Coarelli measurements, after R. B. Ulrich:
// https://www.trajans-column.org/?page_id=100
export async function colonna(p: Site, pause?: () => Promise<void>) {
  const { m, yard } = p;
  pedestal(p);
  await pause?.();
  const h = 26.92, foot = 6.975, n = yard.s.high ? 40 : 28, bands = 23;
  const rise = (v: number) => h * v * (.834 + .166 * v);
  const radius = (y: number) => 1.8475 - .2475 * y / h;
  const shaft = new THREE.CylinderGeometry(1.6, 1.8475, h, n, bands, true);
  const { position, uv } = shaft.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), y = rise(v);
    position.setXYZ(i, radius(y) * Math.sin(turn * u), y, radius(y) * Math.cos(turn * u));
    uv.setXY(i, u + 2.3 * v, bands * v - u);
  }
  yard.b.add(procession(), shaft.rotateY(p.yaw), p.p(0, foot));
  const seam = new THREE.PlaneGeometry(1, 1, n * bands, 2), a = seam.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const u = seam.attributes.uv.getX(i), v = seam.attributes.uv.getY(i) - .5;
    const y = rise(u) + v * .094, r = radius(y) + (v ? -.004 : .065);
    a.setXYZ(i, r * Math.sin(turn * bands * u), y, r * Math.cos(turn * bands * u));
  }
  seam.computeVertexNormals();
  p.mesh(m.white, seam, 0, foot, 0);
  p.solid(0, 5.29, 0, 3.574, h + 2.9, 3.574);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) {
    const y = 1.19 + 2.471 * j + .606 * i;
    p.at(0, 0, i * half).block(m.dark, 0, foot + y, radius(y) + .021, .243, .388, .068);
  }
  p.profile(m.pale, 0, foot + h, 0, [[1.62, 0], [1.77, .114], [1.85, .36], [2.04, .52]], 32);
  for (let i = 0; i < 24; i++)
    p.at(0, 0, turn * i / 24).mesh(m.white, new THREE.IcosahedronGeometry(1, 0).scale(.24, .21, .18),
      0, 34.18, 1.792);
  p.block(m.white, 0, 34.404, 0, 4.34, .65, 4.34);
  for (let i = 0; i < 4; i++) {
    const rail = p.at(0, 0, i * half);
    rail.block(m.iron, 0, 36.084, 2.046, 4.168, .063, .067);
    for (let k = -6; k < 6; k++) rail.block(m.iron, k * .341, 35.05, 2.046, .038, 1.048, .037);
  }
  p.profile(m.stone, 0, 35.05, 0, [[1.45, 0], [1.45, .24], [1.21, .36], [1.16, 2.86],
    [1.43, 3.03], [1.43, 3.352], [0, 3.352]], 24);
  const bronze = yard.s.finish('bronze', '#41615a'), figure = workshop(yard.s);
  figure.m.white = bronze;
  saint({ ...figure, b: yard.b }, p.p(0, 38.402), 4.15, p.yaw, 1);
  p.finish();
}
