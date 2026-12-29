import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';
import { spectators } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point, Uniforms } from '../football/stadium-geometry';
import { animateCrowd } from '../sideline/crowd';

const white = 0xffffff, steel = 0x76879b, dark = 0x142536;

// The boom travels through the near stand and, in the end view, behind the near basket.
export function sightline(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 where = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      if ((viewMatrix[2].z > .55 && where.z > 8.9) ||
          (viewMatrix[0].z < -.55 && cameraPosition.x < 0. && where.x < 2.))
        gl_Position.z = -2. * abs(gl_Position.w);
    `);
  };
}

export function meteor(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 128, w / 128);
  ctx.lineJoin = 'round';
  const fire = new Path2D('M-61 -47L8 -29Q48 -29 57 2Q69 44 22 47L-56 28L-21 20L-62 -9L-23 -9Z');
  ctx.strokeStyle = '#fffaf4';
  ctx.lineWidth = 7;
  ctx.stroke(fire);
  ctx.fillStyle = '#b51d2e';
  ctx.fill(fire);
  ctx.fillStyle = '#ff8f22';
  ctx.fill(new Path2D('M-42 -34L21 -20Q54 -17 52 14Q47 47 11 37L-27 26L2 20L-32 0L-1 2Z'));
  ctx.fillStyle = '#fff9de';
  ctx.fill(new Path2D('M28 -16L31 3L48 6L31 14L30 31L18 18L2 24L10 9L-3 -5L17 -2Z'));
  ctx.restore();
}

function ribbons() {
  const ctx = canvas(1024, 512);
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 84px sans-serif';
  ['HARBOR BREAKERS', 'SIDELINE  BASKETBALL', 'MESA METEORS', 'H A R B O R'].forEach((word, row) => {
    ctx.setTransform(1, 0, 0, 1, 0, row * 128);
    ctx.fillStyle = ['#063753', '#33e8c7', '#bf2029', '#057c81'][row];
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#ffffff12';
    for (let i = 0; i <= 1088; i += 64) ctx.fill(new Path2D(`M${i} 0h30l-60 128h-30z`));
    ctx.fillStyle = ['#fefff9', '#081d33', '#fffbef', '#ffcc61'][row];
    ctx.fillText(word, 512, 94, row === 1 ? 940 : 718);
    if (row !== 1) for (const x of [78, 946]) (row === 2 ? meteor : breaker)(ctx, x, 64, 134);
    ctx.fillStyle = '#081d3427';
    for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 1024, 1.5);
  });
  return print(ctx);
}

function section(i: number, side: number) {
  function edge(j: number, d: number) {
    const r = 5 + d;
    if (j <= 4) return [-13.5 + j * 6.75, -6.5 - r];
    if (j >= 6 && j <= 8) return [13.5 + r, (j - 7) * 6.5];
    const angle = (j < 6 ? j - 6 : j - 8) * Math.PI / 4;
    return [13.5 + r * Math.cos(angle), (j < 6 ? -6.5 : 6.5) + r * Math.sin(angle)];
  }
  return (t: number, d: number, h: number): Point => {
    const a = edge(i, d), b = edge(i + 1, d);
    return [14 + side * (a[0] + (b[0] - a[0]) * t), h, side * (a[1] + (b[1] - a[1]) * t)];
  };
}

function benches(scene: THREE.Scene, low: boolean, displays: Panels) {
  const seats = new Fixtures(), shirts = new Uniforms(low), random = randomStream(1003);
  function sitter(x: number, z: number, kit: number, stripe: number, official = false) {
    const skin = [0xa35c37, 0x774329, 0xc78b61, 0x542e20, 0xe3ab79][Math.floor(random() * 5)];
    const hip = .53, lean = .06 + .23 * random(), lift = random() * .12 - .33 * lean;
    const turn = -.56 * Math.sign(x - 14) + .35 * (random() - .5);
    const head: Point = [x + .06 * Math.sin(turn), 1.28 + lift, z + lean];
    const hair = [0x241b18, 0x392b22, 0x151314, 0x654237][Math.floor(random() * 4)];
    const cut = random(), folded = !official && random() < .34;
    seats.oval(dark, [x, hip, z], .207, .121, .153);
    shirts.fit(kit, [x, hip, z], [head[0], 1.15 + lift, z + lean], turn * .4,
      [[0, .2, .15], [.5, .197, .16], [.8, .221, .152], [1, .102, .082]]);
    seats.rod(skin, [x, 1.04 + lift, z + lean], head, .068);
    seats.oval(skin, head, .108, .139, .119);
    if (cut > .12) seats.oval(hair, [head[0], head[1] + .074, head[2] - .016], .117, .06 + cut * .061, .121);
    if (cut > .79) seats.oval(stripe, [head[0], head[1] + .04, head[2]], .12, .023, .129);
    if (!low) for (const s of [-1, 1]) {
      seats.oval(0x251910, [head[0] + s * .036 + .105 * Math.sin(turn), head[1] + .006,
        head[2] + .109 * Math.cos(turn) - s * .036 * Math.sin(turn)], .022, .01, .012, turn);
    }
    seats.box(stripe, [x + .086, .96 + lift, z + lean + .123], .064, .056, .022);
    for (const s of [-1, 1]) {
      const cuff: Point = [x + s * .241, .807 + lift, z + .192 + .25 * lean];
      const elbow: Point = [x + s * .27, .71 + lift, z + .26];
      const hand: Point = folded ? [x - s * .134, .86 + lift + s * .051, z + lean + .204] :
        [x + s * .115, official ? .95 : .626, z + .478];
      seats.rod(kit, [x + s * .158, 1.045 + lift, z + lean], cuff, .095);
      seats.rod(stripe, cuff, elbow, .086);
      seats.rod(skin, elbow, hand, .06);
      seats.oval(skin, hand, .059, .049, .086);
      if (official) continue;
      const knee: Point = [x + s * .164, .51, z + .41];
      seats.rod(kit, [x + s * .095, hip, z], knee, .107);
      seats.rod(dark, knee, [x + s * .183, .09, z + .51], .076);
      seats.oval(white, [x + s * .183, .063, z + .565], .079, .061, .152);
    }
  }
  for (const side of [-1, 1]) {
    const kit = side < 0 ? 0x092945 : 0xf3f3ed, accent = side < 0 ? 0x1ae4c2 : 0xe32e24;
    const center = 14 + side * 8.53, z = -9.53;
    for (let i = 0; i < 9; i++) {
      const x = center + (i - 4) * .708;
      seats.box(dark, [x, .395, z], .613, .093, .505);
      seats.box(0x164261, [x, .78, z - .23], .57, .714, .103);
      seats.box(accent, [x, 1.105, z - .23], .574, .043, .118);
      for (const d of [-1, 1]) seats.box(steel, [x + d * .238, .205, z], .05, .41, .41);
      if (i !== 2 && i !== 7) sitter(x, z, i % 3 ? kit : accent, i % 3 ? accent : kit);
    }
    const cooler = center + 3.63 * side;
    seats.box(0xed6329, [cooler, .33, z], .78, .66, .54);
    seats.box(white, [cooler, .685, z], .82, .074, .56);
    for (let i = -2; i <= 2; i++) {
      const x = cooler + i * .135;
      seats.rod(0x22948b, [x, .71, z], [x, .965, z], .046);
      seats.oval(white, [x, .965, z], .042, .033, .042);
    }
  }
  for (const x of [10.7, 12.8, 15.2, 17.3]) {
    sitter(x, -9.97, 0x485371, white, true);
    seats.box(dark, [x, 1.038, -9.32], .5, .28, .061);
    seats.box(steel, [x, .914, -9.4], .522, .03, .25);
  }
  seats.box(dark, [14, .44, -9.36], 9.06, .88, .82);
  seats.box(steel, [14, .875, -9.36], 9.14, .044, .86);
  displays.quad([9.53, .047, -8.947], [18.47, .047, -8.947], [18.47, .842, -8.947],
    [9.53, .842, -8.947], white, .98, [0, .505, 1, .995]);
  seats.add(scene, low, true);
  shirts.add(scene, null, low);
}

export function bowl(scene: THREE.Scene, low: boolean, displays: Panels) {
  const decks = new Panels(), crowd = new Panels(), signs = new Panels(), rails = new Fixtures();
  const random = randomStream(7294);
  benches(scene, low, displays);
  for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
    const at = section(i, side), visitors = side > 0 && (i === 4 || i === 5);
    const tunnel = i === 5;
    function face(d: number, y: number, h: number, ink: number, a = 0, b = 1) {
      decks.quad(at(a, d, y), at(b, d, y), at(b, d, y + h), at(a, d, y + h), ink, .56);
    }
    function sign(d: number, y: number, h: number, row: number) {
      signs.quad(at(.01, d, y), at(.99, d, y), at(.99, d, y + h), at(.01, d, y + h),
        white, .93, [0, 1 - (row + .992) / 4, 1, 1 - (row + .008) / 4]);
    }
    function tier(depth: number, base: number, count: number, rise: number, first = 0) {
      for (let j = first; j < count; j++) {
        const d = depth + j * .82, y = base + j * rise;
        decks.quad(at(0, d, y), at(1, d, y), at(1, d + .82, y), at(0, d + .82, y), 0x415269, .8);
        face(d + .82, y, rise, 0x213145);
        const a = at(0, d, y), b = at(1, d, y), w = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const n = Math.round((w - .95) / .54), gap = .475 / w;
        const row = visitors && random() < .85 ? 6 + Math.floor(2 * random()) : Math.floor(6 * random());
        const u = Math.floor((64 - n) * random()), brightness = base < 3 ? .84 - j * .035 : .44 - j * .018;
        crowd.quad(at(gap, d + .31, y), at(1 - gap, d + .31, y), at(1 - gap, d + .49, y + 2.18),
          at(gap, d + .49, y + 2.18), white, .44, [u / 64, 1 - (row + .95) / 16,
            (u + n) / 64, 1 - (row + .025) / 16], brightness);
        if (j % 2 === 0) face(d + .814, y + .16, .044, 0xffcc81, .012, .044);
      }
      const rail = (j: number, height: number) => at(0, depth + j * .82, base + j * rise + height);
      rails.rod(steel, rail(first, .79), rail(count, .79), .033);
      for (let j = first; j < count; j += 3) rails.rod(steel, rail(j, 0), rail(j, .79), .022);
    }
    if (tunnel) {
      face(4.1, 0, 2.97, 0x040a15);
      for (const t of [0, 1]) decks.quad(at(t, 0, 0), at(t, 4.1, 0), at(t, 4.1, 2.97), at(t, 0, 2.97), 0x0c3952);
      decks.quad(at(0, 0, 2.97), at(1, 0, 2.97), at(1, 4.1, 2.97), at(0, 4.1, 2.97), 0x2c4052);
      for (const t of [0, .25, .5, .75, 1]) rails.rod(steel, at(t, .11, 2.97), at(t, .11, 3.56), .029);
      rails.rod(steel, at(0, .11, 3.56), at(1, .11, 3.56), .038);
      face(0, 2.34, .64, 0x115c66);
      sign(-.02, 2.38, .56, visitors ? 2 : 3);
    } else {
      face(0, -.05, .825, 0x0a1f33);
      sign(-.012, .065, .64, i === 3 && side > 0 ? 2 : i % 2);
      face(-.01, .71, .065, 0x57afbc);
    }
    tier(0, .77, 11, .44, tunnel ? 5 : 0);
    face(9.02, 5.61, 1.43, dark);
    decks.quad(at(0, 8.36, 6.53), at(1, 8.36, 6.53), at(1, 9.02, 6.53), at(0, 9.02, 6.53), dark);
    face(8.36, 6.5, 1.05, 0x0e3142);
    sign(8.34, 6.58, .871, visitors ? 2 : i % 3 === 0 ? 1 : i % 2 ? 3 : 0);
    face(8.35, 7.46, .065, 0xffb54f);
    const top = low ? 8 : 13;
    tier(8.36, 7.55, top, .51);
    face(8.36 + top * .82, 7.55 + top * .51, 3.5, 0x16283c);
    for (const t of [.18, .5, .82]) face(8.3 + top * .82, 8.87 + top * .51, .2, 0xfff5dd, t - .078, t + .078);
  }
  sightline(decks.add(scene, null, 0, true).material);
  sightline(rails.add(scene, low, false));
  sightline(signs.add(scene, ribbons()).material);
  const fans = crowd.add(scene, spectators(low), .32).material;
  sightline(fans);
  return animateCrowd(fans);
}
