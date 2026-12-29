import * as THREE from 'three';
import { line, mid, type Frame } from './match';

export function camera(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const { clamp, damp, radToDeg, lerp } = THREE.MathUtils;
  const focus = new THREE.Vector3();
  let span = 0, reach = 0, pitch = 0, aspect = 0, wasDraw = false;
  return (s: Frame, view: number, dt: number, cut: boolean) => {
    const end = view === 1, wide = view === 2, faceoff = s.ball === 'draw', goal = s.phase === 'goal';
    const portrait = clamp((1.42 - eye.aspect) / .9, 0, 1);
    const p = s.players[s.owner], dir = s.homePossession ? 1 : -1;
    const x = p?.x ?? s.ballX, z = p?.z ?? s.ballZ;
    const flight = s.ball === 'pass' || s.ball === 'shot';
    const cage = mid + dir * (mid - line);
    const attack = clamp(1 - Math.abs(cage - x) / 18, 0, 1);
    let tx = x + (flight ? .14 * s.ballVx : dir * 3.1);
    let tz = z + (flight ? .14 * s.ballVz : 0);
    tx = lerp(tx, cage - dir * 2, .64 * attack);
    tz *= 1 - .29 * attack;
    let ty = flight ? 1.05 : .72;
    let distance = end ? 27 : 31, tilt = (end ? .45 : .54) + portrait * .12;
    let width = Math.max(end ? 20 : 22, eye.aspect * (end ? 16 : 17.5));
    if (wide) {
      tx = clamp(x, mid - 22, mid + 22);
      tz = z * .53;
      distance = 65;
      tilt = .86;
      width = Math.max(47, eye.aspect * 40);
    } else if (faceoff) {
      tx = mid;
      tz = 0;
      ty = .65;
      distance = end ? 15 : 11.8;
      tilt = (end ? .63 : .208) + portrait * .1;
      width = Math.max(6.8, eye.aspect * (end ? 8.2 : 5.6));
    } else if (goal && !reduced) {
      const shooter = s.players[s.lastTouch];
      tx = cage + clamp((shooter.x - cage) * .4, -5, 5);
      tz = shooter.z * .31;
      distance = 18;
      width = Math.max(12, eye.aspect * 9.3);
      tilt = .38;
    }
    const reset = cut || aspect !== eye.aspect || (reduced && faceoff !== wasDraw);
    if (reset) {
      focus.set(tx, ty, tz);
      span = width;
      reach = distance;
      pitch = tilt;
    } else {
      const speed = flight ? 11 : 6;
      focus.x = damp(focus.x, tx, speed, dt);
      focus.z = damp(focus.z, tz, speed, dt);
      focus.y = damp(focus.y, ty, 5, dt);
      const rate = goal ? 2.85 : 5;
      reach = damp(reach, distance, rate, dt);
      pitch = damp(pitch, tilt, rate, dt);
      span = damp(span, width, rate, dt);
    }
    const run = Math.cos(pitch) * reach;
    eye.position.set(focus.x - (end ? run : 0), focus.y + Math.sin(pitch) * reach, focus.z + (end ? 0 : run));
    eye.lookAt(focus);
    eye.fov = 2 * radToDeg(Math.atan(span / (2 * eye.aspect * reach)));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    aspect = eye.aspect;
    wasDraw = faceoff;
  };
}
