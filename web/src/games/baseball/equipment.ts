import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { createPlayers, PlayerPose } from '../football/players';

const up = new THREE.Vector3(0, 1, 0);
type Point = [number, number, number];

// Form each accessory once. Batters wear the ear-flap shell; fielders have a
// softer six-panel cap. All the colors, piping and laces share one vertex stream.
function parts(low: boolean) {
  const pieces: THREE.BufferGeometry[] = [];
  function add(part: THREE.BufferGeometry, ink: number) {
    const g = part.index ? part.toNonIndexed() : part;
    const data = new Float32Array(g.attributes.position.count * 3), color = new THREE.Color(ink);
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
    g.setAttribute('color', new THREE.BufferAttribute(data, 3));
    g.deleteAttribute('uv');
    pieces.push(g);
  }
  function oval(ink: number, [x, y, z]: Point, w: number, h: number, d: number) {
    add(new THREE.SphereGeometry(1, low ? 8 : 12, low ? 5 : 8).scale(w, h, d).translate(x, y, z), ink);
  }
  function rod(ink: number, a: Point, b: Point, r: number) {
    const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from);
    const center = from.addScaledVector(dir, .5);
    const g = new THREE.CylinderGeometry(r, r, dir.length(), low ? 5 : 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
    add(g.translate(center.x, center.y, center.z), ink);
  }
  return { add, oval, rod, finish: () => mergeGeometries(pieces) };
}

function cap(home: boolean, helmet: boolean, low: boolean) {
  const b = parts(low), main = home ? 0x05384e : 0xb32123, flash = home ? 0xffc148 : 0xffede0;
  const rim = home ? 0x078686 : 0x801020;
  b.add(new THREE.SphereGeometry(1, low ? 16 : 24, 9, 0, Math.PI * 2, 0, 1.71)
    .scale(.153, .16, .14).translate(-.011, .036, 0), main);
  b.oval(0x132733, [.131, .032, 0], .115, .012, .116);
  b.oval(rim, [.13, .042, 0], .116, .013, .117);
  b.oval(flash, [-.013, .198, 0], .014, .007, .014);
  for (const s of [-1, 1]) {
    b.rod(flash, [.142, .058, .018 * s], [.13, .112, .018 * s], .007);
    if (!home) b.rod(flash, [.13, .112, .018 * s], [.141, .078, 0], .006);
    if (helmet) {
      b.oval(main, [-.01, -.008, s * .111], .073, .098, .03);
      b.oval(0x111c29, [.001, -.023, s * .14], .018, .019, .003);
    }
  }
  if (home) b.rod(flash, [.139, .085, -.022], [.139, .085, .022], .006);
  return b.finish();
}

function maple(low: boolean) {
  const b = parts(low);
  const outline = [[0, -.147], [.032, -.147], [.033, -.128], [.021, -.12], [.021, .164],
    [.029, .39], [.043, .555], [.045, .783], [.039, .806], [0, .812]];
  b.add(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), low ? 12 : 20), 0xf8c27b);
  for (const [y, h, r, color] of [[-.12, .29, .022, 0x361f1b], [.165, .019, .023, 0xffeacd],
    [.431, .061, .037, 0x39211f], [.51, .013, .042, 0xfaffed], [.75, .022, .046, 0xbc481e]]) {
    b.rod(color, [0, y, 0], [0, y + h, 0], r);
  }
  return b.finish();
}

function glove(low: boolean) {
  const b = parts(low), leather = 0xb6622c, lace = 0x562c17;
  b.oval(leather, [0, .048, 0], .084, .123, .131);
  b.oval(0x763518, [.047, .047, 0], .053, .092, .105);
  b.oval(lace, [-.042, -.025, .002], .056, .054, .104);
  for (let j = 0; j < 5; j++) {
    const angle = (j - 2) * .405, z = .168 * Math.sin(angle), y = .177 * Math.cos(angle);
    b.rod(j % 2 ? leather : 0xa55024, [0, .038, z * .53], [.036, y, z], .038);
    b.oval(0xb46228, [.037, y, z], .039, .039, .038);
    b.rod(lace, [.066, y + .008, z], [.061, y - .042, z], .007);
    if (!low) b.rod(0xf0bd7e, [-.019, y - .024, z], [.021, y + .036, z], .005);
  }
  b.rod(leather, [0, -.02, .053], [.089, .034, .133], .05);
  for (let i = 0; i < 3; i++) b.rod(lace, [.08, .05, .1 + .013 * i], [.052, .123, .1 + .013 * i], .008);
  return b.finish();
}

function mask(low: boolean) {
  const b = parts(low), bar = 0x162435;
  for (const s of [-1, 1]) {
    b.rod(bar, [.13, .06, s * .09], [.13, -.118, s * .09], .008);
    b.rod(bar, [.16, -.033, s * .047], [.133, -.117, s * .053], .007);
    b.rod(bar, [.01, -.03, s * .124], [.144, -.034, s * .095], .012);
  }
  for (const y of [.045, -.032, -.075, -.118]) {
    b.rod(bar, [.15, y, -.095], [.15, y, .095], .008);
  }
  b.oval(bar, [.108, -.124, 0], .049, .029, .098);
  return b.finish();
}

function chest(low: boolean) {
  const b = parts(low);
  b.oval(0x142435, [0, 0, 0], .104, .331, .207);
  for (let i = 0; i < 5; i++) {
    const y = .19 - i * .098;
    b.oval(i % 2 ? 0x243646 : 0x324550, [.085, y, 0], .065, .059, .172);
  }
  for (const s of [-1, 1]) b.oval(0x172836, [0, .193, .196 * s], .083, .103, .104);
  return b.finish();
}

export function equipment(scene: THREE.Scene, low: boolean) {
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
  const lacquer = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32 });
  function batch(g: THREE.BufferGeometry, n: number, shiny = false) {
    const mesh = new THREE.InstancedMesh(g, shiny ? lacquer : cloth, n);
    mesh.castShadow = mesh.receiveShadow = !low;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }
  const hats = [batch(cap(true, false, low), 9), batch(cap(false, false, low), 9),
    batch(cap(true, true, low), 4, true), batch(cap(false, true, low), 4, true)];
  const gloves = batch(glove(low), 9), cage = batch(mask(low), 1, true), pads = batch(chest(low), 1);
  const groups = [...hats, gloves, cage, pads];
  const bat = new THREE.Mesh(maple(low), lacquer);
  bat.castShadow = bat.receiveShadow = !low;
  scene.add(bat);
  const matrix = new THREE.Matrix4(), center = new THREE.Vector3(), axis = new THREE.Vector3();
  const q = new THREE.Quaternion(), size = new THREE.Vector3();
  function place(mesh: THREE.InstancedMesh, at: THREE.Vector3, yaw: number, scale = 1) {
    q.setFromAxisAngle(up, -yaw);
    mesh.setMatrixAt(mesh.count++, matrix.compose(at, q, size.setScalar(scale)));
  }
  return {
    bat, axis,
    begin() {
      bat.visible = false;
      for (const mesh of groups) mesh.count = 0;
    },
    dress(id: number, p: PlayerPose, rig: ReturnType<typeof createPlayers>, hitting: boolean) {
      const capYaw = hitting ? .48 : p.yaw;
      place(hats[(p.home ? 0 : 1) + (id >= 9 ? 2 : 0)], rig.head, capYaw);
      if (hitting) {
        bat.visible = true;
        bat.position.copy(rig.leftHand).lerp(rig.rightHand, .5).addScaledVector(axis, .035);
        bat.quaternion.setFromUnitVectors(up, axis);
      }
      if (id >= 9) return;
      center.copy(rig.leftHand);
      center.x += .047 * Math.cos(p.yaw);
      center.z += .047 * Math.sin(p.yaw);
      place(gloves, center, p.yaw, id === 1 ? 1.18 : 1);
      if (id === 1) {
        place(cage, rig.head, p.yaw);
        center.set(rig.head.x - .013 * Math.cos(p.yaw), rig.head.y - .395, rig.head.z - .013 * Math.sin(p.yaw));
        place(pads, center, p.yaw);
      }
    },
    finish() { for (const mesh of groups) mesh.instanceMatrix.needsUpdate = true; },
  };
}
