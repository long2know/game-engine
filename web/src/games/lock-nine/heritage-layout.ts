import type { PlacedObject, Pose, SceneFile, SlidingDoor, Vec3 } from '../../scene';

export const heritageRooms = ['gallery', 'baths', 'wash', 'link'] as const;
export type HeritageRoom = typeof heritageRooms[number];
export type Finish = 'limestone' | 'plaster' | 'terrazzo' | 'teal' | 'ivory' | 'bronze' | 'pedestal';
export type HeritagePart = PlacedObject & { room: HeritageRoom; material: Finish };

export const gallery = { left: -3.9, right: 3.9, near: 11.6, far: 26, height: 6.32 };
export const baths = { left: -7.5, right: 7.5, near: gallery.far, far: 45.4, height: 7.55 };
export const wash = { left: -12.6, right: baths.left, near: 20.9, far: 35.6, height: 3.45 };
export const link = { left: wash.right, right: gallery.left, near: wash.near, far: 25, height: 3.08 };

export const pool = {
  left: -3.85, right: 3.85, near: 30.75, far: 42.4,
  floor: -.66, water: -.14, tread: .45, rise: .165,
};
export const showers = [
  { head: [-11.54, 2.24, 28.05], near: 26.95, far: 29.53 },
  { head: [-11.54, 2.24, 31.03], near: 29.53, far: 32.48 },
] as const;

export interface Opening {
  center: number;
  width: number;
  bottom: number;
  top: number;
  rise: number;
}

const door = (center: number, width: number, top: number, rise = 0): Opening =>
  ({ center, width, bottom: 0, top, rise });
const windows = (centers: number[], width: number, bottom: number, top: number, rise: number) =>
  centers.map(center => ({ center, width, bottom, top, rise }));

export const worksDoor = door(0, 2.58, 2.26);
export const bathDoor = door(0, 2.88, 3.70, .92);
export const washDoor = door(33.15, 2.62, 3.06, .52);
const linkDoor = door(22.95, 2.70, 2.72, .36);
export const galleryWindows = windows([15.1, 18.6, 22.1], 2.10, 1.02, 4.27, .88);
export const bathWindows = windows([29, 33.2, 37.4, 41.6], 2.55, .92, 5.16, 1.24);
export const southWindows = windows([-4.65, 0, 4.65], 2.60, .98, 5.56, 1.24);
export const washWindows = windows([25.46, 34.21], 1.42, 1.91, 2.94, .36);

galleryWindows[1].bottom = southWindows[1].bottom = 0;
export const gardenDoors: SlidingDoor[] = [
  { id: 'gallery-garden', at: [gallery.right, 0, galleryWindows[1].center], axis: 'x', width: 1.88, height: 2.42 },
  { id: 'baths-garden', at: [southWindows[1].center, 0, baths.far], axis: 'z', width: 2.36, height: 2.60 },
];
export const leafProfile = { meeting: .128, outer: .09, bottom: .576, top: .125, header: .204, recess: .007 };

type ProbeGrid = SceneFile['sky']['probes'];

function interiorGrid(room: typeof gallery, size: Vec3): ProbeGrid {
  return {
    min: [room.left + .29, .15, room.near + .29],
    max: [room.right - .29, room.height - .25, room.far - .29], size,
  };
}

export const heritageGrids: Record<HeritageRoom, ProbeGrid> = {
  gallery: interiorGrid(gallery, [11, 9, 20]),
  baths: interiorGrid(baths, [19, 10, 25]),
  wash: interiorGrid(wash, [8, 6, 20]),
  link: interiorGrid(link, [6, 5, 6]),
};

export const fixtures = {
  gallery: { wall: -3.68, height: 2.60, z: [14.20, 19.09, 24.85], tint: [1.32, .86, .39] },
  baths: { wall: -7.29, height: 2.93, z: [28.50, 37.22, 41.56, 44.65], tint: [1.06, .82, .51] },
  wash: { wall: -12.35, height: 2.62, z: [22.8, 26.52, 30.24, 33.96], tint: [.95, 1.09, .90] },
  link: { wall: -7.36, height: 2.60, z: [21.34], tint: [1.41, .83, .36] },
} satisfies Record<HeritageRoom, { wall: number; height: number; z: number[]; tint: Vec3 }>;

export function lampCenters(room: HeritageRoom): Vec3[] {
  const { wall, height, z } = fixtures[room];
  return z.map(depth => [wall + .316, height - .12, depth]);
}

export const galleryEntry: Pose = {
  id: 'gallery-entry', eye: [0, 1.65, 13.12], yaw: 3.054, pitch: .055,
};
export const heritagePoses: Pose[] = [
  galleryEntry,
  { id: 'gallery-vault', eye: [1.65, 1.65, 23.45], yaw: -.38, pitch: .245 },
  { id: 'gallery-exhibit', eye: [-.85, 1.65, 18.94], yaw: -.81, pitch: .08 },
  { id: 'gallery-window', eye: [1.95, 1.65, 19.1], yaw: 1.36, pitch: -.04 },
  { id: 'baths-entry', eye: [-.42, 1.65, 28.1], yaw: 3.05, pitch: .025 },
  { id: 'baths-reverse', eye: [-5.7, 1.65, 42.85], yaw: .44, pitch: .04 },
  { id: 'baths-window', eye: [5.82, 1.65, 37.4], yaw: 1.57, pitch: -.06 },
  { id: 'baths-south', eye: [.3, 1.65, 43.26], yaw: 3.17, pitch: .03 },
  { id: 'wash-entry', eye: [-8.52, 1.65, 32.88], yaw: -1.03, pitch: .01 },
  { id: 'wash-stall', eye: [-10.74, 1.65, 28.54], yaw: -.96, pitch: .12 },
  { id: 'intake-gauge', eye: [-.12, 1.65, -1.93], yaw: -.114, pitch: .20 },
  { id: 'baths-waterline', eye: [-.42, 1.485, 31.16], yaw: 1.43, pitch: -.46 },
  { id: 'gallery-gate', eye: [2.57, 1.65, galleryWindows[1].center], yaw: Math.PI / 2, pitch: 0 },
  { id: 'baths-gate', eye: [southWindows[1].center, 1.65, 44.07], yaw: Math.PI, pitch: 0 },
];

export function heritageRoomAt(x: number, z: number): HeritageRoom | 'works' | 'garden' {
  if (z > baths.far || (z >= gallery.near && x > (z < baths.near ? gallery.right : baths.right))) return 'garden';
  if (z >= baths.near && x >= baths.left) return 'baths';
  if (z >= wash.near && x < wash.right) return 'wash';
  if (z >= link.near && x < link.right) return 'link';
  return z >= gallery.near ? 'gallery' : 'works';
}

export function composeWalk(scene: SceneFile, startInGallery: boolean,
  gardens?: { objects: PlacedObject[]; poses: Pose[]; gate: SlidingDoor }) {
  const parts = heritageParts();
  if (!gardens) {
    for (const door of gardenDoors) {
      parts.push({
        id: `${door.id}-closed`, room: door.axis === 'x' ? 'gallery' : 'baths', material: 'bronze', solid: true,
        at: [door.at[0], door.height / 2, door.at[2]],
        size: door.axis === 'x' ? [.10, door.height, door.width] : [door.width, door.height, .10],
      });
    }
  }
  const walk = {
    ...scene,
    entrance: startInGallery ? galleryEntry.id : scene.entrance,
    poses: scene.poses.concat(heritagePoses, gardens?.poses ?? []),
    objects: scene.objects.concat(parts, gardens?.objects ?? []),
    doors: gardens ? [...gardenDoors, gardens.gate] : [],
  };
  return { walk, parts };
}

export function heritageParts(): HeritagePart[] {
  const parts: HeritagePart[] = [];
  function box(room: HeritageRoom, id: string, at: Vec3, size: Vec3, material: Finish,
    step = false, visible = true) {
    parts.push({ room, id: `heritage-${id}`, at, size, material, solid: true, step, visible });
  }
  function slab(room: HeritageRoom, id: string, x0: number, x1: number, z0: number, z1: number,
    y = 0, depth = .31, material: Finish = 'terrazzo', step = false) {
    box(room, id, [(x0 + x1) / 2, y - depth / 2, (z0 + z1) / 2], [x1 - x0, depth, z1 - z0], material, step);
  }
  function wall(room: HeritageRoom, name: string, axis: 'x' | 'z', plane: number, lo: number, hi: number,
    top: number, face: Finish, holes: Opening[] = [], depth = .34) {
    function section(id: string, a: number, b: number, y0: number, y1: number) {
      if (b <= a || y1 <= y0) return;
      const mid = (a + b) / 2, y = (y0 + y1) / 2, h = y1 - y0;
      if (axis === 'x') box(room, `${name}-${id}`, [plane, y, mid], [depth, h, b - a], face);
      else box(room, `${name}-${id}`, [mid, y, plane], [b - a, h, depth], face);
    }
    let start = lo;
    for (const [i, opening] of holes.entries()) {
      const a = opening.center - opening.width / 2, b = opening.center + opening.width / 2;
      if (a < start || b > hi || opening.top > top)
        throw new Error(`Heritage wall ${name} has an opening outside its span.`);
      section(`pier-${i}`, start, a, 0, top);
      section(`sill-${i}`, a, b, 0, opening.bottom);
      section(`head-${i}`, a, b, opening.top, top);
      if (opening.bottom > 0) {
        const h = opening.top - opening.bottom, y = opening.bottom + h / 2;
        box(room, `${name}-glass-${i}`,
          axis === 'x' ? [plane, y, opening.center] : [opening.center, y, plane],
          axis === 'x' ? [.12, h, opening.width] : [opening.width, h, .12], face, false, false);
      }
      start = b;
    }
    section('end', start, hi, 0, top);
  }

  slab('gallery', 'gallery-floor', gallery.left, gallery.right, 11.56, gallery.far);
  wall('gallery', 'gallery-north', 'z', gallery.near, gallery.left, gallery.right, gallery.height, 'plaster', [worksDoor]);
  wall('gallery', 'gallery-east', 'x', gallery.right, gallery.near, gallery.far, gallery.height, 'plaster', galleryWindows);
  wall('gallery', 'gallery-west', 'x', gallery.left, gallery.near, gallery.far, gallery.height, 'plaster', [linkDoor]);

  slab('link', 'link-floor', link.left, link.right, link.near, link.far);
  wall('link', 'link-north', 'z', link.near, link.left, link.right, link.height, 'limestone');
  wall('link', 'link-south', 'z', link.far, link.left, link.right, link.height, 'limestone');
  slab('link', 'link-roof', link.left, link.right, link.near, link.far, link.height + .27, .27, 'plaster');

  slab('wash', 'wash-floor', wash.left, wash.right, wash.near, wash.far, 0, .31, 'ivory');
  slab('wash', 'wash-roof', wash.left, wash.right, wash.near, wash.far, wash.height + .24, .24, 'plaster');
  wall('wash', 'wash-north', 'z', wash.near, wash.left, wash.right, wash.height, 'ivory');
  wall('wash', 'wash-south', 'z', wash.far, wash.left, wash.right, wash.height, 'ivory');
  wall('wash', 'wash-east', 'x', wash.right, wash.near, baths.near, wash.height, 'ivory', [linkDoor]);
  wall('wash', 'wash-west', 'x', wash.left, wash.near, wash.far, wash.height, 'ivory', washWindows);
  for (const [i, z] of [showers[0].near, showers[0].far, showers[1].far].entries())
    box('wash', `wash-partition-${i}`, [-11.68, 1.02, z], [1.50, 2.04, .13], 'teal');
  box('wash', 'wash-bench', [-8.12, .23, 28.87], [.78, .46, 3.85], 'limestone');

  wall('baths', 'baths-north', 'z', baths.near, baths.left, baths.right, baths.height, 'plaster', [bathDoor]);
  wall('baths', 'baths-south', 'z', baths.far, baths.left, baths.right, baths.height, 'plaster', southWindows);
  wall('baths', 'baths-east', 'x', baths.right, baths.near, baths.far, baths.height, 'plaster', bathWindows);
  wall('baths', 'baths-west', 'x', baths.left, baths.near, baths.far, baths.height, 'plaster', [washDoor]);
  for (const [index, door] of gardenDoors.entries()) {
    const east = door.axis === 'x';
    const room = east ? 'gallery' : 'baths';
    const bay = east ? galleryWindows[1] : southWindows[1];
    const [x, , z] = door.at;
    const jamb = (bay.width - door.width) / 2;
    const section = (name: string, offset: number, w: number, low: number, high: number) => {
      const h = high - low;
      box(room, `opening-${index}-${name}`, [x + (east ? 0 : offset), low + h / 2, z + (east ? offset : 0)],
        east ? [.34, h, w] : [w, h, .34], 'limestone', false, false);
    };
    section('threshold', 0, bay.width, -.18, 0);
    section('fanlight', 0, bay.width, door.height, bay.top);
    for (const side of [-1, 1]) section(`jamb-${side}`, side * (door.width + jamb) / 2, jamb, 0, door.height);
  }
  slab('baths', 'deck-west', baths.left, pool.left, baths.near, baths.far, 0, .74);
  slab('baths', 'deck-east', pool.right, baths.right, baths.near, baths.far, 0, .74);
  slab('baths', 'deck-south', pool.left, pool.right, pool.far, baths.far, 0, .74);
  slab('baths', 'deck-north', pool.left, pool.right, baths.near, pool.near, 0, .74, 'terrazzo', true);
  slab('baths', 'pool-floor', pool.left, pool.right, pool.near, pool.far, pool.floor, .10, 'ivory');
  for (let i = 0; i < 3; i++)
    slab('baths', `pool-stair-${i}`, pool.left, pool.right, pool.near + i * pool.tread,
      pool.near + (i + 1) * pool.tread, -(i + 1) * pool.rise, .67 - (i + 1) * pool.rise, 'ivory', true);

  box('gallery', 'exhibit-foot', [-2.57, .0875, 16.9], [1.52, .175, 1.57], 'limestone');
  box('gallery', 'exhibit-plinth', [-2.57, .55, 16.9], [1.28, .79, 1.33], 'pedestal');
  for (const [i, z] of [28.58, 37.31, 41.59].entries())
    box('baths', `baths-bench-${i}`, [-6.65, .225, z], [.65, .45, 1.71], 'limestone');
  return parts;
}
