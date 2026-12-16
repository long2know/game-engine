import * as THREE from 'three';
import type { Vec2, Vec3 } from '../../../scene';
import type { Studio } from '../art';
import { plaque, point, relief, sides, up } from '../piazza-stone';
import type { CommonSurfaces } from '../surfaces';
import { buildAltar } from './vittoriano-altar';
import { buildOrders } from './vittoriano-orders';
import { carving, equestrian, figure, lion } from './vittoriano-sculpture';
import { altar, deck, doors, flight, king, north, panel, rail, seas, site, type Site } from './vittoriano-stone';

// Sacconi's sequence of terraces, with the disappearing gate lowered.
// https://vive.cultura.gov.it/en/vittoriano/what-see/main-entrance
// https://vive.cultura.gov.it/en/vittoriano/what-see/stairway
// https://vive.cultura.gov.it/en/altar-fatherland/what-see/altar-fatherland
// https://www.turismoroma.it/en/places/monument-vittorio-emanuele-ii-vittoriano
function entrance(w: Site, side: number) {
  const { m, b, solid } = w;
  const z = 23.251 * side, at: Vec3 = [62.3, 0, z], p = point(at, 0);
  solid(side > 0 ? 'Pensiero' : 'Azione', p(0, 5), [5.4, 10, 5.4]);
  for (const [low, top, span] of [[0, .19, 5.4], [.19, 1.39, 5.268], [1.39, 1.72, 4.919],
    [1.72, 2.177, 4.53], [2.177, 5.707, 4.142], [5.707, 6.099, 4.437],
    [6.099, 6.836, 4.621], [6.836, 7.136, 5.041], [7.136, 7.39, 4.644]])
    b.box(top === 5.707 ? m.block : m.pale, p(0, (low + top) / 2), [span, top - low, span]);
  panel(w, m.festoon, p(2.322, 6.476), 4.604, .706, 3);
  b.add(m.pale, new THREE.TorusGeometry(.72, .111, 6, 18).rotateY(north), p(2.105, 4.497));
  b.cylinder(m.bronze, p(0, 7.485), 2.167, .3, up, 12, 2.297);
  const { oval, link } = carving(w, at);
  oval(m.bronze, -.366, 8.405, 0, 1.97, 1.738, 1.766, .27, 9);
  if (side > 0) {
    figure(w, p(-.45, 9.948, .557), 7.262, .175, m.bronze, 3, 'spread', true);
    figure(w, p(.633, 8.427, -.706), 5.795, -.377, m.verdigris, 4, 'none', true);
    b.cylinder(m.bronze, p(1.682, 11.18, -1.12), .932, .13, [1, 0, 0], 16);
  } else {
    figure(w, p(-.6, 9.672, -.525), 6.91, .161, m.bronze, 2, 'none', true);
    figure(w, p(.79, 8.119, .67), 6.126, .61, m.verdigris, 1, 'none', true);
    link(m.bronze, [.414, 9, -1.189], [-1.513, 17.329, -1.645], .093);
    relief(b, m.bronze, p(-1.467, 17.222, -1.642), [[0, 0], [1.7, -.54], [3.316, -.39],
      [2.539, -1.5], [3.66, -3.149], [.39, -2.341]], .207, -north);
  }
  for (const sign of sides) figure(w, p(.424, 7.555, sign * 1.431), 4.727,
    -sign * .911, m.bronze, sign * side + 3, 'none', true);
}

function standard(w: Site, side: number, cloth: THREE.Material[]) {
  const { m, b, solid } = w;
  const z = 21.667 * side, at: Vec3 = [26.312, altar, z], p = point(at, 0);
  solid('Bandiera', p(0, 3.424), [3.242, 6.848, 3.239]);
  for (const [lo, hi, d] of [[0, .45, 3.29], [.45, 3.36, 2.929], [3.36, 3.724, 3.277],
    [3.724, 5.416, 2.546], [5.416, 5.675, 2.875]])
    b.box(m.pale, p(0, (lo + hi) / 2), [d, hi - lo, d]);
  b.turned(m.brass, at, up, [[1.193, 5.614], [1.25, 5.832], [.945, 6.011], [.654, 6.885],
    [.771, 7.199], [.526, 7.313], [.42, 8.54], [.562, 8.688], [.323, 8.957], [.209, 10.01],
    [.104, 22.837], [.236, 23.03], [.22, 23.503], [0, 23.62]], 14);
  for (const [r, h] of [[.922, 6.443], [.561, 7.911], [.371, 9.466], [.247, 10.196], [.225, 22.407]])
    b.cylinder(m.gold, p(0, h), r, .123, up, 12);
  const eagle = carving(w, p(0, 23.952));
  eagle.oval(m.brass, 0, 0, 0, .326, .506, .281);
  eagle.oval(m.gold, .109, .442, 0, .237, .226, .185);
  for (const sign of sides) for (let j = 0; j < 3; j++) eagle.link(m.brass, [0, .034, sign * .087],
    [0, .788 - j * .252, sign * (1.174 - j * .174)], .184, .044);
  for (const [stripe, mat] of cloth.entries()) {
    const fabric = new THREE.PlaneGeometry(1, 1, 6, 8);
    const { uv, position } = fabric.attributes;
    for (let i = 0; i < uv.count; i++) {
      const u = (stripe + uv.getX(i)) / 3, v = uv.getY(i), phase = u * 14.281 - v * 2.047 + side * .27;
      position.setXYZ(i, u * (1.62 + 1.061 * Math.sin(phase) + .39 * Math.cos(phase * 2.37)),
        15.461 + v * 6.049 - u * (4.79 + .347 * Math.cos(phase)) + .228 * u * Math.sin(21.31 * v),
        .119 + u * (9.18 - 1.723 * v + .267 * Math.sin(phase)));
    }
    fabric.computeVertexNormals();
    b.add(mat, fabric, at);
  }
  relief(b, m.bronze, p(1.361, 1.107, -.519),
    [[0, 0], [1.256, .79], [3.508, 1.4], [2.701, 1.643], [2.294, 2.523], [0, 2.392]], 1.038);
  b.box(m.verdigris, p(2.612, 3.62), [2.68, .19, 1.372]);
  const { oval, link } = carving(w, at);
  for (const sign of sides) {
    oval(m.brass, 3.231, 2.929, sign * .531, .343, .335, .136, 0, 8);
    link(m.verdigris, [2.247, 2.753, sign * .55], [1.487, 1.366, sign * .86], .087, .067);
    b.add(m.brass, new THREE.TorusGeometry(.254, .047, 4, 11), p(3.231, 2.929, sign * .628));
  }
  for (let j = 0; j < 3; j++) b.box(m.verdigris, p(4.281, 2.391 + .221 * j), [1.215, .098, 1.031]);
  figure(w, p(2.586, 3.687), 4.306, .31 * side, m.bronze, side > 0 ? 2 : 1, 'high', true);
}

function fountains(w: Site, art: CommonSurfaces) {
  const { m, b, solid } = w;
  const water = new THREE.MeshStandardMaterial({ name: 'Vittoriano / vasche', color: '#729997',
    roughness: .48, roughnessMap: art.marble, metalness: .21 });
  const flow = plaque('Vittoriano / cascate', 512, 256, c => {
    c.fillStyle = '#91aeac';
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = i % 5 ? '#ecfafc88' : '#39565778';
      c.fillRect(i * 121.17 % 512, i * 431.662 % 256, i % 3 + 1, 4 + i % 63);
    }
  });
  flow.roughness = .23;
  for (const side of sides) {
    const z = side * 47.753;
    const at: Vec3 = [19.274, 0, z], { link, oval } = carving(w, at, 1, north);
    for (let i = 0; i < 5; i++) solid('Fontana', [20.135 + i * 1.683, .54, z],
      [1.688, 1.08, 16.67 * Math.sqrt(1 - ((i + .4) / 5) ** 2)]);
    const half = (mat: THREE.Material, shape: Vec2[]) => b.add(mat,
      new THREE.LatheGeometry(shape.map(v => new THREE.Vector2(...v)), 28, 0, Math.PI), at);
    half(m.pale, [[8.325, 0], [8.117, .233], [8.058, .74], [8.21, .831], [8.225, .961],
      [7.778, .965], [7.748, .756]]);
    b.add(water, new THREE.CircleGeometry(7.919, 28, -north, Math.PI).rotateX(-north), [at[0], .795, z]);
    half(flow, [[4.493, .762], [4.331, 1.298], [4.074, 2.473], [3.902, 2.761],
      [3.598, 2.812], [1.967, 2.896], [1.678, 3.487], [0, 3.718]]);
    half(m.grey, [[4.141, 2.542], [4.153, 2.676], [3.944, 2.734]]);
    b.box(m.pale, [20.441, 3.837, z], [2.926, .41, 6.153]);
    solid('Mare', [20.441, 2.011, z], [2.926, 4.06, 6.153]);
    oval(m.white, -.767, 5.123, 1.522, .718, 1.291, .563, .334, 10);
    oval(m.pale, -1.209, 6.534, 1.534, .435, .527, .447, -.224, 9);
    oval(m.white, -1.136, 6.109, 1.783, .293, .491, .376, .213, 8);
    oval(m.pale, -1.316, 6.739, 1.448, .488, .433, .472, .013, 9);
    oval(m.white, -.942, 6.497, 1.902, .102, .141, .134);
    oval(m.pale, .314, 4.379, 1.41, 1.054, .482, .666, -.174, 9);
    for (let j = 0; j < 4; j++) {
      oval(m.pale, -1.348 + j * .109, 6.259 - .126 * Math.sin(j), 1.982, .104, .289, .136, -.138);
      oval(m.white, .478 - j * .287, 4.338, 1.989, .136, .496, .196, .376);
    }
    for (const sign of sides) {
      const shade = sign < 0 && side > 0;
      const elbow: Vec3 = shade ? [-.304, 6.433, 1.835] : [sign > 0 ? -1.856 : -.072, 5.063, 1.826 + sign * .219];
      const hand: Vec3 = shade ? [-1.115, 6.808, 1.992] : [sign > 0 ? -2.379 : .223, 4.425, 1.66 + sign * .252];
      link(m.white, [-1.19, 5.707, 1.497 + sign * .483], elbow, .27, .189, 7);
      link(m.white, elbow, hand, .203, .131, 7);
      oval(m.white, ...hand, .267, .151, .183);
      oval(m.white, ...elbow, .194, .199, .179);
      const knee: Vec3 = [1.123, sign > 0 ? 4.718 : 5.034, 1.638 + sign * .443];
      oval(m.pale, ...knee, .32, .322, .344);
      link(m.white, [-.426, 4.387, 1.346 + sign * .352], knee, .484, .316, 8);
      link(m.pale, knee, [2.682, 4.21, knee[2]], .347, .164, 7);
      oval(m.white, 2.733, 4.327, knee[2], .179, .287, .171, .327);
      b.box(m.pale, [19.461, 2.884, z + sign * 4.47], [.975, .416, 3.618]);
    }
    oval(m.pale, -2.392, 4.263, 1.799, .461, .392, .547, 0, 8);
    oval(m.white, -2.397, 4.176, 2.161, .212, .229, .359, -.142, 8);
    if (side > 0) oval(m.white, -2.427, 4.196, 1.661, .516, .457, .439, .271, 8);
  }
}

function gardens(w: Site) {
  const { m, b, s } = w;
  const grass = s.finish('stone', '#606b3b');
  for (const side of sides) {
    const at: Vec3 = [19.03, .037, 22.317 * side], angle = side > 0 ? -north : 0;
    b.add(grass, new THREE.CircleGeometry(1, 36, angle, north).scale(39.775, 35.319, 1).rotateX(-north), at);
    for (const [r, outer, surface] of [[.995, 1.057, m.pale], [.763, .791, m.red], [.79, .808, m.white]] as const)
      b.add(surface, new THREE.RingGeometry(r, outer, 30, 1, angle + (r < .9 ? .364 : 0), r < .9 ? .783 : north)
        .scale(39.775, 35.319, 1).rotateX(-north), [at[0], .059, at[2]]);
  }
}

function firstBalustrade(w: Site, side: number) {
  const { b, m, solid } = w;
  rail(w, seas, [18.676, side * 39.161], [18.676, side * 56.213]);
  rail(w, seas, [5, side * 56.211], [19, side * 56.211]);
  rail(w, doors, [-14.993, side * 56.211], [-4, side * 56.211]);
  for (const [y, h, d] of [[.774, 1.548, .488], [3.711, .336, .699], [4.98, .331, .537], [13.461, .472, .365]])
    b.box(m.pale, [19 + d / 2, y, side * 47.747], [d, h, 17.524]);
  panel(w, m.festoon, [19.056, 4.351, side * 47.749], 17.477, .881, 7);
  for (const sign of sides) {
    const z = side * (47.75 + sign * 9.033);
    const p = point([19.249, 0, z], 0), high = 15.749;
    solid('Gruppo marmoreo', p(0, high * .5), [3.53, high, 3.53]);
    for (const [lo, hi, d] of [[0, 2.316, 3.831], [2.316, 3.627, 3.662], [3.627, 5.498, 3.422],
      [5.498, 14.927, 3.126], [14.927, 15.284, 3.492], [15.284, high, 3.831]])
      b.box(hi === 14.927 ? m.block : m.pale, p(0, .5 * (lo + hi)), [d, hi - lo, d]);
    const pose = side + sign * 2 + 4;
    figure(w, p(-.285, high + .439), 5.381, sign * .51, m.white, pose, 'none', true);
    for (const flank of sides) figure(w, p(.528, high, flank * .859), 3.817 + flank * .237,
      -flank * .829, m.pale, flank + pose);
  }
}

function terraces(w: Site) {
  const { b, m, solid } = w;
  b.box(m.shade, [61.225, .011, 0], [.424, .022, 41]);
  const gate = new THREE.PlaneGeometry(.352, 40.816).rotateX(-north);
  const uv = gate.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 84);
  b.add(m.grille, gate, [61.225, .029, 0]);
  flight(w, [61, 0, 0], [45.64, altar / 2, 0], 41, 32, true);
  deck(w, 'Ripiano', altar / 2, 42.36, 45.64, -20.5, 20.5, 3.42);
  flight(w, [42.36, altar / 2, 0], [27, altar, 0], 41, 32, true);
  deck(w, 'Altare della Patria', altar, 5, 27, -22, 22, 7.35);
  deck(w, 'Vittorio Emanuele II', king, -15, 6.15, -15, 15, 5.52);
  for (const side of sides) {
    const p = point([44, 0, side * 21.172], 0);
    const pier: Vec3 = [3.342, altar / 2 + 1.32, 1.381];
    b.box(m.block, p(0, pier[1] / 2), pier);
    solid('Leone', p(0, pier[1] / 2), pier);
    lion(w, p(0, pier[1]));
    deck(w, 'Altare della Patria', altar, 5, 19, side * 26 - 4, side * 26 + 4, 7.116);
    // The two outer corners turn through 45° toward the stairs above the fountains.
    const corner: Vec3 = [19, altar / 2, 22 * side], dim: Vec3 = [8 * Math.SQRT2, altar, 8 * Math.SQRT2];
    b.box(m.block, [19, corner[1] - .004, corner[2]], [dim[0], altar - .008, dim[2]], 0, north / 2);
    solid('Angolo', corner, dim, north / 2, true);
    rail(w, altar, [26.804, 21.781 * side], [18.824, 29.761 * side]);
    flight(w, [12, altar, side * 30], [12, seas, side * 39], 14, 20);
    deck(w, 'Fontana', seas, 5, 19, side * 47.75 - 8.75, side * 47.75 + 8.75, 5.16);
    flight(w, [5, seas, side * 47.75], [-4, doors, side * 47.75], 17.5, 20);
    deck(w, 'Porta', doors, -15, -4, side * 44.75 - 11.75, side * 44.75 + 11.75, 5.571);
    flight(w, [-9.5, doors, side * 33], [-9.5, king, side * 15], 11, 36);
    entrance(w, side);
    firstBalustrade(w, side);
  }
}

export async function buildVittoriano(s: Studio, art: CommonSurfaces, pause?: () => Promise<void>) {
  const w = site(s, art);
  await pause?.();
  terraces(w);
  await pause?.();
  gardens(w);
  fountains(w, art);
  await pause?.();
  const cloth = ['#068752', '#fffcf6', '#d11e32'].map(color => {
    const mat = s.finish('cloth', color).clone();
    mat.side = THREE.DoubleSide;
    return mat;
  });
  for (const side of sides) standard(w, side, cloth);
  buildAltar(w);
  equestrian(w);
  await pause?.();
  buildOrders(w);
  await pause?.();
  w.b.finish(s.root, 'Vittoriano · Piazza Venezia');
}
