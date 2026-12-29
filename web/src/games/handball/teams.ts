import * as THREE from 'three';
import { reflection } from '../basketball/reflections';
import { createPlayers, type PlayerPose } from '../football/players';
import { canvas, print, randomStream } from '../football/stadium-art';
import { between, ink, ring } from '../sideline/field';
import type { Frame } from './match';

const motion = {
  ready: 'ready', move: 'move', guard: 'guard', carry: 'move', dribble: 'move',
  pass: 'throw', shoot: 'throw', jump: 'jump', steal: 'move', block: 'jump',
  reach: 'guard', catch: 'catch', celebrate: 'celebrate',
} as const;
const roles = { CB: 'MF', LB: 'DF', RB: 'DF', LW: 'FW', RW: 'FW', PV: 'DF', GK: 'GK' } as const;

function matchBall(low: boolean) {
  const ctx = canvas(512, 256), rand = randomStream(649);
  ctx.fillStyle = '#fff020';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = -1; i <= 5; i++) {
    ctx.save();
    ctx.translate(128 * i, 0);
    const panel = new Path2D('M-20 0C-40 86 58 83 76 133C71 78 26 68 64 0Z');
    ctx.fillStyle = '#39147c';
    ctx.fill(panel);
    ctx.fillStyle = '#fafff6';
    ctx.fill(new Path2D('M3 0Q-10 38 50 82Q9 39 31 0Z'));
    ctx.strokeStyle = '#32234f';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M0 0C-54 124 116 98 94 173Q90 220 64 256'));
    ctx.translate(128, 256);
    ctx.rotate(Math.PI);
    ctx.fillStyle = '#5324ab';
    ctx.fill(panel);
    ctx.fillStyle = '#ff882b';
    ctx.fill(new Path2D('M3 0Q-10 38 50 82Q9 39 31 0Z'));
    ctx.restore();
  }
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = i % 2 ? '#29193035' : '#ffffff47';
    ctx.fillRect(rand() * 512, rand() * 256, 1.8, 1.8);
  }
  const map = print(ctx, 2);
  map.wrapS = THREE.RepeatWrapping;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.112, low ? 14 : 28, low ? 12 : 20),
    new THREE.MeshStandardMaterial({
      map, bumpMap: low ? null : map, bumpScale: .0015, roughness: .49,
      emissive: 0x201703, toneMapped: false,
    }));
  ball.castShadow = !low;
  return ball;
}

function polish(scene: THREE.Scene, eye: THREE.Vector3) {
  const ctx = canvas(64, 64), fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#ffffff');
  fade.addColorStop(.36, '#ffffffbd');
  fade.addColorStop(1, '#ffffff00');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const count = 14 * 3 + 2;
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  plane.setAttribute('color', tint.setUsage(THREE.DynamicDrawUsage));
  const marks = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({
    map: print(ctx, 1), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  }), count);
  marks.frustumCulled = false;
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.renderOrder = -2;
  scene.add(marks);
  let next = 0;
  const frame = new THREE.Matrix4(), color = new THREE.Color();
  function patch(x: number, y: number, z: number, r: number, h: number, dye: number, alpha: number) {
    reflection(frame, eye, x, y, z, r, h);
    color.setHex(dye);
    tint.setXYZW(next, color.r, color.g, color.b, alpha);
    marks.setMatrixAt(next++, frame);
  }
  function finish({ x, y, z }: THREE.Vector3) {
    patch(x, 0, z, .22 + .04 * y, 0, 0x040e22, .69 / (1 + .8 * y));
    patch(x, y, z, .18, .18, 0xffed46, .35 * Math.max(0, 1 - y));
    marks.count = next;
    marks.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    next = 0;
  }
  return { patch, finish };
}

function guides(scene: THREE.Scene, clean: boolean) {
  const edge = ring(.695, .214, 0x0e193a), circle = ring(.645, .106, 0xffdc62);
  const catcher = ring(.53, .064, 0xfffefa), opponent = ring(.58, .055, 0xff5358);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(.155, .265, 5), ink(0xffdb60, 1));
  pointer.rotation.z = Math.PI;
  circle.renderOrder = 1;
  const steps = [0, 1, 2].map(i => {
    const band = new THREE.RingGeometry(.73, .81, 10, 1, 4.05 + .46 * i, .396).rotateX(-Math.PI / 2);
    return new THREE.Mesh(band, ink(0xffffd6, 1));
  });
  if (!clean) scene.add(edge, circle, catcher, opponent, pointer, ...steps);
  return (s: Frame, id: number, { x, z }: PlayerPose, head: THREE.Vector3) => {
    if (clean) return;
    const playing = s.phase === 'live' || s.phase === 'ready';
    if (s.controlled === id) {
      edge.visible = circle.visible = pointer.visible = playing;
      edge.position.set(x, .028, z);
      circle.position.set(x, .033, z);
      circle.material.color.setHex(s.steps === 3 && s.homePossession ? 0xff762c : 0xffdc62);
      pointer.position.copy(head);
      pointer.position.y += .59;
      for (const [i, band] of steps.entries()) {
        band.visible = playing && s.owner === id && s.ball === 'held' && s.players[id].role !== 'GK';
        band.position.set(x, .04, z);
        band.material.color.setHex(i < s.steps ? 0x263450 : 0xffffd6);
      }
    }
    catcher.visible = playing && s.homePossession && s.target >= 0;
    opponent.visible = playing && !s.homePossession && s.owner >= 0;
    if (s.target === id) catcher.position.set(x, .026, z);
    if (s.owner === id) opponent.position.set(x, .026, z);
  };
}

export function teams(scene: THREE.Scene, eye: THREE.Vector3, low: boolean, clean: boolean) {
  const players = createPlayers(scene, low, 'soccer', 'handball');
  const ball = matchBall(low), gloss = polish(scene, eye), guide = guides(scene, clean);
  const left = new THREE.Vector3(), right = new THREE.Vector3(), contact = new THREE.Vector3();
  scene.add(ball);
  const { lerp, smoothstep } = THREE.MathUtils;
  return (a: Frame, b: Frame, blend: number, seconds: number) => {
    const pos = ball.position;
    pos.set(lerp(a.ballX, b.ballX, blend), lerp(a.ballY, b.ballY, blend), lerp(a.ballZ, b.ballZ, blend));
    let tick = lerp(a.tick, b.tick, blend);
    if (b.ball === 'net') tick = Math.min(tick, b.tick - b.phaseTick + 37);
    if (b.ball !== 'held') ball.rotation.set(tick * .12, tick * .21, tick * .064);
    else if (b.phase === 'ready') ball.rotation.set(0, 0, 0);
    for (const [id, p] of b.players.entries()) {
      const prev = a.players[id], at = between(prev, p, blend);
      const poseTick = prev.pose === p.pose ? lerp(prev.poseTick, p.poseTick, blend) : p.poseTick;
      const t = p.duration ? Math.min(1, poseTick / p.duration) : 0;
      const lift = lerp(prev.lift, p.lift, blend);
      const keeper = p.role === 'GK', holder = id === b.owner;
      const u = Math.cos(at.yaw), v = Math.sin(at.yaw);
      const reach = (hand: THREE.Vector3, x: number, y: number, z: number) =>
        hand.set(at.x + u * x - v * z, y + lift, at.z + v * x + u * z);
      const pose: PlayerPose = {
        ...at, home: p.home, number: p.number, role: roles[p.role], pose: motion[p.pose],
        speed: Math.hypot(at.vx, at.vz), carrier: holder, progress: t, seconds,
      };
      if (p.pose === 'jump' || p.pose === 'block') {
        // The shared knee tuck already raises the feet by half a metre.
        pose.lift = lift * (p.pose === 'jump' ? .26 : .05);
        pose.variant = -1;
        if (p.pose === 'block') {
          pose.leftHandTarget = reach(left, .24, 1.55 + .54 * Math.sin(Math.PI * t), -.34);
          pose.rightHandTarget = reach(right, .24, 1.55 + .54 * Math.sin(Math.PI * t), .34);
        } else {
          const follow = smoothstep(t, .5, .92);
          pose.leftHandTarget = reach(left, .42 - t * .49, 1.53 - .56 * t, -.43);
          if (!holder) pose.rightHandTarget = reach(right, .55, 1.83 - .66 * follow, .19 - .47 * follow);
        }
      } else if (p.pose === 'steal') {
        pose.rightHandTarget = right.copy(pos);
        right.y = Math.max(.88, right.y);
        pose.leftHandTarget = reach(left, -.16, 1.15, -.51);
      } else if (p.pose === 'guard' || p.pose === 'reach') {
        const spread = keeper ? .73 : .56;
        const idle = keeper && p.home === b.homePossession;
        const height = p.pose === 'reach' ? THREE.MathUtils.clamp(pos.y, .92, 1.99)
          : idle ? 1.02 : (keeper ? 1.76 : 1.46) + .063 * Math.sin(seconds * 3.2 + id);
        pose.leftHandTarget = reach(left, .2, height, -spread);
        pose.rightHandTarget = reach(right, .2, height + .06, spread);
      } else if (id === b.target) {
        pose.leftHandTarget = reach(left, .51, 1.32, -.12);
        pose.rightHandTarget = reach(right, .51, 1.32, .12);
      }
      if (holder) {
        if (b.ball === 'bounce') {
          right.copy(pos);
          right.y = Math.max(.94, pos.y + .13);
        } else {
          contact.set(.085 * u, .071, .085 * v);
          right.copy(pos).sub(contact);
          if (p.pose === 'catch') pose.leftHandTarget = reach(left, .4, 1.3, .13);
        }
        pose.rightHandTarget = right;
      }
      players.pose(id, pose, b);
      if (holder && b.ball === 'held') pos.copy(players.rightHand).add(contact);
      guide(b, id, pose, players.head);
      const dye = keeper ? p.home ? 0xffb722 : 0x533177 : p.home ? 0x052a50 : 0xfffefa;
      for (const foot of [players.leftFoot, players.rightFoot])
        gloss.patch(foot.x, foot.y + .16, foot.z, .21, .39, dye, .13);
      gloss.patch(at.x, 1.18 + lift, at.z, .51, .86, dye, p.home ? .146 : .19);
    }
    players.finish();
    gloss.finish(pos);
  };
}
