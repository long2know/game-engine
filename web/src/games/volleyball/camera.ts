import * as THREE from 'three';
import type { Frame } from './match';

function portrait(aspect: number) {
  return THREE.MathUtils.clamp((1.42 - aspect) / .95, 0, 1);
}

export function bearing(view: number, aspect: number) {
  return view === 1 ? Math.PI / 2 : view === 2 ? .1 : .35 + .59 * portrait(aspect) ** 2;
}

export function broadcast(eye: THREE.PerspectiveCamera, reduced: boolean) {
  const { clamp, damp, radToDeg, smoothstep } = THREE.MathUtils;
  const aim = new THREE.Vector3(), start = new THREE.Vector3(-3.8, .92, 0);
  const at = new THREE.Vector3(), offset = new THREE.Vector3();
  let yaw = 0, pitch = 0, distance = 0, height = 0, aspect = 0, extra = 0;
  return (s: Frame, view: number, dt: number, cut: boolean) => {
    const end = view === 1, wide = view === 2, upright = portrait(eye.aspect), narrow = upright * upright;
    const opening = s.phase === 'ready';
    const serve = !end && !wide && s.server < 2 && s.ball === 'toss';
    const attack = !reduced && (s.ball === 'pass' || s.ball === 'set');
    let angle = bearing(view, eye.aspect);
    let slope = wide ? .58 : end ? .26 : .21;
    let reach = wide ? 21 : end ? 17.6 : attack ? 13 : 15.8;
    let span = wide ? 14.2 : end ? 10.85 : attack ? 9.25 : 10.1;
    const follow = wide || reduced ? 0 : s.ballX;
    at.set(end ? -1.25 + .16 * follow : clamp((attack ? .33 : .48) * follow, -3, 3.05),
      wide || end ? 1.38 : 1.76 + .1 * Math.max(0, s.ballY - 2), end ? s.ballZ * .29 : wide ? .25 : s.ballZ * .19);
    if (reduced) at.set(end ? -1.25 : wide ? 0 : -.75, 1.48, 0);

    if (!end && !wide) {
      if (opening || serve) {
        const pull = opening || reduced ? 0 : smoothstep(s.phaseTick, 3, 40);
        start.x = -3.8 + (s.server === 0 ? 2.2 : 1) * narrow;
        at.lerpVectors(start, at, pull);
        angle = .82 + (angle - .82) * pull;
        slope = .115 + (.21 - .115) * pull - .058 * upright * (1 - pull);
        reach = 11.6 + 4.2 * pull;
        span = 7.62 + 2.48 * pull;
      } else if (!reduced && (s.phase === 'point' || s.phase === 'final')) {
        const first = s.server < 2 ? 0 : 2;
        const a = s.players[first], b = s.players[first + 1];
        at.set((a.x + b.x) * .5, 1.15, (a.z + b.z) * .5);
        angle = .52;
        slope = .13;
        reach = 10.1;
        span = 6.65;
      }
    }

    slope += (wide ? .25 : .17) * upright;
    const minimum = wide ? 22 : end ? 12.8 : opening || serve ? 13.2 - 2.9 * narrow : 16 - 3.6 * narrow;
    const fit = Math.max(1, minimum / (eye.aspect * span));
    span *= fit;
    reach *= 1 + .69 * (fit - 1);
    const snap = aspect !== eye.aspect || cut || reduced;
    if (snap) {
      aim.copy(at);
      yaw = angle;
      pitch = slope;
      distance = reach;
      height = span;
    } else {
      aim.lerp(at, 1 - Math.exp(-5.8 * dt));
      yaw = damp(yaw, angle, 5.3, dt);
      pitch = damp(pitch, slope, 5.3, dt);
      distance = damp(distance, reach, 4, dt);
      height = damp(height, span, 4, dt);
    }
    // A fixed court width is insufficient in perspective: the near end line
    // can clip even when the opposite server has space. Fit in camera axes.
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const lens = height / (2 * distance);
    let needed = distance;
    function include(x: number, y: number, z: number, pad: number) {
      const dx = x - aim.x, dy = y - aim.y, dz = z - aim.z;
      const across = cy * dx + sy * dz, along = sy * dx - cy * dz;
      const depth = cp * along - sp * dy;
      const width = (Math.abs(across) + pad) / (eye.aspect * .94);
      const vertical = (Math.abs(sp * along + cp * dy) + pad * .44) / .79;
      needed = Math.max(needed, Math.max(width, vertical) / lens - depth);
    }
    if (opening || s.phase === 'live') {
      include(s.ballX, s.ballY, s.ballZ, .22);
      for (const p of s.players) {
        include(p.x, 0, p.z, .48);
        include(p.x, 1.92, p.z, .38);
      }
    }
    extra = snap ? needed - distance : Math.max(needed - distance, damp(extra, 0, 3, dt));
    const run = (distance + extra) * cp;
    eye.position.copy(aim).add(offset.set(-sy * run, (distance + extra) * sp, cy * run));
    eye.lookAt(aim);
    eye.fov = radToDeg(2 * Math.atan(lens));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    aspect = eye.aspect;
  };
}
