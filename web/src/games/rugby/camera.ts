import * as THREE from 'three';
import type { Frame } from './match';

const { clamp, damp, radToDeg } = THREE.MathUtils;

export function broadcast(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const aim = new THREE.Vector3(), point = new THREE.Vector3(), boom = new THREE.Vector3();
  let lastShot = '', lastAspect = 0;
  return (s: Frame, view: number, dt: number, cut: boolean) => {
    const end = view === 1, wide = view === 2, dir = s.homePossession ? 1 : -1;
    const aspect = Math.max(.34, eye.aspect), phone = clamp(1.32 - aspect, 0, 1);
    const set = s.phase === 'ready', lineout = s.phase === 'touch' || s.ball === 'lineout';
    const kick = s.phase === 'conversion' || s.phase === 'result';
    const tryLine = s.ball === 'grounded', ruck = s.ball === 'ruck';
    const kickoff = s.ball === 'kickoff', air = s.ball === 'punt' || kickoff;
    const shot = set ? 'team' : lineout ? 'lineout' : kick ? 'posts' : tryLine ? 'try' : 'live';
    let fov: number;
    if (kick && !wide) {
      const kicker = s.players[s.lastTouch], x = dir > 0 ? 100 : 0;
      const bearing = Math.atan2(-kicker.z, x - kicker.x);
      const a = Math.cos(bearing), b = Math.sin(bearing);
      boom.set(kicker.x - 12 * a - (end ? 4 * b : 0), 3.65 + (end ? 2 : 0),
        kicker.z - 12 * b + (end ? 4 * a : 0));
      point.set(kicker.x + a * 10, 1.02, kicker.z + b * 10);
      fov = (end ? 38 : 32) + 19 * phone;
    } else {
      let distance = (wide ? 61 : end ? 32 : 35) + 5 * phone;
      let pitch = (wide ? .77 : end ? .335 : .413) + .11 * phone;
      let bearing = end ? Math.PI / 2 : 0;
      let span = Math.max(wide ? 53 : 24, aspect * (wide ? 38 : 17.6));
      const lead = air ? s.ballVx * .25 : ruck ? 0 : dir * 2.4 + .19 * s.ballVx;
      const user = s.players[s.controlled];
      const dx = clamp(user.x - s.ballX, -10, 10), dz = clamp(user.z - s.ballZ, -10, 10);
      point.set(s.ballX + lead + .14 * dx, .7 + (air ? s.ballY * .46 : 0),
        s.ballZ * .93 + s.ballVz * .15 + .11 * dz);
      if (kickoff || (set && end)) {
        // Keep both ends of the kick in frame. In the end-on view the nearer
        // athlete needs extra foreground space, especially at the apex.
        const near = Math.min(s.ballX, s.targetX, user.x);
        const far = Math.max(s.ballX, s.targetX, user.x);
        point.set(near + (far - near) * (end ? .34 : .5), .7 + .35 * s.ballY, s.targetZ);
        span = Math.max(span, end ? aspect * 21 : 1.35 * (far - near) + 2);
      } else if (set) {
        point.set(.72 * s.ballX + .28 * s.targetX, 1.26, 0);
        if (wide) span = Math.max(68, aspect * 54);
        else {
          // Look along the receiving line to the far H posts before cutting to the sideline.
          bearing = dir * 1.08;
          distance = 28;
          pitch = .192 + .09 * phone;
          span = Math.max(23, aspect * 13.8);
        }
      } else if (lineout) {
        point.set(s.targetX, 1.35, s.targetZ * 1.06);
        pitch += .07;
      } else if (tryLine && !wide) {
        point.set(s.ballX, .72, s.ballZ);
        pitch = .19 + .12 * phone;
        distance = 15;
        bearing = end ? Math.PI / 2 : -.69 * dir;
        span = Math.max(10, aspect * 7.9);
      } else if (kick) {
        const kicker = s.players[s.lastTouch];
        point.set((kicker.x + (dir > 0 ? 100 : 0)) * .5, 2, kicker.z * .5);
      } else if (ruck && !reduced && !wide) {
        span *= .71;
        pitch -= .05;
      }
      const run = distance * Math.cos(pitch);
      boom.set(point.x - run * Math.sin(bearing), point.y + distance * Math.sin(pitch),
        point.z + run * Math.cos(bearing));
      fov = radToDeg(2 * Math.atan(span / (2 * distance * aspect)));
    }
    if (cut || lastAspect !== aspect || lastShot !== shot) {
      eye.position.copy(boom);
      aim.copy(point);
      eye.fov = fov;
    } else {
      const speed = air || s.ball === 'pass' ? 11 : 6;
      eye.position.lerp(boom, 1 - Math.exp(-speed * dt));
      aim.lerp(point, 1 - Math.exp(-speed * dt));
      eye.fov = damp(eye.fov, fov, 4.5, dt);
    }
    eye.lookAt(aim);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    lastAspect = aspect;
    lastShot = shot;
  };
}
