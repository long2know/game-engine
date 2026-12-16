import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../../scene';
import { half, sheet } from '../../basilica-masonry';
import { line, oval, seed, wash } from '../../museums-paint';
import { dark, end, ivory, length, mid, start, steel, wall, type Station } from './station-kit';
import { paint } from './station-paint';

const left = -7.2, right = 16.4;

function glazing(s: Station) {
  const map = paint('Pensilina / vetro', s.high, 512, 512, c => {
    const rand = seed(106);
    wash(c, 0, 0, 512, 512, s.air ? ['#9acbe2', '#ebfcff', '#9bbdd0'] : ['#5f8597', '#bdd9e5', '#617f92']);
    for (let x = 0; x < 512; x += 64) for (let y = 0; y < 512; y += 128) {
      c.fillStyle = `rgba(25,52,65,${rand() * .22})`;
      c.fillRect(x, y, 64, 128);
      c.strokeStyle = '#385366';
      c.lineWidth = 4;
      c.strokeRect(x, y, 64, 128);
      c.fillStyle = '#e5f9ff92';
      c.fillRect(x + 2, y + 2, 3, 124);
    }
    for (let i = 0; i < 6; i++) {
      const x = rand() * 760;
      line(c, [[x, 0], [x - 245, 512]], '#ebfbff2b', rand() * 46);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshBasicMaterial({ name: map.name, map });
}

function canopy(s: Station, glass: THREE.Material) {
  const n = s.high ? 20 : 12, color = s.air ? 0xdce8ee : 0xd4c7af;
  // The Termini canopy sweeps back up over the galleria. Fiumicino
  // has a single light, tied bow truss over both train and concourse.
  const height = (x: number) => s.air ? 7.55 + 3.65 * Math.sin((x - left) * Math.PI / (right - left)) :
    8.93 + .097 * x - 1.46 * Math.cos((x - 2.1) * .38);
  const rib = (i: number, z: number, drop = 0): Vec3 => {
    const x = left + (right - left) * i / n;
    return [x, height(x) - drop, z];
  };
  s.b.add(glass, sheet(n, 1, (u, v) => rib(u * n, start + v * length), [3, 12]));
  for (let z = start; z <= end; z += 8) {
    if (!s.air && z < end) {
      s.piece(0xc6bca8, sheet(n, 1, (u, v) => rib(u * n, z + 1.12 + 5.76 * v, .05)), [0, 0, 0]);
    }
    for (let i = 0; i < n; i++) {
      s.beam(color, rib(i, z, .14), rib(i + 1, z, .14), s.air ? .29 : .69, s.air ? .26 : .52);
      if (s.air && s.high) {
        s.beam(steel, rib(i, z, .93), rib(i + 1, z, .93), .115);
        s.beam(steel, rib(i, z, i % 2 ? .93 : .19), rib(i + 1, z, i % 2 ? .19 : .93), .087);
      }
    }
    s.shadow(7.88, z, 1.97, 1.72);
    if (s.air) {
      s.pipe(color, [7.88, s.deck, z], [7.88, height(7.88), z], .263);
      s.pipe(steel, [7.88, s.deck, z], [7.88, 1.43, z], .308);
    } else {
      s.box(color, [7.88, 5.86, z], [.66, 10.12, .7]);
      s.box(0x8c7d67, [7.88, 1.05, z], [.71, .5, .77]);
      if (s.high) for (const dz of [-.23, 0, .23]) s.box(0xe9ddc5, [7.54, 5.86, z + dz], [.076, 9.35, .07]);
    }
    for (const x of [5.29, 10.5]) {
      s.beam(color, [7.88, 6.26, z], [x, height(x) - .2, z], s.air ? .23 : .45, .38);
    }
    s.sign('marker', [7.39, s.deck + 2.03, z], [.61, .61]);
    for (const x of [2.56, 5.79]) s.pipe(dark, [x, 5.45, z], [x, height(x), z], .04);
  }
  for (let i = 1; i < n; i += 2) s.beam(steel, rib(i, start, .09), rib(i, end, .09), .094);
  for (const x of [2.56, 5.79]) s.box(steel, [x, 5.47, mid], [.38, .16, length]);
  s.box(dark, [7.88, 5.44, mid], [.19, .21, length]);
  s.box(0x827c71, [-5.2, .12, mid], [4, 1.36, length]);
  s.box(ivory, [-3.33, 1.21, mid], [.22, .82, length]);
  s.pipe(steel, [-3.33, 1.89, start], [-3.33, 1.89, end], .052);
  for (let z = start + 4; z < end; z += 8) {
    s.b.plane(glass, [left, height(left) / 2, z], [8, height(left)], half);
    s.box(color, [left + .18, height(left) / 2, z + 3.76], [.35, height(left), .45]);
    s.box(dark, [left + .06, 3.14, z], [.09, 1.56, 8]);
    s.sign(z % 16 ? 'route' : 'name', [left + .23, 3.13, z], [6.1, z % 16 ? 1.34 : .96], half);
    for (const dz of [-3, -1, 1, 3]) s.pipe(steel, [-3.33, 1.61, z + dz], [-3.33, 1.89, z + dz], .033);
    for (const x of [2.56, 5.79]) {
      s.lamp(s.air ? 0xecfbff : 0xffefc9, [x, 5.326, z], [.29, .132, 6.74]);
    }
    s.b.add(s.tiles, new THREE.PlaneGeometry(right - wall, 8).rotateX(-half), [(right + wall) / 2, s.deck, z]);
    if (z % 16 === 0 || (z + 8) % 32 === 0) {
      const airside = s.air && z === 0, x = airside ? 12.7 : 7.88;
      s.sign(z % 16 === 0 ? 'name' : 'exit', [x, 3.97, z], [6.39, .93], -half, true);
      const length = airside ? height(x) - 4.4 : 1.09;
      for (const dz of [-2.75, 2.75]) s.box(steel, [x, 4.4 + length / 2, z + dz], [.076, length, .076]);
    }
  }
  return height(right);
}

function headhouse(s: Station, glass: THREE.Material, h: number) {
  s.box(0xbba988, [14.94, 5.25, mid], [3.12, .61, length]);
  s.box(0xeadfc5, [13.4, 5.35, mid], [.14, .93, length]);
  for (let z = start + 4; z < end; z += 8) {
    s.b.plane(glass, [right, h / 2, z], [8, h], -half);
    s.box(ivory, [right - .16, h / 2, z + 3.76], [.36, h, .5]);
    s.box(ivory, [13.61, 2.87, z - 3.74], [.56, 4.2, .5]);
    s.box(0x806a53, [right - .23, 3.55, z], [.18, 2.37, 8]);
    s.lamp(0xffedba, [14.8, 4.88, z], [.27, .19, 6.69]);
    if (z % 16 === 0) {
      s.sign('title', [15.96, 7.26, z], [7.1, 1.78]);
      s.sign('board', [11.65, 2.72, z], [4.23, 2.64], -half, true);
      for (const dz of [-1.84, 1.84]) s.box(steel, [11.65, 1.13, z + dz], [.24, .66, .14]);
      s.shadow(11.65, z, 2.05, 6.4);
    } else {
      s.sign('exit', [15.97, 4.06, z], [5.75, .9]);
      for (const dz of [-2.53, -1.27, 0, 1.27, 2.53]) {
        s.box(steel, [10.51, 1.31, z + dz], [1.49, 1.02, .25]);
        s.box(dark, [10.51, 1.86, z + dz], [1.53, .13, .27]);
        s.lamp(0x60ffb4, [9.74, 1.7, z + dz], [.06, .16, .14]);
        s.shadow(10.51, z + dz, 2.4, .8);
      }
    }
  }
}

// Two travelators flank a level pedestrian lane: continue from the platform
// at Z = -8 toward the terminals without stepping up onto either belt.
function link(s: Station, z: number, glass: THREE.Material, clear: THREE.Material) {
  s.box(0xb8b8b0, [22.8, .635, z], [12.8, .3, 8]);
  for (const x of [19.6, 26]) s.b.add(s.tiles, new THREE.PlaneGeometry(6.4, 8).rotateX(-half), [x, s.deck, z]);
  s.box(steel, [22.1, 4.65, z], [14.2, .36, 8]);
  s.b.plane(glass, [29.2, 2.65, z], [8, 3.7], -half);
  s.sign('exit', [15.07, 3.91, z], [5.51, .86]);
  s.sign('exit', [28.99, 3.77, z], [6.1, .95]);
  for (const side of [-1, 1]) {
    s.b.plane(clear, [22.8, 2.65, z + side * 3.94], [12.8, 3.7], side < 0 ? 0 : Math.PI);
    s.box(steel, [22.8, 1, z + side * 3.94], [12.8, .4, .14]);
    for (const x of [19.6, 22.8, 26, 29.1]) s.box(ivory, [x, 2.65, z + side * 3.94], [.17, 3.7, .15]);
    s.box(dark, [16.07, .857, z + side * 2.5], [12.36, .114, 1.68]);
    for (const dz of [.065, 1.83, 3.6]) s.box(dark, [29.08, 2.05, z + side * dz], [.107, 2.5, .095]);
    s.box(0xe3b545, [29.03, 1.91, z + side * 1.84], [.059, .12, 3.52]);
  }
  for (const dz of [-3.42, -1.58, 1.58, 3.42]) {
    s.box(steel, [16.1, 1.12, z + dz], [12.45, .55, .16]);
    s.pipe(dark, [9.88, 1.78, z + dz], [22.31, 1.78, z + dz], .079);
    s.lamp(0x94f4ff, [16.07, 1.38, z + dz], [12.4, .026, .185]);
    for (let x = 10; x < 23; x += 2) s.box(steel, [x, 1.56, z + dz], [.069, .48, .09]);
  }
  for (let x = 17; x < 29; x += 2) s.lamp(0xeafaff, [x, 4.41, z], [.34, .08, 6.05]);
}

function foil(points: Vec2[], depth: number) {
  const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
}

function airliner(s: Station) {
  const x = 37, y = 2.86, z = 9.4, teal = 0x09708d;
  const body = [[0, -14.3], [.61, -13.93], [1.25, -12.61], [1.58, -10.45], [1.58, 8.48],
    [1.24, 10.34], [.32, 14.19], [0, 14.25]].map(([r, v]) => new THREE.Vector2(r, v));
  s.piece(0xf8f9fc, new THREE.LatheGeometry(body, s.high ? 24 : 12).rotateX(half), [x, y, z]);
  s.piece(teal, foil([[7.44, .79], [12.33, 7.24], [14.59, 7.24], [14.08, 0]], .38).rotateY(-half),
    [x + .19, y, z]);
  s.piece(0xffb33b, foil([[9.4, 2.52], [14.46, 6.89], [14.37, 5.37]], .42).rotateY(-half), [x + .21, y, z]);
  s.box(teal, [x - 1.547, y - .19, z - 1], [.086, .24, 18.99]);
  s.box(0x172737, [x - 1.25, y + .49, z - 12.04], [.18, .46, 1.53], -.29);
  for (let i = 0; i < 24; i++) {
    const v = z - 8.42 + i * .68;
    s.pipe(dark, [x - 1.57, y + .39, v], [x - 1.39, y + .39, v], .144);
  }
  for (const dz of [-9.67, 8.28]) {
    s.box(steel, [x - 1.58, y - .05, z + dz], [.05, 1.87, .94]);
    s.box(ivory, [x - 1.61, y - .05, z + dz], [.026, 1.76, .84]);
  }
  for (const side of [-1, 1]) {
    s.piece(0xabbac2, foil([[0, -3.35], [14.42 * side, 3.71], [14.42 * side, 5.56], [0, 3.63]], .24)
      .rotateX(half), [x, y - .25, z]);
    s.piece(0xcdd9dc, foil([[0, 10], [5.77 * side, 13.1], [5.77 * side, 14.4], [0, 13.4]], .14)
      .rotateX(half), [x, y + .67, z]);
    const engine = x + side * 5.42;
    s.pipe(teal, [engine, 1.46, z - 2.69], [engine, 1.46, z + .91], 1.07);
    s.pipe(ivory, [engine, 1.46, z - 2.82], [engine, 1.46, z - 2.67], 1.045);
    s.pipe(dark, [engine, 1.46, z - 2.87], [engine, 1.46, z - 2.8], .91);
  }
  for (const dz of [-10.4, 1.15, 2.3]) {
    s.pipe(steel, [x, .12, z + dz], [x, 1.61, z + dz], .105);
    s.pipe(dark, [x - .5, .13, z + dz], [x + .5, .13, z + dz], .49);
  }
  for (const dz of [-11.69, -11.34, -10.99]) {
    s.box(0xd9dce2, [x - 1.439, y + .48, z + dz], [.09, .53, .046], -.25);
  }
  for (const dz of [-9.67, 8.28]) {
    s.box(0x26303b, [x - 1.641, y + .39, z + dz], [.035, .26, .19]);
    s.box(0x9a6b4a, [x - 1.644, y, z + dz + .22], [.035, .043, .18]);
  }
  const fan = x - 5.42;
  for (let i = 0; i < 18; i++) {
    const angle = i * Math.PI / 9;
    s.beam(0x435262, [fan, 1.46, z - 2.93],
      [fan + .89 * Math.sin(angle), 1.46 + .89 * Math.cos(angle), z - 2.93], .079, .067);
  }
  s.pipe(0xbfc5c7, [fan, 1.46, z - 3.15], [fan, 1.46, z - 2.86], .216);
  s.shadow(x, z, 13, 37, -.36);
  s.shadow(x, z + 1.9, 34, 9, -.36);
}

function apron(s: Station) {
  const sky = paint('Pista / cielo', s.high, 1024, 256, c => {
    const rand = seed(171);
    wash(c, 0, 0, 1024, 256, ['#629dd1', '#a0ccea', '#f4f4e9']);
    for (let i = 0; i < 110; i++) oval(c, rand() * 1024, 96 + rand() * 119, rand() * 74, rand() * 7, '#ffffff26');
  });
  s.b.plane(new THREE.MeshBasicMaterial({ name: sky.name, map: sky }), [73, 24.6, mid], [220, 55], -half);
  s.box(0x9a9b98, [44.9, -.56, mid], [57.1, .4, 219]);
  const tar = paint('Pista / calcestruzzo', s.high, 1024, 1024, c => {
    const random = seed(919);
    c.fillStyle = '#8c8a86'; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 64; i++) {
      const x = i % 8 * 128, y = Math.floor(i / 8) * 128;
      c.fillStyle = `rgba(226,226,218,${random() * .14})`;
      c.fillRect(x + 1, y + 1, 126, 126);
      c.strokeStyle = '#464341a8'; c.strokeRect(x, y, 128, 128);
    }
    for (let j = 0; j < 2600; j++)
      oval(c, 1024 * random(), 1024 * random(), 1 + 6 * random(), .35 + 1.5 * random(), '#342d2833');
    for (const x of [164, 235, 552, 618]) for (let i = 0; i < 14; i++)
      line(c, [[x + 13 * random(), random() * 391], [x + 12 * random(), 669 + random() * 355]], '#241e1a09', 2 + 12 * random());
  });
  tar.wrapT = THREE.RepeatWrapping;
  tar.repeat.y = 4;
  s.b.add(new THREE.MeshStandardMaterial({ map: tar, roughness: .82 }),
    new THREE.PlaneGeometry(57.1, 219).rotateX(-half), [44.9, -.357, mid]);
  for (const x of [26.93, 46.9]) for (let i = 0; i < 16; i++)
    s.box(0xf6efe0, [x, -.341, -8 + i * 2.4], [.18, .02, 1.41]);
  for (const [x, z] of [[28.5, 1], [26.7, -3.7], [32, 18.7], [31, -6]]) {
    s.box(0x30323a, [x, -.29, z], [.49, .11, .49]);
    s.piece(0xe56123, new THREE.CylinderGeometry(.048, .21, .67, 9), [x, .06, z]);
    s.piece(0xfffcf2, new THREE.CylinderGeometry(.097, .135, .15, 9), [x, .11, z]);
  }
  for (const x of [26, 36.92, 49]) s.box(0xffcc38, [x, -.348, mid], [.23, .02, 160]);
  for (let z = -64; z < 96; z += 16) {
    s.box(0xc1c7c5, [64, 1, z], [6, 3.15, 15.83]);
    s.box(0x506a7a, [60.84, 1.46, z], [.37, .95, 15.88]);
  }
  const x = 53, z = 34;
  s.pipe(ivory, [x, -.4, z], [x, 12.8, z], 1.49);
  s.pipe(steel, [x, 12, z], [x, 13.12, z], 2.94);
  s.piece(0x264e60, new THREE.CylinderGeometry(3.68, 2.84, 2.44, 12), [x, 14.33, z]);
  s.pipe(ivory, [x, 15.49, z], [x, 16.12, z], 3.91);
  s.pipe(dark, [x, 16, z], [x, 19, z], .13);
  s.lamp(0xff391f, [x, 19, z], [.44, .48, .44]);
  airliner(s);
}

function terminal(s: Station, glass: THREE.Material, h: number) {
  const clear = new THREE.MeshBasicMaterial({ name: 'Vetrata', color: 0x85c8dc, transparent: true, opacity: .105, depthWrite: false });
  for (let z = start + 4; z < end; z += 8) {
    const entry = (z + 8) % 32 === 0;
    if (entry) {
      link(s, z, glass, clear);
      s.b.plane(glass, [right, (h + 4.65) / 2, z], [8, h - 4.65], -half);
      s.sign('title', [right - .14, 6.1, z], [6.41, 1.6]);
      s.sign('board', [12.16, 2.82, z - 5.1], [3.82, 2.39]);
      s.box(steel, [12.22, 1.21, z - 5.1], [.35, .88, 3.13]);
    } else {
      s.b.plane(clear, [right, h / 2, z], [8, h], -half);
      s.box(steel, [right, 1.07, z], [.24, .56, 8]);
      s.box(steel, [right, 5.3, z], [.15, .12, 8]);
      if (s.high) for (const dz of [-1.33, 1.33]) s.box(steel, [right, h / 2, z + dz], [.13, h, .093]);
    }
    s.box(ivory, [right, h / 2, z + 4], [.26, h, .23]);
  }
  apron(s);
}

export function railHall(s: Station) {
  const glass = glazing(s), h = canopy(s, glass);
  if (s.air) terminal(s, glass, h);
  else headhouse(s, glass, h);
}
