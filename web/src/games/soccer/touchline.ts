import * as THREE from 'three';
import { along, local, type Shade } from '../football/stadium';
import { canvas, print, randomStream } from '../football/stadium-art';
import { Fixtures, Panels, type Point, Uniforms } from '../football/stadium-geometry';
import { benches, center } from './pitch';

const navy = 0x0b2940, red = 0xc52729, steel = 0xa9b9be, black = 0x17222f, white = 0xfafaf6;
const sides = [-1, 1];

export function touchline(scene: THREE.Scene, low: boolean, shade: Shade) {
  const gear = new Fixtures(), uniforms = new Uniforms(low), glass = new Panels(), signs = new Panels();
  const random = randomStream(6026);
  function person(x: number, z: number, turn: number, job: 'bench' | 'coach' | 'press' | 'steward') {
    const press = job === 'press', seated = job === 'bench' || press;
    const at = local([x, 0, z], turn), home = x < center;
    const skin = [0x753f25, 0x985a36, 0xc67f51, 0x563120, 0xe5ad86][Math.floor(random() * 5)];
    const hair = random() < .67 ? 0x2b201e : 0x644633;
    const kit = home ? navy : red, trim = home ? 0x25d6bf : white;
    const shirt = job === 'steward' ? 0xe6fa35 : press ? 0x4c6990 : job === 'bench' && random() > .65 ? trim : kit;
    const hip = seated ? .55 : .91 + .07 * random(), lean = seated ? .24 : .065;
    const chest = (dx: number, y: number, dz = 0) => at(dx, hip + y, dz + y * lean);
    const head = chest(0, .76, .037);
    const face = local(head, turn + (press ? 0 : random() - .5));
    gear.oval(black, at(0, hip), .188, .136, .135, turn);
    uniforms.fit(shirt, chest(0, -.025), chest(0, .604), turn, [
      [0, .19, .142], [.25, .171, .13], [.71, .21, .154], [.87, .208, .132], [1, .092, .081],
    ]);
    gear.rod(skin, chest(0, .56), head, .073);
    gear.oval(skin, head, .107, .141, .115, turn);
    const cap = press || job === 'steward' || random() < .3;
    gear.oval(cap ? black : hair, face(0, .066, -.018), .115, .088, .127, turn);
    if (cap) gear.oval(black, face(0, .047, .096), .114, .019, .122, turn);
    gear.rod(black, face(-.071, .008, .097), face(.071, .008, .097), .017);
    if (job === 'steward') {
      for (const h of [.167, .25]) gear.oval(white, chest(0, h), .19, .031, .149, turn);
    } else if (press) {
      gear.box(black, face(0, 0, .175), .197, .16, .142, turn);
      gear.rod(white, face(0, 0, .233), face(0, 0, .706), .081);
      for (const t of [.278, .513, .651]) gear.rod(black, face(0, 0, t), face(0, 0, t + .068), .091);
      gear.oval(0x15394b, face(0, 0, .716), .085, .085, .023, turn);
      gear.rod(black, face(0, -.06, .426), at(0, 0, .66), .021);
      gear.box(black, at(0, .215), .339, .43, .32, turn);
    } else {
      gear.box(trim, chest(.094, .411, .147), .051, .064, .016, turn);
    }
    const stride = .07 + .15 * random(), pose = random();
    for (const d of sides) {
      const leg = at(.095 * d, hip), foot = seated ? .443 + .16 * random() : d * stride;
      const knee = at(.165 * d, seated ? .49 : hip / 2, seated ? .415 : foot * .43 + .046);
      const ankle = at(.184 * d, .083, foot);
      uniforms.fit(black, leg, knee, turn, [[-.055, .092], [.24, .109], [1.1, .08]]);
      uniforms.fit(black, knee, ankle, turn, [[-.086, .083], [.28, .079], [1, .055]]);
      gear.oval(0x111b23, at(.184 * d, .059, foot + .061), .073, .058, .144, turn);
      const shoulder = chest(d * .186, .502);
      const elbow = chest(d * .302, .226, seated ? .19 : .04);
      const hand = press ? face(d * .072, -.077, d > 0 ? .164 : .429) :
        seated ? chest(d * .131, .042, .38) : pose < .4 ? chest(-d * .044, .28, .194) :
        pose > .75 && d < 0 ? chest(-.327, .48, .51) : chest(d * .241, -.047, .1);
      uniforms.fit(shirt, shoulder, elbow, turn, [[-.24, .072], [.04, .104], [.75, .078]]);
      gear.rod(press ? black : trim, along(shoulder, elbow, .61), along(shoulder, elbow, .71), .085);
      gear.rod(skin, along(shoulder, elbow, .71), elbow, .064);
      uniforms.fit(skin, elbow, hand, turn, [[-.12, .051], [.17, .067], [1, .042]]);
      gear.oval(skin, hand, .048, .071, .055);
      shade.project(leg, knee, .1);
      shade.project(knee, ankle, .077);
      shade.project(shoulder, elbow, .084);
      shade.project(elbow, hand, .052);
    }
    shade.contact(x, z, .41, .27);
    shade.project(at(0, hip), head, .195);
  }

  const ctx = canvas(1024, 256);
  ctx.textAlign = 'center';
  ctx.font = '900 84px sans-serif';
  for (const [i, x] of benches.entries()) {
    const accent = i ? red : 0x008c89, team = i ? red : navy;
    ctx.fillStyle = i ? '#b31c27' : '#08344a';
    ctx.fillRect(0, i * 128, 1024, 128);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(i ? 'MESA UNITED' : 'HARBOR ATHLETIC', 512, i * 128 + 94, 922);
    signs.quad([x - 1.45, 2.01, -38.18], [x + 1.45, 2.01, -38.18],
      [x + 1.45, 2.345, -38.18], [x - 1.45, 2.345, -38.18], white, .9, [0, .507 - i / 2, 1, .993 - i / 2]);
    gear.box(navy, [x, .11, -39.43], 10.34, .22, 1.97);
    gear.box(accent, [x, 2.25, -38.31], 10.5, .16, .157);
    gear.box(black, [x, .31, -39.47], 9.83, .22, .54);
    const profile = [[.12, -40.43], [1.41, -40.43], [1.84, -40.31], [2.16, -40], [2.32, -39.49], [2.3, -38.32]];
    for (let k = 1; k < profile.length; k++) {
      const p = (t: number, j: number): Point => [x + t * 5.19, profile[j][0], profile[j][1]];
      glass.quad(p(-1, k - 1), p(1, k - 1), p(1, k), p(-1, k), 0x77aebd, .7);
      for (const t of [-1, -.6, -.2, .2, .6, 1]) gear.rod(steel, p(t, k - 1), p(t, k), .037);
    }
    for (let j = 0; j < 14; j++) {
      const seat = x + (j - 6.5) * .696;
      gear.box(team, [seat, .424, -39.48], .619, .108, .514);
      gear.box(team, [seat, .865, -39.763], .545, .77, .131);
      gear.oval(accent, [seat, 1.266, -39.753], .235, .183, .089);
      if (j % 4 === 1 || j % 5 === 3) person(seat, -39.439, (random() - .5) * .61, 'bench');
    }
    shade.project([x - 5.18, 2.15, -39.32], [x + 5.18, 2.15, -39.32], 1);
    shade.contact(x, -39.4, 5.7, 1.32);
    const s = i ? -1 : 1;
    person(x + 3.23 * s, -36.35, -.09 * s, 'coach');
    person(x - 2.25 * s, -37.4, .27 * s, 'coach');
    const cooler = x - 5.92 * s;
    gear.box(0xeb5525, [cooler, .314, -38.3], .845, .628, .64);
    gear.box(white, [cooler, .653, -38.3], .866, .087, .675);
    for (let j = -2; j <= 2; j++) {
      const dx = cooler + j * .154;
      gear.rod(0x009d73, [dx, .69, -38.3], [dx, .976, -38.3], .057);
      gear.oval(0xff7913, [dx, .981, -38.3], .054, .039, .054);
    }
    gear.oval(navy, [x + s * 4.61, .169, -37.953], .58, .204, .257);
    shade.contact(cooler, -38.3, .67, .453);
  }
  for (const s of sides) {
    for (const z of [-18, -8.65, 7.5, 14]) {
      const x = center + s * (57.65 + random() * .8);
      person(x, z, Math.atan2(-s * 7, -z), 'press');
    }
    for (const x of [9, 23, 78, 94]) person(x, s * 40.17, s > 0 ? 0 : Math.PI, 'steward');
  }
  uniforms.add(scene, null, low);
  gear.add(scene, low, true);
  signs.add(scene, print(ctx));
  const cover = glass.add(scene, null, 0, true).material;
  cover.transparent = cover.forceSinglePass = true;
  cover.opacity = .54;
  cover.depthWrite = false;
}
