import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { reflection } from '../basketball/reflections';
import { createPlayers } from '../football/players';
import { canvas, print } from '../football/stadium-art';
import { between, ink, ring } from '../sideline/field';
import type { Frame } from './match';

const { sin, cos, hypot, PI } = Math;
const { clamp, lerp } = THREE.MathUtils;
const white = 0xf8fbff, black = 0x101a29, steel = 0x62798e;

function batch(scene: THREE.Scene, low: boolean, shape: THREE.BufferGeometry, capacity: number) {
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshPhongMaterial({ shininess: 52 }), capacity);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = !low;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), tint = new THREE.Color();
  let count = 0;
  return {
    place(p: THREE.Vector3, q: THREE.Quaternion, x: number, y: number, z: number, color: number) {
      mesh.setMatrixAt(count, matrix.compose(p, q, scale.set(x, y, z)));
      mesh.setColorAt(count++, tint.setHex(color));
    },
    finish() {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      count = 0;
    },
  };
}

function sheen(scene: THREE.Scene, eye: THREE.Vector3) {
  const ctx = canvas(64, 64), glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(.4, '#ffffffc0');
  glow.addColorStop(1, '#ffffff00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  const surface = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ map: print(ctx, 1), transparent: true, depthWrite: false,
      opacity: .17, toneMapped: false }), 36);
  surface.renderOrder = -2;
  surface.frustumCulled = false;
  surface.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(surface);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  let count = 0;
  return {
    patch(x: number, y: number, z: number, w: number, h: number, color: number) {
      reflection(matrix, eye, x, y, z, w, h);
      surface.setMatrixAt(count, matrix);
      surface.setColorAt(count++, tint.setHex(color));
    },
    finish() {
      surface.instanceMatrix.needsUpdate = true;
      surface.instanceColor!.needsUpdate = true;
      count = 0;
    },
  };
}

function trackPuck(scene: THREE.Scene, clean: boolean, reduced: boolean) {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.149, .149, .09, 24),
    new THREE.MeshPhongMaterial({ color: 0x050810, specular: 0x424958, shininess: 39 }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.195, 20).rotateX(-PI / 2), ink(0x0b1b35, .44));
  const halo = ring(.265, .047, 0xffffff), outline = ring(.29, .081, 0x192f42);
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(1, .121).rotateX(-PI / 2), ink(0x1373c5, .53));
  halo.material.depthTest = outline.material.depthTest = false;
  halo.renderOrder = 4;
  outline.renderOrder = 3;
  scene.add(disc, shadow);
  if (!clean) scene.add(halo, outline, trail);
  return (s: Frame, pt: THREE.Vector3) => {
    disc.position.copy(pt);
    shadow.position.set(pt.x, .014, pt.z);
    shadow.material.opacity = .48 / (1 + pt.y * 2.5);
    halo.position.set(pt.x, .032, pt.z);
    outline.position.set(pt.x, .029, pt.z);
    const speed = hypot(s.puckVx, s.puckVz);
    trail.visible = !reduced && s.owner < 0 && speed > 8;
    if (trail.visible) {
      trail.material.color.setHex(s.homePossession ? 0x008aaf : 0xd6243e);
      trail.rotation.y = -Math.atan2(s.puckVz, s.puckVx);
      trail.scale.x = speed * .059;
      trail.position.set(pt.x - s.puckVx * .03, .022, pt.z - s.puckVz * .03);
    }
  };
}

export function skaters(scene: THREE.Scene, eye: THREE.PerspectiveCamera, low: boolean, clean: boolean, reduced: boolean) {
  const players = createPlayers(scene, low, 'football', 'hockey');
  const surface = sheen(scene, eye.position), track = trackPuck(scene, clean, reduced);
  const boxes = batch(scene, low, new THREE.BoxGeometry(), 164);
  const rods = batch(scene, low, new THREE.CylinderGeometry(1, 1, 1, low ? 5 : 8), 84);
  const pads = batch(scene, low, new THREE.SphereGeometry(1, low ? 6 : 10, low ? 4 : 7), 125);
  const guards = batch(scene, low, new RoundedBoxGeometry(1, 1, 1, 1, .14), 12);
  const selected = ring(.745, .101, 0xffc51b), edge = ring(.797, .205, 0x092e47);
  const receiver = ring(.918, .066, 0x00ae9e);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(.195, .34, 4), ink(0xffac08, 1));
  pointer.rotation.z = PI;
  pointer.material.depthTest = false;
  pointer.renderOrder = 5;
  selected.renderOrder = 1;
  if (!clean) scene.add(selected, edge, pointer, receiver);

  const upper = new THREE.Vector3(), lower = new THREE.Vector3(), blade = new THREE.Vector3();
  const point = new THREE.Vector3(), delta = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(), cross = new THREE.Vector3();
  const turn = new THREE.Quaternion(), axis = new THREE.Quaternion();
  function offset(base: THREE.Vector3, x: number, y: number, z: number) {
    point.copy(base).addScaledVector(forward, x).addScaledVector(cross, z);
    point.y += y;
    return point;
  }
  function shaft(hand: THREE.Vector3, from: number, to: number, radius: number, color: number) {
    delta.subVectors(blade, hand);
    const length = delta.length() * (to - from);
    point.copy(hand).addScaledVector(delta, (to + from) * .5);
    axis.setFromUnitVectors(up, delta.normalize());
    rods.place(point, axis, radius, length, radius, color);
  }

  return (a: Frame, b: Frame, blend: number, seconds: number, puck: THREE.Vector3) => {
    const draw = b.puck === 'faceoff';
    selected.visible = pointer.visible = edge.visible = b.phase === 'ready' || b.phase === 'live';
    receiver.visible = b.target >= 0 && b.homePossession;
    for (const [id, p] of b.players.entries()) {
      const pos = between(a.players[id], p, blend);
      const { x, z, vx, vz, stride } = pos, speed = hypot(vx, vz);
      const goalie = p.role === 'G', hand = goalie || p.number % 2 ? 1 : -1;
      const braking = p.pose === 'stop' ? sin(PI * clamp((p.poseTick + blend) / 16, 0, 1)) : 0;
      const yaw = pos.yaw + hand * .58 * braking;
      const color = p.home ? 0x00566e : 0xd32032, accent = p.home ? 0x22ebd3 : white;
      const check = p.pose === 'check', fire = p.pose === 'shoot' || p.pose === 'pass';
      const cheer = p.pose === 'celebrate', save = p.pose === 'save';
      const action = clamp((p.poseTick + blend) / (save ? 32 : cheer ? 58 : check ? 21 : 19), 0, 1);
      const sweep = sin(action * PI), release = fire ? sweep * (p.pose === 'shoot' ? 1 : .47) : 0;
      const dx = cos(yaw), dz = sin(yaw);
      forward.set(dx, 0, dz);
      cross.set(-dz, 0, dx);
      turn.setFromAxisAngle(up, -yaw);
      const local = (out: THREE.Vector3, along: number, height: number, side: number) =>
        out.set(x + dx * along - dz * side, height, z + dz * along + dx * side);

      local(upper, .29 + release * .13, 1.24, -hand * (.14 + .12 * release));
      local(blade, .98 + release * .53, .069 + .78 * release, hand * (.52 - .81 * release));
      if (b.owner === id) {
        blade.copy(puck).addScaledVector(cross, hand * .18).addScaledVector(forward, -.06);
        blade.y = .064;
      } else if (draw && p.role === 'C') {
        local(blade, .99, .064, hand * (.21 + .21 * (1 - b.phaseTick / b.drawTicks)));
      } else if (check) {
        delta.set(puck.x - x, 0, puck.z - z).clampLength(0, 1.58);
        blade.lerp(point.set(x + delta.x, .07, z + delta.z), sweep);
      }
      lower.lerpVectors(upper, blade, .267);
      if (goalie) {
        local(upper, .51, 1.11 + .1 * sweep, -.53 - .14 * sweep);
        local(lower, .46, .99, .45);
        local(blade, .79, .085, .29);
      }

      // Slow the braced shuffle to long gliding strides, alternating which edge
      // takes the load. Both wrists target the same shaft down to the puck.
      const push = goalie ? 0 : .63 * speed * sin(stride * 1.1 + id);
      players.pose(id, {
        ...pos, yaw, home: p.home, number: p.number, role: goalie ? 'LB' : p.role.endsWith('D') ? 'TE' : 'RB',
        stride: stride * .155, vx: vx - dz * push, vz: vz + dx * push, speed, lift: .081,
        pose: cheer ? 'celebrate' : 'block', progress: cheer ? action : (goalie || draw ? 1 : .43),
        seconds, carrier: false, variant: cheer ? 1 : hand,
        leftHandTarget: cheer ? undefined : hand > 0 ? upper : lower,
        rightHandTarget: cheer ? undefined : hand > 0 ? lower : upper,
      });
      const high = hand > 0 ? players.leftHand : players.rightHand;
      const lowHand = hand > 0 ? players.rightHand : players.leftHand;
      if (cheer) blade.copy(offset(high, .62, 1.12, -.76 * hand));
      const grip = goalie ? lowHand : high;
      shaft(grip, goalie ? -.42 : -.105, 1, goalie ? .04 : .031, black);
      shaft(grip, goalie ? -.42 : -.105, goalie ? -.29 : .026, .035, white);
      shaft(grip, .35, .54, .034, color);
      shaft(grip, .54, .573, .035, accent);
      if (goalie) shaft(grip, .37, .99, .081, white);
      axis.setFromAxisAngle(up, -yaw - .29 * hand);
      boxes.place(offset(blade, .056, 0, -hand * .18), axis, .061, .113, goalie ? .69 : .433, black);
      boxes.place(offset(blade, .093, .002, -hand * .31), axis, .068, .119, .044, accent);
      pads.place(high, turn, .115, goalie ? .216 : .105, goalie ? .215 : .11, goalie ? white : color);
      pads.place(lowHand, turn, .115, .106, .106, color);
      if (goalie) {
        guards.place(offset(lowHand, .093, .014, 0), turn, .13, .34, .26, white);
        pads.place(offset(players.head, .068, -.047, 0), turn, .142, .14, .136, white);
        pads.place(offset(players.head, .116, -.017, 0), turn, .108, .084, .129, black);
      }
      for (const side of [-1, 1]) {
        const ankle = side < 0 ? players.leftFoot : players.rightFoot;
        axis.setFromAxisAngle(up, -yaw - side * .197);
        pads.place(offset(ankle, .055, -.024, 0), axis, .186, .091, .091, black);
        boxes.place(offset(ankle, .057, -.121, 0), axis, .306, .054, .081, white);
        boxes.place(offset(ankle, .057, -.159, 0), axis, .358, .042, .028, steel);
        if (goalie) {
          const spread = side * (save ? .29 * sweep : .036);
          guards.place(offset(ankle, .16, .21, spread), turn, .224, .67, .304, white);
          for (const y of [.02, .28, .42])
            boxes.place(offset(ankle, .16, y, spread), turn, .235, .057, .315, color);
        }
        surface.patch(ankle.x, .27, ankle.z, .17, .36, black);
      }
      if (!reduced && braking > .05 && speed > .5) for (let i = 0; i < 6; i++) {
        local(point, -.48 - braking * (.25 + .08 * i), .05 + braking * (.08 + .18 * sin(i + 1) ** 2),
          (i - 2.5) * (.14 + .14 * braking));
        pads.place(point, turn, .079, .024, .042, white);
      }
      surface.patch(x, 1.15, z, .48, .9, color);
      if (id === b.controlled) {
        edge.position.set(x, .026, z);
        selected.position.set(x, .031, z);
        pointer.position.set(x, players.head.y + .61 + .042 * sin(seconds * 4), z);
      }
      if (id === b.target) receiver.position.set(x, .035, z);
    }
    players.finish();
    rods.finish();
    pads.finish();
    boxes.finish();
    guards.finish();
    surface.finish();
    track(b, puck);
  };
}
