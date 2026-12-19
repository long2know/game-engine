import { Vector3 } from 'three';
import { paletteOffset, type Pattern, pigments, turn } from './figures-mesh';

// Only the first row of a close root patch carries this tag. Keep one
// material ID across the patch: blending IDs turns off both materials.
export const scalpV = -.75;
export const hairVertex = /* glsl */`
  if (binding.w == ${pigments.indexOf('hair')}.0) {
    vGarment.xy = uv * vec2(18., 3.6);
    if (uv.y < -.7) {
      vGarment.y = .0;
      float shade = .94 - .22 * smoothstep(.725, .765, position.y);
      vPortrait = vec4(swatch(${paletteOffset + pigments.indexOf('skin')}).rgb * shade, 1.);
    }
    vGarment.xy += vec2(2.71, .83) * vCut.w;
  }
`;

export const hairSurface = /* glsl */`
  // Keep broad, combed groups readable after the individual fibres
  // disappear. High-frequency detail should tint a lock, not flash in
  // and out of its specular band as a thin triangle crosses a pixel.
  vec2 flow = vGarment.xy * vec2(1. / 3., .72);
  vec2 locks = texture2D(figureFibres, flow + vec2(.007, .016) * grain.g).bg - .5;
  float resolved = 1. - smoothstep(.018, .086, pixel);
  float streak = dot(locks, vec2(.47, .17)) + .64 * grain.b;
  float ends = 1. - smoothstep(.61, .76, vCut.y);
  fibreTilt = .078 * locks.x + .068 * locks.y + .032 * resolved * grain.b;
  diffuseColor.rgb *= (.99 + streak) * (1. + vec3(.19, .109, .052) * ends);
  roughnessFactor += .052 - .067 * streak;
  relief = resolved * (.000051 * grain.b + .00016 * locks.x);
  if (vPortrait.w > .0) {
    // Both ends of the transition must meet their neighbours cleanly.
    // Only stagger the density in between, along the filtered fibres.
    float w = vPortrait.w;
    float tips = .59 * grain.b + .35 * locks.x + .14 * locks.y;
    float scalp = smoothstep(.0, .93, w + 3. * w * (1. - w) * tips);
    diffuseColor.rgb = mix(diffuseColor.rgb, vPortrait.rgb / max(.01, vPortrait.w), scalp);
    roughnessFactor = mix(roughnessFactor, .62, scalp);
    relief *= 1. - scalp;
    fibreTilt *= 1. - scalp;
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
  const rows = b.n(turns > 1.2 ? 14 : wisp ? 5 : coil ? 9 : turns > .92 ? 8 : ribbon ? 6 : 7,
    turns > 1.2 ? 7 : wisp ? 3 : coil ? 5 : 4, 0);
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
  const warmth = .042 * sin(3.7 * phase), tone = .96 + .108 * cos(1.7 * phase) + .04 * sin(phase);
  const split = .99 + .24 * cos(phase * 1.2);
  let length = 0;
  b.grid('hair', columns, rows, (u, v, j) => {
    const { p, out } = path[j];
    if (!u) {
      if (j) length += p.distanceTo(path[j - 1].p);
      frame(path, j);
      normal.crossVectors(along, across);
    }
    const arch = sin(PI * v), twist = sin(2 * phase + turns * turn * v);
    const tip = wisp ? .12 : .017;
    const taper = tip + (1 - tip) * sin(PI * Math.min(.5, split * v)) ** (wisp ? .68 : 1.19) * (1 - .8 * v ** 4);
    const side = 2 * u - 1, centre = 1 - side * side;
    const x = .5 * width * taper * (side + .27 * twist * centre) * (1 + .12 * sin(phase + 9 * v));
    // Sink the edges of a group into its neighbours. A narrow ribbon has
    // no central column, so its whole section must stay close to the bed.
    const roll = x * (wisp ? .61 * cos(phase) + .33 * twist : ribbon ? .15 * twist : .057 * twist);
    const rise = ribbon ? lift : .1 * lift + centre * Math.min(.62 * lift, .12 * width);
    const h = rise * arch * (1 + (coil ? .17 : .085) * cos(phase + turns * turn * v))
      + roll + .45 * (1 - v) ** 3 - 2.3 * v ** 4 - (ribbon ? .3 : .69);
    const edge = .056 * sin(phase + 8 * v) * side;
    const light = tone * (.86 + .068 * centre + .084 * arch + edge - .18 * v ** 3);
    // U follows the bent spine rather than the world axis. Preserve the
    // strand count as the bundle fans out, then converges at the tip.
    const drift = .00059 * twist + .00031 * sin(1.7 * phase - 9 * v);
    const grain = .16 * sin(phase) + .0005 * side * width + arch * drift;
    return [(p.x + across.x * x + normal.x * h) * .001, (p.y + across.y * x + normal.y * h) * .001,
      (p.z + across.z * x + normal.z * h) * .001, [light * (1 + warmth), light, light * (1 - warmth)],
      [grain, .001 * length + .1 * cos(phase)]];
  }, false);
}
