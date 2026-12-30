import * as THREE from 'three';
import { bell, palette, profile, round, tailor, turn, type Joint, type Kit, type Ring, type Tailor } from './boxer-mesh.ts';
import { portrait } from './boxer-head.ts';
import { glove } from './gloves.ts';
import { panel, shoe, trunks } from './trunks.ts';

const { sin, cos, abs, max } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

export const upper = .326, fore = .278, femur = .456, tibia = .447, hipWidth = .093;

function torso({ low, grid }: Tailor, { skin, damp }: Kit, hip: Joint, chest: Joint, head: Joint, build: number, height: number) {
  const spine: Ring[] = [
    [.072, .122, .148], [.14, .12, .145], [.198, .112, .146], [.255, .112, .148],
    [.328, .122, .163, -.003], [.39, .133, .185, -.007], [.444, .136, .199, -.009],
    [.5, .134, .211, -.008], [.545, .125, .215, -.006], [.579, .111, .208, -.007],
    [.603, .098, .181, -.009], [.62, .087, .133, -.007], [.645, .08, .09, .001],
    [.672, .076, .072, .015], [.707, .07, .069, .027], [.745, .06, .058, .04],
  ];
  // Shape the muscle groups in the skin itself: a common surface from
  // waistband to neck keeps the sternum and shoulders continuous in a twist.
  grid(chest, skin, low ? 44 : 80, low ? 42 : 80, (u, v) => {
    const y = lerp(.072, .745, v), [depth, width, x] = profile(spine, y);
    const a = turn * u, c = cos(a), s = sin(a), z = width * s, w = abs(z);
    const midline = bell(w / .012), trunk = smoothstep(y, .125, .174) * (1 - smoothstep(y, .56, .61));
    let r = 0, shade = 1;
    if (c > 0) {
      const pecLine = y - .418 - .74 * (w - .078) ** 2 - .13 * w;
      const pec = (1 - .48 * midline) * bell((w - .088) / .102) * smoothstep(pecLine, -.012, .013) * bell((y - .49) / .088);
      const shelf = bell(pecLine / .009) * bell((w - .085) / .085);
      const collar = (y - .581 - .118 * w + .027 * bell(w / .038)) / .01;
      const clavicle = bell(collar) - .57 * bell(collar + 1.6);
      const absLine = y - .068 * w + .003 * s;
      const abdomen = bell((w - .045) / .041) * (bell((absLine - .374) / .032) + bell((absLine - .311) / .03)
        + bell((absLine - .249) / .03) + .73 * bell((absLine - .178) / .044));
      const oblique = bell((w - .103) / .028) * bell((y - .255 - .42 * w) / .109);
      const ribs = bell((w - .14) / .037) * bell((y - .357) / .082) * cos(134 * (y - .58 * w));
      const navel = bell(w / .007) * bell((y - .208) / .01);
      const tendon = bell((w - .036 - .27 * (y - .642)) / .008) * bell((y - .649) / .065);
      r = .029 * pec - .005 * shelf + .006 * clavicle + .013 * abdomen + .006 * oblique + .0038 * ribs
        - .004 * midline * trunk - .006 * navel + .005 * tendon;
      shade += .1 * abdomen - .22 * shelf + .071 * clavicle + .065 * ribs - .19 * midline * trunk - .61 * navel;
    } else {
      const spine = midline * bell((y - .38) / .21), traps = bell((w - .035 - .45 * (.61 - y)) / .073);
      const blade = bell((w - .118) / .067) * bell((y - .518) / .085);
      const lat = bell((w - .134) / .048) * bell((y - .418) / .096);
      const hollow = bell((y - .406 - .39 * w) / .019) * lat;
      r = .018 * blade + .012 * lat + .009 * traps - .011 * spine - .004 * hollow;
      shade += .06 * blade - .24 * spine - .22 * hollow;
    }
    const shadeUnderArm = .27 * abs(s) ** 6 * bell((y - .464) / .121);
    shade *= (1 - shadeUnderArm) * (1 - .26 * smoothstep(y, .594, .694)) * (.58 + .42 * smoothstep(y, .133, .181));
    const wet = y > .435 && y < .619 && w > .036 && abs(c) > .44;
    return [x + (depth + r) * build * round(c, .84), y * height, (width + .52 * r) * s * build, shade, wet ? damp : skin];
  }, true, y => y > .6 ? [head, smoothstep(y, .6, .734)] : [hip, 1 - smoothstep(y, .148, .415)]);
}

function arms({ grid, low }: Tailor, { skin, damp }: Kit, arm: Joint, elbow: Joint, forearm: Joint, s: number, build: number) {
  const shape: Ring[] = [
    [-fore, .038, .036], [-.206, .044, .042], [-.153, .049, .047],
    [-.109, .057, .053, .004], [-.065, .061, .057, .006], [-.032, .056, .054, .006],
    [0, .053, .052, -.005], [.035, .053, .052], [.079, .062, .056, .002],
    [.139, .076, .066, .004], [.187, .075, .068, .002], [.216, .072, .065],
    [.246, .079, .071, -.003], [.278, .089, .08, -.004],
    [.317, .095, .086, -.003], [.353, .087, .079], [.38, .066, .062],
    [.399, .039, .038], [.409, 0, 0],
  ];
  grid(elbow, skin, low ? 18 : 32, low ? 29 : 53, (u, v) => {
    const y = lerp(-fore, .409, v), [d, w, x] = profile(shape, y), a = u * turn;
    const c = cos(a), t = sin(a) * s;
    const deltoid = bell((y - .278 - .046 * c) / .066), bicep = bell((y - .141) / .071);
    const hollow = bell((y - .213 + .054 * t) / .019) * bell((c - .42) / .48);
    const tendon = bell((y + .106) / .091) * cos(4 * a + 8 * y * s);
    const groove = bell((c - .15) / .24) * bicep;
    const r = .008 * bicep * c ** 2 + .005 * deltoid * t - .004 * hollow + .0028 * tendon - .004 * groove;
    const tone = 1 - .16 * hollow - .14 * groove + .052 * tendon - .23 * max(0, -t) ** 2 * smoothstep(y, .1, .31);
    return [x + (d + r) * c * build, y, (w + r) * t * s * build, tone * (1 - .16 * bell(y / .028)),
      y > .277 && t > -.36 ? damp : skin];
  }, true, y => [y > 0 ? arm : forearm, smoothstep(abs(y), 0, .093)]);
}

function legs({ grid, low }: Tailor, { skin, blush }: Kit, thigh: Joint, knee: Joint, shin: Joint, s: number) {
  const shape: Ring[] = [
    [-tibia, .039, .036], [-.356, .044, .041, -.002], [-.267, .053, .049, -.009],
    [-.186, .065, .061, -.011], [-.135, .071, .065, -.013], [-.082, .067, .061, -.009],
    [-.043, .057, .057, -.001], [0, .063, .062, .005], [.041, .067, .066, .003],
    [.095, .075, .071, .003], [.171, .09, .083], [.218, .097, .088], [.254, .087, .081], [.284, .041, .044],
  ];
  grid(knee, skin, low ? 16 : 24, low ? 26 : 44, (u, v) => {
    const y = lerp(-tibia, .284, v), [d, w, x] = profile(shape, y), a = u * turn, c = cos(a), t = sin(a);
    const quad = bell((y - .107 - .059 * t * s) / .071) * bell((c - .68) / .42);
    const cap = bell((c - 1) / .18) * bell(y / .034);
    const calf = bell((y + .135) / .062) * max(0, -c) * t ** 2;
    const r = .008 * quad + .008 * cap + .017 * calf;
    return [x + (d + r) * c, y, (w + r) * t, 1 - .1 * bell(y / .046) - .53 * smoothstep(y, .163, .225),
      cap > .49 ? blush : skin];
  }, true, y => [y > 0 ? thigh : shin, smoothstep(abs(y), 0, .109)]);
}

export function boxer(scene: THREE.Scene, home: boolean, low: boolean) {
  const kit = palette(home), b = tailor(low);
  const height = home ? 1 : .978, build = home ? 1 : 1.052;
  const width = .194 * build, shoulder = .555 * height, skull = .761 * height;
  const hip = b.joint('Pelvis'), chest = b.joint('Chest'), head = b.joint('Head', .044, skull);
  const eyes = b.joint('Eyes', .044, skull), jaw = b.joint('Jaw', .044, skull);
  torso(b, kit, hip, chest, head, build, height);
  portrait(b, kit, head, eyes, jaw);
  trunks(b, kit, hip);
  const limbs = [-1, 1].map(s => {
    const joint = (name: string, y: number, w: number) => b.joint(`${s < 0 ? 'L' : 'R'} ${name}`, 0, y, w * s);
    const thigh = joint('thigh', 0, hipWidth), knee = joint('knee', -femur, hipWidth);
    const shin = joint('shin', -femur, hipWidth), boot = joint('boot', -femur - tibia, hipWidth);
    const arm = joint('shoulder', shoulder, width), elbow = joint('elbow', shoulder - upper, width);
    const forearm = joint('forearm', shoulder - upper, width), wrist = joint('glove', shoulder - upper - fore, width);
    legs(b, kit, thigh, knee, shin, s);
    panel(b, kit, hip, thigh, s);
    shoe(b, kit, boot, shin, s);
    arms(b, kit, arm, elbow, forearm, s, build);
    glove(b, kit, wrist, s);
    return { s, thigh, knee, shin, boot, arm, elbow, forearm, wrist };
  });
  const mesh = b.sew(home ? 'Harbor / Eli Brooks' : 'Mesa / Nico Reyes');
  scene.add(mesh);
  return { home, mesh, hip, chest, head, eyes, jaw, limbs, width, shoulder, skull, exertion: b.exertion };
}
export type Fighter = ReturnType<typeof boxer>;
