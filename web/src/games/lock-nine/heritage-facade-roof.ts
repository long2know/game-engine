import type { Vec3 } from '../../scene';
import { gallery } from './heritage-layout';
import { surface, VistaMesh } from './heritage-vista-mesh';

const copper = 0x52756f, seam = 0x6b8980;

export function worksRoof(mesh: VistaMesh, lime: number) {
  const near = -8.37, far = 5.98, half = 6.52, rise = 1.62, eave = 6.695;
  const end = far - .18;
  mesh.face([[-half, eave, end], [half, eave, end], [0, eave + rise, end]], lime, surface.courses);
  mesh.box([0, eave - .059, (near + far) / 2], [12.94, .137, far - near], 0x425853);
  for (const side of [-1, 1]) {
    const foot = (z: number): Vec3 => [side * half, eave, z];
    const ridge = (z: number): Vec3 => [0, eave + rise, z];
    const slope = [foot(near), foot(far), ridge(far), ridge(near)];
    mesh.face(side > 0 ? slope.reverse() : slope, copper, surface.stone);
    mesh.stem(foot(far), ridge(far), .079, .079, seam, 8);
    for (let z = near + .45; z < far; z += .96)
      mesh.stem(foot(z), ridge(z), .022, .022, seam, 5);
  }
  mesh.stem([0, eave + rise, near], [0, eave + rise, far], .107, .107, 0x45645e, 10);
}

function entablature(mesh: VistaMesh, room: typeof gallery, abuts: boolean) {
  const { left, right, near, far, height } = room;
  // Wrap the overhangs around the corners, stopping the gallery eaves in the baths' north wall.
  const band = (offset: number, h: number, depth: number, color: number) => {
    const y = height + offset, start = near - depth, end = abuts ? far - .16 : far + depth;
    const thickness = depth - .16;
    for (const x of [left - depth + thickness / 2, right + depth - thickness / 2])
      mesh.box([x, y, (start + end) / 2], [thickness, h, end - start], color, surface.stone);
    const front = (x0: number, x1: number, z: number) =>
      mesh.box([(x0 + x1) / 2, y, z], [x1 - x0, h, thickness], color, surface.stone);
    const z = start + thickness / 2;
    if (!abuts && y - h / 2 < gallery.height) {
      front(left - .16, gallery.left - .16, z);
      front(gallery.right + .16, right + .16, z);
    } else front(left - .16, right + .16, z);
    if (!abuts) front(left - .16, right + .16, end - thickness / 2);
  };
  band(-1.421, .107, .307, 0xd5be99);
  band(-.997, .753, .237, 0xbca586);
  band(-.581, .089, .291, 0xd3bb94);
  band(-.38, .317, .264, 0x968167);
  band(-.191, .111, .362, 0xcbb18a);
  band(-.052, .172, .412, 0xe0c9a3);
  band(.084, .111, .459, 0x445e58);
  for (const side of [-1, 1]) {
    const count = Math.round((far - near) / .406);
    const x = side < 0 ? left - .289 : right + .289;
    for (let i = 0; i < count; i++) {
      const z = near + (i + .5) * (far - near) / count;
      mesh.box([x, height - .352, z], [.106, .217, .162], 0xc9b38f, surface.stone);
    }
    if (side > 0 && abuts) continue;
    const z = side < 0 ? near - .289 : far + .289;
    const n = Math.round((right - left) / .406);
    for (let i = 0; i < n; i++)
      mesh.box([left + (i + .5) * (right - left) / n, height - .352, z], [.162, .217, .106], 0xc9b38f, surface.stone);
  }
}

function hip(mesh: VistaMesh, lower: Vec3[], upper: Vec3[], color: number) {
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = lower[i], b = lower[j], p = upper[i], q = upper[j];
    mesh.face([a, p, q, b], color, surface.stone);
    mesh.stem(a, p, .045, .045, seam, 7);
    mesh.stem(p, q, .039, .039, copper, 7);
    const along = i % 2 ? 2 : 0;
    const count = Math.ceil(Math.abs(q[along] - p[along]) / .92);
    for (let k = 1; k < count; k++) {
      const foot: Vec3 = [...a], head: Vec3 = [...p];
      foot[along] = head[along] = p[along] + (q[along] - p[along]) * k / count;
      mesh.stem(foot, head, .021, .021, seam, 5);
    }
  }
}

export function civicRoof(mesh: VistaMesh, room: typeof gallery, abuts: boolean) {
  entablature(mesh, room, abuts);
  const x = (room.left + room.right) / 2, w = (room.right - room.left) / 2 + .44;
  const near = room.near - .44, far = abuts ? room.far - .16 : room.far + .44;
  const z = (near + far) / 2, depth = (far - near) / 2, y = room.height + .134;
  const rim = (u: number, v: number, level: number): Vec3[] => [
    [x - u, level, z - v], [x + u, level, z - v], [x + u, level, z + v], [x - u, level, z + v],
  ];
  mesh.box([x, y - .066, z], [2 * w, .132, 2 * depth], copper, surface.stone);
  const inset = abuts ? 1.19 : 1.52;
  const fold = rim(w - inset, depth - inset, y + inset * 1.17);
  const crown = y + (abuts ? 2.18 : 3.29), half = abuts ? .89 : 1.46, span = abuts ? 3.39 : 4.23;
  hip(mesh, rim(w, depth, y), fold, copper);
  hip(mesh, fold, rim(half, span, crown), 0x597c73);

  // A louvred ridge ventilator above each barrel vault.
  mesh.box([x, crown + .314, z], [half * 2, .665, span * 2], 0x314946);
  for (let i = 0; i < 5; i++)
    mesh.box([x, crown + .09 + i * .118, z], [half * 2 + .096, .04, span * 2 + .096], seam);
  for (const side of [-1, 1]) for (let j = -3; j <= 3; j++)
    mesh.box([x + side * half, crown + .341, z + j * span / 3], [.14, .685, .145], 0xb8a380, surface.stone);
  mesh.box([x, crown + .674, z], [2 * half + .36, .124, 2 * span + .36], 0x44615c);
  const ridge = crown + 1.33;
  hip(mesh, rim(half + .18, span + .18, crown + .736), rim(.061, span - .88, ridge), 0x658278);
  mesh.stem([x, ridge, z - span + .88], [x, ridge, z + span - .88], .085, .085, copper, 10);
  for (const end of [z - span + .88, z + span - .88])
    mesh.lathe([x, ridge, end], [[.091, -.027], [.09, .058], [.054, .143], [.113, .207],
      [.113, .279], [.052, .34], [0, .513]], 0x947b4f, surface.plain);
}
