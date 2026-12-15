import * as THREE from 'three';
import { barrel } from './basilica-masonry';
import { frontYard, type Front } from './piazza-facade-art';
import { arch, frame, gable, innerBay, orders, outerBay } from './piazza-facade-orders';
import { plaque, relief, saint, sides, up, type Yard } from './piazza-stone';

// Front-local dimensions shared with the portico at the z=0 join.
export { innerBay, outerBay };
export const gateWidth = 3.2, innerGateWidth = 1.904, outerGateWidth = 2.658;
export const innerGateHeight = 2.619, outerGateHeight = 2.774;
export const belfry = { axis: 25.663, radius: 1.878, spring: 6.177 };

function wall({ b, m, s }: Front) {
  for (const side of sides) {
    const span = 30.1 - gateWidth / 2;
    // The iron leaves stop the walker, but not light or sight through the bars.
    s.solid(`Maderno veneer ${side}`, [side * (30.1 - span / 2), 4, .26], [span, 8, .52]);
    const pier = (left: number, right: number) => {
      const x = side * (right + left) / 2, width = right - left;
      b.box(m.sand, [x, 4, .132], [width, 8, .264]);
      b.box(m.limestone, [x, .234, .159], [width, .468, .318]);
      b.box(m.pale, [x, .515, .173], [width, .096, .346]);
    };
    let edge = gateWidth / 2;
    for (const [axis, width, height] of [
      [innerBay, innerGateWidth, innerGateHeight], [outerBay, outerGateWidth, outerGateHeight],
    ]) {
      pier(edge, axis - width / 2);
      b.box(m.sand, [side * axis, (8 + height) / 2, .132], [width, 8 - height, .264]);
      edge = axis + width / 2;
    }
    const { axis, radius } = belfry;
    pier(edge, axis - radius);
    pier(axis + radius, 30.1);
    for (const [l, r] of [[22.255, axis - radius], [axis + radius, 30.065]])
      b.box(m.limestone, [side * (l + r) / 2, 7.607, .144], [r - l, 14.58, .288]);
    b.box(m.limestone, [side * axis, 11.47, .144], [2 * radius, 6.92, .288]);
  }
  b.box(m.sand, [0, 11.462, .128], [60.2, 6.924, .256]);
  b.box(m.limestone, [0, 6.835, .274], [gateWidth + .07, 2.332, .548]);
  for (const [y, h, d, mat] of [
    [5.932, .147, .587, m.limestone], [6.107, .213, .639, m.sand],
    [6.245, .07, .748, m.pale], [6.359, .172, .835, m.limestone],
    [8.969, .129, .453, m.limestone], [9.093, .125, .512, m.pale],
  ] as const) b.box(mat, [0, y, d / 2], [44.684, h, d]);
}

function smallColumn({ b, m }: Front, x: number, z: number, loggia: boolean) {
  const y = loggia ? 9.356 : 0, h = loggia ? 3.846 : 5.655;
  const r = loggia ? .165 : .204, top = y + h;
  b.turned(m.pale, [x, y, z], up, [[r * 1.36, 0], [r * 1.36, .162],
    [r * 1.21, .235], [r, .306], [r * 1.17, .354], [r, .412]], 12);
  b.cylinder(loggia ? m.sand : m.grey, [x, y + h / 2, z], r * .867, h - .743, up, 14, r);
  b.turned(m.pale, [x, top, z], up, [[r, -.421], [r * 1.187, -.367], [r, -.277],
    [r * 1.49, -.121], [r * 1.53, -.074]], 12);
  b.box(m.white, [x, top - .047, z], [3.169 * r, .115, 2.77 * r]);
  for (const side of sides) b.add(m.pale, new THREE.TorusGeometry(.451 * r, .184 * r, 5, 9),
    [x + side * r, top - .191, z + r]);
}

function gate({ b, m }: Front, x: number, width: number, y: number, h: number) {
  if (x !== 0) {
    const n = Math.ceil(width / .145), leaf = y - h / 2;
    for (let i = 1; i < n; i++)
      b.box(m.iron, [x + width * (i / n - .5), leaf / 2, .704], [.03, leaf, .058]);
    b.box(m.iron, [x, .731, .737], [width, .081, .083]);
    b.box(m.iron, [x, leaf / 2, .768], [.087, leaf, .085]);
    b.box(m.iron, [x, y + h / 2 + .023, .411], [width, .051, .822]);
  }
  for (const side of sides) {
    b.box(m.iron, [x + side * (width * .5 + .046), (y + h * .5) / 2, .786], [.092, y + h * .5, .126]);
    b.box(m.iron, [x, y + side * h * .5, .788], [width, .071, .118]);
  }
  b.plane(m.grille, [x, y, .812], [width, h]);
}

// Three trabeated gates on ancient columns, alternating with two smaller
// arched gates. The actual bronze basilica doors stand inside the atrium.
function entrance(w: Front, x: number) {
  const { b, m, s } = w, central = x === 0, width = central ? gateWidth : outerGateWidth;
  if (!central) {
    b.box(m.recess, [x, (5.67 + outerGateHeight) / 2, .399], [width + .175, 5.67 - outerGateHeight, .146]);
    s.solid(`Atrium gate ${x}`, [x, 3, .488], [3.741, 6, .976]);
  }
  for (const side of sides) {
    const u = x + side * (width / 2 + .248);
    b.box(m.limestone, [u, 2.829, .298], [.496, 5.658, .596]);
    smallColumn(w, u, .866, false);
    if (central) s.solid(`Loggia jamb ${side}`, [u, 4, .588], [.496, 8, 1.176]);
  }
  b.box(m.white, [x, 5.686, .579], [width + 1.204, .112, 1.156]);
  b.box(m.limestone, [x, 5.831, .563], [width + 1.251, .183, 1.124]);
  b.box(m.pale, [x, 5.985, .623], [width + 1.367, .125, 1.238]);
  gate(w, x, width, central ? 3.563 : outerGateHeight - .356, central ? .773 : .712);
  if (central) {
    b.box(m.pale, [0, 7.439, .618], [3.001, 1.589, .315]);
    w.sculpture('keys', [0, 7.439, .787], [3.003, 1.591], .096);
    for (const y of [6.63, 8.235]) b.box(m.white, [0, y, .61], [2.529, .075, .496]);
  } else frame(w, [x, 7.411, .397], 1.908, 1.032, m.recess);
}

function archedGate(w: Front, x: number) {
  const { b, m, s } = w;
  s.solid(`Arched gate ${x}`, [x, 3, .488], [3.609, 6, .976]);
  const r = innerGateWidth / 2;
  arch(w, [x, innerGateHeight, .529], r, r, .184, .322, m.recess);
  gate(w, x, innerGateWidth, innerGateHeight - .319, .687);
  for (const side of sides) {
    b.box(m.limestone, [x + side * 1.053, 1.319, .567], [.202, 2.638, .59]);
    b.box(m.pale, [x + side * 1.194, 1.995, .569], [.086, 3.99, .679]);
  }
  b.box(m.white, [x, 3.743, .853], [.278, .371, .318]);
  w.sculpture('swags', [x, 3.293, .924], [2.261, 1.232], .078);
  w.sculpture('key', [x, 3.725, 1.019], [.324, .414], .061);
  b.box(m.limestone, [x, 3.982, .593], [2.848, .231, .842]);
  b.box(m.sand, [x, 4.929, .393], [2.519, 1.667, .359]);
  w.sculpture('garland', [x, 4.899, .584], [2.426, 1.235], .094);
  b.box(m.white, [x, 5.767, .571], [2.805, .154, .837]);
  frame(w, [x, 7.447, .427], 1.66, 1.128, m.recess);
}

function balcony({ b, m }: Front, x: number, w: number, z: number, projecting: boolean) {
  const y = 9.191;
  if (projecting) for (let j = 0; j < 4; j++) {
    const u = x + (j - 1.5) * (w - .49) / 3;
    b.box(m.limestone, [u, y - .591, z * .475], [.41, .587, z * .791]);
    b.box(m.white, [u, y - .399, z * .526], [.498, .137, z * .87]);
    b.cylinder(m.pale, [u, y - .573, z * .845], .183, .422, [1, 0, 0], 8);
  }
  b.box(m.limestone, [x, y - .214, z * .52], [w + .217, .311, z + .23]);
  b.box(m.white, [x, y - .038, z * .526], [w + .281, .115, z + .286]);
  b.box(m.pale, [x, y + .108, z], [w, .193, .43]);
  b.box(m.white, [x, y + .839, z], [w + .126, .142, .43]);
  const panels = projecting ? 3 : 2;
  for (let i = 0; i <= panels; i++) {
    const left = x + (i / panels - .5) * (w - .22);
    b.box(m.pale, [left, y + .483, z], [.223, .607, .33]);
    if (i === panels) break;
    for (let j = 0; j < 5; j++) b.turned(m.white, [left + .116 + (j + .5) * ((w - .22) / panels - .232) / 5,
      y + .19, z], up, [[.064, 0], [.04, .092], [.084, .236], [.046, .443], [.067, .593]], 6);
  }
}

function hood(w: Front, x: number, y: number, z: number, half: number) {
  const { b, m } = w;
  arch(w, [x, y, z], half, half * .341, .151, .376, m.dusk);
  b.box(m.pale, [x, y, z + .159], [half * 2, .145, .454]);
  for (const side of sides) b.box(m.white, [x + side * (half - .161), y - .022, z + .229], [.592, .192, .662]);
}

function loggia(w: Front, x: number, flanking = false) {
  const { b, m } = w;
  const centre = x === 0, r = centre ? 1.043 : .913, y = 12.462;
  const front = centre ? .771 : .513;
  b.box(centre ? m.verde : m.sand, [x, 11.674, front - .123], [3.568, 4.687, .206]);
  if (centre) {
    w.sculpture('green', [0, 11.73, front + .009], [3.58, 4.253]);
    w.sculpture('cherub', [0, 14.06, front + .45], [1.447, .409], .082);
    w.sculpture('key', [0, y + r + .13, front + .441], [.345, .471], .038);
  }
  b.plane(m.arched, [x, (y + r + 9.184) / 2, front + .056], [r * 2, y + r - 9.184]);
  arch(w, [x, y, front + .029], r, r, .19, .203);
  for (const side of sides) {
    b.box(m.limestone, [x + side * (r + .093), 10.908, front + .123], [.186, 3.163, .221]);
    b.box(m.pale, [x + side * (r + .162), 10.918, front + .212], [.076, 3.161, .112]);
    b.box(m.limestone, [x + side * (r + .526), 13.493, front + .291], [.438, .751, .364]);
    smallColumn(w, x + side * (r + .526), front + .344, true);
    if (centre) {
      b.box(m.rose, [side * 2.032, 10.972, .581], [.335, 3.114, .414]);
      w.sculpture('red', [side * 2.032, 10.972, .804], [.338, 3.106]);
      for (const h of [9.357, 12.557]) b.box(m.pale, [side * 2.032, h, .632], [.484, .144, .533]);
    }
  }
  b.box(m.pale, [x, y + r + .142, front + .293], [.284, .358, .27]);
  hood(w, x, 13.864, front + .153, r + .763);
  balcony(w, x, centre ? 4.062 : 3.493, centre ? 2.264 : flanking ? 1.118 : 1.843, !flanking);
}

function niche(w: Front, x: number, bottom: number, spring: number, glass: boolean) {
  const { b, m } = w, r = .765;
  // A hollow half-cylinder and conch catch the light on the inside of the recess.
  const shell = new THREE.PlaneGeometry(1, 1, 12, 6);
  const p = shell.getAttribute('position'), uv = shell.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const a = (uv.getX(i) - .5) * Math.PI, t = uv.getY(i);
    const v = Math.max(0, t * 6 - 1) * Math.PI / 10;
    p.setXYZ(i, r * Math.sin(a) * Math.cos(v), t === 0 ? bottom : spring + r * Math.sin(v),
      .77 - .409 * Math.cos(a) * Math.cos(v));
  }
  shell.computeVertexNormals();
  b.add(m.sand, shell, [x, 0, 0]);
  arch(w, [x, spring, .445], r, r, .151, .371);
  for (const sign of sides) {
    const high = bottom < 5 ? 5.575 : 13.914;
    b.box(m.limestone, [x + sign * (r + .087), (bottom + spring) / 2, .569],
      [.179, spring - bottom, .493]);
    b.box(m.pale, [x + sign * (r + .292), (bottom + high) / 2, .531], [.16, high - bottom, .611]);
    b.box(m.white, [x + sign * (r + .292), high - .384, .829], [.264, .628, .419]);
    b.box(m.limestone, [x + sign * (r + .292), high - .664, .871], [.325, .137, .488]);
  }
  if (glass) {
    b.plane(m.sash, [x, (bottom + spring) / 2, .79], [2 * r, spring - bottom]);
    b.box(m.limestone, [x, spring, .728], [1.588, .174, .392]);
  }
  if (bottom < 5) {
    b.box(m.pale, [x, bottom, .52], [2.876, .155, 1.022]);
    for (const sign of sides) b.box(m.limestone, [x + sign * 1.12, bottom - .233, .67], [.259, .391, .606]);
    hood(w, x, 5.561, .637, 1.632);
    w.sculpture('cherub', [x, 5.79, .961], [1.801, .42], .059);
    frame(w, [x, 7.428, .417], 1.423, 1.019, m.sand);
  } else {
    gable(w, [x, 13.933, .748], 2.839, .621);
    balcony(w, x, 2.423, 1.04, false);
  }
}

function endBay(w: Front, side: number) {
  const { b, m, s } = w, x = side * belfry.axis;
  const { radius: r, spring } = belfry;
  const ceiling: [number, number][] = Array.from({ length: 25 }, (_, j) =>
    [r * Math.cos(Math.PI * j / 24), spring + r * Math.sin(Math.PI * j / 24)]);
  relief(b, m.limestone, [x, 0, 0], [...ceiling, [-r, 8.28], [r, 8.28]], .446);
  arch(w, [x, spring, .427], r, r, .247, .753);
  b.add(m.sand, barrel(r, 7.59, 32), [x, spring, .464]);
  for (const depth of [.586, -2.15, -4.95, -7]) {
    arch(w, [x, spring, depth], r - .143, r - .143, .176, .235);
    for (const sign of sides) {
      const u = x + sign * (r - .064);
      b.box(m.pale, [u, spring / 2, depth + .12], [.157, spring, .283]);
      for (const y of [.24, 5.97]) b.box(m.white, [u, y, depth + .12], [.282, .385, .391]);
    }
  }
  b.box(m.grey, [x, -.135, -3.619], [r * 2, .265, 7.27]);
  for (const y of [.073, 1.021, 2.117, 2.497])
    b.box(m.iron, [x, y, .733], [r * 2, .057, .072]);
  for (let j = -11; j <= 11; j++) {
    const u = x + j * .154;
    b.box(m.iron, [u, 1.325, .733], [j % 5 ? .023 : .054, 2.62, .046]);
    b.add(m.bronze, new THREE.OctahedronGeometry(.052).scale(.73, 1.8, .73), [u, 2.663, .733]);
    if (j % 2) b.add(m.iron, new THREE.TorusGeometry(.132, .014, 5, 12), [u, 2.306, .727]);
  }
  s.solid(`Belfry gate ${side}`, [x, 1.36, .733], [2 * r, 2.72, .083]);
  for (const sign of sides) {
    const u = x + sign * (r + .147);
    b.box(m.limestone, [u, spring / 2, .575], [.292, spring, .546]);
    b.box(m.pale, [u, spring - .043, .688], [.898, .221, .862]);
    b.box(m.white, [u, spring - .243, .711], [.722, .211, .641]);
    b.box(m.dusk, [u - sign * .264, 2.899, .545], [.221, 5.797, .182]);
    b.box(m.sand, [u - sign * .154, spring - .551, .657], [.517, .288, .307]);
    b.box(m.pale, [u - sign * .159, spring - .713, .683], [.455, .081, .347]);
  }
  b.box(m.white, [x, spring + r + .152, 1.151], [.293, .446, .287]);
  w.sculpture('key', [x, spring + r + .105, 1.313], [.3, .416], .076);
  loggia(w, x, true);
}

export async function facade(yard: Yard) {
  const w = await frontYard(yard);
  wall(w);
  orders(w);
  entrance(w, 0);
  loggia(w, 0);
  for (const side of sides) {
    archedGate(w, side * innerBay);
    niche(w, side * innerBay, 9.269, 12.388, true);
    entrance(w, side * outerBay);
    loggia(w, side * outerBay);
    const x = side * 17.973;
    niche(w, x, 1.392, 4.02, false);
    niche(w, x, 9.269, 12.456, false);
    w.s.solid(`Niche sill ${side}`, [x, 1.07, .46], [2.829, 2.14, .92]);
    endBay(w, side);
  }
}

export function apostles(w: Yard) {
  const { b, m, s } = w;
  for (const side of sides) {
    const x = side * 28.75, z = 0;
    for (const [width, y, h, stone] of [
      [2.866, .116, .232, m.grey], [2.531, .337, .213, m.sand], [2.182, .54, .223, m.limestone],
      [1.98, 1.298, 1.314, m.pale], [2.179, 2.042, .19, m.white], [1.756, 2.258, .261, m.limestone],
    ] as const) b.box(stone, [x, y, z], [width, h, width]);
    s.solid(`Apostle plinth ${side}`, [x, 1.16, z], [2.866, 2.32, 2.866]);
    const name = side < 0 ? 'S · PETRVS' : 'S · PAVLVS';
    const inscription = plaque(name, 512, 144, c => {
      c.font = 'bold 73px Georgia, serif';
      c.textAlign = 'center';
      c.fillStyle = '#ffedcc';
      c.fillText(name, 258, 102);
      c.fillStyle = '#76543a';
      c.fillText(name, 256, 100);
    });
    b.plane(inscription, [x, 1.309, z + 1], [1.691, .461]);
    saint(w, [x, 2.344, z], 3.188, -.234 * side, side < 0 ? 9 : 5);
  }
}
