import * as THREE from 'three';
import type { Vec3 } from '../../scene';
import { inset } from './basilica-masonry';
import { transfers } from './borgo-walls';
import { arms, plaque, point, sides, stem, up, type Yard } from './piazza-stone';
import { centre, focus, northWalk, squareScale, street } from './route';

export function shutters() {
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
      if (side > 0 && (i === 3 || i === 4)) continue;
      const a = -.72 + .373 * i, r = 110 + 3.92 * Math.sin(7 * i + side);
      house(side * (focus + r * Math.cos(a)), centre + r * Math.sin(a), -side * (Math.PI / 2 + a),
        41.6, [4, 5, 4, 6, 5, 4][(i + (side > 0 ? 0 : 1)) % 6], 11);
    }
    if (side < 0) house(60.5 * side, -15, 0, 30.9, 4, 7);
  }
}

function conciliazione({ b, m, s }: Yard, street: THREE.Texture) {
  const fronts = new THREE.MeshStandardMaterial({ name: 'Borgo / Via della Conciliazione', map: street, roughness: .77 });
  const shops = transfers(s.high);
  const tablet = plaque('Roma / toponomastica', 768, 288, g => {
    g.fillStyle = '#cbb593'; g.fillRect(0, 0, 768, 288);
    g.fillStyle = '#e3d4ba'; g.fillRect(13, 13, 742, 262);
    g.strokeStyle = '#947e61'; g.lineWidth = 5; g.strokeRect(31, 31, 706, 226);
    g.font = '48px Georgia,serif'; g.textAlign = 'center'; g.fillStyle = '#624733';
    g.fillText('VIA DELLA', 384, 98);
    g.font = 'bold 68px Georgia,serif'; g.fillText('CONCILIAZIONE', 384, 190, 643);
  });
  const pale = s.finish('stone', '#e4d8c0'), roof = s.finish('roof', '#aa7655');
  for (const side of sides) {
    const front = point([side * 21.3, 0, 294], Math.PI);
    for (let i = 0; i < 3; i++) {
      const at = front(-side * (8 + 16 * i), 10.7);
      const pane = inset(new THREE.PlaneGeometry(16.015, 19.78), 6, 543, 473, 409, [1536, 960]);
      if (side < 0) {
        const uv = pane.getAttribute('uv');
        for (let j = 0; j < uv.count; j++) uv.setX(j, 485 / 1536 - uv.getX(j));
      }
      b.add(fronts, pane.rotateY(Math.PI), at);
      b.box(pale, front(-side * i * 16, 10.13, .014), [.652, 20.27, .79]);
    }
    b.box(m.sand, front(-side * 24, 10.23, -8.1), [48, 20.46, 16]);
    s.solid(`Piazza Pio XII ${side}`, front(-side * 24, 10.23, -8.1), [48, 20.46, 16.3]);
    b.box(pale, front(-side * 24, .48, 0), [48, .96, .67]);
    b.box(m.white, front(-side * 24, 18.224, .082), [48.5, .464, .96]);
    b.box(m.pale, front(-side * 2.87, 4.66, .523), [3.615, 1.451, .185]);
    b.plane(tablet, front(-side * 2.87, 4.66, .625), [3.51, 1.351], Math.PI);
    b.box(pale, front(-side * 24, 20.492, .082), [48.5, .281, .955]);
    b.box(m.limestone, front(-side * 24, 21.61, -9.76), [43.12, 4.64, 12.52]);
    b.box(roof, front(-side * 24, 24.29, -9.76), [43.33, .86, 13.29]);
    for (let j = 0; j < 10; j++) b.box(m.shade, front(-side * (4.63 + 4.26 * j), 22.37, -3.477), [1.72, 2.02, .071]);
    let near = 294.22;
    for (let i = 0; i < 2; i++) {
      const style = (i + (side < 0 ? 0 : 1)) % 3;
      const span = [15.71, 10.03, 20.11][style], height = [20.3, 22.1, 17.75][style];
      const n = style === 1 ? 3 : 2, width = n * span;
      const yaw = -side * Math.PI / 2;
      const p = point([side * 21.27, 0, near + width / 2], yaw);
      const box = (mat: THREE.Material, u: number, y: number, d: number, w: number, h: number, depth: number) =>
        b.box(mat, p(u, y, d), [w, h, depth], 0, yaw);
      box(m.limestone, 0, height / 2, -4.045, width, height, 8);
      s.solid(`Conciliazione ${side}/${i}`, p(0, height / 2, -4.045), [width + .04, height, 8.24], yaw);
      box(m.white, 0, height, .022, width + .49, .528, 1.29);
      box(roof, 0, height + .091, -3.999, width + .32, .472, 8.24);
      for (let j = 0; j < n; j++) {
        const u = span * (j - (n - 1) / 2);
        const face = inset(new THREE.PlaneGeometry(span + .01, height - 4.24),
          style * 512 + 6, 6, 500, 522, [1536, 960]);
        b.add(fronts, face.rotateY(yaw), p(u, height / 2 + 2.12, .014));
        box(pale, u - span / 2, height / 2, .061, .35, height, .315);
        const bays = style === 1 ? 2 : 4;
        for (let k = 0; k < bays; k++) {
          const w = span / bays, x = u + w * (k - (bays - 1) / 2);
          box(m.dusk, x, 2.04, .067, w - .922, 3.83, .174);
          box(m.shade, x, 1.614, .176, w - 1.19, 2.951, .115);
          const slot = (i + j * 2 + k + (side < 0 ? 3 : 0)) % 8;
          const panel = new THREE.PlaneGeometry(w - 1.136, 3.71).rotateY(yaw);
          b.add(shops, inset(panel, slot % 4 * 512, Math.floor(slot / 4) * 512, 512, 512, [2048, 2048]), p(x, 1.918, .242));
          const lip = .074 + .018 * Math.sin(x * 10.31 + side);
          box(m.dusk, x, lip * .5 - .038, .178, w - 1.079, lip + .076, .225);
          for (let stone = -1; stone <= 1; stone++) {
            const sill = (w - 1.02) / 3;
            box((slot + stone) % 3 ? m.sand : m.grey, x + stone * sill, lip, .22, sill - .012, .046, .381);
          }
          box(m.iron, x, 1.502, .266, .057, 2.914, .082);
          if ((i + j + k) % 3 !== 0) {
            b.add((k + i) % 2 ? m.red : m.iron, new THREE.BoxGeometry(w - .49, .16, 1.83)
              .rotateX(.27).rotateY(yaw), p(x, 3.18, .925));
            box((k + i) % 2 ? m.red : m.iron, x, 2.842, 1.779, w - .485, .283, .102);
            for (let l = 0; l < 7; l++) {
              const du = (w - .49) * (l - 3) / 7;
              b.add(pale, new THREE.BoxGeometry(.134, .016, 1.838)
                .rotateX(.27).rotateY(yaw), p(x + du, 3.266, .945));
            }
          }
        }
      }
      box(pale, 0, 4.223, .162, width, .254, .641);
      near += width;
    }
  }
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
    pine(side * 52.49, -12, 12.4);
    for (let j = 0; j < 14; j++) {
      const a = -.767 + j * .146, r = 101.86 + rand() * 2.376;
      const x = side * (focus + r * Math.cos(a)), z = centre + r * Math.sin(a);
      if (side > 0 && z > 210 && z < 237) continue;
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
  block(58, 19, 34, 18, 32.27, false);
  const outer = s.finish('stone', '#b9947c');
  b.box(outer, [130, 6.1, 163], [2.8, 12.2, 102]);
  for (let i = 0; i < 26; i++) {
    b.box(outer, [130, 12.77, 114 + i * 3.88], [2.8, 1.14, 2.02]);
    b.box(m.limestone, [129.46, 11.2, 114 + i * 3.88], [2.29, .33, 3.91]);
  }
}

function northExit({ b, m, s }: Yard) {
  const [endX, endZ] = street[0];
  for (const side of sides) {
    const i = arms.exit + 1 + side;
    const a = arms.start + i * (arms.end - arms.start) / arms.bays, r = arms.edge * squareScale;
    const x = focus + r * Math.cos(a), z = centre + r * Math.sin(a);
    const dx = endX - x, dz = endZ + side * 10 - z;
    const yaw = Math.atan2(-dz, dx), length = Math.hypot(dx, dz);
    const p = point([x, 0, z], yaw);
    const h = side > 0 ? 12.8 : 10.74;
    b.box(m.sand, p(length * .5, h / 2, side * .36), [length + .26, h, .73], 0, yaw);
    s.solid(`Angelica return ${side}`, p(length / 2, h / 2, side * .36), [length + .35, h, .73], yaw);
    for (const y of [.26, 4.18, 8.2, h]) b.box(m.pale, p(length / 2, y, side * .28),
      [length + .15, .27, 1.02], 0, yaw);
    for (let j = 2; j < length - 1; j += 3.58) {
      b.box(m.limestone, p(j, h / 2, 0), [.36, h, .26], 0, yaw);
      for (const y of [2, 6.4, 9.2]) {
        b.box(m.pale, p(j - 1.36, y, 0), [1.41, 2.39, .17], 0, yaw);
        b.box(m.dusk, p(j - 1.36, y, -side * .082), [1.19, 2.1, .124], 0, yaw);
        for (const k of [-1, 0, 1])
          b.box(m.iron, p(j - 1.36 + .35 * k, y, -side * .165), [.04, 2.09, .034], 0, yaw);
      }
    }
  }
  const way = plaque('Piazza / museum walk', 768, 160, c => {
    c.fillStyle = '#263936'; c.fillRect(0, 0, 768, 160);
    c.strokeStyle = '#dfc699'; c.lineWidth = 4; c.strokeRect(6, 6, 756, 148);
    c.fillStyle = '#fff2cd'; c.font = 'bold 58px Georgia, serif'; c.textAlign = 'center';
    c.fillText('MUSEI VATICANI', 384, 75);
    c.font = '36px system-ui'; c.fillText('Via di Porta Angelica', 384, 127);
  });
  const [x, z] = northWalk(72), p = point([x, 0, z], -Math.PI / 2 - .445);
  for (const u of [-1.79, 1.79]) b.cylinder(m.iron, p(u, 10, -.3), .032, 11, up, 6);
  b.box(m.iron, p(0, 4.54, -.3), [4.16, .89, .071], 0, -Math.PI / 2 - .445);
  b.plane(way, p(0, 4.54, -.26), [4.14, .86], -Math.PI / 2 - .445);
}

export function rome(w: Yard, windows: THREE.Texture, street: THREE.Texture) {
  palazzi(w);
  palace(w, windows);
  conciliazione(w, street);
  planting(w);
  northExit(w);
}
