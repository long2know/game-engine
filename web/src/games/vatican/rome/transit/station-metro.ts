import type { Vec3 } from '../../../../scene';
import { half, sheet } from '../../basilica-masonry';
import { dark, end, ivory, length, mid, start, steel, wall, type Station } from './station-kit';

const left = -2.75, enamel = 0x214d78;

function stairs(s: Station, z: number, height: number) {
  const y = s.deck, stone = 0xb9ae99, count = 16, run = .32, rise = .16;
  const foot = 9.35, top = foot + run * count, landing = y + rise * count;
  for (const side of [-1, 1]) {
    s.b.plane(s.tiles, [wall, y + height / 2, z + side * 3.15], [1.7, height], -half);
    s.box(stone, [12.9, y + 3, z + side * 2.4], [9, 6, .2]);
    s.box(enamel, [12.9, y + 2.9, z + side * 2.28], [9, .14, .05]);
    s.box(steel, [wall - .05, y + 1.53, z + side * 2.31], [.27, 3.06, .16]);
  }
  s.box(ivory, [wall + .1, y + (height + 3) / 2, z], [.32, height - 3, 4.7]);
  s.sign('exit', [8.16, y + 2.88, z], [4.85, .76]);
  s.box(stone, [(wall + foot) / 2, y - .08, z], [foot - wall, .16, 4.6]);
  for (let i = 0; i < count; i++) {
    const x = foot + i * run, h = (i + 1) * rise;
    s.box(i % 2 ? stone : 0xada38f, [x + run / 2, y + h / 2, z], [run, h, 4.6]);
    if (s.high || i === 0 || i === count - 1) s.box(dark, [x + .044, y + h, z], [.046, .006, 4.58]);
  }
  for (const dz of [-2.1, 0, 2.1]) {
    s.pipe(steel, [foot - .22, y + .96, z + dz], [top, landing + 1.07, z + dz], .045);
    for (let i = 0; i <= count; i += 4) {
      const x = foot + i * run, h = y + i * rise;
      s.pipe(steel, [x, h, z + dz], [x, h + 1.07, z + dz], .032);
      if (s.high) s.box(dark, [x, h + .016, z + dz], [.132, .032, .108]);
    }
  }
  s.box(stone, [(top + 17.4) / 2, landing - .08, z], [17.4 - top, .16, 4.6]);
  s.box(0xe8dfc5, [17.4, landing + 1.6, z], [.15, 3.2, 4.6]);
  s.box(dark, [12.9, y + 5.66, z], [9, .18, 4.6]);
  s.sign('title', [17.24, landing + 1.74, z], [3.2, .8]);
  for (const x of [10, 13, 16]) s.lamp(0xfff3cb, [x, y + 5.53, z], [.27, .13, 3.4]);
}

function pier(s: Station, z: number, h: number) {
  const y = s.deck, { accent } = s.stop;
  s.shadow(7.98, z, 1.53, 1.4);
  if (s.id === 'cavour') {
    s.pipe(accent, [7.93, y, z], [7.93, y + h, z], .257);
    s.pipe(steel, [7.93, y, z], [7.93, y + .39, z], .3);
    s.pipe(ivory, [7.93, y + h - .31, z], [7.93, y + h, z], .34);
  } else {
    const color = s.id === 'colosseo' ? 0xd6bc94 : 0xafb6b8;
    s.box(color, [7.95, y + h / 2, z], [.63, h, .55]);
    s.box(accent, [7.62, y + h / 2, z], [.04, h, .21]);
    s.box(dark, [7.95, y + .155, z], [.7, .31, .64]);
    s.box(color, [7.95, y + h - .21, z], [.83, .42, .75]);
    if (s.high) for (const dy of [.34, h - .45]) s.box(steel, [7.95, y + dy, z], [.77, .056, .67]);
  }
  s.sign('marker', [7.53, y + 2.04, z], [.45, .45]);
}

function vault(s: Station, h: number) {
  const flat = s.id === 'termini-metro', round = s.id === 'cavour';
  const segments = flat ? 1 : s.high ? 24 : 12, crown = round ? 2.08 : 1.64;
  const arc = (u: number, z: number, offset = 0): Vec3 => {
    const angle = Math.PI * (u - .5);
    const x = flat ? left + (wall - left) * u : (wall + left) / 2 + (wall - left) / 2 * Math.sin(angle);
    return [x, s.deck + h + (flat ? 0 : crown * Math.cos(angle)) - offset, z];
  };
  if (round) {
    s.b.add(s.tiles, sheet(segments, 1, (u, v) => arc(u, start + length * v), [2, 24]));
  } else for (let z = start; z < end; z += 8) {
    s.piece(flat ? 0x7c8182 : 0xb2a492, sheet(segments, 1, (u, v) => arc(u, z + v * 8)), [0, 0, 0], 'soffit');
  }
  for (let z = start; z <= end; z += round && s.high ? 4 : 8) {
    for (let i = 0; i < segments; i++) {
      s.beam(flat ? steel : round ? 0x537773 : 0xc3aa86,
        arc(i / segments, z, .085), arc((i + 1) / segments, z, .085), flat ? .44 : .22, .35);
    }
    if ((z - start) % 8 === 0) pier(s, z, h);
  }
  if (flat) for (let i = 0; i < 8; i++) s.box(steel, [-2 + i * 1.4, s.deck + h - .075, mid], [.09, .18, length]);
  const ceiling = (x: number) => s.deck + h + (flat ? 0 :
    crown * Math.sqrt(1 - ((2 * x - left - wall) / (wall - left)) ** 2));
  for (const x of [2.54, 5.91]) {
    s.box(dark, [x, 4.64, mid], [.44, .19, length]);
    if (s.high) for (const side of [-1, 1]) s.box(steel, [x + .184 * side, 4.53, mid], [.046, .104, length]);
    for (let z = start + 4; z < end; z += 8) {
      const top = ceiling(x);
      s.box(steel, [x, (4.64 + top) / 2, z], [.065, top - 4.64, .09]);
      if (s.high) s.box(steel, [x, 4.684, z], [.45, .126, .133]);
      for (const dz of [-2, 2]) {
        s.lamp(round ? 0xe5feff : 0xfff0d5, [x, 4.51, z + dz], [.31, .087, 3.69]);
        if (s.high) s.box(steel, [x, 4.48, z + dz], [.015, .036, 3.71]);
      }
    }
  }
  for (const x of [-1.97, -1.74, 1.96]) {
    s.pipe(dark, [x, 4.97, start], [x, 4.97, end], .075);
    if (s.high) for (let z = start + 4; z < end; z += 8) {
      const top = ceiling(x);
      s.box(steel, [x, (4.97 + top) / 2, z], [.041, top - 4.97, .044]);
      s.box(steel, [x, 4.97, z], [.174, .172, .058]);
    }
  }
}

export function underground(s: Station) {
  const h = s.id === 'termini-metro' ? 4.98 : 3.65, y = s.deck;
  vault(s, h);
  s.box(0x453f3a, [left, .21, mid], [.24, 1.68, length]);
  for (const dy of [-.41, -.14, .15]) s.pipe(dark, [left + .19, y + dy, start], [left + .19, y + dy, end], .073);
  for (let z = start + 4; z < end; z += 8) {
    const name = z % 16 === 0;
    s.b.plane(s.tiles, [left, y + h / 2, z], [8, h], half);
    s.box(enamel, [left + .04, y + 1.76, z], [.08, .74, 8]);
    if (s.high) s.box(steel, [left + .058, y + 1.391, z], [.055, .024, 7.98]);
    if (name) s.sign('name', [left + .15, y + 1.76, z], [5.28, .825], half);
    else {
      s.sign('poster', [left + .15, y + 1.7, z + 2.05], [2.32, 2.18], half);
      s.sign('route', [left + .15, y + 1.76, z - 1.58], [4.05, .89], half);
    }
    if ((z + 8) % 32 === 0) {
      stairs(s, z, h);
      continue;
    }
    s.b.plane(s.tiles, [wall, y + h / 2, z], [8, h], -half);
    s.box(dark, [wall - .055, y + .11, z], [.11, .22, 8]);
    s.box(enamel, [wall - .04, y + 2.22, z], [.08, .76, 8]);
    if (s.high) {
      s.box(steel, [wall - .067, y + .225, z], [.083, .024, 7.98]);
      for (const dy of [1.841, 2.599]) s.box(steel, [wall - .062, y + dy, z], [.052, .023, 7.98]);
    }
    if (name) {
      s.sign('name', [8.24, y + 2.22, z], [5.76, .9]);
      s.sign('route', [8.28, y + 1.28, z - 1.49], [3.14, .69]);
    } else {
      s.sign('poster', [8.24, y + 1.77, z - 1.93], [2.47, 2.31]);
      s.sign('board', [8.24, y + 1.99, z + 1.08], [2.92, 1.83]);
    }
    for (const dz of [-2.17, 2.17]) {
      s.box(steel, [8.14, y + 3.2, z + dz], [.54, .14, 1.94]);
      s.lamp(0xfff5d7, [8.13, y + 3.11, z + dz], [.49, .06, 1.84]);
    }
  }
}
