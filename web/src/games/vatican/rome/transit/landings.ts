import * as THREE from 'three';
import type { Studio } from '../../art';
import { plaque, point, sides, stem, up, workshop } from '../../piazza-stone';
import type { Footpaths } from '../../visitors';
import { deck, platforms, underground, type Platform } from './layout';
import type { Network, Stop } from './schedule';

function boards(s: Studio, stop: Stop, bus: boolean) {
  const { b, m } = workshop(s), turn = -stop.yaw;
  const p = point(stop.at, turn);
  const red = s.finish('paint', '#a51e23'), yellow = s.finish('paint', '#e9ac31');
  if (bus) {
    const label = plaque(`Fermata / ${stop.name}`, 512, 640, g => {
      g.fillStyle = '#f3b632'; g.fillRect(0, 0, 512, 640);
      g.fillStyle = '#421e26'; g.fillRect(8, 8, 496, 122);
      g.textAlign = 'center'; g.fillStyle = '#fff3cb'; g.font = 'bold 39px sans-serif';
      g.fillText('ROMA   /   FERMATA', 256, 60);
      g.font = 'bold 33px sans-serif'; g.fillText(stop.name.toUpperCase(), 256, 106, 466);
      g.fillStyle = '#231e1c'; g.font = 'bold 170px sans-serif'; g.fillText('40', 256, 290);
      g.font = 'bold 41px sans-serif'; g.fillText('TERMINI', 256, 347);
      g.fillRect(24, 377, 464, 4);
      g.font = 'bold 26px sans-serif';
      for (const [i, text] of ['Argentina', 'Sassia / S. Spirito', 'Venezia', 'Termini   M   FS'].entries()) {
        g.fillRect(44, 407 + i * 53, 17, 17);
        if (i < 3) g.fillRect(50, 423 + i * 53, 5, 39);
        g.fillText(text, 270, 425 + i * 53);
      }
    });
    const u = 1.62, z = stop.id === 'termini-bus' ? .51 : -1.41;
    b.cylinder(m.iron, p(u, .12, z), .166, .46, up, 12);
    b.cylinder(yellow, p(u, 1.46, z), .055, 2.92, up, 10);
    b.box(m.iron, p(u, 2.28, z), [.82, 1.02, .109], .027, turn);
    for (const side of sides) b.plane(label, p(u, 2.28, z + .057 * side), [.788, .982], turn + (side < 0 ? Math.PI : 0));
    s.solid(`Fermata / ${stop.id}`, p(u, 1.37, z), [.22, 2.85, .22], turn);
    b.box(m.pale, p(u, 1.13, z), [.324, .55, .091], .014, turn);
    for (let j = 0; j < 10; j++)
      b.box(m.iron, p(u, 1.33 - .04 * j, z + .048), [.27, .012, .006], 0, turn);
  } else {
    const title = plaque(`Metro / ${stop.name}`, 1024, 256, g => {
      g.fillStyle = '#a92329'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#154d7f'; g.fillRect(256, 0, 768, 256);
      g.textAlign = 'center'; g.fillStyle = '#faf9f3';
      g.font = 'bold 217px sans-serif'; g.fillText('M', 128, 207);
      g.font = 'bold 99px sans-serif'; g.fillText(stop.id === 'metro-entrance' ? 'Colosseo' : 'Cavour', 640, 123);
      g.font = 'bold 51px sans-serif'; g.fillText('B    /    TERMINI', 640, 211);
    });
    for (const side of sides) {
      const x = side * 2.16;
      b.box(m.iron, p(x, 1.49, -3.84), [.16, 3.21, .16]);
      b.box(m.pale, p(x, .412, -4.83), [.357, 1.28, 3.35]);
      b.box(red, p(x, 1.16, -4.83), [.17, .16, 3.35]);
      b.box(m.iron, p(x, 1.92, -5.15), [.24, 1.87, 2.67]);
      stem(b, m.bronze, p(side * 1.87, 1.1, -3.33), p(side * 1.87, 1.64, -6.37), .045);
      for (const d of [-3.41, -5.66]) b.cylinder(m.bronze, p(side * 1.87, .58 + (d < -5 ? .37 : 0), d), .031, 1.07, up, 8);
      s.solid(`${stop.id} / rail ${side}`, p(x, 1.15, -4.83), [.36, 3, 3.35]);
    }
    b.box(m.iron, p(0, 2.93, -3.84), [4.57, 1.17, .26]);
    for (const side of sides) b.plane(title, p(0, 2.93, -3.84 + side * .135), [4.51, 1.12], side < 0 ? Math.PI : 0);
    b.box(m.iron, p(0, 1.37, -6.38), [4.37, 3.26, .31]);
    b.box(m.iron, p(0, 3.13, -5.31), [4.56, .228, 2.53]);
    const light = s.finish('glass', '#ffeec4');
    for (const d of [-4.31, -5.32]) b.box(light, p(0, 2.997, d), [3.56, .062, .13]);
    for (const x of [-1.42, -.5, .5, 1.42]) {
      b.box(m.bronze, p(x, 1.63, -6.154), [.907, 2.19, .096]);
      b.box(m.shade, p(x, 1.76, -6.09), [.795, 1.85, .043]);
      b.box(red, p(x, 1.67, -6.061), [.791, .123, .03]);
      b.box(light, p(x, 2.71, -6.087), [.56, .052, .039]);
    }
    for (let j = 0; j < 9; j++) b.box(m.recess, p(0, .054 + .08 * j, -3.75 - .3 * j), [4, .13, .34]);
    s.solid(`${stop.id} / ingress`, p(0, 1.15, -4.98), [4.32, 3.1, 3.05]);
  }
  b.finish(s.root, `Roma / ${stop.name}`);
}

function termini(s: Studio) {
  const { b, m } = workshop(s);
  // Street front facing Piazza dei Cinquecento, along the mapped station wall.
  const turn = 2.47536, p = point([-131.4, 35.73, 3825.4], turn);
  const pane = plaque('Termini / galleria', 768, 512, g => {
    const wash = g.createLinearGradient(0, 0, 0, 512);
    wash.addColorStop(0, '#8a9da5'); wash.addColorStop(.48, '#645f52'); wash.addColorStop(1, '#1b2529');
    g.fillStyle = wash; g.fillRect(0, 0, 768, 512);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = i % 3 ? '#23262755' : '#e3d8bc33'; g.fillRect(i * 46, 0, 42, 512);
      for (let j = 0; j < 5; j++) {
        g.fillStyle = '#f6d299'; g.fillRect(i * 46 + 4, 96 * j + 44, 34, 5);
        g.fillStyle = '#312d2a'; g.fillRect(i * 46, 96 * j, 46, 8);
      }
    }
  });
  const name = plaque('Roma Termini', 1024, 128, g => {
    g.fillStyle = '#163249'; g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = 'bold 89px sans-serif';
    g.fillText('R O M A    T E R M I N I', 512, 98, 930);
  });
  const light = s.finish('glass', '#ffefcb');
  b.box(m.sand, p(0, 9.15, 1.68), [126, 20.12, 2.88], 0, turn);
  s.solid('Termini / galleria', p(0, 9.15, 1.68), [126, 20.12, 2.88], turn);
  for (let i = -10; i <= 10; i++) {
    const x = 5.92 * i;
    b.plane(pane, p(x, 7.23, 3.185), [5.85, 15.5], turn);
    for (let j = -2; j <= 2; j++)
      b.box(m.iron, p(x + 1.177 * j, 7.22, 3.259), [.115, 15.4, .16], 0, turn);
    b.box(m.pale, p(x + 2.95, 7.31, 3.34), [.31, 15.68, .46], 0, turn);
    b.box(m.iron, p(x, 2.51, 3.48), [5.78, .19, .33], 0, turn);
    b.box(light, p(x, 2.97, 3.52), [4.19, .112, .22], 0, turn);
    const rise = 9.6 + .034 * x + 2.1 * Math.cos(x / 18);
    const slab = new THREE.BoxGeometry(6.05, .64, 15.53).rotateZ(.034 - .117 * Math.sin(x / 18)).rotateY(turn);
    b.add(m.white, slab, p(x, rise, 10.36));
    for (let j = -2; j <= 2; j++)
      b.box(m.limestone, p(x + 1.1 * j, rise - .49, 10.36), [.174, .57, 15.1], 0, turn);
    if (i % 2) {
      b.box(m.grey, p(x, rise * .5 - .4, 13.1), [.46, rise + .8, .58], 0, turn);
      s.solid(`Termini / pier ${i}`, p(x, rise * .5 - .4, 13.1), [.46, rise + .8, .58], turn);
    }
  }
  for (let j = 0; j < 5; j++)
    b.box(m.pale, p(0, 15.14 + j * .97, 3.52), [126.7, .49, 1.16], 0, turn);
  for (const x of [-42, 0, 42]) {
    b.box(m.iron, p(x, 4.54, 3.87), [12.39, 1.84, .318], 0, turn);
    b.plane(name, p(x, 4.54, 4.033), [12.14, 1.51], turn);
  }
  b.box(m.iron, p(0, 13.62, 18.12), [27.72, 3.62, .31], 0, turn);
  b.plane(name, p(0, 13.62, 18.28), [27.6, 3.45], turn);
  for (const row of [22, 34]) {
    const x = row === 22 ? 11 : -14;
    for (let i = -2; i <= 2; i++) {
      const d = row + 6.25 * i;
      b.box(m.iron, p(x, 3.53, d), [4.9, .178, 6.36], 0, turn);
      b.box(m.pale, p(x, 3.77, d), [5.39, .217, 6.3], 0, turn);
      b.box(light, p(x, 3.38, d), [3.74, .079, .22], 0, turn);
      b.box(m.iron, p(x, 1.55, d), [.29, 3.8, .27], 0, turn);
      s.solid(`Termini / shelter ${row}/${i}`, p(x, 1.55, d), [.29, 3.8, .27], turn);
    }
  }
  b.finish(s.root, 'Roma / Stazione Termini');
}

function landing(s: Studio, id: Platform) {
  const [x, y, z] = platforms[id], base = y + deck(id);
  let serial = 0;
  const box = (u: number, v: number, w: number, d: number, bottom = 0, h = 3.3, step = false) =>
    s.solid(`FS / ${id} / ${++serial}`, [x + u, base + bottom + h / 2, z + v], [w, h, d], 0, step);
  box(5, 0, 7, 36, -.54, .54);
  box(1.49, 0, .15, 36);
  for (const side of sides) box(5, 17.84 * side, 7.2, .18);
  // The lifts and transfer actions serve the same side of the tracks as the
  // public platform. Keep people away from the benches and the track bed.
  if (underground(x)) {
    box(7, 5.98, .22, 24);
    box(7, -14.05, .22, 7.9);
    box(8.83, -8, 5.18, 4.5, -.36, .36);
    for (const side of sides) box(11.99, -8 + side * 2.22, 10.21, .27, 0, 6);
    for (let i = 0; i < 16; i++)
      box(9.35 + (i + .5) * .32, -8, .32, 4.42, 0, (i + 1) * .16, true);
    box(15.91, -8, 2.91, 4.42, 0, 2.56, true);
    box(17.23, -8, .22, 4.51, 0, 6);
    box(11.94, -8, 5.54, .12, 0, 3.55);
  } else {
    box(11.98, 0, 8.9, 36, -.39, .39);
    for (const side of sides) box(12, side * 17.84, 9, .18);
    for (const v of [-12, -4, 4, 12]) box(7.88, v, .77, .77);
    for (const v of [-14.8, id === 'fiumicino' ? 6.65 : 1.2, 17.2]) box(7.48, v, .97, 3.51);
    box(7.66, 10.97, .72, .95);
    if (id === 'termini') {
      box(16.06, 0, .38, 36);
      for (const v of [-16, 0, 16]) box(11.65, v, .32, 4.3);
      for (const v of [-8, 8]) for (let i = -2; i <= 2; i++) box(10.51, v + 1.27 * i, 1.55, .27);
      for (const v of [-12, -4, 4, 12]) box(13.61, v, .58, .55);
    } else {
      box(16.36, 7, .36, 22);
      box(16.36, -15, .36, 6);
      box(22.8, -8, 12.8, 8, -.3, .3);
      box(29, -8, .19, 8);
      for (const v of [-11.42, -9.58, -6.42, -4.58]) box(16.1, v, 12.45, .17);
      for (const v of [-10.5, -5.5]) box(16.07, v, 12.36, 1.68, 0, .114, true);
      for (const v of [-11.94, -4.06]) box(22.8, v, 12.8, .18);
      box(12.16, -13.1, .37, 3.84);
      box(9.42, 4.96, 1, 1.45);
    }
  }
}

export function buildLandings(s: Studio, network: Network) {
  for (const stop of network.stops) if (!stop.platform && stop.id !== 'termini-entrance')
    boards(s, stop, !stop.id.endsWith('-entrance'));
  termini(s);
  for (const id of Object.keys(platforms) as Platform[]) landing(s, id);
}

export function commuters(people: Footpaths, network: Network) {
  const boarding: number[] = [];
  const forecourt = point([-131.4, 35.73, 3825.4], 2.47536);
  for (const [x, z, run] of [[-56, 9, 105], [-39, 17, 76], [-32, 54, 69], [-22, 95, 50]]) {
    const [a, , b] = forecourt(x, 0, z), [c, , d] = forecourt(x + run, 0, z);
    people.walk([a, b], [c, d], 14, 1.55);
  }
  for (const [i, stop] of network.stops.entries()) {
    if (stop.platform || stop.id.endsWith('-entrance')) continue;
    const p = point(stop.at, -stop.yaw);
    for (let j = 0; j < 2 + i % 3; j++) {
      const [x, , z] = p(j === 0 ? 2.5 : -1.07 * j, 0, .63 * Math.sin(i + j));
      const waiting = people.watch([x, z], stop.yaw + .36 * j);
      if (stop.id === 'bus' && waiting?.likeness !== undefined) boarding.push(waiting.likeness);
    }
  }
  // People arriving in the Piazza dei Cinquecento disperse between the
  // stands. Leave the length of the turning bus free beside the stop.
  people.walk([-61, 3671], [-108, 3730], 9, 1.24);
  people.walk([-83, 3669], [-109, 3703], 6, .91);
  people.walk([-56, 3698], [-91, 3720], 5, .64);
  people.walk([-109, 3740], [-27, 3731], 9, 1.37);
  for (const [x, z] of [[-58.6, 3678.1], [-77.1, 3690.3], [-97, 3682], [-88.3, 3713.56]]) {
    people.watch([x, z], -.65, undefined, 'chat');
    people.watch([x - .68, z - .89], 2.28);
  }
  return boarding;
}
