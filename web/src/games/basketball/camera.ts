import * as THREE from 'three';
import type { Frame } from './match';

export type CameraMode = 'Sideline' | 'Baseline' | 'Wide';

export function courtside(eye: THREE.PerspectiveCamera, reduced = false) {
  const { clamp, damp, lerp, radToDeg } = THREE.MathUtils;
  const aim = new THREE.Vector3();
  let previous: CameraMode | undefined, aspect = 0, width = 0;
  return (s: Frame, mode: CameraMode, dt: number, cut: boolean, replay = false) => {
    const wide = mode === 'Wide', baseline = mode === 'Baseline';
    const dir = s.homePossession ? 1 : -1;
    const flight = s.ball === 'shot' || s.ball === 'net' || s.ball === 'loose';
    const drive = !wide && !reduced && s.finisher >= 0 && s.finish !== 'none' && s.ball !== 'loose';
    const portrait = clamp((1.38 - eye.aspect) / .93, 0, 1);
    // The view never flips possession. Lead the break, then settle with the rim
    // and both corners in frame instead of following every bounce or fake.
    const x = clamp(s.ballX + dir * (baseline ? 1.7 : 2.45), 6.5, 21.5);
    const focus = s.homePossession ? 24 : 4;
    let targetX = wide ? 14 : flight ? lerp(x, focus, .45) : x;
    let targetZ = wide ? 1 : baseline ? s.ballZ * .38 : 1.65 + s.ballZ * .24;
    let targetY = flight ? 1.58 : 1.05;
    const distance = wide ? 29 : baseline ? 21 : 22;
    const pitch = (wide ? .71 : baseline ? .55 : .43) + portrait * .12;
    const min = wide ? 36 : baseline ? 19 : 17;
    let span = Math.max(min, eye.aspect * (wide ? 18.4 : baseline ? 13.8 : flight ? 12.2 : 13.8));
    if (drive) {
      // Frame the last steps and the rim together, not the ball's vertical motion.
      const p = s.players[s.finisher], rim = s.homePossession ? 26.425 : 1.575;
      targetX = lerp(p.x, rim, .54) - dir * .65;
      targetZ = p.z * .48 + (baseline ? 0 : .68);
      targetY = s.finish === 'runner' ? 2.02 : 1.64;
      const height = s.finish === 'runner' ? 9.2 : replay ? 6.35 : 7.7;
      span = Math.max(height * eye.aspect, 7.5, Math.hypot(rim - p.x, p.z) * 1.45 + 3.6);
    }
    if (mode !== previous || aspect !== eye.aspect || cut) {
      aim.set(targetX, targetY, targetZ);
      width = span;
    } else {
      aim.x = damp(aim.x, targetX, drive || s.ball === 'pass' ? 10 : 6, dt);
      aim.y = damp(aim.y, targetY, 4, dt);
      aim.z = damp(aim.z, targetZ, 6, dt);
      width = damp(width, span, drive ? 5.4 : 3.8, dt);
    }
    const reach = distance * Math.cos(pitch);
    eye.position.set(aim.x - (baseline ? reach : 0), aim.y + distance * Math.sin(pitch),
      aim.z + (baseline ? 0 : reach));
    eye.lookAt(aim);
    eye.fov = 2 * radToDeg(Math.atan(width / (2 * eye.aspect * distance)));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    previous = mode;
    aspect = eye.aspect;
  };
}
