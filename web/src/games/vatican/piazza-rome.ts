import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { arms, plaque, point, sides, stem, up, type Yard } from './piazza-stone';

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
  const walls = ['#d7ab77', '#ca9376', '#d9bc91', '#c89a61', '#d5b289'].map(c => s.finish('plaster', c));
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
    house(side * 46.77, 8.316, 0, 33.69, side > 0 ? 5 : 4, 10);
    for (let i = 0; i < 7; i++) {
      const a = -.82 + .347 * i, r = 52.84 + .431 * Math.sin(7 * i + side);
      house(side * (arms.focus + r * Math.cos(a)), arms.z + r * Math.sin(a), -side * (Math.PI / 2 + a),
        19.11, [3, 4, 3, 3, 4, 2, 4][(i + (side > 0 ? 0 : 1)) % 7], 6);
    }
    house(13.22 * side, 109.915, Math.PI, 13.57, side > 0 ? 4 : 3, 4);
    house(6.693 * side, 126.07, -side * Math.PI / 2, 25.355, side > 0 ? 3 : 4, 8);
  }
  house(0, 142.11, Math.PI, 22.616, 3, 7);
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
    pine(side * 14.286, 101.64, 11.4 + rand() * 3);
    pine(side * 33.18, 11.683, 12.607);
    for (let j = 0; j < 16; j++) {
      const a = -.852 + j * .146, r = 47.37 + rand() * 2.376;
      const x = side * (arms.focus + r * Math.cos(a)), z = arms.z + r * Math.sin(a);
      if (j % 3 === 0) pine(x, z, 10.97 + rand() * 4.6);
      else cypress(x, z, 8.15 + 6.45 * rand());
    }
  }
}

function terraces({ b, m, s }: Yard) {
  const linen = s.finish('cloth', '#f4deac');
  const wine = s.finish('cloth', '#a34132');
  const ochre = s.finish('cloth', '#cf8543');
  for (const cloth of [linen, wine, ochre]) cloth.side = THREE.DoubleSide;
  const cane = s.finish('wood', '#855739');
  for (const side of sides) for (const [u, z] of [[9.616, 95.06], [14.268, 94.3]]) {
    const x = side * u, id = `Terrazza ${x}`, pos: Vec3 = [x, 0, z];
    b.cylinder(cane, [x, 1.637, z], .052, 3.274, up, 8);
    b.add(m.bronze, new THREE.IcosahedronGeometry(.094), [x, 3.246, z]);
    for (let j = 0; j < 12; j++) {
      const a = Math.PI * j / 6;
      const gore = new THREE.LatheGeometry([
        new THREE.Vector2(1.874, 2.559), new THREE.Vector2(1.874, 2.716),
        new THREE.Vector2(1.116, 3.004), new THREE.Vector2(.052, 3.247),
      ], 2, a, Math.PI / 6);
      gore.getAttribute('position').setY(4, 2.472);
      b.add(j % 2 ? linen : u < 10 ? wine : ochre, gore, pos);
      stem(b, cane, [x, 2.533, z], point(pos, a)(0, 2.843, 1.516), .019, .015, 4);
    }
    b.turned(m.iron, pos, up, [[.389, .02], [.382, .069], [.099, .133], [.092, .698], [.367, .753]], 10);
    b.cylinder(m.pale, [x, .8, z], .605, .085, up, 22);
    s.solid(`${id} pole`, [x, 1.603, z], [1.175, 3.206, 1.175]);
    for (let j = 0; j < 3; j++) {
      const yaw = 2 * Math.PI * j / 3 + side * .367, q = point(pos, yaw);
      const chair = point(q(0, 0, 1.058), yaw);
      b.cylinder(cane, chair(0, .466), .243, .062, up, 10);
      for (const sign of sides) {
        stem(b, cane, chair(sign * .227, 0, -.183), chair(sign * .162, .466, -.126), .027);
        stem(b, cane, chair(sign * .188, 0, .191), chair(sign * .188, .92, .202), .024);
      }
      b.box(cane, chair(0, .876, .2), [.441, .152, .065], 0, yaw);
      s.solid(`${id} chair ${j}`, chair(0, .48), [.496, .96, .498], yaw);
      b.turned(m.white, q(0, .847, .401), up, [[.069, 0], [.071, .01], [.041, .019], [.05, .096],
        [.042, .097]], 8);
    }
  }
}

export function rome(w: Yard) {
  palazzi(w);
  planting(w);
  terraces(w);
}
