import * as THREE from 'three';
import { brush } from './art';
import { sheet } from './basilica-masonry';
import { belfry, gateWidth, innerBay, innerGateHeight, innerGateWidth, outerBay, outerGateHeight, outerGateWidth } from './piazza-facade';
import { lightDirection } from './daylight';
import { plaque, point, relief, sides, stem, up, type Yard } from './piazza-stone';
import { elevation, frontHeight, frontScale, portico } from './route';
import type { Surfaces } from './surfaces';

function landingWall({ b, m }: Yard, z: number, stairWidth: number) {
  // The mouldings are narrower than two outdoor shadow texels. Project
  // their contact shadows onto the riser at its own resolution instead.
  const stone = m.limestone.clone(), trim = m.pale.clone(), base = m.sand.clone();
  trim.userData.noShadow = base.userData.noShadow = true;
  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 128;
  const c = brush(canvas);
  c.fillStyle = 'white';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(canvas.width / 116, 0, 0, -canvas.height / elevation, canvas.width / 2, 0);
  c.fillStyle = '#b6b3ac';
  c.shadowColor = '#534f49';
  c.shadowBlur = 3;
  function band(x: number, y: number, width: number, height: number, depth: number) {
    b.box(y > 0 ? base : trim, [x, y, z + depth / 2 - .04], [width, height, depth + .08], .018);
    const dx = -lightDirection.x / lightDirection.z * depth, dy = -lightDirection.y / lightDirection.z * depth;
    const l = x - width / 2, r = x + width / 2, lo = y - height / 2, hi = y + height / 2;
    c.beginPath();
    c.moveTo(l, lo);
    c.lineTo(l, hi);
    c.lineTo(r, hi);
    c.lineTo(r + dx, hi + dy);
    c.lineTo(r + dx, lo + dy);
    c.lineTo(l + dx, lo + dy);
    c.fill();
  }
  for (const side of sides) {
    const span = (116 - stairWidth) / 2, x = side * (58 - span / 2);
    band(x, .129, span, .258, .175);
    for (const h of [-.34, -2.66, -3.03]) band(x, h, span, .198, .174);
    for (let j = 0; j < 4; j++) band(x + (j / 4 - .5) * span, -1.52, .54, 2.31, .226);
  }
  stone.map = new THREE.CanvasTexture(canvas);
  stone.map.colorSpace = THREE.SRGBColorSpace;
  const plinth = new THREE.BoxGeometry(116, elevation, z - portico);
  const { normal, uv } = plinth.attributes;
  for (let i = 0; i < uv.count; i++) if (normal.getZ(i) < .99) uv.setXY(i, .5, .5);
  b.add(stone, plinth, [0, -elevation / 2, (portico + z) / 2]);
}

export function approach(w: Yard) {
  const { b, m, s } = w;
  const rise = elevation / 21, width = 87.6;
  let z = portico + 5;
  landingWall(w, z, width);
  s.solid('Forecourt', [0, -elevation / 2, z - 2.5], [116, elevation, 5], 0, true);
  function course(name: string, depth: number, height: number) {
    const t = height - elevation, mid = z + depth / 2;
    b.box(m.limestone, [0, t - height / 2, mid], [width, height, depth]);
    b.box(m.pale, [0, t - .03, z + depth], [width, .064, .105]);
    s.solid(name, [0, t - height / 2, mid], [width, height, depth], 0, true);
    for (let i = -15; i <= 15; i++) {
      b.box(m.dusk, [i * 2.87 + .36 * Math.sin(10 * z), t - .002, mid], [.013, .006, depth]);
    }
    z += depth;
  }
  for (const side of sides) {
    const edge = width / 2, span = 58 - edge;
    const p = point([side * (edge + span / 2), 0, z - .04], 0);
    b.box(m.white, p(0, 1.06), [span, .18, .46]);
    s.solid(`Landing balustrade ${side}`, p(0, .575), [span, 1.15, .46]);
    for (let j = 0; j < 40; j++) {
      const foot = p((j / 40 - .5) * span, 0);
      if (j % 10 === 0) b.box(m.pale, [foot[0], .59, foot[2]], [.49, .92, .49]);
      else b.turned(m.limestone, foot, up, [[.124, .241], [.128, .352], [.075, .432],
        [.12, .569], [.074, .785], [.116, .882], [.12, .984]], 10);
    }
  }
  for (let i = 0; i < 21; i++) {
    const h = (21 - i) * rise;
    const run = .645 + (i === 7 || i === 14 ? 1.2 : 0);
    for (const side of sides) {
      const x = side * (width / 2 + .49), y = h - elevation, at = z + run / 2;
      b.box(m.sand, [x, y - h / 2 + .14, at], [.98, h + .28, run]);
      b.box(m.white, [x, y + .32, at], [1.08, .15, run]);
      // Enclose the stone coping between the two rails. A thin rail on the
      // centerline used to let a jump land inside the next run's post.
      s.solid(`Stair parapet ${side}/${i}`, [x, y - h / 2 + .56, at], [1.08, h + 1.12, run + .012]);
      const rail = i === 20 ? 1.07 : 1.07 - rise;
      for (const face of sides) {
        const line = x + face * .483;
        stem(b, m.iron, [line, y + 1.07, z], [line, y + rail, z + run], .048);
        if (i % 2 === 0) b.cylinder(m.iron, [line, y + .698, at], .039, .661, up, 8);
      }
      if (i % 7 === 0) {
        b.box(m.pale, [x, y + .67, at], [.92, 1.12, .92]);
        b.box(m.white, [x, y + 1.22, at], [1.09, .17, 1.09]);
        s.solid(`Stair pier ${side}/${i}`, [x, y + .65, at], [1.09, 1.3, 1.09]);
      }
    }
    course(`Scalinata ${21 - i}`, run, h);
  }
  return z;
}

function opusSectile() {
  const stone = plaque('Portico / marble inlay', 512, 512, c => {
    c.translate(256, 256);
    for (const [r, color] of [[256, '#e5d9c5'], [244, '#383836'], [229, '#a27c59'],
      [220, '#3a3a38'], [201, '#ded2bc'], [180, '#594c43']] as const) {
      c.fillStyle = color;
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
    c.rotate(Math.PI / 4);
    for (const [r, color] of [[127, '#f7f0db'], [108, '#856356'], [103, '#c7b49c'], [91, '#3c3d3c']] as const) {
      c.fillStyle = color;
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
  });
  stone.map!.wrapS = stone.map!.wrapT = THREE.RepeatWrapping;
  stone.map!.repeat.set(25, 5);
  stone.userData.finish = 'marble';
  stone.roughness = .32;
  return stone;
}

function bronzeDoors({ b, m, s }: Yard, doors: THREE.Texture) {
  const carved = new THREE.MeshStandardMaterial({
    name: 'Filarete / cast bronze', map: doors, bumpMap: doors, bumpScale: .069, roughness: .51, metalness: .38,
  });
  const patina = s.finish('bronze', '#4b4335');
  for (const side of sides) for (let gate = 0; gate < 3; gate++) {
    const open = gate === 0;
    const width = open ? 2.97 : 2.06, height = open ? 7.8 : 6.28;
    const yaw = open ? -side * Math.PI / 2 : 0;
    const x = side * (open ? 2.97 : 13.52 * gate);
    const p = point([x, 0, open ? .41 + width / 2 : .28], yaw);
    s.solid(`Portico door ${gate}/${side}`, p(0, height / 2, .084), [open ? width : 2 * width, height, .4], yaw);
    for (const leaf of open ? [0] : sides) {
      const at = point(p(leaf * width / 2, 0), yaw);
      b.box(patina, at(0, height / 2), [width, height, .18], 0, yaw);
      const rows = open ? 3 : 4;
      for (let j = 0; j < rows; j++) {
        const h = height / rows, y = h * (j + .5);
        b.box(m.bronze, at(0, y, .087), [width - .18, h - .13, .074], 0, yaw);
        if (open) {
          const part = (side < 0 ? 0 : 1) + (j ? 2 : 0);
          const panel = sheet(12, 12, (u, v) =>
            [(u - .5) * (width - .26), (v - .5) * (h - .21), .046 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)],
          [.492, .492], [.004 + (part % 2) / 2, .504 - Math.floor(part / 2) / 2]);
          b.add(carved, panel.rotateY(yaw), at(0, y, .126));
        } else {
          b.box(m.iron, at(0, y, .153), [width - .32, h - .28, .086], 0, yaw);
          b.add(m.bronze, new THREE.TorusGeometry(.31, .033, 6, 24), at(0, y, .208));
          b.add(patina, new THREE.IcosahedronGeometry(1, 1).scale(.282, .268, .093), at(0, y, .197));
        }
      }
      b.add(m.bronze, new THREE.TorusGeometry(.144, .027, 8, 24).rotateY(yaw),
        at(-(leaf || side) * (width / 2 - .181), 1.28, .245));
    }
  }
}

function surround({ b, m, s }: Yard, x: number, yaw: number, w: number, h: number) {
  const p = point([x, 0, yaw ? portico : 0], yaw);
  for (const side of sides) {
    const u = side * (w / 2 + .67);
    b.box(m.pale, p(side * (w / 2 + .158), h / 2, .27), [.36, h, .55], 0, yaw);
    b.box(m.grey, p(u, .349, .465), [1.02, .698, 1.01], 0, yaw);
    s.solid(`Atrium column ${x}/${yaw}/${side}`, p(u, h / 2, .493), [1.02, h, 1.05], yaw);
    b.turned(m.white, p(u, 0, .572), up, [[.47, .69], [.476, .82], [.387, .89], [.45, .98],
      [.398, 1.07], [.323, h - .71], [.379, h - .65], [.452, h - .254], [.528, h - .14]], 22);
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const at = p(u + .341 * Math.cos(a), h / 2 + .183, .572 + .341 * Math.sin(a));
      b.cylinder(m.pale, at, .046, h - 1.71, up, 6, .072);
    }
    b.box(m.white, p(u, h - .061, .55), [1.14, .183, 1.12], 0, yaw);
  }
  const span = w / 2 + 1.49;
  for (const [offset, height, width, depth, mat] of [
    [.135, .27, w + 1.53, 1.28, m.white], [.68, .9, w + 1.36, .937, m.pale],
    [1.165, .1, w + 2.05, 1.153, m.sand], [1.31, .213, w + 2.37, 1.316, m.white],
  ] as const) b.box(mat, p(0, h + offset, depth / 2), [width, height, depth], 0, yaw);
  if (x === 0) return;
  relief(b, m.pale, p(0, h + 1.388, .234), [[-span, 0], [0, 1.43], [span, 0]], .61, yaw);
  for (const side of sides)
    b.add(m.white, new THREE.BoxGeometry(Math.hypot(span, 1.43) + .15, .206, 1.338)
      .rotateZ(-side * Math.atan2(1.43, span)).rotateY(yaw), p(side * span / 2, h + 2.15, .662));
}

function endBay({ b, m, s }: Yard, sign: number, image: THREE.Texture) {
  const yaw = -sign * Math.PI / 2;
  const p = point([sign * 35.5, 0, 7], yaw);
  const left = (belfry.axis - belfry.radius) * frontScale, right = (belfry.axis + belfry.radius) * frontScale;
  const spring = belfry.spring * frontHeight;
  for (const [a, c] of [[37.5, left], [right, 58]])
    b.box(m.limestone, [sign * (a + c) / 2, 10.31, portico / 2], [c - a, 20.62, portico]);
  b.box(m.sand, [sign * belfry.axis * frontScale, 17.99, portico / 2], [right - left, 5.16, portico]);
  b.box(m.sand, [sign * belfry.axis * frontScale, -.43, -17], [right - left + 7, .84, 34]);
  for (const side of sides) {
    const x = sign * (belfry.axis * frontScale + side * (belfry.radius * frontScale + .24));
    b.box(m.grey, [x, .47, -.49], [1.04, .94, 1.06]);
    b.box(m.pale, [x, spring / 2, -.38], [.72, spring, .81]);
  }
  for (const side of sides) {
    b.box(m.pale, p(side * 5.1, 6, -1.02), [2.16, 12, 3.8]);
    b.turned(m.white, p(side * 3.76, 0, .49), up, [[.754, 0], [.754, .83], [.56, 1.01],
      [.462, 10.36], [.683, 10.76], [.705, 11.26]], 20);
    b.box(m.pale, p(side * 3.76, 11.21, .45), [1.78, .36, 1.63]);
  }
  b.box(m.limestone, p(0, 16.06, -1), [2.24, 9.1, 14]);
  b.box(m.pale, p(0, 11.55, .21), [1.69, .64, 10.06]);
  b.box(m.white, p(0, 11.82, .33), [1.78, .16, 10.24]);
  b.box(m.dusk, p(0, 14.87, .12), [.23, 2.09, 3.47]);
  b.box(s.finish('glass', '#d1dff3'), p(0, 14.87, .24), [.11, 1.72, 3.12]);
  for (let i = -2; i <= 2; i++) b.box(m.iron, p(.64 * i, 14.87, .33), [.068, 1.78, .046]);
  const shell = sheet(104, 42, (u, v) => {
    const a = Math.PI * u, fold = 21 * a + 13 * v + 7 * Math.sin(a + 2.31 * v);
    return [-3.66 * Math.cos(a), 2.71 + 8.71 * v, -.58 - 1.06 * Math.sin(a) + .164 * Math.cos(fold)];
  });
  b.add(s.finish('marble', sign < 0 ? '#ab8663' : '#84634b'), shell.rotateY(yaw), p(0, 0));
  // The alpha channel stores a hand-shaped depth field for each horse and rider.
  const canvas = document.createElement('canvas'), columns = s.high ? 84 : 42, rows = s.high ? 98 : 49;
  canvas.width = columns + 1;
  canvas.height = rows + 1;
  const context = brush(canvas);
  if (!(image.image instanceof HTMLImageElement)) throw new Error('Missing equestrian study.');
  context.drawImage(image.image, 0, 0, canvas.width, canvas.height);
  const field = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const stone = new THREE.MeshStandardMaterial({ map: image, name: image.userData.caption,
    alphaTest: .12, emissiveMap: image, emissive: '#ab9c87', roughness: .61, side: THREE.DoubleSide });
  const statue = sheet(columns, rows, (u, v) => {
    const x = Math.round(u * columns), y = Math.round((1 - v) * rows);
    // Exclude the transparent surround from the depth average: otherwise
    // the silhouette turns backwards through the rider at grazing angles.
    let weight = 0, sum = 0;
    for (let j = Math.max(0, y - 2); j <= Math.min(y + 2, rows); j++)
      for (let k = Math.max(0, x - 2); k <= Math.min(x + 2, columns); k++) {
        const sample = field[4 * (j * canvas.width + k) + 3];
        if (sample < 34) continue;
        weight++;
        sum += sample;
      }
    const depth = weight ? sum / (255 * weight) : .46;
    return [(u - .5) * 6.63, (sign < 0 ? 2.58 : 1.94) + v * 9.31, -.7 + depth * 1.39];
  });
  b.add(stone, statue.rotateY(yaw), p(0, 0));
  for (const side of sides) {
    for (const y of [.8, 10.72, 11.03]) {
      b.turned(m.limestone, p(side * 3.76, y, .49), up,
        [[.657, 0], [.755, .076], [.784, .152], [.64, .232]], 24);
    }
    for (const u of sides) {
      const a = side * 3.76 + u * .5;
      b.add(m.white, new THREE.TorusGeometry(.159, .048, 6, 12).rotateY(yaw), p(a, 10.843, .998));
      b.add(m.white, new THREE.IcosahedronGeometry(1, 1).scale(.118, .278, .102).rotateZ(u * .47)
        .rotateY(yaw), p(a - u * .134, 10.498, .962));
    }
    b.box(m.pale, p(side * 1.75, 14.84, .233), [.46, 2.49, .23]);
    b.box(m.pale, p(0, 14.84 + side * 1.183, .216), [.52, .175, 3.94]);
  }
  for (const r of [2.73, 3.56, 5.77]) {
    const trim = new THREE.TorusGeometry(r, .147, 7, 32, Math.PI).rotateY(yaw);
    b.add(m.pale, trim, p(0, 13.31, .18));
  }
  const shield = plaque('Portico / imperial pedestal', 768, 192, c => {
    c.font = '62px Georgia, serif';
    c.fillStyle = '#594634';
    c.textAlign = 'center';
    c.fillText(sign < 0 ? 'CAROLVS MAGNVS' : 'CONSTANTINVS', 384, 114, 705);
  });
  b.box(m.grey, p(0, 1.42, -.82), [2.29, 2.84, 5.76]);
  b.box(m.pale, p(0, 2.69, -.626), [2.19, .296, 5.81]);
  b.box(m.limestone, p(0, 1.389, .366), [.181, 1.816, 4.273]);
  for (const side of sides) {
    b.box(m.pale, p(0, 1.4 + side * .935, .396), [.256, .102, 4.52]);
    b.box(m.pale, p(side * 2.22, 1.4, .396), [.256, 1.92, .09]);
  }
  b.box(m.white, p(0, .231, -.53), [2.43, .462, 6.18]);
  b.plane(shield, p(0, 1.414, .476), [3.56, 1.04], yaw);
  s.solid(`Portico end ${sign}`, p(0, 5, .11), [1.66, 10, 14]);
}

export function narthex(w: Yard, { stucco, flock, boat, doors, carlo, costantino }: Surfaces) {
  const { b, m, s } = w;
  const vault = new THREE.MeshStandardMaterial({ name: 'Portico / stucco', map: stucco, bumpMap: stucco,
    bumpScale: .052, roughness: .8, emissiveMap: stucco, emissive: '#a88f6d' });
  const mosaic = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: .7,
    name: map.userData.caption, emissiveMap: map, emissive: '#756c58' });
  const bay = 71 / 5, spring = 13.3;
  const shell = (x: number, w: number, r: number, mat: THREE.Material) => {
    b.add(mat, sheet(1, 40, (u, v) =>
      [x + w * (u - .5), spring + r * Math.sin(Math.PI * v), portico / 2 - r * Math.cos(Math.PI * v)]));
  };
  b.add(opusSectile(), new THREE.PlaneGeometry(71, portico).rotateX(-Math.PI / 2), [0, 0, portico / 2]);
  b.box(m.sand, [0, 31.6, portico / 2], [115.84, 22, portico]);
  for (let i = -2; i <= 2; i++) {
    shell(bay * i, bay, 6.8, vault);
    surround(w, 13.52 * i, 0, i ? 4.14 : 6, i ? 6.34 : 7.86);
    if (i === 0) surround(w, 0, Math.PI, gateWidth * frontScale, 6.18);
    else {
      const inner = Math.abs(i) === 1;
      const x = Math.sign(i) * (inner ? innerBay : outerBay) * frontScale;
      surround(w, x, Math.PI, (inner ? innerGateWidth : outerGateWidth) * frontScale,
        (inner ? innerGateHeight : outerGateHeight) * frontHeight);
      const inscription = plaque('Portico / dedicatory tablet', 768, 136, c => {
        c.fillStyle = '#84674f';
        c.fillRect(0, 0, 768, 136);
        c.fillStyle = '#e4d8c1';
        c.fillRect(12, 12, 744, 112);
        c.fillStyle = '#554632';
        c.font = '46px Georgia, serif';
        c.textAlign = 'center';
        c.fillText(['PORTA MORTIS', 'PORTA BONI ET MALI', '', 'PORTA SACRAMENTORVM', 'PORTA SANCTA'][i + 2], 384, 84, 675);
      });
      b.box(m.white, [13.52 * i, 11.24, .167], [6.2, 1.55, .32]);
      b.plane(inscription, [13.52 * i, 11.24, .34], [5.84, 1.28]);
    }
  }
  for (let i = -2.5; i <= 2.5; i++) {
    shell(i * bay, .47, 6.64, m.pale);
    shell(i * bay, .111, 6.59, m.gold);
    b.box(m.pale, [i * bay, 6.55, .42], [1.28, 13.1, .84]);
    s.solid(`Portico pier ${i}`, [i * bay, 6.55, .42], [1.28, 13.1, .84]);
  }
  for (const sign of sides) {
    endBay(w, sign, sign < 0 ? carlo : costantino);
    const z = sign < 0 ? .47 : portico - .47;
    for (const [h, d, material] of [[12.46, .98, m.white], [12.77, 1.27, m.pale],
      [13.03, 1.43, m.white], [13.23, 1.63, m.limestone]] as const) {
      for (const side of sides) b.box(material, [side * 20.5, h, z], [30, .29, d]);
    }
  }
  // Narrow the nave reveal to the six-metre opening between the two leaves.
  for (const sign of sides) {
    b.box(m.pale, [sign * 4.5, 3.95, -.162], [3, 7.9, 1.075]);
    s.solid(`Filarete jamb ${sign}`, [sign * 4.5, 3.95, -.162], [3, 7.9, 1.075]);
  }
  b.box(m.limestone, [0, 11.04, -.148], [12, 6.38, 1.07]);
  b.box(m.pale, [0, 10.2, 13.77], [12, 7.4, .418]);
  bronzeDoors(w, doors);
  const text = plaque('Borghese / dedication', 1024, 96, c => {
    c.fillStyle = '#463e35';
    c.textAlign = 'center';
    c.font = '58px Georgia, serif';
    c.fillText('PAVLVS V PONT MAX ANNO XIII', 512, 69, 1006);
  });
  b.plane(text, [0, 8.543, .957], [7.13, .744]);
  for (const [picture, w, h, y, z, yaw] of [
    [flock, 8.74, 3.74, 11.34, .51, 0], [boat, 9.52, 5.85, 10.51, 13.21, Math.PI],
  ] as const) {
    const p = point([0, y, z], yaw);
    b.box(m.pale, p(0, 0, -.11), [w + .67, h + .51, .215]);
    b.box(m.gold, p(0, 0, .029), [w + .09, h + .08, .076]);
    b.plane(mosaic(picture), p(0, 0, .081), [w, h], yaw);
    for (const side of sides) {
      b.box(m.white, p(side * (w / 2 + .16), 0, .079), [.19, h + .46, .216]);
      b.box(m.limestone, p(0, side * (h / 2 + .153), .072), [w + .58, .211, .32]);
    }
  }
}
