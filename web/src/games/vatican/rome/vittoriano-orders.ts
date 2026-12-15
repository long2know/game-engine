import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import { plaque, point, relief, sides, up } from '../piazza-stone';
import { carving, figure, quadriga } from './vittoriano-sculpture';
import { court, deck, doors, flight, inscription, king, north, panel, portico, rail, type Site } from './vittoriano-stone';

function corinthian(w: Site, at: Vec3, yaw: number) {
  const { m, b, solid } = w, { p, oval } = carving(w, at, 1, yaw);
  solid('Corinzio', p(0, 7.5), [2.21, 15, 2.21], yaw);
  b.box(m.pale, p(0, .187), [2.26, .374, 2.26], 0, yaw);
  b.turned(m.white, at, up, [[1.014, .37], [1.072, .49], [.882, .62],
    [.936, .764], [.841, .824]], 16);
  const shaft = new THREE.CylinderGeometry(.737, .861, 12.59, 40, 1, true);
  const xyz = shaft.attributes.position;
  for (let i = 0; i < xyz.count; i++) if ((i % 41) % 2)
    xyz.setXYZ(i, xyz.getX(i) * .938, xyz.getY(i), xyz.getZ(i) * .938);
  const flutes = shaft.toNonIndexed();
  flutes.computeVertexNormals();
  b.add(m.white, flutes, p(0, 7.094));
  b.turned(m.pale, at, up, [[.75, 13.36], [.83, 13.486], [.746, 13.61], [.865, 14.398], [1.023, 14.77]], 12);
  for (let j = 0; j < 9; j++) {
    const a = j * Math.PI * 2 / 9;
    oval(m.white, .831 * Math.cos(a), 13.984, .831 * Math.sin(a), .221, .476, .216, -.236 * Math.cos(a));
  }
  for (const side of sides) b.cylinder(m.white, p(.827, 14.483, .77 * side), .267, .452,
    [Math.cos(yaw), 0, -Math.sin(yaw)], 8);
  oval(m.white, .961, 14.438, 0, .24, .302, .223);
  b.box(m.pale, p(0, 14.894), [2.284, .212, 2.284], 0, yaw);
}

function frieze(dates: boolean) {
  return plaque(dates ? 'Sommoportico / Risorgimento' : 'Sommoportico / cassettoni', 1024, 256, c => {
    c.fillStyle = '#6a4430';
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = '#c69955';
    c.fillRect(0, 7, 1024, 15);
    c.fillRect(0, 235, 1024, 15);
    for (const [i, year] of ['1848', '1859', '1860', '1870'].entries()) {
      c.save();
      c.translate(128 + i * 256, 128);
      c.strokeStyle = '#b68642';
      c.lineWidth = 5;
      c.strokeRect(-115, -89, 230, 178);
      if (dates) {
        c.font = '42px Georgia, serif';
        c.textAlign = 'center';
        c.fillText(year, 0, 16);
      } else {
        for (let j = 0; j < 8; j++) {
          c.rotate(Math.PI / 4);
          c.beginPath();
          c.ellipse(0, 32, 8, 23, .19, 0, 2 * Math.PI);
          c.fill();
        }
        c.beginPath();
        c.arc(0, 0, 12, 0, Math.PI * 2);
        c.fill();
      }
      for (let j = 0; j < 16; j++) {
        c.rotate(Math.PI / 8);
        c.beginPath();
        c.ellipse(0, 69, 16, 5, -.52, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  });
}

// Seventeen coffers span the sixteen orders. The two end bays belong
// to the propylaea; the intervening wall describes a shallow exedra.
// https://vive.cultura.gov.it/en/vittoriano/what-see/main-colonnade
function sommoportico(w: Site) {
  const { m, b, solid } = w, gilt = frieze(false), dates = frieze(true);
  const axes: Vec2[] = Array.from({ length: 18 }, (_, i) => {
    const z = (i / 17 - .5) * 74;
    return [-52.5 + 5.4 * (z / 37) ** 2, z];
  });
  const shape = new THREE.Shape([[-64, -37], ...axes, [-64, 37]].map(([x, z]) => new THREE.Vector2(x, -z)));
  b.add(m.block, new THREE.ExtrudeGeometry(shape, { bevelEnabled: false, depth: portico }).rotateX(-north));
  solid('Basamento', [-60, portico / 2, 0], [8, portico, 74], 0, true);
  b.box(m.block, [-62.6, (portico + 61.1) / 2, 0], [2.8, 61.1 - portico, 74]);
  solid('Fondo', [-62.6, portico + 7.5, 0], [2.8, 15, 74]);
  for (const side of sides) {
    b.box(m.shade, [-57.9, portico + 7.5, side * 36.931], [7.79, 15, .115]);
    solid('Testata', [-57.9, portico + 7.5, side * 36.931], [7.79, 15, .115]);
  }
  for (const [i, [xa, za]] of axes.slice(1).entries()) {
    const [xb, zb] = axes[i], dx = xa - xb, dz = za - zb;
    const yaw = Math.atan2(dx, dz), length = Math.hypot(dx, dz);
    const p = point([(xa + xb) / 2, portico, (za + zb) / 2], yaw);
    solid('Esedra', p(-5.06, -portico / 2), [10.12, portico, length + .392], yaw, true);
    const main = p(-9.251, 7.5), span: Vec3 = [3.502, 15, length + .469];
    b.box(m.shade, main, span, 0, yaw);
    solid('Muro', main, span, yaw);
    panel(w, i === 8 ? dates : gilt, p(-7.434, 12.891), length + .013, 3.5, 1, yaw);
    b.box(m.pale, p(-7.423, .38), [.292, .76, length + .092], 0, yaw);
    b.box(m.grey, p(-7.413, 5.69, length * .5), [.228, 10.621, .319], 0, yaw);
    b.box(m.pale, p(-7.352, 11.102), [.326, .188, length + .093], 0, yaw);
    b.box(m.brass, p(-4.2, 14.948), [6.72, .11, length - .102], 0, yaw);
    b.box(m.iron, p(-4.2, 14.874), [5.983, .08, length - .52], 0, yaw);
    b.add(gilt, new THREE.PlaneGeometry(5.646, 2.706).rotateX(north).rotateY(yaw), p(-4.2, 14.823));
    b.add(m.inlay, new THREE.PlaneGeometry(5.401, length - .36).rotateX(-north).rotateY(yaw), p(-4.62, .011));
    for (const [h, height, front, mat] of [
      [-7.636, .69, .316, m.grey], [-7.043, .493, .18, m.pale], [-4.974, .226, .244, m.pale],
      [-.792, .26, .28, m.grey], [-.35, .59, .449, m.white], [15.34, .68, .056, m.pale],
      [15.873, .386, .219, m.white], [16.82, 1.51, .064, m.grey], [17.69, .24, .31, m.pale],
      [18.084, .543, .59, m.white], [20.655, 4.644, .039, m.block], [23.18, .452, .226, m.pale],
      [23.632, .46, .477, m.white],
    ] as const) {
      const depth = h < 0 ? front + .1 : 11.96 + front;
      b.box(mat, p(front - depth / 2, h), [depth, height, length + .051], 0, yaw);
    }
    panel(w, m.festoon, p(.088, 16.804), length, 1.498, 2, yaw);
    b.add(m.pale, new THREE.TorusGeometry(1.031, .126, 5, 14).rotateY(north + yaw), p(.061, 20.681));
    for (let j = -1; j <= 1; j++) b.add(m.pale, new THREE.IcosahedronGeometry().scale(.259, .454, .327),
      p(.06, 24.014, j * length / 3));
    if (i !== 16) {
      corinthian(w, [xa - 1.273, portico, za], yaw);
      b.box(m.pale, [xa + .161, portico + 18.594, za], [1.19, .468, 1.709], 0, yaw);
      figure(w, [xa + .284, portico + 18.798, za], 4.138, yaw, m.white, i);
    }
    rail(w, portico, [xb - .158, zb], [xa - .158, za], true);
    if (i % 2) {
      const plinth = p(.58, court - portico + 1.437);
      b.box(m.pale, plinth, [1.36, 2.874, 1.735], 0, yaw);
      solid('Ara votiva', plinth, [1.36, 2.874, 1.735], yaw);
      b.box(m.white, p(.61, court - portico + 2.853), [1.56, .33, 2.113], 0, yaw);
      b.cylinder(m.grey, p(.826, court - portico + 3.31), .446, .733, [1, 0, 0], 10);
      panel(w, m.festoon, p(1.282, court - portico + 2.061), 1.654, .589, 1, yaw);
    }
  }
  b.box(m.pale, [-52.293, court + 4.418, 0], [.387, 1.835, 10.964]);
  panel(w, inscription('IV NOVEMBRE MCMXVIII'), [-52.081, court + 4.353, 0], 9.87, 1.207);
  b.box(m.dark, [-61.76, 62.179, 0], [4.32, 2.3, 9.8]);
  b.box(m.bronze, [-61.76, 63.367, 0], [4.73, .276, 10.194]);
}

function triumph(w: Site, z: number) {
  const { s, m, b, solid } = w;
  const at: Vec3 = [-20.41, court, z], p = point(at, 0);
  const breccia = s.finish('granite', '#d2b6a4');
  solid('Colonna trionfale', p(0, 4.5), [2.287, 9, 2.287]);
  b.box(m.block, p(0, .74), [2.143, 1.48, 2.143]);
  b.box(m.white, p(0, 1.574), [2.308, .223, 2.308]);
  b.turned(m.pale, at, up, [[1, 1.679], [.977, 1.886], [.803, 1.976], [.827, 2.21], [.644, 2.387]], 12);
  b.cylinder(breccia, p(0, 5.88), .528, 7, up, 14, .651);
  b.turned(m.white, at, up, [[.572, 9.36], [.685, 9.492], [.657, 9.687], [.978, 10.229]], 12);
  b.box(m.pale, p(0, 10.248), [1.712, .241, 1.712]);
  b.add(m.brass, new THREE.IcosahedronGeometry(.543, 1), p(0, 10.871));
  figure(w, p(0, 11.335), 3.003, -.233 * Math.sign(z), m.bronze, 5, 'high');
}

function pediment(w: Site, side: number, z: number) {
  const { m, b, solid } = w;
  const p = point([-40.74, portico, z], 0);
  for (const sign of sides) {
    const wing = p(-3.352, 7.5, sign * 7.883);
    solid('Anta', wing, [7.789, 15, 2.312]);
    b.box(m.block, wing, [7.789, 15, 2.312]);
    b.box(m.white, p(.194, 7.5, sign * 7.883), [1.106, 15, 2.301]);
    for (const y of [.366, 14.667]) b.box(m.pale, p(0, y, sign * 7.883), [2.623, .731, 2.639]);
    corinthian(w, p(0, 0, sign * 2.516), 0);
  }
  for (const [y, height, front, width] of [[15.244, .488, 1.24, 18.247], [16.357, 1.739, 1.054, 18.093],
    [17.39, .328, 1.285, 18.677], [17.786, .464, 1.573, 19.82]]) {
    b.box(m.pale, p((front - 6.731) / 2, y), [6.731 + front, height, width]);
  }
  b.box(m.white, p(1.13, 16.365), [.223, 1.73, 14.492]);
  panel(w, inscription(side > 0 ? 'CIVIVM  LIBERTATI' : 'PATRIAE  VNITATI'), p(1.267, 16.363), 13.01, 1.382);
  relief(b, m.grey, p(-6.79, 18.018), [[-9.859, 0], [9.859, 0], [0, 3.835]], 7.493, north);
  for (const sign of sides) {
    const stone = new THREE.BoxGeometry(8.473, .607, 10.74).rotateX(sign * .371);
    b.add(m.pale, stone, p(-2.56, 20.027, sign * 4.894));
    b.add(m.white, new THREE.BoxGeometry(.701, .236, 10.82).rotateX(sign * .371), p(1.538, 20.303, sign * 4.894));
    for (let i = 1; i <= 3; i++) figure(w, p(.956, 18.021, sign * i * 1.731), 3.194 - i * .709,
      sign * .663, m.white, 3 + i);
    b.add(m.pale, new THREE.IcosahedronGeometry().scale(.543, .769, .398), p(1.417, 18.416, sign * 9.977));
  }
  figure(w, p(.945, 18.027), 3.374, 0, m.white, 5);
  b.add(m.white, new THREE.IcosahedronGeometry().scale(.395, .936, .672), p(1.344, 22.532));
}

function propylaeum(w: Site, side: number) {
  const { m, b, solid } = w, z = side * 51.5;
  deck(w, 'Propileo', portico, -64, -38, z - 14.5, z + 14.5, 4.25);
  deck(w, 'Piazzale', court, -19, -15, z - 14.5, z + 14.5);
  for (const sign of sides) {
    const strip = z + sign * 10.6;
    deck(w, 'Piazzale', court, -38, -19, strip - 3.9, strip + 3.9, 5.3);
    rail(w, portico, [-38.32, strip - 3.781], [-38.32, strip + 3.781]);
    triumph(w, z + sign * 8.466);
  }
  flight(w, [-19, court, z], [-38, portico, z], 13.4, 50);
  rail(w, portico, [-47.554, side * 37.251], [-38.32, side * 37.251]);
  rail(w, portico, [-64, side * 65.694], [-38.32, side * 65.694]);
  rail(w, court, [-38, side * 65.694], [-15.278, side * 65.694]);
  const piers: [Vec3, Vec3][] = [
    [[-61.66, portico + 7.5, z], [4.68, 15, 29]],
    [[-53.485, portico + 7.5, z + side * 11.646], [13.49, 15, 2.208]],
  ];
  for (const sign of sides) piers.push([[-47.537, portico + 7.5, z + sign * 9.4], [2.274, 15, 6.7]]);
  for (const [center, size] of piers) {
    b.box(m.block, center, size);
    solid('Propileo', center, size);
  }
  b.box(m.shade, [-59.274, portico + 6.311, z], [.225, 12.622, 9.432]);
  b.box(m.iron, [-59.061, portico + 4.227, z], [.213, 8.457, 6.321]);
  solid('Battenti', [-59.173, portico + 4.227, z], [.501, 8.457, 6.321]);
  panel(w, m.grille, [-58.927, portico + 4.2, z], 6.074, 8.041, 5, 0, 8);
  b.cylinder(m.brass, [-52.415, portico + 14.929, z], 4.152, .186, up, 16);
  b.cylinder(m.iron, [-52.415, portico + 14.773, z], 3.66, .187, up, 16);
  b.cylinder(m.gold, [-52.415, portico + 14.653, z], 1.762, .13, up, 16);
  pediment(w, side, z);
  for (const [lo, hi, d] of [[52.12, 61.412, 0], [61.412, 61.691, .37], [61.691, 63.484, .16],
    [63.484, 63.772, .47], [63.772, 64.535, .806], [64.535, 64.873, 1], [64.873, 65.62, .33],
    [65.62, 66.347, -.327], [66.347, 67.144, -1.217], [67.144, 68.176, -2.647],
    [68.176, 69.117, -3.435], [69.117, 70, -4.093]]) {
    b.box(hi < 61.45 ? m.block : m.white, [-55.2, (lo + hi) / 2, z], [17.6 + d * 1.397, hi - lo, 25.5 + d * 2]);
  }
  panel(w, m.festoon, [-46.196, 62.56, z], 25.51, 1.511, 10);
  for (let j = -9; j <= 9; j++) b.box(m.pale, [-46.034, 63.954, z + 1.353 * j], [.964, .335, .642]);
  quadriga(w, z);
}

function portal(w: Site, side: number) {
  const { m, b, solid } = w, p = point([-15, doors, side * 46.821], 0);
  b.box(m.shade, p(.08, 4), [.18, 8, 5.37]);
  b.box(m.iron, p(.193, 3.552), [.17, 7.104, 4.11]);
  solid('Porta', p(.178, 3.552), [.356, 7.104, 5.238]);
  panel(w, m.grille, p(.292, 3.553), 4.078, 7.064, 5, 0, 9);
  for (const sign of sides) {
    b.box(m.white, p(.322, 3.861, 2.414 * sign), [.624, 7.74, .42]);
    b.box(m.pale, p(.381, 5.686, 7.198 * sign), [.86, 11.541, 1.456]);
    solid('Pilastro', p(.53, 5.686, 7.198 * sign), [1.16, 11.541, 1.88]);
    for (const y of [.523, 10.801]) b.box(m.white, p(.564, y, 7.198 * sign), [1.13, .732, 1.88]);
  }
  b.box(m.pale, p(.476, 7.88), [.963, .557, 6.372]);
  for (let i = -1; i <= 1; i++) b.box(m.dark, p(.143, 9.29, i * 1.278), [.34, 1.878, .846]);
  panel(w, m.festoon, p(.069, 11.057), 13.072, 1.027, 5);
}

export function buildOrders(w: Site) {
  const { m, b } = w;
  deck(w, 'Piazzale del Bollettino', court, -53, -33, -37, 37, 5.42);
  flight(w, [-15, king, 0], [-33, court, 0], 29, 40);
  for (const side of sides) {
    deck(w, 'Piazzale', court, -33, -15, side * 25.75 - 11.25, side * 25.75 + 11.25, 5.11);
    rail(w, court, [-15.294, side * 14.7], [-15.294, side * 65.684]);
    portal(w, side);
    propylaeum(w, side);
    for (const [y, h, d] of [[1.132, 2.264, 1.18], [3.276, .581, .527], [15.646, .46, .58],
      [27.914, .693, .664], [28.831, .461, .973]])
      b.box(m.pale, [-39.5, y, side * (65.968 + d * .5)], [49.118, h, d]);
    for (let i = 0; i < 9; i++) {
      const x = -60.785 + i * 5.321;
      for (const y of [10.047, 22.343]) {
        b.box(m.pale, [x, y, side * 66.127], [2.48, 4.017, .315]);
        b.box(m.dark, [x, y, side * 66.363], [1.713, 3.36, .162]);
        panel(w, m.grille, [x, y, side * 66.466], 1.715, 3.33, 3, -side * north, 6);
      }
    }
  }
  sommoportico(w);
  for (const y of [2.03, 17.677, 35.995, 50.69]) b.box(m.pale, [-64.35, y, 0], [.732, .767, 128.576]);
  for (let i = -9; i <= 9; i++) {
    const z = i * 6.766;
    b.box(m.pale, [-64.29, 26.006, z], [.593, 48.31, .791]);
    for (const y of [10.53, 28.617, 43.218]) {
      b.box(m.dark, [-64.16, y, z + 2.908], [.34, 4.337, 2.237]);
      panel(w, m.grille, [-64.347, y, z + 2.908], 2.168, 4.31, 3, Math.PI, 6);
    }
  }
}
