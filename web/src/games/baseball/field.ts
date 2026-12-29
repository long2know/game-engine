import * as THREE from 'three';
import { createPlayers, type PlayerPose } from '../football/players';
import { between } from '../sideline/field';
import { tracking } from './ball';
import { bases, moundHeight } from './diamond';
import { equipment } from './equipment';
import type { Frame } from './match';

const { lerp, smoothstep, clamp } = THREE.MathUtils;

function swing(p: PlayerPose, s: Frame, tick: number, axis: THREE.Vector3) {
  const age = s.swingTick < 0 ? -1 : tick - s.swingTick;
  const strike = smoothstep(age, 0, 11), follow = smoothstep(age, 11, 24);
  const load = smoothstep(tick, s.windup * .6, s.swingAt - 13) * (1 - strike);
  if (age >= 0) {
    p.pose = 'throw';
    p.progress = .16 + .49 * strike + .35 * follow;
    p.yaw = 1.1 - .5 * strike - .51 * follow;
  }
  const heading = lerp(4.15, 1.56, strike) - 2.31 * follow;
  const lift = lerp(.93 - .24 * load, clamp(s.aimY - 1.12, -.43, .08), strike) + .91 * follow;
  axis.set(Math.cos(heading) * Math.cos(lift), Math.sin(lift), Math.sin(heading) * Math.cos(lift));
  const grip = new THREE.Vector3(lerp(.02 - .14 * load, .29, strike) + .035 * follow,
    lerp(1.4 + .054 * load, clamp(s.aimY + .087, .95, 1.34), strike) + .37 * follow,
    lerp(-.655 - .034 * load, -.47 + .36 * s.aimZ, strike) - .48 * follow);
  p.leftHandTarget = grip.clone().addScaledVector(axis, -.064);
  p.rightHandTarget = grip.addScaledVector(axis, .059);
}

function pitch(p: PlayerPose, s: Frame, tick: number) {
  const load = smoothstep(tick, 5, 26), release = smoothstep(tick, 24, s.windup);
  const follow = smoothstep(tick, s.windup, s.windup + 25);
  p.pose = 'throw';
  p.progress = .32 * load + .31 * release + .37 * follow;
  p.leftHandTarget = new THREE.Vector3(18.04 - .26 * load + .33 * release,
    1.51 + .18 * load - .37 * release, .022 + .284 * load);
  if (tick <= s.windup) {
    p.rightHandTarget = new THREE.Vector3(18.1 + .68 * load - .97 * release,
      1.51 + .38 * load + .038 * release, -.034 - .39 * load + .21 * release);
  }
}

function defend(id: number, p: PlayerPose, s: Frame, ball: THREE.Vector3) {
  const gathering = s.ball === 'gather', relaying = s.ball === 'throw';
  const fielding = s.fielder === id, receiving = s.receiver === id;
  if (fielding && ((gathering && s.ballTick > 5) || relaying)) {
    p.pose = 'throw';
    p.progress = gathering ? (s.ballTick - 5) * .63 / 17 : .63 + .37 * Math.min(1, s.ballTick / 16);
    const [x, z] = bases[s.throwBase || 1];
    p.yaw = Math.atan2(z - p.z, x - p.x);
    return;
  }
  if ((fielding && !relaying || receiving) && Math.hypot(p.x - ball.x, p.z - ball.z) < 1.45) {
    p.pose = ball.y < .88 ? 'block' : 'catch';
    p.progress = .6;
    p.leftHandTarget = new THREE.Vector3(ball.x, Math.max(.4, ball.y - .076), ball.z);
    return;
  }
  if (p.speed < .2) {
    p.pose = 'block';
    p.leftHandTarget = new THREE.Vector3(p.x + .39 * Math.cos(p.yaw), .86, p.z + .39 * Math.sin(p.yaw));
  }
}

export function onField(scene: THREE.Scene, eye: THREE.PerspectiveCamera, low: boolean, clean: boolean, reduced: boolean) {
  const rig = createPlayers(scene, low, 'soccer', 'baseball');
  const gear = equipment(scene, low), markers = tracking(scene, eye, clean, reduced, low);
  const ball = markers.ball.position;
  return (a: Frame, b: Frame, alpha: number, seconds: number, cut: boolean) => {
    const t = a.phase === b.phase && !cut ? alpha : 1;
    const tick = lerp(a.phaseTick, b.phaseTick, t);
    ball.set(lerp(a.ballX, b.ballX, t), lerp(a.ballY, b.ballY, t), lerp(a.ballZ, b.ballZ, t));
    gear.begin();
    for (const [id, player] of b.players.entries()) {
      if (!player.active) continue;
      if (id > 9 && player.stride > 10 && player.x === 0 && player.z === 0) continue;
      const pos = between(a.players[id], player, t);
      const p: PlayerPose = {
        ...pos, home: player.home, number: player.number, role: 'DF', speed: Math.hypot(pos.vx, pos.vz),
        pose: 'move', carrier: false, progress: 0, lift: moundHeight(pos.x, pos.z), seconds,
      };
      const hitting = id === 9 && b.playTick <= 13;
      if (b.phase === 'final' && p.home === (b.homeScore > b.awayScore) && b.homeScore !== b.awayScore) {
        p.pose = 'celebrate';
        p.progress = .58;
      } else if (hitting) {
        p.pose = 'ready';
        swing(p, b, tick, gear.axis);
      } else if (id === 0 && !b.playTick) {
        pitch(p, b, tick);
      } else if (id === 1 && !b.playTick) {
        p.pose = 'block';
        const receive = b.ball === 'taken' ? 1 : smoothstep(tick, b.windup, b.plateTick);
        p.leftHandTarget = new THREE.Vector3(-.81, lerp(.88, b.aimY - .074, receive), lerp(.04, b.aimZ, receive));
        p.rightHandTarget = new THREE.Vector3(-1.24, .92, .27);
      } else if (id < 9) defend(id, p, b, ball);
      else if (b.throwBase && p.speed > .1 && b.ball === 'covered') {
        const [x, z] = bases[b.throwBase], d = Math.hypot(p.x - x, p.z - z);
        if (d < 2.9) {
          p.pose = 'slide';
          p.progress = .68 * (1 - d / 2.9);
        }
      }
      rig.pose(id, p, b);
      gear.dress(id, p, rig, hitting);
      if (b.controlled === id) markers.mark(rig.head, pos.x, pos.z, b.playTick > 6);
      if (id === 0 && b.ball === 'set') ball.copy(rig.rightHand);
      if ((id === b.fielder && (b.ball === 'gather' || b.ball === 'caught')) ||
          (id === b.receiver && b.ball === 'covered') || (id === 1 && (b.ball === 'taken' || b.ball === 'walk'))) {
        ball.copy(b.ball === 'gather' && b.ballTick > 9 ? rig.rightHand : rig.leftHand);
        ball.y += .061;
      }
    }
    rig.finish();
    gear.finish();
    markers.update(b, cut || a.ball !== b.ball);
  };
}
