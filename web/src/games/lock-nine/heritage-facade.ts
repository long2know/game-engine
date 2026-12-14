import * as THREE from 'three';
import type { SlidingDoor, Vec2, Vec3 } from '../../scene';
import { cutout, enamelSign, wedge } from './heritage-architecture';
import { civicRoof, worksRoof } from './heritage-facade-roof';
import {
  baths, bathWindows, gallery, galleryWindows, gardenDoors, link, southWindows, wash, washWindows, type Opening,
} from './heritage-layout';
import { surface, VistaMesh } from './heritage-vista-mesh';

const ashlar = 0xcbb493, light = 0xddc8a3, shade = 0xa38d71, iron = 0x355454, brass = 0xc49c61;
const lime = 0xbc9373, face = .205;

// U is the same running coordinate as the openings in the floor plan. Depth is positive *outside*.
function elevation(mesh: VistaMesh, axis: 'x' | 'z', at: number, direction = 1) {
  const point = (u: number, y: number, d: number): Vec3 => {
    const plane = at + direction * d;
    return axis === 'x' ? [plane, y, u] : [u, y, plane];
  };
  const box = (u: number, y: number, width: number, height: number, front: number, color: number,
    back = .16, finish = surface.stone) => {
    const size: Vec3 = axis === 'x' ? [front - back, height, width] : [width, height, front - back];
    mesh.box(point(u, y, (front + back) / 2), size, color, finish);
  };
  const profile = (u: number, points: Vec2[], front: number, color: number, back = .16, finish = surface.stone) => {
    const stone = cutout(points, front - back);
    if (axis === 'x') stone.rotateY(-Math.PI / 2);
    mesh.add(stone.translate(...point(u, 0, (front + back) / 2)), color, finish);
  };
  const masonry = (start: number, end: number, height: number, low = -.09) =>
    box((start + end) / 2, (height + low) / 2, end - start, height - low, face, lime, .16, surface.courses);
  const sign = (parent: THREE.Group, label: string, u: number, y: number, d: number, w: number, h: number) => {
    const lettering = enamelSign(label, w, h);
    lettering.position.set(...point(u, y, d));
    lettering.rotation.y = axis === 'x' ? direction * Math.PI / 2 : direction === 1 ? 0 : Math.PI;
    parent.add(lettering);
  };
  return { mesh, axis, point, box, profile, masonry, sign };
}

type Wall = ReturnType<typeof elevation>;

function bay(wall: Wall, opening: Opening, height: number, door?: SlidingDoor) {
  const { box, profile } = wall;
  const { center, width, bottom, top, rise } = opening;
  const half = width / 2, spring = top - rise, transom = door?.height ?? bottom;
  const small = width < 1.6, band = small ? .132 : .204;
  const crown: Vec2[] = Array.from({ length: 33 }, (_, i) => {
    const a = i * Math.PI / 32;
    return [half * Math.cos(a), spring + rise * Math.sin(a)];
  });
  profile(center, crown.concat([[-half, height], [half, height]]), face, lime, .16, surface.courses);
  if (!door) {
    wall.masonry(center - half, center + half, bottom);
    box(center, bottom - .045, width + .46, .148, .352, light, .066);
    box(center, bottom - .151, width + .29, .075, .314, ashlar);
  }
  const count = small ? 9 : 15;
  for (let i = 0; i < count; i++) {
    const key = i === (count - 1) / 2;
    const a = Math.PI * i / count + .003, b = Math.PI * (i + 1) / count - .003;
    profile(center, wedge(half - .032, spring, rise - .032, key ? band * 1.48 : band, a, b),
      key ? .332 : .272, key ? light : [0xcbb594, 0xc7b18f, 0xd2ba96][i % 3], .119);
  }
  profile(center, wedge(half - .059, spring, rise - .059, .047, 0, Math.PI, 32), .289, light, .19);
  for (const side of [-1, 1]) {
    const u = center + side * (half + band / 2 - .032);
    box(u, (spring + bottom) / 2, band, spring - bottom, .272, ashlar, .138);
    box(center + side * (half - .036), (spring + bottom) / 2, .047, spring - bottom, .289, light, .19);
    box(u, spring, band + .109, .104, .314, light);
    if (door) box(u, .194, band + .071, .388, .323, ashlar);
  }
  // Rebates on the garden face meet the same glass and glazing bars as the room-side frames.
  const d = small ? .194 : .059;
  const sash = (u: number, y: number, w: number, h: number) =>
    box(center + u, y, w, h, d + .052, iron, d, surface.plain);
  profile(center, wedge(half - .076, spring, rise - .076, .056, 0, Math.PI, 32), d + .061, iron, d, surface.plain);
  for (const u of [-half + .051, -.61 * half, 0, .61 * half, half - .051])
    sash(u, (transom + spring) / 2, .047, spring - transom);
  sash(0, spring - .05, width - .071, .046);
  if (!door) {
    sash(0, bottom + .042, width - .069, .046);
    box(center, bottom + .89, width - .08, .027, d + .058, brass, d, surface.plain);
  }
}

function porch(parent: THREE.Group, wall: Wall, u: number, door: SlidingDoor) {
  const { mesh, point, box, axis } = wall;
  const { width, height: h } = door;
  const span = width + .81;
  const roof = new THREE.BoxGeometry(span, .064, .715).rotateX(.148);
  if (axis === 'x') roof.rotateY(Math.PI / 2);
  mesh.add(roof.translate(...point(u, h + .307, .536)), 0x517873, surface.stone);
  box(u, h + .137, span - .12, .226, .836, iron, .756, surface.plain);
  box(u, h + .024, span - .084, .037, .861, brass, .72, surface.plain);
  mesh.stem(point(u - span / 2, h + .262, .881), point(u + span / 2, h + .262, .881), .041, .041, iron, 10);
  wall.sign(parent, axis === 'x' ? 'Water Gallery' : 'Cypress Baths', u, h + .14, .846, width + .21, .189);
  for (const side of [-1, 1]) {
    const x = u + side * (width / 2 + .246);
    box(x, h - .067, .097, .678, .337, iron, .247, surface.plain);
    box(x, h + .051, .076, .096, .783, iron, .293, surface.plain);
    mesh.stem(point(x, h - .349, .31), point(x, h + .032, .729), .024, .024, iron, 8);
    const scroll = new THREE.TorusGeometry(.092, .012, 6, 22);
    if (axis === 'z') scroll.rotateY(Math.PI / 2);
    mesh.add(scroll.translate(...point(x, h - .101, .44)), brass);
    const pendant = point(x, h, .783);
    mesh.lathe(pendant, [[0, -.208], [.044, -.194], [.079, -.146], [.09, -.087], [.076, -.047]], 0xffe0a5);
    mesh.lathe(pendant, [[.094, -.066], [.103, -.053], [.064, -.038], [.036, -.01], [.035, .024]], iron);
  }
}

function plinth({ box }: Wall, start: number, end: number) {
  const u = (start + end) / 2, w = end - start;
  box(u, .168, w, .482, .26, shade, .17, surface.courses);
  box(u, .438, w, .095, .298, ashlar);
  box(u, .507, w, .053, .267, light);
}

function drain({ mesh, point }: Wall, u: number, height: number) {
  const p = (y: number, depth = .299) => point(u, y, depth);
  mesh.stem(p(.174), p(height - .706), .046, .046, iron, 10);
  mesh.stem(p(.185), p(.055, .349), .046, .052, iron, 10);
  for (const y of [.248, 1.94, 3.91, height - .925]) {
    mesh.stem(p(y - .033), p(y + .033), .057, .057, 0x697369, 10);
    mesh.stem(p(y, .184), p(y), .034, .034, iron, 6);
  }
  mesh.lathe(p(height - .78), [[.051, 0], [.054, .09], [.125, .17], [.131, .30],
    [.149, .307], [.149, .345], [.121, .346], [.112, .202]], iron, surface.plain, 12);
}

function frontage(parent: THREE.Group, wall: Wall, start: number, end: number, height: number,
  bays: Opening[], title: string, door?: SlidingDoor) {
  const { masonry, box } = wall;
  let last = start, base = start;
  const piers = [start + .35];
  for (const [i, opening] of bays.entries()) {
    const { center, width, bottom } = opening;
    masonry(last, center - width / 2, height);
    bay(wall, opening, height, bottom === 0 ? door : undefined);
    last = center + width / 2;
    if (bottom === 0 && door) {
      plinth(wall, base, center - width / 2);
      base = last;
      porch(parent, wall, center, door);
    }
    if (i > 0) piers.push((bays[i - 1].center + center) / 2);
  }
  masonry(last, end, height);
  plinth(wall, base, end);
  piers.push(end - .35);
  for (const u of piers) {
    box(u, (height - 1.1) / 2, .397, height - 2.01, .249, ashlar, .162, surface.courses);
    box(u, .281, .54, .616, .318, shade);
    box(u, .622, .504, .094, .328, light);
    box(u, height - 1.632, .502, .11, .281, ashlar);
    box(u, height - 1.512, .618, .138, .321, light);
  }
  for (const u of [start + .91, end - .91]) drain(wall, u, height);
  const middle = (start + end) / 2, y = height - .995;
  const span = Math.min(7.31, (end - start) * .398);
  box(middle, y, span + .235, .655, .307, light);
  box(middle, y, span + .092, .551, .339, iron, .286);
  wall.sign(parent, title, middle, y, .351, span, .492);
}

function returnGrille({ mesh, point, box }: Wall, x: number, y: number, radius: number) {
  mesh.stem(point(x, y, .201), point(x, y, .246), radius, radius, 0x273a37, 32);
  mesh.add(new THREE.TorusGeometry(radius + .028, .082, 8, 44).translate(...point(x, y, .235)), ashlar, surface.stone);
  const r = radius - .048;
  for (let i = -4; i <= 4; i++)
    box(x, y + i * r / 5, 2 * r * Math.sqrt(1 - (i / 5) ** 2), .053, .285, iron, .236);
}

function works(mesh: VistaMesh) {
  // Garden-side skins only. Keep the original W1 passage and the full louver aperture clear.
  const south = elevation(mesh, 'z', 5.54), east = elevation(mesh, 'x', 6.04);
  const h = 6.65;
  south.masonry(-6.2, -1.49, h);
  south.masonry(-1.49, 1.49, h, 2.67);
  south.masonry(1.49, 6.2, h);
  east.masonry(-8.13, -4.515, h);
  east.masonry(1.485, 5.745, h);
  east.masonry(-4.515, 1.485, 1.82);
  east.masonry(-4.515, 1.485, h, 5.66);
  for (const z of [-4.59, 1.56]) east.box(z, 3.74, .176, 3.99, .311, ashlar);
  for (const y of [1.758, 5.712]) east.box(-1.515, y, 6.47, .169, .333, light);

  for (const [wall, center, span, piers] of [
    [south, 0, 12.4, [-5.89, -1.98, 1.98, 5.89]],
    [east, -1.19, 13.9, [-7.79, -5.03, 2.06, 5.37]],
  ] as const) {
    for (const u of piers) {
      wall.box(u, 3.061, .354, 6.2, .266, ashlar, .16, surface.courses);
      wall.box(u, 6.07, .548, .181, .326, light);
    }
    wall.box(center, 6.176, span, .104, .345, light);
    wall.box(center, 6.387, span, .33, .269, shade);
    wall.box(center, 6.556, span, .16, .397, ashlar);
  }
  for (const x of [-3.94, 0, 3.94]) returnGrille(south, x, 4.47, x === 0 ? .936 : .699);
  drain(east, 4.93, h);
  worksRoof(mesh, lime);
}

function returns(mesh: VistaMesh) {
  // Only clad the exposed parts of shared walls, never the link, pool or Pump Works passages.
  const north = elevation(mesh, 'z', baths.near, -1);
  const west = elevation(mesh, 'x', baths.left, -1);
  const end = elevation(mesh, 'z', gallery.near, -1);
  const rear = elevation(mesh, 'x', gallery.left, -1);
  for (const side of [-1, 1]) {
    const extent = (a: number, b: number) => side > 0 ? [a, b] as const : [-b, -a] as const;
    north.masonry(...extent(gallery.right + .16, baths.right + .16), baths.height);
    end.masonry(...extent(1.48, gallery.right + .16), gallery.height);
    returnGrille(north, side * (gallery.right + baths.right) / 2, 3.68, .658);
  }
  north.masonry(gallery.left - .16, gallery.right + .16, baths.height, gallery.height);
  end.masonry(-1.48, 1.48, gallery.height, 2.67);
  plinth(north, gallery.right + .16, baths.right + .16);
  west.masonry(baths.near - face, wash.far + .16, baths.height, wash.height + .24);
  west.masonry(wash.far + .16, baths.far + face, baths.height);
  rear.masonry(gallery.near - face, link.near - .16, gallery.height);
  rear.masonry(link.near - .16, link.far + .16, gallery.height, link.height + .27);
  rear.masonry(link.far + .16, gallery.far - .16, gallery.height);

  const court = elevation(mesh, 'x', wash.left, -1);
  let last = wash.near - face;
  for (const opening of washWindows) {
    court.masonry(last, opening.center - opening.width / 2, wash.height);
    bay(court, opening, wash.height);
    last = opening.center + opening.width / 2;
  }
  court.masonry(last, wash.far + face, wash.height);
  elevation(mesh, 'z', wash.near, -1).masonry(wash.left - .16, wash.right, wash.height);
  elevation(mesh, 'z', wash.far).masonry(wash.left - .16, wash.right - .16, wash.height);
  elevation(mesh, 'x', wash.right).masonry(link.far + .16, baths.near - .16, wash.height);
  elevation(mesh, 'z', link.near, -1).masonry(link.left, link.right - .16, link.height);
  elevation(mesh, 'z', link.far).masonry(link.left, link.right - .16, link.height);
  for (const room of [wash, link]) {
    const overhang = room === wash ? .29 : 0;
    mesh.box([(room.left + room.right - overhang) / 2, room.height + .265, (room.near + room.far) / 2],
      [room.right - room.left + overhang, .105, room.far - room.near + .58], 0x52746d, surface.stone);
  }
}

export function addHeritageFacade(parent: THREE.Group, material: THREE.ShaderMaterial) {
  const mesh = new VistaMesh();
  frontage(parent, elevation(mesh, 'x', gallery.right), gallery.near - face, gallery.far - .16,
    gallery.height, galleryWindows, 'Lock Nine  ·  River Works', gardenDoors[0]);
  frontage(parent, elevation(mesh, 'x', baths.right), baths.near - face, baths.far + face,
    baths.height, bathWindows, 'Cypress  Municipal  Baths');
  frontage(parent, elevation(mesh, 'z', baths.far), baths.left - .16, baths.right + .16,
    baths.height, southWindows, 'Cypress Baths', gardenDoors[1]);
  returns(mesh);
  works(mesh);
  civicRoof(mesh, gallery, true);
  civicRoof(mesh, baths, false);
  return mesh.finish(parent, 'Water Gallery and Cypress Baths / canal elevations', material);
}
