import * as THREE from 'three';
import type { Frame } from './match';

const radius = .11, gravity = 9.81;
const { clamp } = THREE.MathUtils;

// A score arrests the simulation at the line. Continue just the rendered ball
// along the last live segment, into whichever sagging panel it meets first.
function strike(mesh: THREE.Mesh, free: boolean[], from: Frame | undefined, goal: Frame) {
  const end = goal.homePossession ? 1 : -1;
  const start = new THREE.Vector3(goal.ballX, clamp(goal.ballY, radius, 2.3), clamp(goal.ballZ, -3.6, 3.6));
  const velocity = new THREE.Vector3(end * 15, 0, 0);
  if (from) {
    const dt = (goal.tick - goal.phaseTick - from.tick) / goal.hz;
    if (dt > 0 && dt <= .2) {
      velocity.set(goal.ballX - from.ballX, goal.ballY - from.ballY, goal.ballZ - from.ballZ).divideScalar(dt);
    }
  }
  velocity.x = end * clamp(end * velocity.x, 5, 30);
  const flight = 2.3 / Math.abs(velocity.x);
  velocity.y = Math.max((radius - start.y) / flight, velocity.y - gravity * flight / 2);
  const speed = velocity.length();
  const hit = new THREE.Raycaster(start, velocity.normalize(), 0, 6).intersectObject(mesh, false)[0];
  if (!hit?.face || !hit.barycoord) return;
  const { a, b, c, normal } = hit.face;
  if (normal.dot(velocity) < 0) normal.negate();
  const caught = hit.point.clone().addScaledVector(normal, -radius);
  caught.y = Math.max(radius, caught.y);
  const force = normal.multiplyScalar(clamp(speed * normal.dot(velocity) * .032, .15, .9));
  const travel = start.distanceTo(caught) / speed;
  const fall = (Math.sqrt(4 + 2 * gravity * (caught.y - radius)) - 2) / gravity;

  // Cache the local ripple and the three weights that keep the ball on the
  // moving triangle, including when a shot lands next to a tether.
  const points = [], p = new THREE.Vector3(), positions = mesh.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    if (!free[i]) continue;
    const distance = p.fromBufferAttribute(positions, i).distanceTo(hit.point);
    if (distance > 3) continue;
    const weight = i === a ? hit.barycoord.x : i === b ? hit.barycoord.y : i === c ? hit.barycoord.z : 0;
    points.push({ i, weight, delay: distance * .052, gain: 1.66 * Math.exp(-.63 * distance * distance) });
  }
  return { start, caught, force, travel, fall, points };
}

export function goalNet(mesh: THREE.Mesh, free: boolean[]) {
  const positions = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const rest = positions.array.slice();
  positions.setUsage(THREE.DynamicDrawUsage);
  let shot: ReturnType<typeof strike>, lastLive: Frame | undefined, started = -1, bent = false;
  function restore() {
    if (!bent) return;
    positions.array.set(rest);
    positions.needsUpdate = true;
    bent = false;
  }
  return (a: Frame, b: Frame, alpha: number, seconds: number, ball: THREE.Vector3) => {
    // The presentation clock stays at zero for reduced motion.
    if (b.phase !== 'goal' || seconds === 0) {
      restore();
      started = -1;
      shot = undefined;
      lastLive = b.phase === 'live' ? b : undefined;
      return;
    }
    if (started < 0) {
      started = seconds;
      shot = strike(mesh, free, a.phase === 'live' ? a : lastLive, b);
    }
    if (!shot) return;
    // Replay holds the first scoring snapshot for its entire slow-motion tail.
    const elapsed = Math.max((b.phaseTick + alpha) / b.hz, .65 * (seconds - started));
    const { start, caught, force, travel, fall, points } = shot;
    const t = elapsed - travel;
    if (t < 0) {
      ball.lerpVectors(start, caught, elapsed / travel);
      return;
    }
    let pocket = 0;
    if (t < 1) {
      for (const { i, weight, delay, gain } of points) {
        const age = Math.max(0, t - delay);
        const pull = gain * Math.sin(16 * age) * Math.exp(-6 * age);
        positions.setXYZ(i, rest[i * 3] + force.x * pull, rest[i * 3 + 1] + force.y * pull,
          rest[i * 3 + 2] + force.z * pull);
        pocket += weight * pull;
      }
      positions.needsUpdate = bent = true;
    } else restore();

    const recoil = 1 - (1 - clamp((t - .15) / .48, 0, 1)) ** 3;
    ball.copy(caught).addScaledVector(force, (t < .32 ? Math.max(0, pocket) : 0) - recoil);
    const drop = Math.max(0, t - .04), bounce = drop - fall;
    ball.y = bounce < 0 ? Math.max(radius, ball.y - drop * (2 + gravity * drop / 2))
      : radius + Math.max(0, bounce * (2.5 * fall - gravity * bounce / 2));
  };
}
