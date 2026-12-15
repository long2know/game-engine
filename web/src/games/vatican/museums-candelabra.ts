import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import type { Studio } from './art';
import { band, fill, line, moulding, oval, star, surface, wash } from './chapel-surfaces';
import { antiquity } from './museums-antiquities';
import { type Brush, type Rect, type Sheet, seed, sheet } from './museums-paint';

// Musei Vaticani, 2016 restoration reports: 70 m, eighteen windows, Torti in
// II–III, Seitz's largest room in IV and monochromes in V–VI.
const rooms = [1, 2, 3, 3, 4, 4, 4, 5, 6];
const length = 70, middle = length / 2, pitch = length / rooms.length, half = 3.2, spring = 5.32;
const windowTrim = 1.12, nicheOffset = (windowTrim + pitch / 2 - .41) / 2;
const up: Vec3 = [0, 1, 0], tau = Math.PI * 2;
const frieze: Rect = [0, 1024, 768, 128], garland: Rect = [768, 1024, 768, 128];
const bone = '#ede6d7', slate = '#545457', honey = '#bf9342';

function relief(g: Brush, path: string, width: number) {
  for (const [k, ink] of [[1, '#625441'], [.84, '#fff3d4'], [.65, '#a7916d'], [.49, '#76502a'],
    [.38, '#d19b43'], [.19, '#ffe89d']] as const) line(g, path, ink, k * width);
}

function rose(g: Brush, x: number, y: number, r: number) {
  if (r < 9) {
    oval(g, x, y, r, r, '#765737');
    oval(g, x - 1, y - 1, r - 1, r - 1, '#edc271');
    oval(g, x - 2, y - 2, 2, 2, '#fff9d2');
    return;
  }
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  for (const [d, color] of [[50, '#786344'], [48, bone], [45, honey], [43, '#ffeaab'], [41, '#8c785b']] as const)
    oval(g, 0, 0, d, d, color);
  for (let i = 0; i < 16; i++) {
    g.rotate(tau / 16);
    fill(g, 'M0 0Q-14 -41 0 -39Q14 -41 0 0', i % 2 ? '#d3b170' : '#f1e1b4');
    line(g, 'M0 -14V-36M0 -21L-4 -29M0 -25L3 -33', '#946b32', 1.15);
    fill(g, 'M0 -7Q-8 -21 5 -28Q10 -19 0 -7', '#fff1bb');
    line(g, 'M1 -10L4 -21', '#ad8043', 1);
  }
  oval(g, 0, 0, 12, 12, '#7d5525');
  oval(g, -1, -2, 10, 10, '#f7cc71');
  g.restore();
}

// Small original tempera studies rather than borrowing paintings from another gallery.
function allegory(g: Brush, x: number, y: number, scale: number, reverse: boolean, cloth: string) {
  g.save();
  g.translate(x, y);
  g.scale(reverse ? -scale : scale, scale);
  const light = wash(g, -26, 11, 27, 27, '#392d33', cloth, cloth, '#e1b89d', cloth, '#48303a');
  const skin = wash(g, -10, -62, 12, -52, '#8d5742', '#dfb08b', '#ffe0b6');
  for (let i = 0; i < 10; ++i) {
    g.save();
    g.rotate(i * -.086);
    fill(g, 'M-8 -21Q-51 -7 -86 -95Q-54 -60 -10 -49', wash(g, -68, -69, -24, -39, '#ffefc9', '#ccb590', '#7a624d'));
    line(g, 'M-8 -21Q-51 -7 -86 -95', '#856753', 1.4);
    line(g, 'M-21 -27Q-51 -18 -80 -86', '#fff3d7', 2.5);
    g.restore();
  }
  oval(g, 4, -60, 23, 23, '#dba952');
  oval(g, 4, -60, 21, 21, '#ffedbe');
  fill(g, 'M-8 -51L-11 -38L12 -21L8 -58Z', skin);
  fill(g, 'M-9 -40Q-38 -43 -17 0Q-35 36 -20 64L-56 104Q-18 95 -3 106Q15 113 33 104Q49 95 55 113L38 59Q51 30 12 1Q10 -6 21 -21Q21 -33 9 -38L6 -25Z', light);
  fill(g, 'M-16 -8Q0 7 12 -5L14 1Q6 10 -18 -4Z', '#bd8b46');
  for (const d of ['M-18 12Q-11 58 -36 87', 'M-9 6Q13 14 -25 96', 'M8 7Q15 38 37 49L39 83', 'M-2 13Q29 52 28 97', 'M12 10Q42 14 36 46']) {
    line(g, d, '#47273596', 5);
    line(g, d, '#ffeecead', 1.6);
  }
  fill(g, 'M-18 -39Q-37 -31 -25 12Q-8 27 21 1L12 -9Q-12 6 -12 -19Z', light);
  fill(g, 'M14 -5L34 -23L46 -21L26 0L14 4Z', skin);
  fill(g, 'M12 -39Q26 -41 39 -28L57 -45L63 -39Q48 -7 25 -15Z', light);
  fill(g, 'M55 -41L59 -56L67 -64L64 -47L60 -40Z', skin);
  line(g, 'M-31 -17Q-25 15 -16 7M15 -35Q29 -16 44 -24', '#fff2c580', 3);
  oval(g, -1, -59, 15, 16, '#543327');
  fill(g, 'M1 -71Q14 -76 15 -60L19 -53L15 -52Q14 -39 5 -45L-3 -51L-5 -66Z', skin);
  line(g, 'M6 -61L14 -60M7 -57L12 -56M11 -49L15 -48', '#754531', 1.5);
  for (let i = 0; i < 8; ++i) {
    const a = i * .39 - 1.2;
    oval(g, -1 - 11 * Math.cos(a), -60 - 13 * Math.sin(a), 5.5, 5.5, '#694833');
    oval(g, 1 - 11 * Math.cos(a), -62 - 13 * Math.sin(a), 3, 3, '#bd8f60');
  }
  g.restore();
}

function ceilingPanel(g: Brush, kind: number) {
  g.translate(768, 512);
  g.rotate(Math.PI);
  band(g, 0, 0, 768, 512, wash(g, 0, 0, 768, 0, '#8b7e70', bone, '#dad5c9', bone, '#8b7e70'));
  moulding(g, 18, 18, 732, 476, 15);
  const crossing = kind === 0;
  if (crossing) relief(g, 'M0 0L768 512M0 512L768 0', 33);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(384, 256);
    g.scale(1.5, 1);
    g.rotate(i * tau / 4);
    if (crossing) {
      fill(g, 'M-198 -221H198L0 -26Z', '#aa9d88');
      relief(g, 'M-198 -221H198L0 -26Z', 9);
      rose(g, 0, -148, 65);
    }
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      relief(g, 'M3 -224C83 -243 171 -200 122 -172C79 -150 78 -215 107 -193Q117 -188 105 -182', 10);
      fill(g, 'M123 -224Q157 -249 204 -230Q182 -199 123 -224', '#fff3d9');
      g.restore();
    }
    g.restore();
  }
  if (crossing) {
    rose(g, 384, 256, 63);
    return;
  }
  const scene = kind === 3 ? 'M325 41H443L532 134V378L443 471H325L236 378V134Z' : 'M246 44H522V468H246Z';
  for (const x of [39, 569]) {
    const margin = kind === 2 ? 39 : 78;
    moulding(g, x, margin, 160, 512 - 2 * margin, 15);
    band(g, x, margin, 160, 512 - 2 * margin, wash(g, x, 0, x + 160, 0, '#b6a48f', bone, '#9c8c7c'));
    for (const y of kind === 2 ? [256] : [120, 392]) rose(g, x + 80, y, 33);
    for (const y of kind === 2 ? [95, 417] : [256]) {
      g.save();
      g.translate(x + 80, y);
      g.rotate(x > 100 ? -Math.PI / 2 : Math.PI / 2);
      if (kind === 2) g.scale(.57, 1);
      relief(g, 'M-92 58V-58H92V58Z', 7);
      band(g, -88, -54, 176, 108, '#7c7270');
      allegory(g, -32, -3, .47, false, '#aa8562');
      allegory(g, 31, -3, .47, true, kind === 1 ? '#a39886' : x > 100 ? '#903e33' : '#46607e');
      g.restore();
    }
  }
  if (kind === 1) {
    relief(g, scene, 24);
    relief(g, 'M384 49Q309 94 277 259Q321 406 384 463Q447 406 491 259Q459 94 384 49Z', 11);
    rose(g, 384, 256, 112);
    for (const y of [103, 409]) rose(g, 384, y, 31);
    return;
  }
  g.save();
  g.clip(new Path2D(scene));
  band(g, 208, 24, 352, 462, wash(g, 275, 37, 411, 461, kind === 3 ? '#ac7929' : '#516578',
    '#f7cf82', '#f8e2be', '#89716b', '#6a7582'));
  for (let i = 0; i < 49; ++i)
    oval(g, 236 + i * 47 % 306, 105 + i * 118 % 353, 33, 12, i % 3 ? '#ffffe92d' : '#5240632b', -.17);
  const sun = g.createRadialGradient(378, 157, 8, 378, 157, 118);
  sun.addColorStop(0, '#fffce8');
  sun.addColorStop(1, '#fffbd800');
  g.fillStyle = sun;
  g.fillRect(242, 28, 298, 266);
  for (let i = 0; i < 16; ++i) {
    const h = 27 + i * 37 % 46;
    band(g, 224 + 20 * i, 424 - h, 20, h, '#856a55');
    oval(g, 234 + 20 * i, 424 - h, 10, 11, '#9d8370');
    for (let j = 0; j < 3; ++j) band(g, 226 + 20 * i + 6 * j, 428 - h, 3, 7, '#473941');
  }
  if (kind === 2) {
    allegory(g, 379, 178, .87, false, '#d9c6a5');
    allegory(g, 303, 266, .612, false, '#964b2f');
    allegory(g, 458, 262, .618, true, '#63435f');
  } else {
    oval(g, 384, 165, 75, 75, '#fbeacb');
    rose(g, 384, 165, 69);
    const dove = 'M384 146Q347 106 312 129L346 160L377 174L365 207H403L391 174L422 160L456 129Q421 106 384 146Z';
    fill(g, dove, '#fff5d8');
    line(g, dove, '#9e764b', 2);
    oval(g, 384, 145, 12, 14, '#fff5d8');
    oval(g, 380, 142, 2, 2, '#583c26');
  }
  allegory(g, 343, 299, .82, false, '#a23b32');
  allegory(g, 416, 303, .84, true, '#344f85');
  for (let i = 0; i < 20; ++i)
    oval(g, 244 + i * 43 % 299, 428 + i * 67 % 40, 47, 12, '#dfc09a59', -.16);
  g.restore();
  relief(g, scene, 24);
  for (const x of [218, 550]) for (let i = 0; i < 32; ++i) rose(g, x, 39 + 14 * i, 6);
}

function veins(g: Brush, w: number, h: number, random: () => number) {
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  for (let i = 0; i < 260; ++i) {
    let x = random() * (w + 70), y = random() * h;
    const tilt = random() - .35;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 13; ++j) {
      x -= random() * 13;
      y += (random() - .5) * 17 + tilt * 9;
      g.lineTo(x, y);
    }
    g.strokeStyle = i % 3 ? '#fff5df16' : '#28162614';
    g.lineWidth = random() ** 3 * 18;
    g.stroke();
    g.strokeStyle = i % 3 ? '#fff9e941' : '#331d212d';
    g.lineWidth = .25 + random() * 1.3;
    g.stroke();
  }
  g.restore();
}

function inlay(g: Brush, kind: number) {
  g.translate(256, 352);
  band(g, -256, -352, 512, 704, '#aa9b8c');
  // Match the two texel pitches so the roundels stay circular on the floor.
  g.scale((pitch / 704) / (2 * half / 512), 1);
  for (const [r, ink] of [[248, slate], [242, bone], [222, '#374743'], [207, bone],
    [200, '#c9b4a2'], [176, slate], [170, bone], [166, '#aa8c74']] as const) band(g, -r, -r, 2 * r, 2 * r, ink);
  for (const sign of [-1, 1]) {
    band(g, -256, sign * 293 - 38, 512, 76, bone);
    band(g, -256, sign * 293 - 33, 512, 66, slate);
    band(g, -203, sign * 293 - 24, 406, 48, '#be9681');
    for (const x of [-114, 114]) {
      oval(g, x, sign * 293, 44, 44, bone);
      oval(g, x, sign * 293, 37, 37, '#50545a');
      oval(g, x, sign * 293, 24, 24, bone);
      oval(g, x, sign * 293, 21, 21, kind ? '#97695c' : '#466054');
    }
  }
  if (kind === 0) {
    const octagon = 'M-88 -144H88L144 -88V88L88 144H-88L-144 88V-88Z';
    fill(g, octagon, '#956758');
    line(g, octagon, bone, 27);
    line(g, octagon, '#525253', 18);
    line(g, octagon, '#ae8881', 5);
    return;
  }
  for (let i = 0; i < 4; ++i) {
    g.rotate(tau / 4);
    const curl = 'M44 141C133 184 184 133 141 44C130 25 108 69 143 75Q123 130 75 143C69 108 25 130 44 141Z';
    fill(g, curl, '#dfb96b');
    line(g, curl, slate, 11);
    line(g, curl, bone, 4);
    line(g, 'M143 143L112 112M143 143Q153 116 146 100M143 143Q116 153 100 146', bone, 5);
  }
  for (const [r, ink] of [[136, bone], [131, slate], [121, bone], [116, '#8a5e4d'], [96, bone],
    [92, kind === 2 ? '#18376a' : '#ae8361']] as const) oval(g, 0, 0, r, r, ink);
  if (kind !== 2) {
    star(g, 0, 0, 91, '#d1b997', 12);
    star(g, 0, 0, 76, '#744235', 12);
    return;
  }
  // The Pecci arms sit flush in the pavement; leave the central walk clear.
  g.rotate(Math.PI);
  const shield = 'M-55 -52H55V7Q55 55 0 73Q-55 55 -55 7Z';
  fill(g, shield, '#264fa3');
  line(g, shield, '#ffc66c', 6);
  fill(g, 'M-4 57L-3 -10Q-20 -12 -12 -30Q-7 -43 0 -48Q7 -43 12 -30Q20 -12 3 -10L4 57Z', '#47725e');
  band(g, -51, -8, 102, 12, bone);
  star(g, -34, -33, 15, '#ffe184');
  for (const x of [-26, 26]) {
    g.save();
    g.translate(x, 29);
    fill(g, 'M0 -16Q-9 -10 -2 0C-12 -13 -17 1 -7 2Q-8 -4 -3 1L-7 10L0 7L7 10L3 1Q8 -4 7 2C17 1 12 -13 2 0Q9 -10 0 -16', bone);
    g.restore();
  }
}

function plating(high: boolean) {
  const art = sheet('Candelabri · tempera, stucco and marble', 1536, 2048, high, g => {
    const random = seed(1883);
    for (let i = 0; i < 4; ++i) {
      g.save();
      g.translate(i % 2 * 768, Math.floor(i / 2) * 512);
      ceilingPanel(g, i);
      g.restore();
    }
    band(g, 0, 1024, 1536, 128, wash(g, 0, 1024, 0, 1152, '#82735f', bone, '#b1a08c', bone, '#706257'));
    for (let i = 0; i < 16; ++i) {
      g.save();
      g.translate(48 + i * 96, 1088);
      for (const sign of [-1, 1]) {
        g.save();
        g.scale(sign, 1);
        relief(g, 'M0 -55H48M0 55H48', 9);
        const tendril = 'M0 14C18 46 48 34 42 5Q34 -14 18 -4C13 5 32 11 29 1M0 13Q9 -34 48 -27';
        line(g, tendril, '#5f4e41', 7);
        line(g, tendril, '#eee1cd', 4);
        for (const a of [9, 22, 35]) {
          oval(g, a, -29, 6, 14, '#a49079', -.79);
          oval(g, a - 2, -28, 4, 12, '#efe3cf', -.79);
          oval(g, a - 1, 35, 6, 10, '#716150', .61);
          oval(g, a - 2, 33, 5, 10, '#e1c998', .61);
        }
        g.restore();
      }
      rose(g, 0, 0, i > 7 ? 26 : 14);
      g.restore();
    }
    ['#475856', '#875449', '#71626e'].forEach((color, i) => {
      g.save();
      g.translate(i * 512, 1152);
      g.save();
      inlay(g, i);
      g.restore();
      veins(g, 512, 704, random);
      g.translate(0, 704);
      band(g, 0, 0, 512, 192, color);
      veins(g, 512, 192, random);
      g.restore();
    });
  });
  art.material.map!.userData.caption = ({ y }: THREE.Vector2) => y > .5
    ? 'Gallery of the Candelabra / Study after Angelini, Torti and Seitz'
    : y < .4375 && y > .09375 ? 'Marble inlay / After Rinaldi and Medici' : '';
  return art;
}

function gallery(s: Studio) {
  const paint = plating(s.high);
  const polished = s.finish('marble').clone();
  polished.name = 'Candelabri · bardiglio and breccia';
  polished.map = paint.material.map;
  const glass = s.finish('glass').clone();
  glass.transparent = glass.forceSinglePass = true;
  glass.side = THREE.DoubleSide;
  glass.depthWrite = false;
  glass.opacity = .18;
  return {
    s, b: new DressingBatch(), paint, polished, glass, ivory: s.finish('marble'), stone: s.finish('stone'),
    gold: s.finish('gold'), brass: s.finish('bronze'), plaster: s.finish('plaster', '#e0d3bf'),
    recess: s.finish('plaster', '#998773'), grey: s.finish('marble', '#807872'),
  };
}
type Gallery = ReturnType<typeof gallery>;

function archivolt(radius: number, fillet: number) {
  return surface(24, 2, (u, v) => {
    const a = Math.PI * (u - .5), t = v * 2 - 1, r = radius + fillet * t;
    return [r * Math.sin(a), r * Math.cos(a), fillet * (1 - Math.abs(t))];
  });
}

function vault(w: Gallery, z: number, span: number, kind: number) {
  const { b, paint, gold, ivory } = w;
  const across = w.s.high ? 20 : 14;
  const panel = surface(across, kind === 0 ? across : kind === 2 ? 10 : 1, (u, v) => {
    const a = Math.PI * (u - .5), t = Math.PI * (v - .5);
    const dz = (kind === 0 ? Math.sin(t) : 2 * v - 1) * span / 2;
    // Intersect the longitudinal barrel with a cross vault over the windows.
    const lunette = kind === 0 ? half * Math.cos(t)
      : kind === 2 ? 1.8 * Math.sqrt(Math.max(0, 1 - (dz / 1.8) ** 2)) : 0;
    return [half * Math.sin(a), spring + Math.max(half * Math.cos(a), lunette), z + dz];
  });
  b.add(paint.material, paint.cut(panel, [kind % 2 * 768, Math.floor(kind / 2) * 512, 768, 512]));
  if (kind === 0) {
    for (const side of [-1, 1]) {
      b.add(gold, surface(across, 1, (u, v) => {
        const a = Math.PI * (u - .5);
        return [half * Math.sin(a), spring + half * Math.cos(a) - .045,
          z + side * (span / 2 - .045) * Math.sin(a) + (v - .5) * .09];
      }));
    }
    b.turned(gold, [0, spring + half, z], [0, -1, 0], [[.27, 0], [.22, .13], [.104, .14], [0, .22]], 12);
  }
  for (const side of [-1, 1]) {
    const a = side * (kind === 2 ? .55 : .668);
    if (kind !== 0)
      b.add(gold, new THREE.BoxGeometry(.057, .078, span).rotateZ(-a),
        [3.17 * Math.sin(a), spring + 3.17 * Math.cos(a), z]);
    if (kind === 0 || (kind === 2 && side > 0))
      b.add(ivory, surface(across, 2, (u, v) => {
        const a = Math.PI * (u - .5), r = 3.193 - .084 * Math.sin(v * Math.PI);
        return [r * Math.sin(a), spring + r * Math.cos(a), z + side * span / 2 + .17 * (v - .5)];
      }));
  }
}

function windowBay(w: Gallery, side: number, z: number) {
  const { b, stone, plaster, ivory, brass, glass } = w;
  const r = .95, sill = 2.42, head = 5.13, yaw = -side * Math.PI / 2;
  const wall = new THREE.Shape();
  wall.moveTo(-pitch / 2, 0);
  wall.lineTo(pitch / 2, 0);
  wall.lineTo(pitch / 2, 8.55);
  wall.lineTo(-pitch / 2, 8.55);
  const opening = new THREE.Path();
  opening.moveTo(-r, sill);
  opening.lineTo(r, sill);
  opening.absarc(0, head, r, 0, Math.PI, false);
  opening.closePath();
  wall.holes.push(opening);
  b.add(plaster, new THREE.ExtrudeGeometry(wall, { depth: .48, curveSegments: 8, bevelEnabled: false })
    .rotateY(-yaw), [side * half, 0, z]);
  b.plane(glass, [side * 3.51, (sill + head + r) / 2, z], [2 * r, head + r - sill], yaw);
  b.box(ivory, [side * 3.37, sill - .066, z], [.67, .132, 2.24]);
  b.box(brass, [side * 3.48, (head + r + sill) / 2, z], [.054, head + r - sill, .052]);
  for (let i = 1; i <= 3; i++) b.box(brass, [side * 3.48, sill + (head - sill) * i / 3, z], [.056, .04, 2 * r]);
  b.add(ivory, archivolt(1.033, .096).rotateY(yaw), [side * 3.18, head, z]);
  for (const d of [-1, 1]) {
    b.box(ivory, [side * 3.17, (sill + head) / 2, z + d * 1.033], [.16, head - sill, .177]);
    const width = pitch / 2 - windowTrim, mid = z + d * (windowTrim + width / 2);
    b.box(stone, [side * 3.13, 5.01, mid], [.203, .26, width]);
    for (const edge of [-1, 1])
      b.add(w.paint.material, w.paint.cut(new THREE.PlaneGeometry(width / 2, .25).rotateY(yaw), frieze),
        [side * 3.021, 5.01, mid + edge * width / 4]);
    b.box(ivory, [side * 3.09, 5.212, mid], [.25, .151, width]);
    b.box(w.gold, [side * 3.036, 5.297, mid], [.19, .036, width]);
    const niche = z + d * nicheOffset;
    b.plane(w.recess, [side * 3.187, 2.491, niche], [1.75, 3.994], yaw);
    for (const edge of [-1, 1]) {
      b.box(stone, [side * 3.114, 2.478, niche + edge * .946], [.211, 4.26, .16]);
      b.box(ivory, [side * 3.023, 2.5, niche + edge * 1.039], [.094, 4.31, .05]);
    }
    b.box(stone, [side * 3.114, 4.565, niche], [.213, .168, 1.76]);
    b.box(ivory, [side * 3.077, 4.665, niche], [.23, .053, 2.146]);
  }
}

function candelabrum(w: Gallery, x: number, z: number, index: number) {
  const { b, ivory, stone, polished, paint } = w;
  const spiral = index % 2 === 0;
  b.box(stone, [x, .351, z], [.92, .702, .858]);
  b.turned(ivory, [x, .702, z], up, [[.416, 0], [.4, .09], [.348, .13], [.309, .622], [.387, .671],
    [.381, .729], [.216, .756], [.253, .862], [.218, 1.035], [.112, 1.051]], 6);
  const altar = new THREE.CylinderGeometry(.316, .356, .48, 6, 1, true);
  b.add(polished, paint.cut(altar, garland), [x, 1.076, z]);
  const shaft = surface(w.s.high ? 18 : 12, 12, (u, v) => {
    const a = tau * u + (spiral ? 2.72 * v : 0);
    const radius = .139 + .028 * Math.cos(tau * u * 6) + .023 * (1 - v) ** 4
      + (spiral ? 0 : .063 * Math.sin(v * 3 * Math.PI) ** 2);
    return [radius * Math.sin(a), 1.707 + v * 1.703, radius * Math.cos(a)];
  });
  b.add(ivory, shaft, [x, 0, z]);
  for (const y of spiral ? [1.821, 3.343] : [1.821, 2.319, 2.884, 3.343])
    b.turned(stone, [x, y, z], up, [[.104, -.067], [.238, -.033], [.24, .04], [.093, .08]], 9);
  b.turned(ivory, [x, 3.37, z], up, [[.182, 0], [.19, .093], [.338, .155], [.397, .251],
    [.435, .266], [.435, .316], [.384, .316], [.338, .268], [0, .203]], 14);
}

function divider(w: Gallery, z: number, index: number) {
  const { b, s, ivory, stone, paint, polished } = w;
  const radius = 1.595;
  for (const side of [-1, 1]) {
    const x = side * 1.966;
    s.solid(`candelabri-column-${index}-${side}`, [x, 2.66, z], [.742, 5.32, .758]);
    b.box(ivory, [x, .391, z], [.742, .782, .758]);
    b.turned(ivory, [x, .782, z], up, [[.302, 0], [.335, .038], [.337, .093], [.277, .143]], 16);
    const shaft = new THREE.CylinderGeometry(.234, .281, 3.86, s.high ? 20 : 14, 1, true);
    const uv = shaft.attributes.uv;
    for (let i = 0; i < uv.count; ++i) uv.setXY(i, uv.getY(i), uv.getX(i));
    b.add(polished, paint.cut(shaft, [index % 3 * 512, 1856, 512, 192]), [x, 2.85, z]);
    b.turned(ivory, [x, 4.765, z], up, [[.241, 0], [.263, .029], [.251, .084], [.335, .16], [.351, .204]], 18);
    b.box(stone, [side * 2.3975, 5.117, z], [1.605, .314, .766]);
    b.box(ivory, [side * 2.378, 5.288, z], [1.645, .097, .863]);
    for (const d of [-1, 1]) {
      b.box(stone, [x, .391, z + d * .38], [.562, .588, .024]);
      b.box(ivory, [x, .391, z + d * .392], [.498, .517, .02]);
      for (const edge of [2.298, 3.122]) b.box(w.plaster, [side * edge, 2.807, z + d * .317], [.131, 4.308, .182]);
      b.box(stone, [side * 2.71, 4.797, z + d * .317], [.821, .328, .18]);
      b.box(ivory, [side * 2.71, 4.628, z + d * .317], [.82, .053, .193]);
    }
    candelabrum(w, side * 2.739, z, index);
    const face = surface(32, 1, (u, v) => {
      const a = Math.PI * (u - .5), r = radius + (half - radius) * v;
      return [r * Math.sin(a), spring + r * Math.cos(a), 0];
    });
    if (side < 0) face.rotateY(Math.PI);
    b.add(paint.material, paint.cut(face, frieze), [0, 0, z + side * .35]);
    for (const r of [1.682, 1.866, 3.032])
      b.add(r < 1.8 ? ivory : stone, archivolt(r, .089).rotateY(side > 0 ? 0 : Math.PI), [0, spring, z + side * .354]);
    b.box(ivory, [0, 7.282, z + side * .36], [.346, .746, .255]);
    for (const u of [-.083, 0, .083]) b.box(stone, [u, 7.281, z + side * .49], [.032, .613, .019]);
  }
  b.add(ivory, surface(32, 1, (u, v) => {
    const a = Math.PI * (u - .5);
    return [radius * Math.sin(a), spring + radius * Math.cos(a), z + (v - .5) * .7];
  }));
}

function statue(w: Gallery, art: Sheet, side: number, z: number, index: number) {
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * Math.PI / 2);
  // These figures stand behind a common rail, without the Antiquarium nameplates.
  const parts = new class extends DressingBatch {
    override add(m: THREE.Material, g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], q = new THREE.Quaternion()) {
      if (m === art.material) { g.dispose(); return; }
      w.b.add(m, g.applyQuaternion(q).translate(...at).scale(.68, .68, .68), [side * 2.497, 0, z], facing);
    }
  }();
  antiquity({ ...w.s, solid() {} }, parts, art, index, 0, 0, 1);
}

function vessel(w: Gallery, x: number, z: number, tall: boolean) {
  const { b, ivory, stone, paint, polished } = w;
  const sides = w.s.high ? 12 : 9;
  b.box(stone, [x, .078, z], [.73, .156, .73]);
  b.turned(ivory, [x, .148, z], up, [[.334, 0], [.324, .089], [.266, .153], [.253, .86],
    [.335, .922], [.349, .974], [0, .974]], sides);
  const profile: Vec2[] = tall
    ? [[.189, .839], [.163, .995], [.221, 1.041], [.222, 1.089], [.175, 1.089], [.14, .968]]
    : [[.4, .752], [.407, .799], [.34, .803], [.264, .65]];
  b.turned(ivory, [x, 1.122, z], up, [[.202, 0], [.195, .069], [.122, .115], [.142, .208],
    [.284, .313], [.304, .439], [.321, .672], ...profile, [0, .288]], sides);
  const frill = new THREE.CylinderGeometry(.327, .31, .227, sides, 1, true);
  b.add(polished, paint.cut(frill, garland), [x, 1.679, z]);
  for (const d of [-1, 1])
    b.add(ivory, new THREE.TorusGeometry(.128, .026, 4, 8).scale(.86, tall ? 1.72 : 1.15, 1).rotateY(Math.PI / 2),
      [x, tall ? 1.836 : 1.775, z + d * .313]);
}

function carving(w: Gallery, side: number, z: number, kneeling: boolean) {
  const { b, ivory, stone, s } = w;
  const base: Vec3 = [side * 2.497, 1.11, z];
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * Math.PI / 2 + .15 * Math.sin(z));
  const part = (g: THREE.BufferGeometry) => b.add(ivory, g, base, q);
  function limb(knots: [number, number, number, number][]) {
    const rings = knots.map(([x, y, d, r], i) => {
      const a = knots[Math.max(0, i - 1)], c = knots[Math.min(knots.length - 1, i + 1)];
      const tangent = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      const n = new THREE.Vector3(tangent.y, -tangent.x, 0).setLength(r);
      return { at: new THREE.Vector3(x, y, d), n, second: tangent.cross(n) };
    });
    part(surface(s.high ? 8 : 6, rings.length - 1, (u, v) => {
      const { at, n, second } = rings[Math.round(v * (rings.length - 1))];
      return at.clone().addScaledVector(n, Math.cos(tau * u)).addScaledVector(second, Math.sin(tau * u)).toArray();
    }));
  }
  const head = surface(s.high ? 18 : 12, s.high ? 11 : 9, (u, v) => {
    const angle = tau * (u - .5), a = angle - .61 * Math.sin(angle), forward = Math.cos(a);
    const hair = v > .62 + .095 * forward ? .016 + .009 * Math.cos(8 * a + v * 14) : 0;
    const r = (.088 + hair) * Math.sin(Math.PI * v) ** .41;
    const nose = .043 * Math.exp(-39 * a * a - 58 * (v - .433) ** 2);
    const eye = .017 * Math.exp(-17 * (Math.abs(a) - .43) ** 2 - 142 * (v - .54) ** 2);
    return [Math.sin(a) * r, v * .267 - .12, forward * (1.22 * r - .026 * v) + nose - eye];
  });
  const span = kneeling ? 1.39 : .761;
  b.box(stone, [base[0], .51, z], [.66, 1.02, span - .1]);
  for (const y of [.085, 1.037]) b.box(ivory, [base[0], y, z], [.76, .162, span]);
  if (kneeling) {
    // The small Persian in VI: trailing knee, bent forward leg, arm curving over the head.
    limb([[-.25, .421, -.064, .126], [-.245, .318, -.087, .125], [-.112, .158, -.12, .096],
      [-.088, .093, -.12, .087], [-.227, .098, -.136, .087], [-.46, .163, -.119, .056],
      [-.518, .161, -.1, .061], [-.579, .024, -.074, .033]]);
    limb([[-.374, .41, .017, .047], [-.287, .409, .046, .151], [-.116, .414, .085, .134],
      [.098, .468, .109, .09], [.165, .453, .114, .092], [.222, .365, .101, .076],
      [.305, .244, .093, .073], [.399, .076, .084, .046], [.428, .056, .085, .059],
      [.539, .043, .096, .04], [.61, .033, .1, .016]]);
    limb([[-.29, .392, -.016, .12], [-.262, .55, -.032, .138], [-.215, .658, -.029, .167],
      [-.143, .738, -.011, .138], [-.051, .724, .01, .076], [.025, .703, .026, .061]]);
    limb([[-.235, .704, .013, .088], [-.201, .78, .05, .1], [-.104, .864, .072, .079],
      [.061, 1.002, .081, .062], [.141, 1.033, .082, .056], [.198, .998, .094, .071],
      [.293, .898, .113, .041], [.325, .855, .117, .058], [.345, .823, .126, .023]]);
    part(head.rotateZ(-.72).translate(.085, .695, .061));
    part(new THREE.SphereGeometry(1, 10, 6).scale(.12, .094, .126).rotateZ(-.67).translate(.142, .775, .014));
    return;
  }
  const widths = [.257, .211, .172, .192, .197, .165, .131, .175, .209, .086, .059];
  part(surface(s.high ? 18 : 14, 10, (u, t) => {
    const a = u * tau, fold = .022 * Math.cos(7 * a + 2.6 * t + z * .5);
    const r = widths[Math.round(10 * t)] + fold;
    return [.035 * Math.sin(4 * t) + r * Math.sin(a), t * 1.272, (r * .78 + fold) * Math.cos(a)];
  }));
  part(head.rotateY(.42 * Math.sin(z)).rotateZ(side * .102).translate(-.035, 1.303, .022));
  part(new THREE.SphereGeometry(.069, 7, 4).translate(-.055, 1.364, -.087));
  limb([[-.145, 1.092, .008, .068], [-.202, 1.068, .005, .077], [-.23, .92, .017, .063],
    [-.23, .824, .075, .056], [-.177, .837, .146, .053], [-.046, .913, .173, .033],
    [.013, .935, .168, .04], [.052, .96, .162, .006]]);
  limb([[.131, 1.081, 0, .073], [.187, 1.035, .005, .074], [.203, .865, .027, .056],
    [.227, .791, .06, .047], [.229, .659, .112, .038], [.218, .601, .125, .048], [.212, .546, .134, .009]]);
  limb([[-.171, 1.114, .021, .041], [-.144, 1.078, .119, .053], [-.026, 1.014, .147, .041],
    [.128, .948, .127, .045], [.188, .933, .016, .027]]);
}

function exhibits(w: Gallery, art: Sheet, side: number, i: number, z: number) {
  const { b, ivory, stone, paint, polished } = w;
  const x = side * 2.5;
  for (const d of [-1, 1]) {
    const u = z + d * nicheOffset;
    const pair = (i === 0 && d === 1) || (i === 5 && d === -1);
    if (pair && side === d) statue(w, art, side, u, side > 0 ? 0 : 5);
    else if (pair || (i + d * side) % 3 === 0) carving(w, side, u, false);
    else vessel(w, x, u, side * d > 0);
  }
  if (i === 8 && side === 1) carving(w, side, z, true);
  else if (i % 2 === 0) {
    for (const d of [-1, 1]) b.box(stone, [x, .271, z + d * .589], [.689, .542, .352]);
    b.box(stone, [x, .914, z], [.743, .825, 1.93]);
    for (const y of [.52, 1.336]) b.box(ivory, [x, y, z], [.823, .101, 2.054]);
    b.add(polished, paint.cut(new THREE.PlaneGeometry(1.93, .711).rotateY(-side * Math.PI / 2), frieze),
      [x - side * .378, .925, z]);
  } else if (i === 7) {
    b.turned(ivory, [x, 0, z], up, [[.493, 0], [.494, .171], [.408, .258], [.408, .985],
      [.487, 1.047], [.495, 1.179], [0, 1.179]], 16);
    b.add(polished, paint.cut(new THREE.CylinderGeometry(.416, .416, .711, 16, 1, true), frieze), [x, .619, z]);
  } else carving(w, side, z, false);
}

function rail(w: Gallery, side: number) {
  const { b, brass, gold, s } = w;
  const x = side * 1.913;
  s.solid(`candelabri-displays-${side}`, [side * 2.545, .5, middle], [1.31, 1, length]);
  for (const z of [.182, length - .182]) b.box(brass, [side * 2.55, .874, z], [1.3, .032, .04]);
  for (let i = 0; i < rooms.length; ++i) {
    const start = pitch * i + (i === 0 ? .182 : rooms[i - 1] === rooms[i] ? 0 : .444);
    const end = pitch * (i + 1) - (i === rooms.length - 1 ? .182 : rooms[i + 1] === rooms[i] ? 0 : .444);
    const span = (end - start) / 3;
    for (let j = 0; j <= 3; ++j) {
      const z = start + j * span;
      if (j === 3 && rooms[i + 1] === rooms[i]) continue;
      b.turned(brass, [x, 0, z], up, [[.122, 0], [.122, .028], [.019, .043], [.018, .84]], 6);
      b.box(gold, [x, .851, z], [.054, .119, .054]);
      if (j === 3) continue;
      const sag = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, .873, z),
        new THREE.Vector3(x, .369, z + span / 2), new THREE.Vector3(x, .873, z + span));
      b.add(w.ivory, new THREE.TubeGeometry(sag, 6, .013, 3));
    }
  }
}

export function buildCandelabra(s: Studio, art: Sheet) {
  const w = gallery(s), { b, paint, polished, stone, grey } = w;
  s.solid('candelabri-floor', [0, -.25, middle], [2 * half, .5, length]);
  b.box(stone, [0, -.261, middle], [7.36, .478, length]);
  b.box(stone, [0, 8.638, middle], [7.36, .224, length]);
  for (const side of [-1, 1]) {
    s.solid(`candelabri-wall-${side}`, [side * 3.44, 4.275, middle], [.48, 8.55, length]);
    b.box(grey, [side * 3.157, .245, middle], [.103, .49, length]);
    b.box(w.ivory, [side * 3.127, .49, middle], [.196, .058, length]);
    rail(w, side);
  }
  let pair = 0;
  rooms.forEach((room, i) => {
    const start = i * pitch, z = start + pitch / 2;
    const first = rooms[i - 1] !== room, last = rooms[i + 1] !== room;
    if (first && i > 0) divider(w, start, pair++);
    const tile = i === 5 ? 2 : i % 2;
    b.add(polished, paint.cut(new THREE.PlaneGeometry(2 * half, pitch).rotateX(-Math.PI / 2),
      [tile * 512, 1152, 512, 704]), [0, 0, z]);
    if (room === 2 || room === 3) vault(w, z, pitch, 2);
    else {
      const gap = pitch / 4;
      vault(w, z, 2 * gap, 0);
      if (first) vault(w, start + gap / 2, gap, 1);
      if (last) vault(w, start + pitch - gap / 2, gap, 1);
      else vault(w, start + pitch, 2 * gap, 3);
    }
    for (const side of [-1, 1]) {
      windowBay(w, side, z);
      exhibits(w, art, side, i, z);
    }
  });
  b.finish(s.root, 'Musei • Galleria dei Candelabri');
}
