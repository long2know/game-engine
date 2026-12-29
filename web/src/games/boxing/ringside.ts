import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';
import { Fixtures, type Point, Uniforms } from '../football/stadium-geometry';

const floor = -1.02, black = 0x111724, steel = 0x677589, white = 0xd8dfea;

function walkway(scene: THREE.Scene) {
  const ctx = canvas(768, 768);
  ctx.setTransform(768 / 28, 0, 0, 768 / 28, 384, 384);
  const light = ctx.createRadialGradient(0, 0, 3.4, 0, 0, 9.5);
  light.addColorStop(0, '#192637');
  light.addColorStop(.35, '#304053');
  light.addColorStop(1, '#0a1121');
  ctx.fillStyle = light;
  ctx.fillRect(-14, -14, 28, 28);
  ctx.lineWidth = .023;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#05091272';
    ctx.fillRect(-2.98, -5.73, 5.96, 2.21);
    ctx.strokeStyle = '#050915';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.moveTo(-2.02, -4.26);
      ctx.bezierCurveTo(-3.5 + .18 * j, -6.34, 1.25, -4.2 - .16 * j, 3.4, -6.2);
      ctx.stroke();
    }
    ctx.fillStyle = '#c2b17a';
    for (const x of [-2.5, -1, 1, 2.5]) ctx.fillRect(x, -5.68, .16, .046);
  }
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(28, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: print(ctx), toneMapped: false }));
  deck.position.y = floor;
  scene.add(deck);
}

type Role = 'judge' | 'camera' | 'photo' | 'coach';

function pressRow(scene: THREE.Scene, low: boolean, side: number) {
  const start = scene.children.length, gear = new Fixtures(), suits = new Uniforms(low);
  const rand = randomStream(109 + side), angle = side * Math.PI / 2;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const at = (x: number, y: number, z: number): Point => [cos * x + sin * z, y, cos * z - sin * x];

  function staff(x: number, job: Role, shirt: number) {
    const judge = job === 'judge', tv = job === 'camera', camera = tv || job === 'photo';
    const sitting = judge || job === 'photo', z = judge ? -5.28 : tv ? -4.86 : -4.58;
    const rot = -.78 * Math.atan2(x, -z) + .22 * (rand() - .5);
    const turn = angle + rot, lean = .065 + rand() * .08;
    const base = floor + (tv ? .18 : 0), hip = base + (sitting ? .51 : .96);
    const head = hip + .757 + rand() * .076;
    const p = (u: number, y: number, w: number) => at(x + u * Math.cos(rot) + w * Math.sin(rot),
      y, z - u * Math.sin(rot) + w * Math.cos(rot));
    const skin = [0x75432d, 0xc48c68, 0xe6a478, 0x9d5633, 0x563325][Math.floor(rand() * 5)];
    const hair = [0x15141b, 0x41261d, 0x795a3c, 0x66656b][Math.floor(rand() * 4)];
    if (sitting) {
      gear.box(0x14293b, p(0, hip - .09, 0), .48, .1, .46, turn);
      gear.box(0x25456a, p(0, hip + .17, -.2), .48, .56, .082, turn);
    }
    if (tv) gear.box(black, p(0, floor + .09, .16), .95, .18, .97, turn);
    suits.fit(shirt, p(0, hip - .08, 0), p(0, head - .134, lean), turn,
      [[0, .19, .15], [.34, .184, .135], [.71, .216, .15], [.86, .22, .124], [1, .083, .077]]);
    gear.rod(skin, p(0, head - .23, lean), p(0, head, lean), .068);
    gear.oval(skin, p(0, head, lean), .084, .118, .102, turn);
    gear.oval(hair, p(0, head + .056, lean - .023), .09, .068 + .021 * rand(), .099, turn);
    gear.oval(skin, p(0, head - .014, lean + .097), .016, .028, .018, turn);
    gear.oval(0x65322a, p(0, head - .058, lean + .085), .022, .005, .007, turn);
    if (judge) {
      gear.box(white, p(0, head - .234, lean + .106), .094, .116, .029, turn);
      gear.box(black, p(0, head - .19, lean + .126), .092, .038, .019, turn);
    } else {
      gear.box(white, p(.101, head - .356, lean + .124), .071, .098, .024, turn);
      gear.box(0x296b9c, p(.101, head - .377, lean + .137), .069, .021, .006, turn);
    }
    for (const d of [-1, 1]) {
      const elbow = p(.27 * d, head - .49, lean + .16);
      const hand = camera ? p(.115 * d, head - .108, lean + .29) :
        p(d * .149, judge ? -.124 : head - .53, judge ? .54 : .32);
      const knee = p(d * .165, base + .48, sitting ? .418 : .08 + d * .109);
      const foot = p(d * .188, base + .09, sitting ? .49 : d * .21);
      gear.rod(black, p(d * .102, hip, 0), knee, .099);
      gear.rod(black, knee, foot, .073);
      gear.oval(black, foot, .083, .073, .146, turn);
      gear.rod(shirt, p(d * .165, head - .233, lean), elbow, .084);
      gear.rod(camera ? skin : shirt, elbow, hand, .06);
      gear.oval(skin, hand, .052, .047, .063, turn);
      if (!low) {
        gear.oval(black, p(.031 * d, head + .007, lean + .091), .014, .006, .009, turn);
        gear.oval(tv || judge ? black : skin, p(.085 * d, head, lean), .019, tv || judge ? .052 : .031, .037, turn);
      }
    }
    if (!camera) return;
    const lens = (w: number, y = 0) => p(.042, head + y, lean + w);
    gear.box(black, lens(.222), tv ? .306 : .202, tv ? .237 : .147, tv ? .309 : .117, turn);
    gear.box(0xe2201e, lens(.26, tv ? .128 : .084), .051, .025, .045, turn);
    gear.rod(tv ? black : white, lens(.27), lens(.591), .079);
    for (const u of [.34, .41, .56]) gear.rod(0x272838, lens(u), lens(u + .046), .091);
    gear.oval(0x224565, lens(.601), .075, .075, .017, turn);
    if (tv) {
      gear.box(black, lens(.245, -.164), .18, .106, .212, turn);
      gear.rod(0x323743, lens(.18, .183), lens(.49, .183), .041);
      gear.rod(steel, lens(.28, .137), lens(.28, .191), .021);
      for (const u of [-.32, .32, 0])
        gear.rod(steel, lens(.245, -.16), p(u, base, u ? .22 : .695), .019);
    }
  }

  gear.box(black, at(0, -.615, -4.59), 3.08, .79, .654, angle);
  gear.box(0x3d475e, at(0, -.196, -4.59), 3.12, .055, .715, angle);
  for (const x of side % 2 ? [-.98, 0, .98] : [-.82, .82]) {
    staff(x, 'judge', rand() < .33 ? 0x929eb3 : 0x171e30);
    gear.box(white, at(x - .15, -.16, -4.713), .254, .014, .278, angle);
    gear.box(black, at(x + .132, -.047, -4.487), .389, .263, .045, angle);
    gear.box(0x4386a2, at(x + .132, -.047, -4.512), .36, .219, .008, angle);
    gear.rod(black, at(x + .38, -.17, -4.58), at(x + .269, .148, -4.775), .011);
    gear.oval(black, at(x + .269, .148, -4.775), .033, .03, .063, angle);
  }
  if (!side) {
    gear.box(0x744a29, at(0, -.14, -4.47), .272, .059, .26);
    gear.oval(0xd2a64c, at(0, -.113, -4.47), .119, .105, .119);
    gear.rod(0x76512a, at(0, -.066, -4.47), at(0, .033, -4.47), .025);
  }
  const d = side % 2 ? 1 : -1;
  staff(d * 2.12, 'camera', 0x202538);
  staff(-d * 2.08, 'photo', 0x3d4759);
  staff(-2.982, 'coach', side < 2 ? 0x026a72 : 0xb12532);
  for (let j = 0; j < 4; j++) {
    const z = -3.643 - j * .263, h = .81 - .203 * j;
    gear.box(0x26354c, at(3, floor + h / 2, z), .858, h, .265, angle);
    gear.box(steel, at(3, floor + h, z), .867, .033, .26, angle);
  }
  gear.add(scene, low, false);
  suits.add(scene, null, true);
  const row = scene.children.slice(start);
  for (const item of row) if (item instanceof THREE.Mesh) item.material.color.setScalar(.245);
  return (eye: THREE.Vector3) => {
    const depth = -sin * eye.x - cos * eye.z;
    const visible = depth < 3.58 || eye.y > (depth - 3) * 1.6;
    for (const item of row) item.visible = visible;
  };
}

export function ringside(scene: THREE.Scene, low: boolean) {
  walkway(scene);
  const rows = [0, 1, 2, 3].map(side => pressRow(scene, low, side));
  return (eye: THREE.Vector3) => { for (const show of rows) show(eye); };
}
