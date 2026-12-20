import * as THREE from 'three';
import type { Vec2 } from '../../../../scene';
import type { Studio } from '../../art';
import { seed } from '../../museums-paint';
import foliage from '../forum/pino.webp';
import { tint } from '../furnishings-mesh';
import { nursery } from '../tree-mesh';
import { needles, treeSurfaces } from '../tree-surfaces';
import { centre, fence, height, hillside, type TrailMap } from './plan';

const up = new THREE.Vector3(0, 1, 0);
const tau = 2 * Math.PI;

function fencing(s: Studio, wood: THREE.Material) {
  const random = seed(4281);
  const beams: THREE.Matrix4[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), delta = new THREE.Vector3();
  const rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
  function rail(from: Vec2, to: Vec2) {
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz);
    const n = Math.ceil(length / 3.15), yaw = Math.atan2(-dz, dx);
    for (let i = 0; i <= n; i++) {
      const x = from[0] + dx * i / n, z = from[1] + dz * i / n;
      b.set(x, height(x, z), z);
      const h = 1.28 + random() * .13;
      beams.push(new THREE.Matrix4().makeRotationY(yaw + .09 * random()).scale(scale.set(.154, h + .14, .154))
        .setPosition(x, b.y + (h - .14) / 2, z));
      if (i) {
        delta.subVectors(b, a);
        scale.set(.102, delta.length() + .043, .086);
        rotation.setFromUnitVectors(up, delta.normalize());
        const u = (a.x + b.x) * .5, v = (a.z + b.z) * .5, y = (a.y + b.y) * .5;
        for (const t of [.46, 1.08])
          beams.push(new THREE.Matrix4().compose(new THREE.Vector3(u, y + t, v), rotation, scale));
        s.solid(`Paddock / ${beams.length}`, [u, y + .48, v], [length / n + .12, 1.66 + Math.abs(a.y - b.y), .16], yaw);
      }
      a.copy(b);
    }
  }
  for (const sign of [-1, 1]) {
    // A continuous visible pasture boundary keeps walkers on the height field.
    rail([-sign * fence, centre + sign * fence], [sign * fence, centre + sign * fence]);
    rail([sign * fence, centre + sign * fence], [sign * fence, centre - sign * fence]);
  }
  rail([5.8, 716], [5.8, 692]);
  rail([5.8, 692], [19, 690]);
  rail([-4.6, 699], [-5, 690]);
  rail([-5, 690], [-27, 687]);
  rail([19, 621], [19, 610]);
  rail([19, 603], [19, 592]);
  const plank = new THREE.BoxGeometry();
  tint(plank, 0xffffff);
  const mesh = new THREE.InstancedMesh(plank, wood, beams.length);
  mesh.name = 'Campagna / staccionata';
  const tone = new THREE.Color();
  for (const [i, beam] of beams.entries()) {
    mesh.setMatrixAt(i, beam);
    mesh.setColorAt(i, tone.setRGB(1.26, 1.04, .78).multiplyScalar(.73 + .36 * random()));
  }
  s.root.add(mesh);
}

// Upright, overlapping fans around a narrow bole. The broad, horizontal
// fans in the stone pines use the same photographed needles.
function cypresses(s: Studio, wood: THREE.Material, green: THREE.Material, field: TrailMap) {
  const row: Vec2[] = [[-6.7, 692.3], [-7.8, 712], [7.1, 695], [10.7, 701.4], [8.2, 710.4]];
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) row.push([14 + side * 4.9, 597 + 5.6 * i]);
  row.push([50, 619], [51.8, 616], [54.2, 611], [46, 592], [43.4, 591], [-25.5, 710], [-28, 708]);
  const random = seed(7381), blades = s.high ? 21 : 15;
  const trunk = new THREE.CylinderGeometry(.035, .19, 1, 8);
  tint(trunk, 0xffffff);
  const stems = new THREE.InstancedMesh(trunk, wood, row.length);
  const sprays = new THREE.PlaneGeometry(2, 2, 4, 8);
  tint(sprays, 0xffffff);
  const { position, normal } = sprays.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), r = 1 - .3 * y - .41 * y * y;
    position.setXYZ(i, r * x, y, .58 * r * (1 - x * x));
    const n = new THREE.Vector3(x, y * .7 + .22, .72).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  const fans = new THREE.InstancedMesh(sprays, green, row.length * blades);
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), tone = new THREE.Color();
  for (const [i, [x, z]] of row.entries()) {
    const y = height(x, z), h = 8.2 + 5.7 * random(), width = h * (.076 + .038 * random());
    const bole = h * .66;
    stems.setMatrixAt(i, matrix.makeScale(1, bole, 1).setPosition(x, y + bole * .5 - .07, z));
    s.solid(`Cipresso ${i}`, [x, y + bole * .5, z], [.35, bole, .35]);
    field.shade(x, z, 2.4);
    for (let k = 0; k < blades; k++) {
      const level = k % 3;
      const r = width * (.97 + .26 * random()) * (1 - .086 * level * level);
      const half = h * (.19 + .063 * random());
      const index = i * blades + k;
      fans.setMatrixAt(index, matrix.makeRotationY(k * tau / blades + random() * .4)
        .scale(size.set(r, half, r)).setPosition(x, y + half + 1.15 + h * .217 * level + .51 * random(), z));
      fans.setColorAt(index, tone.setRGB(.7, .89, .79).multiplyScalar(.77 + .47 * random() + .098 * level));
    }
  }
  stems.name = fans.name = 'Campagna / cipressi';
  s.root.add(stems, fans);
}

function hedgerows(s: Studio, field: TrailMap, batch: ReturnType<typeof nursery>) {
  const random = seed(331), clumps: Vec2[] = [];
  for (const [x, z, length, angle] of [
    [-25, 687, 19, .13], [6, 717, 29, .05], [8, 692, 23, -.17],
    [-61, 623, 38, .88], [19, 625, 29, -.11], [58, 579, 28, .25],
    [66, 682, 47, -.29], [-63, 500, 42, .19], [78, 513, 69, 1.38], [-123, 597, 43, 1.87],
  ]) {
    for (let t = 0; t < length; t += .8 + random() * .86) {
      const u = x + Math.cos(angle) * t, v = z + Math.sin(angle) * t + 1.64 * random() - .82;
      if (field.pathDistance(u, v) < 3.6 || field.cover(u, v) < .59 || field.crop(u, v) > .6 || random() < .23) continue;
      clumps.push([u, v]);
    }
  }
  const { trunks, branches, crowns, plant } = batch(clumps.length);
  for (const [x, z] of clumps) {
    const h = .63 + .78 * random();
    plant(x, height(x, z) - .11, z, h, .22 * h, .045, false);
    field.shade(x, z, h * 1.28);
  }
  trunks.userData.cameraIgnore = branches.userData.cameraIgnore = true;
  s.root.add(trunks, branches, crowns);
}

export async function buildGroves(s: Studio, field: TrailMap) {
  const random = seed(31810);
  const [{ wood, alphaMap }, map] = await Promise.all([treeSurfaces(s.high), new THREE.TextureLoader().loadAsync(foliage)]);
  map.colorSpace = THREE.SRGBColorSpace;
  const green = needles(map, alphaMap), compile = green.onBeforeCompile;
  const wind = { value: 0 };
  green.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.breeze = wind;
    shader.vertexShader = `uniform float breeze;\n${shader.vertexShader}`.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      float phase = dot(instanceMatrix[3].xz, vec2(.23, -.096));
      float gust = .6 * sin(phase + 1.13 * breeze) + .4 * sin(2.33 * phase - 1.92 * breeze);
      transformed.xz += vec2(.018, -.011) * gust * smoothstep(-.39, .76, position.y);
    `);
  };
  const batch = nursery(s.high, wood, green);
  const groups = new Map<string, Vec2[]>();
  function tree(x: number, z: number) {
    const local = Math.max(Math.abs(x), Math.abs(z - centre)) < fence + 2;
    if (local && (field.cover(x, z) < .98 || field.crop(x, z) > .03 || field.pathDistance(x, z) < 4.6 ||
      Math.abs(x) < 3.6 || x > 3 && x < 55 && z > 584 && z < 638 ||
      x > -30 && x < 24 && z > 664 || Math.abs(x) > fence - 1 || Math.abs(z - centre) > fence - 1)) return;
    const key = `${Math.floor(x / 64)}/${Math.floor(z / 64)}`;
    const area = groups.get(key) ?? [];
    if (area.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 3.8 ** 2)) return;
    area.push([x, z]);
    groups.set(key, area);
    if (local) field.shade(x, z, 5.1);
  }
  // Groves leave open sight lines over the two loops. Clear the centre
  // line too, so a rider can take a straight run across the meadows.
  for (const [x, z, spread, count] of [
    [-25, 652, 23, 18], [49, 681, 21, 19], [-59, 581, 36, 41], [-98, 515, 37, 60],
    [-126, 630, 33, 64], [-104, 720, 52, 51], [63, 471, 52, 70], [128, 564, 37, 72],
    [132, 715, 64, 84], [80, 612, 29, 17], [-11, 492, 28, 23],
  ]) for (let i = 0; i < count; i++) {
    const angle = tau * random(), r = Math.sqrt(random()) * spread;
    tree(x + Math.sin(angle) * r, z + Math.cos(angle) * r);
  }
  for (const [x, z] of [[-7.4, 661], [12, 662], [31, 694], [-35, 699], [-42, 651], [5, 579]]) tree(x, z);
  for (let i = 0; i < 280; i++) {
    const a = i * 2.4, r = 219 + 69 * random();
    tree(r * Math.sin(a), centre + r * Math.cos(a));
  }
  let serial = 0;
  for (const group of groups.values()) {
    const { trunks, branches, crowns, plant } = batch(group.length);
    for (const [x, z] of group) {
      const pine = random() < .49, h = pine ? 10.8 + 7.2 * random() : 5.7 + 5.4 * random();
      const r = h * (pine ? .021 : .032), y = hillside(x, z);
      const split = h * (pine ? .63 : .39);
      plant(x, y - .15, z, h, split, r, pine);
      if (Math.max(Math.abs(x), Math.abs(z - centre)) < fence)
        s.solid(`Pino ${++serial}`, [x, y + split / 2, z], [r * 1.88, split, r * 1.88]);
    }
    s.root.add(trunks, branches, crowns);
  }
  hedgerows(s, field, batch);
  cypresses(s, wood, green, field);
  fencing(s, wood);
  return (time: number) => { wind.value = time; };
}
