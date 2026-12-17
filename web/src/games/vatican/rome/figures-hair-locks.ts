import { Vector3 } from 'three';
import { paletteOffset, type Pattern, pigments, turn } from './figures-mesh';

// Only the first row of a close root patch carries this tag. Keep one
// material ID across the patch: blending IDs turns off both materials.
export const scalpV = -.75;
export const hairVertex = /* glsl */`
  if (binding.w == ${pigments.indexOf('hair')}.0) {
    vGarment.xy = uv * vec2(19., 3.6);
    if (uv.y < -.7) {
      vGarment.y = .0;
      float shade = 1. - .21 * smoothstep(.708, .764, position.y);
      vPortrait = vec4(swatch(${paletteOffset + pigments.indexOf('skin')}).rgb * shade, 1.);
    }
  }
`;

export const hairSurface = /* glsl */`
  vec2 flow = vGarment.xy * vec2(.317, .89);
  vec2 locks = texture2D(figureFibres, flow + vec2(.014, .027) * grain.g).bg - .5;
  float streak = dot(locks, vec2(.54, .19)) + .71 * grain.b;
  float ends = 1. - smoothstep(.61, .76, vCut.y);
  fibreTilt = .147 * locks.x + .092 * grain.b + .081 * locks.y;
  diffuseColor.rgb *= (.94 + streak + .14 * grain.r) * (1. + vec3(.22, .115, .047) * ends);
  roughnessFactor -= .12 * streak;
  relief = .000094 * grain.b + .00027 * locks.x;
  if (vPortrait.w > .0) {
    // Stagger the start of each filament with the same filtered grain
    // as the shaft. The skin swatch interpolates premultiplied by W.
    float tips = 1.14 * grain.b + .59 * locks.x + .27 * grain.r;
    float scalp = smoothstep(.065, .93, vPortrait.w + tips * min(1., 3. * vPortrait.w));
    diffuseColor.rgb = mix(diffuseColor.rgb, vPortrait.rgb / max(.01, vPortrait.w), scalp);
    roughnessFactor = mix(roughnessFactor, .62, scalp);
    relief *= 1. - scalp;
  }
`;

// Millimetres in head space, from the loose end back into the roots.
export type Guide = (t: number) => { p: Vector3; out: Vector3 };
interface Lock {
  width: number;
  lift: number;
  bend: number;
  turns: number;
  coil?: boolean;
}

const { sin, cos, PI } = Math;

export function lock(b: Pattern, at: Guide, phase: number, { width, lift, bend, turns, coil }: Lock) {
  const wisp = width < 2, ribbon = width < 8;
  const columns = ribbon ? 1 : 2;
  const rows = b.n(turns > 1.2 ? 11 : wisp ? 5 : coil ? 9 : turns > .92 ? 8 : ribbon ? 6 : 7,
    wisp ? 3 : coil || turns > 1.2 ? 5 : 4, 0);
  const guides = Array.from({ length: rows + 1 }, (_, j) => at(j / rows));
  const across = new Vector3(), along = new Vector3(), normal = new Vector3();
  function frame(points: ReturnType<Guide>[], j: number) {
    along.subVectors(points[Math.min(rows, j + 1)].p, points[Math.max(0, j - 1)].p).normalize();
    across.crossVectors(points[j].out, along).normalize();
  }
  // Bend the spine first, then take the cross sections perpendicular to
  // the *bent* tangent. Ringlets roll out of the plane as they turn.
  const path = guides.map(({ p, out }, j) => {
    frame(guides, j);
    const v = j / rows, a = phase + turns * turn * v, arch = sin(PI * v);
    const wave = bend * (.51 + .49 * arch) * (1 - v ** 4);
    const centre = p.clone().addScaledVector(across, wave * (sin(a) + .22 * sin(2.3 * a + phase)));
    if (coil) centre.addScaledVector(along, -.51 * wave * cos(a)).addScaledVector(out, .15 * wave * cos(a) * arch);
    return { p: centre, out };
  });
  const warmth = .052 * sin(3.7 * phase), tone = .96 + .147 * cos(1.7 * phase) + .045 * sin(phase);
  const split = .97 + .19 * cos(phase * 1.2);
  let length = 0;
  b.grid('hair', columns, rows, (u, v, j) => {
    const { p, out } = path[j];
    if (!u) {
      if (j) length += p.distanceTo(path[j - 1].p);
      frame(path, j);
      normal.crossVectors(along, across);
    }
    const arch = sin(PI * v), twist = sin(2 * phase + turns * turn * v);
    const taper = .022 + .978 * sin(PI * Math.min(.5, split * v)) ** (wisp ? .68 : 1.05) * (1 - .77 * v ** 4);
    const side = 2 * u - 1, centre = 1 - side * side;
    const x = .5 * width * taper * (side + .21 * twist * centre) * (1 + .09 * sin(phase + 9 * v));
    // Sink the edges of a group into its neighbours. A narrow ribbon has
    // no central column, so its whole section must stay close to the bed.
    const roll = x * (wisp ? .34 * cos(phase) + .25 * twist : ribbon ? .19 * twist : .062 * twist);
    const rise = ribbon ? lift : .08 * lift + centre * Math.min(.76 * lift, .155 * width);
    const h = rise * arch * (1 + (coil ? .17 : .085) * cos(phase + turns * turn * v))
      + roll + .45 * (1 - v) ** 3 - 2.3 * v ** 4 - (ribbon ? .3 : .86);
    const edge = .078 * sin(phase + 8 * v) * side;
    const light = tone * (.86 + .092 * centre + .092 * arch + edge - .23 * v ** 3);
    // U follows the bent spine rather than the world axis. Preserve the
    // strand count as the bundle fans out, then converges at the tip.
    const drift = .00084 * twist + .00041 * sin(1.7 * phase - 9 * v);
    const grain = .16 * sin(phase) + .0005 * side * width + arch * drift;
    return [(p.x + across.x * x + normal.x * h) * .001, (p.y + across.y * x + normal.y * h) * .001,
      (p.z + across.z * x + normal.z * h) * .001, [light * (1 + warmth), light, light * (1 - warmth)],
      [grain, .001 * length + .1 * cos(phase)]];
  }, false);
}
