import * as THREE from 'three';
import type { Frame } from './match';

export type CameraMode = 'Sideline' | 'Baseline' | 'Wide';

export function courtside(eye: THREE.PerspectiveCamera) {
  const { clamp, damp, lerp, radToDeg } = THREE.MathUtils;
  const aim = new THREE.Vector3();
  let previous: CameraMode | undefined, aspect = 0, width = 0;
  return (s: Frame, mode: CameraMode, dt: number, cut: boolean) => {
    const wide = mode === 'Wide', baseline = mode === 'Baseline';
    const dir = s.homePossession ? 1 : -1;
    const finish = s.ball === 'shot' || s.ball === 'net' || s.ball === 'loose';
    const portrait = clamp((1.38 - eye.aspect) / .93, 0, 1);
    // The view never flips possession. Lead the break, then settle with the rim
    // and both corners in frame instead of following every bounce or fake.
    const x = clamp(s.ballX + dir * (baseline ? 1.7 : 2.45), 6.5, 21.5);
    const focus = s.homePossession ? 24 : 4;
    const targetX = wide ? 14 : finish ? lerp(x, focus, .45) : x;
    const targetZ = wide ? 1 : baseline ? s.ballZ * .38 : 1.65 + s.ballZ * .24;
    const targetY = finish ? 1.58 : 1.05;
    const distance = wide ? 29 : baseline ? 21 : 22;
    const pitch = (wide ? .71 : baseline ? .55 : .43) + portrait * .12;
    const min = wide ? 36 : baseline ? 19 : 17;
    const span = Math.max(min, eye.aspect * (wide ? 18.4 : baseline ? 13.8 : finish ? 12.2 : 13.8));
    if (mode !== previous || aspect !== eye.aspect || cut) {
      aim.set(targetX, targetY, targetZ);
      width = span;
    } else {
      aim.x = damp(aim.x, targetX, s.ball === 'pass' ? 10 : 6, dt);
      aim.y = damp(aim.y, targetY, 4, dt);
      aim.z = damp(aim.z, targetZ, 6, dt);
      width = damp(width, span, 3.8, dt);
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
