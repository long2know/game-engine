import * as THREE from 'three';
import { createPlayers, type PlayerPose } from '../football/players';
import { canvas, print, randomStream } from '../football/stadium-art';
import { between, ring } from '../sideline/field';
import type { Frame } from './match';
import { footprints } from './sand';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const { cos, sin, abs, PI } = Math;

function volleyball(low: boolean) {
  const n = low ? 128 : 256;
  const ctx = canvas(n * 2, n), image = ctx.createImageData(2 * n, n);
  const rand = randomStream(682), palette = [[255, 244, 207], [255, 194, 14], [18, 65, 174]];
  // Six opposing groups of three curved panels, sampled on the sphere so
  // their seams meet across the UV wrap and do not pinch at the poles.
  for (let j = 0; j < n; j++) {
    const phi = (j + .5) * PI / n, y = cos(phi);
    for (let i = 0; i < n * 2; i++) {
      const theta = (i + .5) * PI / n, x = cos(theta) * sin(phi), z = sin(theta) * sin(phi);
      const m = Math.max(abs(x), abs(y), abs(z));
      const side = m === abs(x) ? 0 : m === abs(y) ? 1 : 2;
      const u = (side === 0 ? y : side === 1 ? z : x) / m;
      const v = (side === 0 ? z : side === 1 ? x : y) / m;
      const curve = u + .23 * (1 - v * v);
      const d = Math.min(1 - Math.max(abs(u), abs(v)), abs(abs(curve) - .33));
      const color = palette[(side + (curve < -.33 ? 1 : curve > .33 ? 2 : 0)) % 3];
      const w = (.94 + .12 * rand()) * (.31 + .69 * smoothstep(d, .003, .029));
      const k = 4 * (j * n * 2 + i);
      for (let c = 0; c < 3; c++) image.data[k + c] = color[c] * w;
      image.data[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const map = print(ctx, 4);
  map.wrapS = THREE.RepeatWrapping;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.112, low ? 18 : 36, low ? 12 : 26),
    new THREE.MeshStandardMaterial({ map, bumpMap: low ? null : map, bumpScale: .0018, roughness: .52, toneMapped: false }));
  ball.castShadow = ball.receiveShadow = !low;
  return ball;
}

function ballShadow() {
  const ctx = canvas(64, 64), penumbra = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  penumbra.addColorStop(0, '#35192f');
  penumbra.addColorStop(.44, '#35192f99');
  penumbra.addColorStop(1, '#35192f00');
  ctx.fillStyle = penumbra;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.Mesh(new THREE.PlaneGeometry(.54, .54).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ map: print(ctx), transparent: true, depthWrite: false, toneMapped: false }));
}

function animate(p: PlayerPose, action: Frame['players'][number]['pose'], tick: number,
  ball: THREE.Vector3, highSet: boolean) {
  const dx = cos(p.yaw), dz = sin(p.yaw);
  const grip = (reach: number, height: number, wide: number) =>
    new THREE.Vector3(p.x + dx * reach - dz * wide, height, p.z + dz * reach + dx * wide);
  const contact = (side: number, gap: number, behind: number, below: number) =>
    new THREE.Vector3(ball.x - dx * behind - dz * side * gap, ball.y - below, ball.z - dz * behind + dx * side * gap);
  const touch = smoothstep(tick, -3, 0) * (1 - smoothstep(tick, 0, 2));
  if (action === 'move' || action === 'guard' || action === 'celebrate') {
    p.pose = action;
    p.progress = Math.min(1, tick / 60);
    if (action === 'guard') {
      const net = 1 - smoothstep(abs(p.x), .62, 1.96);
      const h = 1.06 + .47 * net + .026 * sin((p.seconds ?? 0) * 2.7 + p.number);
      p.leftHandTarget = grip(.411, h, -.2 - .095 * net);
      p.rightHandTarget = grip(.456, h + .035, .21 + .095 * net);
    }
  } else if (action === 'hold' || action === 'serve' && tick < -25) {
    p.pose = 'ready';
    const toss = action === 'hold' ? 0 : smoothstep(tick, -42, -25);
    p.leftHandTarget = contact(-1, .085, .063, .139).lerp(grip(.35, 1.93, -.16), toss);
    p.rightHandTarget = contact(1, .127, .086, .045).lerp(grip(-.22, 1.8, .32), toss);
  } else if (action === 'pass' || action === 'dig') {
    const dig = action === 'dig';
    p.pose = dig ? 'steal' : 'guard';
    p.progress = clamp((tick + 12) / 32, 0, 1);
    const close = smoothstep(tick, -20, -2) * (1 - smoothstep(tick, 5, 18));
    const up = smoothstep(tick, 0, 11) * (1 - smoothstep(tick, 11, 19));
    const bump = (s: number) => grip(.26 + .24 * close, (dig ? .85 : 1.03) + up * .38, s * (.35 - .294 * close))
      .lerp(contact(s, .053, .083, .118), touch);
    p.leftHandTarget = bump(-1);
    p.rightHandTarget = bump(1);
  } else if (action === 'set' && !highSet) {
    p.pose = 'gather';
    p.progress = .4 + .42 * smoothstep(tick, -14, 3) * (1 - smoothstep(tick, 4, 18));
    const up = smoothstep(tick, -20, 0) * (1 - smoothstep(tick, 5, 18));
    const push = (s: number) => grip(.26, 1.32 + .73 * up, s * (.21 - .1 * up)).lerp(contact(s, .11, .045, .17), touch);
    p.leftHandTarget = push(-1);
    p.rightHandTarget = push(1);
  } else {
    p.pose = 'rebound';
    p.progress = clamp(.488 + tick / 43, 0, 1);
    const air = Math.max(0, 1 - (tick / 16.8) ** 2);
    p.lift = air * (action === 'serve' ? .126 : .246);
    const rise = .58 * air + p.lift, reach = smoothstep(tick, -21, -7) * (1 - smoothstep(tick, 5, 18));
    if (action === 'block' || highSet) {
      const block = (s: number) => grip(.245 + .077 * reach, 1.38 + .76 * reach + rise, s * (highSet ? .134 : .223));
      p.leftHandTarget = block(-1);
      p.rightHandTarget = block(1);
    } else {
      const strike = smoothstep(tick, -7, 0), through = smoothstep(tick, 0, 12);
      p.leftHandTarget = grip(.31 - .16 * strike, 1.52 + rise + .43 * reach - .39 * strike, -.274);
      p.rightHandTarget = grip(-.235 + .49 * strike + through * .22, 1.86 + rise + .24 * strike - through * .95,
        .35 - .196 * strike - through * .32).lerp(contact(1, .024, .093, .155), touch);
    }
  }
}

export function rally(scene: THREE.Scene, eye: THREE.PerspectiveCamera, low: boolean, clean: boolean, reduced: boolean) {
  const players = createPlayers(scene, low, 'basketball', 'volleyball');
  const ball = volleyball(low), shadow = ballShadow(), axis = new THREE.Vector3();
  const prints = footprints(scene, low, reduced);
  const edge = ring(.59, .143, 0x24203c), selected = ring(.557, .078, 0xffce4b);
  const timing = ring(.674, .041, 0x29ffe1);
  // On a phone a far-side serve is only a few pixels wide. Keep a contrasting
  // rim around it without enlarging the regulation ball in the player's hands.
  const rim = ring(.219, .095, 0x26233d), highlight = ring(.186, .042, 0xfffee6);
  rim.renderOrder = 3;
  highlight.renderOrder = 4;
  selected.renderOrder = 2;
  timing.renderOrder = 1;
  scene.add(ball, shadow);
  if (!clean) scene.add(edge, selected, timing, rim, highlight);

  return (a: Frame, b: Frame, alpha: number, dt: number, seconds: number) => {
    const blend = a.phase === b.phase ? alpha : 1;
    const x = lerp(a.ballX, b.ballX, blend), y = lerp(a.ballY, b.ballY, blend), z = lerp(a.ballZ, b.ballZ, blend);
    const dx = x - ball.position.x, dz = z - ball.position.z, roll = Math.hypot(dx, dz);
    if (b.ball === 'held' || b.ball === 'toss') ball.rotation.set(.27, .41, -.55);
    else if (roll > .0001 && roll < 3) ball.rotateOnWorldAxis(axis.set(dz, .15 * roll, -dx).normalize(), roll * 1.83);
    ball.position.set(x, y, z);
    for (const outline of [rim, highlight]) {
      outline.visible = eye.aspect < .95 && b.phase === 'live';
      outline.position.copy(ball.position);
      outline.quaternion.copy(eye.quaternion);
      outline.rotateX(PI / 2);
    }
    shadow.position.set(x, .023, z);
    shadow.scale.setScalar(1 + y * .16);
    shadow.material.opacity = .69 - .092 * y;
    selected.visible = edge.visible = b.phase === 'live' || b.phase === 'ready';
    timing.visible = b.phase === 'live' && b.cue !== 'Watch' && b.cue !== 'Serve';
    timing.position.set(b.spotX, .026, b.spotZ);
    timing.scale.setScalar(1 + clamp(b.contactTicks / 87, 0, 1) * .74);
    timing.material.color.setHex(b.committed || b.contactTicks < b.window * .67 ? 0x2fffb9 : 0xffffff);
    prints.update(b.tick, dt);
    for (const [id, player] of b.players.entries()) {
      const previous = a.players[id], pos = between(previous, player, blend);
      const pose: PlayerPose = {
        ...pos, home: player.home, role: player.number === 1 ? 'SF' : 'SG', number: player.number, speed: Math.hypot(pos.vx, pos.vz),
        seconds, carrier: false, pose: 'ready', progress: 0, variant: player.number,
      };
      const tick = previous.pose === player.pose ? lerp(previous.poseTick, player.poseTick, blend) : player.poseTick;
      const highSet = player.pose === 'set' && (b.ball === 'set' && b.target === id || b.ball === 'roll' && abs(pos.x) < 2.5);
      animate(pose, player.pose, tick, ball.position, highSet);
      players.pose(id, pose, b);
      prints.plant(id * 2, players.leftFoot, pos.yaw - .14, pose.speed);
      prints.plant(id * 2 + 1, players.rightFoot, pos.yaw + .14, pose.speed);
      if (id === b.controlled) {
        selected.position.set(pos.x, .035, pos.z);
        edge.position.set(pos.x, .03, pos.z);
      }
    }
    players.finish();
  };
}
