import { MathUtils } from 'three';
import type { Outfit } from './athlete-kit';
import type { Pattern, Point, Ring } from './athlete-model';
import { randomStream } from './stadium-art';

const { PI, cos, sin, abs, sqrt } = Math;
const { lerp, smoothstep } = MathUtils;
const turn = PI * 2;

// Transparent features in the same atlas as the numbers. Skin and the
// shaded planes of the cheeks, nose and brow come through from the mesh.
export function paintFace(ctx: CanvasRenderingContext2D, look: Outfit, bareheaded: boolean) {
  const rand = randomStream(look.key ^ 0xa53d61ef);
  const ink = `#${look.colors.hair!.toString(16).padStart(6, '0')}`;
  const spread = 19 + rand() * 3, brow = 2 + rand() * 2, iris = rand() < .2 ? '#4c6764' : '#51362b';
  const beard = rand(), black = !bareheaded && rand() < .42;
  function oval(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, turn);
    ctx.fill();
  }
  ctx.save();
  if (beard > .46) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = beard > .77 ? .8 : .3;
    ctx.fill(new Path2D('M9 50 Q25 88 47 91 Q64 82 81 91 Q103 88 119 50 L116 111 Q64 137 12 111Z M45 96 Q64 87 83 96 Q64 107 45 96'));
    ctx.globalAlpha = .39;
    for (let i = 0; i < 190; i++) {
      const x = 13 + 102 * rand(), y = 104 + rand() * 17 - .6 * abs(x - 64);
      if (abs(x - 64) > 20 || y > 101) ctx.fillRect(x, y, .8, 1.5);
    }
    ctx.globalAlpha = 1;
  }
  const mouthWidth = .88 + rand() * .29, mouthHeight = .85 + rand() * .42;
  // A tighter gaze lowers the inner brow and covers more of the iris.
  const focus = rand(), arch = 3 * rand(), weight = 3.4 + 2 * rand(), lift = 1.8 * rand() - .9;
  const upper = -6.6 + 2.1 * focus, lower = 5.8 - focus, inner = -3.3 + 3 * focus;
  const lid = `M-10 1 Q-2 ${upper} 10 -.6`;
  const eye = new Path2D(`${lid} Q1 ${lower} -10 1`);
  const lash = new Path2D(`${lid} L11 -.6 Q-2 ${upper - 4} -10 1`);
  const eyebrow = new Path2D(`M-12 ${inner} l1 ${-weight} Q5 ${-6 - arch - weight} 15 -1 Q7 ${-5 - arch} -12 ${inner}`);
  const socket = ctx.createRadialGradient(0, -3, 4, 0, -3, 17);
  socket.addColorStop(0, '#37151282');
  socket.addColorStop(1, '#37151200');
  const sclera = ctx.createLinearGradient(0, -3, 0, 2);
  sclera.addColorStop(0, '#bcae9f');
  sclera.addColorStop(1, '#fff5e8');
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(64 + s * spread, 52);
    ctx.scale(s, 1);
    ctx.save();
    ctx.scale(1, .66);
    ctx.fillStyle = socket;
    ctx.fillRect(-17, -20, 34, 34);
    ctx.restore();
    ctx.fillStyle = sclera;
    ctx.fill(eye);
    ctx.save();
    ctx.clip(eye);
    oval(iris, -.5, -.15, 4.3, 3.85);
    oval('#15171b', -.5, -.15, 2.4, 2.2);
    oval('#fffaf0', -.5 + s * 1.3, -1.1, 1, .9);
    ctx.restore();
    ctx.fillStyle = '#241416';
    ctx.fill(lash);
    ctx.translate(0, -brow);
    if (black) {
      ctx.fillStyle = '#18151ade';
      ctx.fill(new Path2D('M-7 11 L15 9 L16 14 L-6 17Z'));
    }
    ctx.translate(0, s * lift);
    ctx.fillStyle = ink;
    ctx.fill(eyebrow);
    ctx.fillStyle = '#21161394';
    ctx.fill(eyebrow);
    ctx.restore();
    oval('#341710b8', 64 + s * 5.7, 77, 2.4, 1.3);
  }
  oval('#f1b08d18', 64, 72, 3.4, 1.4);
  ctx.translate(64, 94);
  ctx.scale(mouthWidth, mouthHeight);
  ctx.fillStyle = '#8333279f';
  ctx.fill(new Path2D('M-18 2 L-5 -3 L0 -2 L5 -3 L18 2 Q0 12 -18 2'));
  ctx.fillStyle = '#391919';
  ctx.fill(new Path2D('M-18 2 Q-6 -1 0 0 Q6 -1 18 2 Q0 4 -18 2'));
  oval('#efb89a77', 0, 4, 7, 1.1);
  ctx.restore();
  return [spread, focus, mouthWidth, mouthHeight] as const;
}

// Work in the painter's coordinates. Cover the stationary iris and glint
// between two travelling lids; at the seal the aperture is exactly zero.
export const faceSurface = /* glsl */`
  vec4 eyelids(vec2 p) {
    float x = abs(p.x) - vFit.x, y = p.y - 52.0;
    float u = clamp(0.5 + 0.05 * x, 0.0, 1.0);
    // Invert the x components of the two quadratic paths in paintFace.
    vec2 t = vec2(sqrt(4.0 + 5.0 * u) - 2.0, 0.5 * (11.0 - sqrt(121.0 - 40.0 * u)));
    vec2 control = vec2(-6.6, 5.8) + vec2(2.1, -1.0) * vFit.y;
    vec2 rim = 1.0 - 1.6 * t + 2.0 * t * (1.0 - t) * (control - 0.2);
    vec2 lids = mix(rim, vec2(mix(rim.x, rim.y, 0.81)), vFace.x);
    vec2 edge = smoothstep(lids - 0.55, lids + 0.55, vec2(y));
    float opening = edge.x - edge.y;
    float span = 4.0 * u * (1.0 - u);
    float lash = smoothstep(0.0, 0.48, span) * (1.0 - smoothstep(0.38, 1.24, abs(y - lids.x + 0.48 * span)));
    float cover = (1.0 - smoothstep(10.5, 13.0, abs(x))) * smoothstep(rim.x - 3.2, rim.x - 1.65, y)
      * (1.0 - smoothstep(rim.y + 1.2, rim.y + 2.6, y)) * smoothstep(0.0, 0.19, vFace.x);
    vec3 skin = mix(vFabric.rgb, vec3(0.038, 0.008, 0.006) * vPrint.z, 0.26 + 0.14 * span);
    vec3 color = mix(skin, vec3(0.018, 0.007, 0.008) * vPrint.z, lash);
    return vec4(color, cover * (1.0 - opening * (1.0 - lash)));
  }

  // Hold the corners and upper lip. Stretch only the dark parting,
  // carrying the highlight on the lower lip down with the jaw.
  float partLips(vec2 p) {
    vec2 lip = (p - vec2(0.0, 94.0)) / vFit.zw;
    float span = max(0.0, 1.0 - lip.x * lip.x / 324.0);
    float gap = 2.1 * span * span * vFace.y;
    float lower = clamp(lip.y / (2.5 + gap), 0.0, 1.0);
    return vFit.w * gap * lower * (1.0 - smoothstep(8.0 + gap, 16.0, lip.y));
  }

  float exertion(vec2 p, inout vec3 skin) {
    vec2 cheek = (vec2(abs(p.x), p.y) - vec2(27.0, 68.0)) / vec2(21.0, 16.0);
    vec2 forehead = (p - vec2(0.0, 31.0)) / vec2(35.0, 13.0);
    float warmth = vFace.z * (1.0 - smoothstep(0.04, 1.0, dot(cheek, cheek)));
    skin *= 1.0 + vec3(0.115, -0.09, -0.065) * warmth;
    return 0.16 * vFace.z * (1.0 - smoothstep(0.04, 1.0, dot(forehead, forehead)));
  }
`;

export function portrait(b: Pattern, head: number, crown: number, accessory: number, bareheaded: boolean) {
  const { low, grid, oval } = b;
  const face: Ring[] = [
    [-.129, .022, .035, .06, 0, .58], [-.117, .057, .058, .044, 0, .86],
    [-.092, .079, .076, .023], [-.074, .091, .081, .014], [-.052, .092, .086, .011],
    [-.043, .095, .088, .007], [-.034, .098, .092, .004],
    [-.018, .102, .094, .001], [.005, .104, .094, -.003],
    [.023, .11, .093, -.003], [.049, .105, .092, -.006], [.079, .091, .079, -.009],
    [.107, .055, .057, -.012], [.116, 0, 0, -.014],
  ];
  // Concentrate the angular samples at the bridge. Continue the outer
  // edges of the portrait around the ears, not a second face at the nape.
  const profile = low ? [0, 1, 3, 5, 7, 8, 9, 11, 13] : face.map((_, i) => i);
  const nose = [0, 0, 0, 0, .004, .02, .026, .017, .009, .002, 0, 0, 0, 0];
  grid(head, 'skin', low ? 16 : 28, profile.length - 1, (u, _v, row) => {
    const j = profile[row];
    const [y, d, w, dx = 0, , shade = 1] = face[j];
    const angle = turn * (u - .5), a = angle - .54 * sin(angle), c = cos(a), z = w * sin(a);
    const ridge = 1 - smoothstep(abs(z), .004, y < -.025 ? .024 : .018);
    const socket = 1 - smoothstep(abs(abs(z) - .035), .006, .028);
    const cheek = (1 - smoothstep(abs(abs(z) - .046), .008, .037))
      * smoothstep(y, -.077, -.025) * (1 - smoothstep(y, -.025, .005));
    const relief = c > 0 ? nose[j] * ridge + .005 * cheek + socket * (j === 8 ? -.004 : j === 9 ? .002 : 0) : 0;
    const x = dx + d * (c > 0 ? c ** .69 : c) + relief;
    const light = shade * (bareheaded ? 1 : .87) * (j === 8 ? 1 - .15 * socket * Math.max(0, c) : 1);
    return [x, y, z, light, c > 0 ? .5 - z / .218 : a < 0 ? 1 : 0, (y + .14) / .244];
  }, false, 3);
  if (bareheaded) {
    for (const s of [-1, 1]) {
      oval(head, 'skin', [-.006, -.017, s * .094], .019, .033, .014, low ? 5 : 8);
      if (!low) b.cord(head, 'skin', .004, [[-.006, -.033, s * .105], [-.012, .002, s * .105],
        [-.005, .007, s * .104], [.005, .003, s * .103]], 4);
    }
    haircut(b, head, crown, accessory);
  } else helmet(b, head, crown, accessory);
}

function haircut({ low, grid, oval }: Pattern, head: number, crown: number, curls: number) {
  // Keep the hairline sewn to the temples as the top changes height,
  // width and parting independently of the skull.
  grid([head, crown, .054, .129], 'hair', low ? 16 : 32, low ? 5 : 8, (u, v) => {
    const a = turn * u, front = cos(a);
    const start = -.058 + .077 * smoothstep(front, -.94, -.03) + .044 * smoothstep(front, .31, .59)
      + .003 * cos(8 * a) - .004 * sin(3 * a);
    const wave = sin(13 * a - 4 * v) + .55 * cos(9 * a + 4 * v);
    const y = lerp(start, .147, sin(v * PI / 2));
    const r = Math.max(0, 1 - (Math.max(0, y - .026) / .121) ** 2) ** .42
      * (1 + .024 * wave - .075 * (1 - smoothstep(v, 0, .17)));
    return [-.009 + .121 * r * front, y, .103 * r * sin(a), .69 + .35 * v + .19 * wave];
  });
  for (let i = 0; i < (low ? 9 : 14); i++) {
    const top = i >= 9, a = i * turn / (top ? 5 : 9);
    oval(curls, 'hair', [-.006 + (top ? .044 : .087) * cos(a), (top ? .137 : .103) + .008 * sin(3 * a),
      (top ? .034 : .074) * sin(a)], .041, .037, .038, low ? 4 : 6);
  }
}

function helmet({ low, grid, loft, oval, cord }: Pattern, head: number, locks: number, visor: number) {
  const shell = low ? 16 : 28, cap = low ? 4 : 7;
  // One uninterrupted surface for both decals, rolled ear guards and
  // crown, so the paint never floats above the glossy shell.
  grid(head, 'shell', shell, cap + 3, (u, _v, j) => {
    const a = turn * u, c = cos(a), s = sin(a);
    const bottom = -.077 - .044 * s * s + .151 * smoothstep(c, .46, .72);
    const b = Math.max(0, j - 3) * PI / (2 * cap);
    const y = j < 3 ? lerp(bottom, .058, j / 3) : .058 + .113 * sin(b);
    const r = j < 3 ? .927 + .024 * j : cos(b);
    return [.164 * r * c - .008, y, .141 * r * s, .73 + .27 * Math.min(1, j / 3),
      .5 + .88 * c * (j < 3 ? r : 1), (y + .047) / .151];
  }, true, 2);
  for (const [half, dye] of [[.028, 'edge'], [.018, 'crest']] as const) {
    grid(head, dye, low ? 10 : 18, 2, (u, v) => {
      const z = (1 - v * 2) * half, r = sqrt(1 - (z / .141) ** 2) + (dye === 'crest' ? .024 : .011);
      return [.164 * cos(PI * u) * r - .008, .058 + .113 * sin(PI * u) * r, z];
    }, false);
    grid(head, dye, 2, 1, (u, v) => {
      const z = (1 - u * 2) * half, r = sqrt(1 - (z / .141) ** 2) + (dye === 'crest' ? .024 : .011);
      return [-.008 - (.152 + .012 * v) * r, -.07 + .128 * v, z];
    }, false);
  }
  grid(visor, 'visor', low ? 8 : 14, 3, (u, v, j) => {
    const a = (u - .5) * 2.07;
    return [.16 * cos(a), -.035 + .089 * v + .012 * a * a, .13 * sin(a), [.24, .52, 1.72, .39][j]];
  }, false);
  loft(head, 'dark', [[.041, .167, .139, -.008], [.059, .167, .143, -.008]], 10, -.93, 1.86);
  loft(head, 'white', [[.045, .17, .145, -.008], [.068, .169, .144, -.008]], 6, -.36, .72);
  oval(head, 'white', [.095, -.12, 0], .036, .029, .062, low ? 6 : 10);
  grid(head, 'plate', 8, 2, (u, v) => {
    const a = PI + (u - .5) * .77;
    return [-.008 + (.156 + .004 * v) * cos(a), -.072 + .043 * v, .137 * sin(a), 1, 1 - u, .075 + .75 * v];
  }, false, 1);
  for (const s of [-1, 1]) {
    oval(head, 'dark', [-.006, -.07, .134 * s], .018, .02, .005, low ? 5 : 8);
    cord(head, 'white', .009, [[.029, -.063, s * .132], [.076, -.107, s * .103], [.103, -.126, s * .051]]);
    cord(head, 'cage', .007, [[.073, .029, s * .117], [.115, .009, s * .13],
      [.141, -.043, s * .117], [.147, -.114, s * .094]]);
    cord(head, 'cage', .0065, [[.197, -.051, s * .053], [.19, -.119, s * .051]]);
    if (!low) {
      oval(head, 'chrome', [.074, .026, s * .119], .013, .014, .01);
      oval(head, 'chrome', [.029, -.065, s * .133], .009, .009, .006, 6);
      cord(head, 'cage', .0055, [[.041, -.084, s * .13], [.14, -.084, s * .112], [.188, -.081, s * .068]]);
      cord(head, 'dark', .005, [[-.076, .151, s * .052], [-.036, .161, s * .052]], 4);
      cord(head, 'dark', .005, [[.069, .136, s * .069], [.037, .15, s * .066]], 4);
    }
  }
  for (const y of [-.052, -.12]) {
    const bar: Point[] = [];
    for (let i = -4; i <= 4; i++) {
      const a = i * .33;
      bar.push([.058 + .154 * cos(a) + .086 * y, y + .01 * sin(a) ** 2, (.144 + y * .16) * sin(a)]);
    }
    cord(head, 'cage', .007, bar);
  }
  for (let i = -3; i <= 3; i += low ? 2 : 1) {
    const z = i * .029, x = -.14 + i * i * .005;
    cord(locks, 'hair', low ? .024 : .017, [[x, -.063, z], [x + .003, -.134, z], [x - .018, -.194 + .022 * sin(i), z + .008]], low ? 4 : 5);
  }
}
