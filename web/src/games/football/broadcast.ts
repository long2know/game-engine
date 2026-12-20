import * as THREE from 'three';
import { kicks, type Frame } from './match.ts';

export type View = 'Sideline' | 'Line';
export type Mode = 'Auto' | View;

// Only use information available before the snap, never the CPU's play or the outcome.
export function angleFor(mode: Mode, frame: Pick<Frame, 'lineX' | 'toGo' | 'homeOffense' | 'play'>): View {
  if (mode !== 'Auto') return mode;
  if (frame.play >= kicks.punt) return frame.play === kicks.fieldGoal || frame.play === kicks.extraPoint ? 'Line' : 'Sideline';
  const goal = frame.homeOffense ? 100 - frame.lineX : frame.lineX;
  return frame.toGo <= 2 || goal <= 6 || (frame.homeOffense && frame.play === 4) ? 'Line' : 'Sideline';
}

export function fieldAxes(view: View, homeOffense: boolean, right: number, forward: number) {
  if (view === 'Sideline') return { x: right, z: -forward };
  const direction = homeOffense ? 1 : -1;
  return { x: direction * forward, z: direction * right };
}

export function broadcast(camera: THREE.PerspectiveCamera, reduced: boolean) {
  const { clamp, damp, lerp, radToDeg } = THREE.MathUtils;
  const aim = new THREE.Vector3();
  let bearing = 0, width = 0, lastAspect = 0, lastView: View | undefined;
  return (frame: Frame, view: View, dt: number, cut: boolean) => {
    const line = view === 'Line', ready = frame.phase === 'ready', dir = frame.homeOffense ? 1 : -1;
    const kicking = frame.play >= kicks.punt && !frame.returning;
    const pass = !kicking && (ready || frame.canThrow);
    const receiver = frame.carrier < 0 && frame.phase === 'live' ? frame.players[frame.target] : undefined;
    const runner = frame.players[frame.carrier];
    const heading = line ? dir * Math.PI / 2 : 0;
    const aspect = Math.max(.35, camera.aspect);
    const portrait = clamp((1.4 - aspect) / .95, 0, 1);
    const snap = cut || !lastView || lastAspect !== aspect;
    // Pivot before the snap; cut instead of orbiting under a live player's controls.
    bearing = snap || reduced || !ready ? heading : damp(bearing, heading, 9, dt);
    const side = Math.cos(bearing), end = Math.abs(Math.sin(bearing));
    const distance = lerp(48, 37, end) + portrait * 9;
    const pitch = lerp(.396, kicking ? .275 : .353, end) + .135 * portrait;
    let x: number, z: number, span: number, elevation = .6;
    if (kicking) {
      if (ready) {
        const kickoff = frame.play === kicks.kickoff;
        const offset = line ? 0 : kickoff ? lerp(25, 6, portrait) : 6;
        x = frame.lineX + dir * offset;
        z = line ? frame.lineZ * .6 : 5;
        span = kickoff ? lerp(82, 30, portrait) : frame.kickDistance ? 34 : lerp(54, 30, portrait);
      } else {
        // Frame the arc, not the eventual catcher. A place kick has no receiver.
        const advance = line ? .15 : lerp(.28, .105, portrait);
        x = lerp(frame.ballX, frame.targetX, advance);
        z = lerp(frame.ballZ, frame.targetZ, advance);
        elevation += frame.ballY * .48;
        span = clamp(28 + Math.abs(frame.targetX - frame.ballX) * .6, 30, lerp(72, 30, portrait));
      }
    } else if (pass) {
      // Leave room ahead of the deepest route while holding the pocket on screen.
      const qb = frame.players[frame.homeOffense ? 0 : 11];
      let far = 17, lo = qb.z, hi = qb.z;
      for (const p of frame.players) {
        if (p.home !== frame.homeOffense || (!p.target && !(ready && p.role === 'WR'))) continue;
        far = Math.max(far, dir * (p.x - qb.x));
        lo = Math.min(lo, p.z);
        hi = Math.max(hi, p.z);
      }
      const mid = (lo + hi) / 2;
      x = line ? frame.lineX + dir * 5 : qb.x + dir * (far * .5 + 1);
      z = mid + (line ? 0 : Math.min(6.6, .019 * (hi - lo) ** 2 / 4));
      span = line ? Math.max(48, (hi - lo) * 1.44) : Math.max(29 - portrait * 3, far * 1.68);
    } else if (receiver) {
      x = lerp(frame.ballX, receiver.x, .27) + 2.5 * dir;
      z = lerp(frame.ballZ, receiver.z, .32);
      span = line ? 36 : 30;
    } else {
      const lead = frame.phase === 'live' ? 1 : 0;
      x = frame.ballX + lead * (3 * (frame.returning ? -dir : dir) + (runner?.vx ?? 0) * .32);
      z = frame.ballZ + lead * (runner?.vz ?? 0) * .28;
      span = (line ? 26 : 21) + lead * 4;
    }
    const rate = receiver || kicking ? 12 : pass ? 5 : 7;
    const nextWidth = Math.max(span, aspect * (pass ? 24 : kicking ? 26 : receiver ? 21 : 16));
    if (snap || (view !== lastView && (!ready || reduced))) {
      aim.set(x, elevation, z);
      width = nextWidth;
    } else {
      aim.x = damp(aim.x, x, rate, dt);
      aim.y = damp(aim.y, elevation, rate, dt);
      aim.z = damp(aim.z, z, rate, dt);
      width = damp(width, nextWidth, reduced ? 3 : 5, dt);
    }
    camera.position.set(aim.x - Math.sin(bearing) * Math.cos(pitch) * distance,
      aim.y + Math.sin(pitch) * distance, aim.z + side * Math.cos(pitch) * distance);
    camera.lookAt(aim);
    camera.fov = radToDeg(2 * Math.atan(width / (2 * aspect * distance)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    lastView = view;
    lastAspect = aspect;
  };
}
