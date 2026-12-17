import * as THREE from 'three';
import type { Vec2 } from '../../../../scene';
import { half, sheet, turn } from '../../basilica-masonry';
import { dark, steel, type Station } from './station-kit';

const x = 37, y = 2.86, z = 9.4, teal = 0x1a6378;

function fuselage(s: Station) {
  // Longitudinal station, half beam, centre above datum and vertical radius.
  // The radome is below the window line, while the tail cone rises above it.
  const sections = [
    [-14.3, 0, -.28, 0], [-14.21, .26, -.28, .24], [-13.98, .5, -.27, .44],
    [-13.56, .79, -.23, .63], [-12.96, 1.1, -.16, .8], [-12.52, 1.24, -.06, 1.05],
    [-12.05, 1.37, 0, 1.31], [-11.6, 1.5, .01, 1.46], [-10.45, 1.58, 0, 1.58],
    [7.95, 1.58, 0, 1.58], [9.23, 1.51, .046, 1.49], [10.7, 1.21, .219, 1.19],
    [12.41, .74, .492, .705], [13.85, .23, .69, .214], [14.25, 0, .741, 0],
  ];
  const body = sheet(sections.length - 1, s.high ? 32 : 16, (u, v) => {
    const [at, r, center, h] = sections[Math.round(u * (sections.length - 1))];
    return [-r * Math.sin(turn * v), center - h * Math.cos(turn * v), at];
  });
  const { position, uv } = body.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, (position.getZ(i) + 14.3) / 28.55, .5 + position.getY(i) / 3.2);
  s.piece(0xffffff, body, [x, y, z], 'fuselage');
  for (const side of [-1, 1]) {
    const fin = sheet(6, 5, (u, v) => {
      const leading = 7.44 + 4.89 * v + 1.16 * (1 - v) * Math.min(1, 5 * v);
      return [side * .19 * Math.sin(u * Math.PI) * (1 - .72 * v),
        .6 + v * 6.64, leading + (14.08 + .51 * v - leading) * u];
    });
    s.piece(0xffffff, fin, [x, y, z], 'fin');
  }
  s.box(0xe3e7e7, [x, y + 7.217, z + 13.47], [.087, .046, 2.17]);
}

function wing(s: Station, side: number, tail: boolean) {
  const span = tail ? 5.77 : 14.42;
  const profile = [[0, 0], [.064, .041], [.29, .069], [.63, .041], [1, 0], [.61, -.014], [.116, -.021], [0, 0]];
  const foil = sheet(tail ? 2 : 6, profile.length - 1, (u, v) => {
    const [along, rise] = profile[Math.round(v * (profile.length - 1))];
    const leading = tail ? 10 + 3.1 * u : -3.35 + 7.06 * u;
    const chord = (tail ? 13.4 + u : 3.63 + 1.93 * u) - leading;
    const height = tail ? .66 + .77 * u : -.57 + 1.18 * u;
    return [side * span * u, height + rise * chord, leading + along * chord];
  });
  s.piece(tail ? 0xcbd3d5 : 0xb0bcc0, foil, [x, y, z]);
  if (!tail) {
    s.piece(teal, sheet(2, 1, (u, v) => [
      side * (14.13 + .29 * v), .59 + 1.18 * v, 3.64 + v * 1.23 + u * (1.87 - 1.19 * v),
    ]), [x, y, z]);
    if (s.high) for (const u of [.43, .63, .79]) {
      const at = x + side * span * u, h = y - .57 + u * 1.18, end = z + 3.63 + 1.93 * u;
      s.beam(steel, [at, h - .12, end - 2.4], [at, h - .09, end + .19], .14, .17);
    }
  }
}

function engine(s: Station, side: number) {
  const center = x + side * 5.42, h = 1.46, segments = s.high ? 28 : 12;
  const lathe = (color: number, profile: Vec2[]) => {
    const shell = new THREE.LatheGeometry(profile.map(([r, t]) => new THREE.Vector2(r, t)), segments);
    s.piece(color, shell.rotateX(half), [center, h, z]);
  };
  s.beam(0xa7afb4, [center, 2.36, z - 1.96], [center, 2.84, z + .48], .42, .46);
  // A rolled inlet surrounds a recessed fan. Keep the back of the casing
  // tapered around a smaller, dark exhaust rather than a capped cylinder.
  lathe(0xd5dce0, [[.82, -2.48], [.839, -2.79], [.89, -2.933], [.956, -2.95], [1.012, -2.86], [1.04, -2.71]]);
  lathe(teal, [[1.04, -2.71], [1.07, -2.42], [1.057, -1.36], [1.02, -.93], [.931, -.28], [.839, .175]]);
  lathe(0x596269, [[.839, .175], [.753, .421], [.55, .421], [.412, .67], [.163, .91], [0, .91]]);
  s.piece(0x121b22, new THREE.CircleGeometry(.835, segments), [center, h, z - 2.523]);
  if (s.high && side < 0) {
    lathe(0x283e49, [[1.061, -1.378], [1.06, -1.346]]);
    lathe(0xcbd1d0, [[.893, -.071], [.889, -.046]]);
    for (let i = 0; i < 20; i++) {
      const blade = sheet(1, 3, (u, v) => {
        const a = turn * (i + .83 * u) / 20 + v * v * .51, r = .159 + .661 * v;
        return [Math.cos(a) * r, Math.sin(a) * r, -.072 * u];
      });
      s.piece(i % 2 ? 0x57646f : 0x424f59, blade, [center, h, z - 2.53]);
    }
  }
  lathe(0x394451, [[0, -3.095], [.101, -3.01], [.191, -2.729], [.206, -2.54]]);
  s.shadow(center, z - .8, 3.18, 5.8, -.36);
}

function wheels(s: Station, center: number, at: number, radius: number) {
  const h = radius - .36, mount = center === x ? 1.67 : 2.55;
  s.pipe(steel, [center, h, at], [center, mount, at], .09);
  s.pipe(0xc8cdcd, [center, h + .17, at], [center, h + .48, at], .115);
  s.pipe(steel, [center, h + .28, at], [center, mount, at + .73], .049);
  for (const side of [-1, 1]) {
    const u = center + side * .2;
    s.pipe(0x262728, [u - .104, h, at], [u + .104, h, at], radius);
    s.pipe(steel, [u - .11, h, at], [u + .11, h, at], radius * .55);
    if (s.high) s.pipe(dark, [u - .125, h, at], [u + .125, h, at], radius * .21);
  }
  s.shadow(center, at, 1.69, 1.49, -.36);
}

export function airliner(s: Station) {
  fuselage(s);
  for (const side of [-1, 1]) {
    wing(s, side, false);
    wing(s, side, true);
    engine(s, side);
    wheels(s, x + side * 1.72, z + 1.84, .49);
  }
  wheels(s, x, z - 10.4, .386);
  s.shadow(x, z, 13, 37, -.36);
  s.shadow(x, z + 1.9, 34, 9, -.36);
}
