import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { plaque, point, sides, stem, up, type Yard } from './piazza-stone';
import { centre, focus } from './route';

function shutters() {
  return plaque('Borgo / shutters and fanlights', 1024, 768, c => {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(i % 4 * 256, Math.floor(i / 4) * 384);
      const box = (colour: string, x: number, y: number, w: number, h: number) => {
        c.fillStyle = colour;
        c.fillRect(x, y, w, h);
      };
      const venetian = ['#435144', '#535948', '#674937', '#30514d'][i % 4];
      box('#4e302764', 38, 65, 161, 262);
      box('#e1c69c', 50, 57, 157, 253);
      box('#765741', 59, 69, 139, 234);
      box('#312f2c', 65, 74, 125, 223);
      box('#3b4644', 71, 80, 112, 206);
      for (let pane = 0; pane < 6; pane++) {
        const glass = ['#35393a', '#444945', '#363733', '#51463d', '#687172', '#312f2b'][(pane + i * 7) % 6];
        box(glass, 73 + pane % 2 * 56, 80 + Math.floor(pane / 2) * 70, 52, 66);
      }
      box('#c7af90', 125, 74, 5, 216);
      for (const y of [147, 216]) box('#a98e72', 68, y, 122, 4);
      for (const side of sides) {
        const u = side < 0 ? (i === 5 ? 66 : 7) : (i % 3 ? 192 : 129);
        box('#272825', u - 2, 72, 59, 226);
        box(venetian, u, 69, 56, 224);
        for (let j = 0; j < 23; j++) {
          box('#0d191b92', u + 4, 77 + 9 * j, 47, 3);
          box('#e2e1b642', u + 4, 80 + 9 * j, 47, 2);
        }
      }
      box('#633b2a7a', 21, 309, 185, 25);
      box('#e5d2b0', 32, 295, 192, 14);
      box('#fce9c3', 28, 294, 201, 5);
      box('#6b4d3977', 28, 58, 198, 22);
      box('#f4dcb1', 32, 46, 192, 13);
      if (i % 2) {
        c.fillStyle = '#e1c39b';
        c.beginPath();
        c.moveTo(22, 45);
        c.lineTo(128, 8);
        c.lineTo(236, 45);
        c.fill();
      }
      if (i >= 6) {
        box('#b35c37', 86, 280, 82, 13);
        for (let j = 0; j < 39; j++) {
          c.fillStyle = j % 4 ? '#4c6737' : '#d64740';
          c.beginPath();
          c.arc(89 + (j * 37 % 77), 277 - (j * 19 % 17), 5, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
    }
  });
}

function palazzi({ b, m, s }: Yard) {
  const walls = ['#d6b690', '#c09377', '#deccab', '#d2af85', '#d1b89d'].map(c => s.finish('plaster', c));
  const tile = s.finish('roof'), windows = shutters();
  let serial = 0;
  const house = (x: number, z: number, yaw: number, width: number, floors: number, bays: number) => {
    const p = point([x, 0, z], yaw);
    const unit = width / bays, rise = 3.562 + .256 * Math.sin(serial * 1.56), height = floors * rise + 1;
    const wall = walls[serial % walls.length];
    const box = (material: THREE.Material, u: number, y: number, depth: number, w: number, h: number, d: number) =>
      b.box(material, p(u, y, depth), [w, h, d], 0, yaw);
    box(wall, 0, height / 2, -3.42, width, height, 6.84);
    box(m.sand, 0, 1.919, .031, width, 3.838, .118);
    box(m.white, 0, height + .12, -3.39, width + .57, .263, 7.663);
    const roof = new THREE.BoxGeometry(width + .64, 1.339, 7.562);
    const pos = roof.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) pos.setXYZ(i, pos.getX(i) * .74, pos.getY(i), pos.getZ(i) * .047);
    }
    roof.computeVertexNormals();
    b.add(tile, roof.rotateY(yaw), p(0, height + .871, -3.46));
    for (const sign of sides) {
      box(m.sand, width * .293 * sign, height + 1.27, -2.67, .731, 1.83, .94);
      box(tile, width * .293 * sign, height + 2.172, -2.67, .953, .229, 1.256);
      box(m.limestone, (width * .5 - .284) * sign, height * .491, .073, .523, height * .983, .318);
    }
    for (let j = 0; j < floors; j++) {
      const h = 1.983 + j * rise;
      box(m.pale, 0, h + rise * .5, .096, width, .169, .358);
      for (let i = 0; i < bays; i++) {
        const u = unit * (i - (bays - 1) / 2);
        const index = (serial + i * 3 + j * 5) % 8;
        const pane = new THREE.PlaneGeometry(unit * .942, rise * .988);
        const uv = pane.getAttribute('uv');
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (index % 4 + uv.getX(k)) * .25,
          (1 - Math.floor(index / 4) + uv.getY(k)) * .5);
        b.add(windows, pane.rotateY(yaw), p(u, h, .144));
        if (j === 1 && (i + serial) % 3 === 0) {
          box(m.pale, u, h - 1.171, .534, 2.443, .21, 1.141);
          box(m.iron, u, h - .225, 1.058, 2.375, .083, .086);
          for (let k = -4; k <= 4; k++) {
            const v = u + k * .282;
            stem(b, m.iron, p(v, h - 1.156, 1.058), p(v, h - .226, 1.058), .038, .038, 4);
          }
          for (const sign of sides) box(m.iron, u + sign * 1.128, h - .225, .606, .071, .083, .895);
        }
      }
    }
    serial++;
  };
  for (const side of sides) {
    if (side < 0) {
      house(-83, 13, 0, 52, 5, 13);
      house(-68, 52, Math.PI / 2, 82, 6, 18);
      house(-85, 87, .14, 42, 4, 10);
      house(-108, 80, Math.PI / 2, 57, 4, 15);
    }
    for (let i = 0; i < 6; i++) {
      const a = -.72 + .373 * i, r = 110 + 3.92 * Math.sin(7 * i + side);
      house(side * (focus + r * Math.cos(a)), centre + r * Math.sin(a), -side * (Math.PI / 2 + a),
        41.6, [4, 5, 4, 6, 5, 4][(i + (side > 0 ? 0 : 1)) % 6], 11);
    }
    house(48 * side, 290, Math.PI, 54, 6, 13);
    for (let i = 0; i < 4; i++) house(side * (21.1 + .87 * i), 306 + i * 39, -side * Math.PI / 2,
      40.5, 5 + (i % 2), 11);
    b.box(m.grey, [side * 18.5, .066, 368], [5.62, .144, 159]);
    b.box(m.pale, [side * 15.68, .091, 368], [.31, .181, 159]);
    for (let j = 0; j < 8; j++) {
      const foot: Vec3 = [side * 16.2, .123, 295 + j * 21];
      b.turned(m.pale, foot, up, [[.75, 0], [.75, .62], [.61, .74], [.37, 9.14], [.45, 9.48]], 4);
      b.turned(m.iron, foot, up, [[.48, 9.45], [.48, 9.63], [.29, 9.71], [.38, 9.94]], 6);
      b.turned(m.white, foot, up, [[.35, 9.93], [.46, 10.57], [.21, 10.72], [0, 10.83]], 8);
    }
  }
  const green = s.finish('paint', '#68755a');
  for (let j = -4; j <= 4; j++)
    b.add(green, new THREE.IcosahedronGeometry(1, 2).scale(21, 9 + 2.3 * Math.cos(j * 4), 11), [j * 18, 0, 450 + j * 8]);
}

function planting({ b, s }: Yard) {
  const bark = s.finish('wood', '#714f38');
  const greens = ['#405335', '#53643b', '#66743f', '#314632'].map(c => s.finish('paint', c));
  let state = 1675;
  const rand = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  const tips = plaque('Pini di Roma / leaf clusters', 256, 256, c => {
    for (let k = 0; k < 55; k++) {
      const x = 29 + rand() * 194, y = 18 + rand() * 177 + 23 * Math.cos(x * .047);
      c.beginPath();
      c.moveTo(125, 238);
      c.lineTo(x, y);
      c.strokeStyle = '#30422c';
      c.lineWidth = 3;
      c.stroke();
      for (let j = 0; j < 31; j++) {
        const r = rand() * 29, a = rand() * 2 * Math.PI;
        c.beginPath();
        c.ellipse(x + r * Math.cos(a), y + .66 * r * Math.sin(a), 8, 3, rand() * 2 - 1, 0, Math.PI * 2);
        c.fillStyle = ['#475c33', '#4e6b39', '#6c7e43', '#788649'][j % 4];
        c.fill();
      }
    }
  });
  tips.side = THREE.DoubleSide;
  const pine = (x: number, z: number, h: number) => {
    const base: Vec3 = [x, 0, z], lean = .83 * (rand() - .5);
    const split: Vec3 = [x + lean, h * .489, z + .19];
    stem(b, bark, base, split, .025 * h, .019 * h, 8);
    stem(b, bark, split, [x + lean, h * .836, z + .19], .02 * h, .011 * h, 8);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + lean, spread = k ? h * (.137 + rand() * .119) : 0;
      const p = point(split, a);
      const fork = p(0, .194 * h, spread * .651);
      const crown = p(0, h * (.356 + .097 * rand() + (k ? 0 : .061)), spread);
      stem(b, bark, p(0, rand() * .132 * h), fork, .014 * h, .009 * h);
      stem(b, bark, fork, crown, .01 * h, .004 * h);
      const canopy = new THREE.IcosahedronGeometry(1, 1);
      const v = canopy.getAttribute('position');
      for (let j = 0; j < v.count; j++) {
        const x = v.getX(j), y = v.getY(j), z = v.getZ(j);
        const lump = 1 + .206 * Math.sin(4.31 * x + 7.13 * y + 4.54 * z + a);
        v.setXYZ(j, x * lump, y * lump, z * lump);
      }
      b.add(greens[k % 3], canopy.scale(.187 * h, .102 * h, .164 * h).rotateY(a), crown);
      for (let i = 0; i < 20; i++) {
        const yaw = i * 2.4 + a;
        const upper = i % 2 === 0;
        const spray = new THREE.PlaneGeometry(.225 * h, .153 * h)
          .rotateZ(.53 * Math.sin(3.17 * yaw)).rotateX(upper ? -.37 : 1.95).rotateY(yaw);
        const offset = upper ? .061 : -.064;
        b.add(tips, spray, point(crown, yaw)(0, h * (offset + (rand() - .5) * .048), .136 * h));
      }
    }
  };
  const cypress = (x: number, z: number, h: number) => {
    const at: Vec3 = [x, 0, z];
    stem(b, bark, at, [x, h * .46, z], .19, .081);
    b.turned(greens[3], at, up, [[0, .116 * h], [.811, .154 * h], [1.103, h * .289],
      [.916, h * .562], [.452, h * .895], [0, h]], 9);
    for (let i = 0; i < 42; i++) {
      const t = i / 42;
      const g = new THREE.PlaneGeometry(1.714 - .945 * t, 2.125 - t).rotateX(.22).rotateY(i * 2.4);
      b.add(tips, g, point(at, i * 2.4)(0, h * (.185 + t * .782), 1.09 - .89 * t * t));
    }
  };
  for (const side of sides) {
    pine(side * 12.13, 412, 13.4 + rand() * 3);
    for (let j = 0; j < 14; j++) {
      const a = -.767 + j * .146, r = 101.86 + rand() * 2.376;
      const x = side * (focus + r * Math.cos(a)), z = centre + r * Math.sin(a);
      if (j % 3 === 0) pine(x, z, 16.8 + rand() * 5.1);
      else cypress(x, z, 9.76 + 7.72 * rand());
    }
  }
}

function palace({ b, m, s }: Yard, windows: THREE.Texture) {
  const brick = s.finish('plaster', '#cbb099');
  const front = new THREE.MeshStandardMaterial({ name: 'Palazzo Apostolico / fenestration', map: windows });
  const roof = s.finish('roof', '#8b735f');
  function block(x: number, z: number, width: number, depth: number, h: number, loggia: boolean) {
    const at: Vec3 = [x + width / 2, h / 2, z - depth / 2];
    b.box(brick, at, [width, h, depth]);
    b.box(roof, [at[0], h + .36, at[2]], [width + 2.23, .83, depth + 2.23]);
    for (const [face, span, yaw] of [[0, width, 0], [1, depth, -Math.PI / 2]]) {
      const p = point([face ? x : at[0], 0, face ? at[2] : z], yaw);
      const bays = Math.round(span / (loggia ? 4.55 : 5.61)), spacing = (span - 1.24) / bays;
      for (const band of [h - 22.8, h - 15.7, h - 8.02, h - .64, h])
        b.box(m.pale, p(0, band, .206), [span + 1.04, .346, band === h ? 1.858 : .741], 0, yaw);
      for (let j = 0; j < bays; j++) {
        const u = (j + .5 - bays / 2) * spacing;
        for (let row = 0; row < 4; row++) {
          const y = h - 4.32 - 7.522 * row;
          if (loggia) {
            b.box(m.dusk, p(u, y, .028), [spacing - .63, 6.63, .119], 0, yaw);
            b.box(m.shade, p(u, y - .3, .083), [spacing - 1.11, 5.74, .108], 0, yaw);
            b.box(m.pale, p(u - spacing / 2, y, .232), [.48, 7.46, .486], 0, yaw);
            b.box(m.pale, p(u, y, .221), [.153, 6.36, .117], 0, yaw);
          } else {
            const pane = new THREE.PlaneGeometry(spacing + .012, 7.531);
            const uv = pane.getAttribute('uv');
            for (let k = 0; k < uv.count; k++) uv.setXY(k, ((j * 5 + row) % 3 + .009 + .982 * uv.getX(k)) / 3,
              ((1 - row % 2) + .009 + .982 * uv.getY(k)) / 2);
            b.add(front, pane.rotateY(yaw), p(u, y, .061));
            b.box(m.limestone, p(u, y - 3.162, .242), [spacing * .678, .227, .6], 0, yaw);
          }
        }
      }
    }
  }
  block(65, 83, 44, 70, 37, true);
  block(96, 111, 39, 56, 47.6, false);
  block(58, 19, 34, 20, 32.27, false);
  const outer = s.finish('stone', '#b9947c');
  b.box(outer, [130, 6.1, 171], [2.8, 12.2, 118]);
  for (let i = 0; i < 30; i++) {
    b.box(outer, [130, 12.77, 114 + i * 3.88], [2.8, 1.14, 2.02]);
    b.box(m.limestone, [129.46, 11.2, 114 + i * 3.88], [2.29, .33, 3.91]);
  }
}

export function rome(w: Yard, windows: THREE.Texture) {
  palazzi(w);
  palace(w, windows);
  planting(w);
}
