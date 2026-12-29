import * as THREE from 'three';
import { animateCrowd } from '../sideline/crowd';
import { breaker, canvas, print, randomStream, varsity } from './stadium-art';
import { clearSightline, Fixtures, Panels, type Point } from './stadium-geometry';

export function spectators(low: boolean) {
  let random = randomStream(3831);
  const ctx = canvas(low ? 1024 : 2048, low ? 1024 : 2048);
  if (low) ctx.scale(.5, .5);
  const home = ['#083849', '#155464', '#08283b', '#10536a', '#20a89e', '#cedbd2', '#174359',
    '#07888a', '#09858b', '#1c2e45', '#dca940', '#547589', '#e7ebe0', '#122538'];
  const away = ['#d4472d', '#8d3324', '#9f2a1c', '#f0e7d4', '#5f3434', '#eee', '#253043'];
  const complexions = ['#8b5338', '#ab714e', '#d29a71', '#d9a586', '#653e2c', '#e4b898'];
  const pick = (palette: string[]) => palette[Math.floor(random() * palette.length)];
  ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.font = '900 11px sans-serif';
  for (let row = 0; row < 16; row++) {
    // The second half redraws the same people raising their arms. Keep
    // random sampling independent of the pose so the clothes never change.
    if (row === 8) random = randomStream(3831);
    const shirts = row % 8 >= 6 ? away : home;
    for (let i = 0; i < 64; i++) {
      ctx.save();
      ctx.translate(16 + 32 * i, row * 128 + 122);
      ctx.fillStyle = '#183449';
      ctx.fillRect(-16, -26, 32, 26);
      ctx.fillStyle = '#235979';
      ctx.beginPath();
      ctx.roundRect(-14, -49, 28, 36, 6);
      ctx.fill();
      ctx.fillStyle = '#102a40';
      ctx.fillRect(-13, -42, 26, 27);
      if (random() > .08) {
        const shirt = pick(shirts), skin = pick(complexions), standing = random() < .16;
        const tall = (standing ? 79 : 62) + random() * 10;
        ctx.translate(random() * 3 - 1.5, -tall);
        ctx.fillStyle = random() < .6 ? '#20334a' : '#444957';
        ctx.fillRect(-10, tall - 42, 20, 42);
        ctx.fillStyle = '#040b1d66';
        ctx.fillRect(-2, 46, 4, tall - 46);
        const width = 9 + random() * 3;
        const raised = random() < (row >= 8 ? .94 : standing ? .55 : .07);
        for (const s of [-1, 1]) {
          const lift = random() > .22 && raised;
          ctx.lineWidth = 5;
          ctx.strokeStyle = skin;
          ctx.beginPath();
          ctx.moveTo(s * (width - 1), 23);
          ctx.lineTo(s * 13, lift ? 12 : 37);
          ctx.lineTo(s * (lift ? 12 : 7), lift ? -9 : 40);
          ctx.stroke();
          ctx.strokeStyle = shirt;
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(s * (width - 3), 22);
          ctx.lineTo(s * 11, lift ? 16 : 31);
          ctx.stroke();
        }
        const hem = standing ? 56 : 48;
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.roundRect(-width, 16, 2 * width, hem - 16, 5);
        ctx.fill();
        const shade = ctx.createLinearGradient(-width, 0, width, 0);
        shade.addColorStop(0, '#08142b99');
        shade.addColorStop(.64, '#ffffff12');
        shade.addColorStop(1, '#0b152657');
        ctx.fillStyle = shade;
        ctx.fill();
        const style = random();
        ctx.fillStyle = shirt === '#f0e7d4' || shirt === '#e7ebe0' ? '#143247' : '#f6efe2c9';
        if (style < .31) ctx.fillText(`${Math.floor(1 + random() * 95)}`, 0, 36);
        else if (style < .5) {
          ctx.fillRect(-width, 29, width * 2, 5);
          ctx.fillRect(-width, 36, width * 2, 1.6);
        } else if (style < .65) {
          ctx.fillStyle = pick(shirts);
          ctx.fillRect(-9, 17, 18, 5);
          ctx.fillRect(-8, 19, 5, 21);
          ctx.fillRect(3, 18, 5, 17);
        }
        ctx.fillStyle = '#09152554';
        ctx.fillRect(-width, hem - 6, width * 2, 6);
        ctx.rotate((random() - .5) * .26);
        ctx.fillStyle = skin;
        ctx.fillRect(-4, 11, 8, 9);
        ctx.beginPath();
        ctx.ellipse(0, 9, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3e1b1b50';
        ctx.fillRect(-5, 6, 4, 9);
        ctx.fillStyle = '#291820bc';
        ctx.fillRect(-3.5, 9, 2, 1.5);
        ctx.fillRect(1.5, 9, 2, 1.5);
        ctx.fillRect(-1.5, 13, 3, 1);
        const hat = random() < .53;
        ctx.fillStyle = hat ? pick(shirts) : pick(['#30201b', '#271b15', '#644635', '#ad8c5c']);
        ctx.beginPath();
        ctx.arc(0, 7, 6.7, Math.PI, Math.PI * 2);
        ctx.fill();
        if (hat) ctx.fillRect(-7, 5, 15, 2.5);
        else if (random() < .33) ctx.fillRect(-6.5, 5, 3.5, 18);
        ctx.fillStyle = '#1b111539';
        ctx.fillRect(-6, 7, 11, 4);
      }
      ctx.restore();
    }
  }
  return print(ctx, 2);
}

function ribbons(club = 'H A R B O R   T I D E', venue = 'B R E A K W A T E R   F I E L D') {
  const ctx = canvas(1536, 512);
  ctx.textAlign = 'center';
  for (let row = 0; row < 3; row++) {
    const y = row * 128;
    ctx.fillStyle = row === 1 ? '#075462' : '#081e33';
    ctx.fillRect(0, y, 1536, 128);
    for (let i = 0; i < 1536; i += 43) {
      ctx.fillStyle = i % 3 ? '#43f1d213' : '#43f1d224';
      ctx.beginPath();
      ctx.moveTo(i, y);
      ctx.lineTo(i - 65, y + 128);
      ctx.lineTo(i - 46, y + 128);
      ctx.lineTo(i + 19, y);
      ctx.fill();
    }
    if (row === 2) {
      for (let i = 0; i < 4; i++) breaker(ctx, 192 + i * 384, y + 64, 146);
    } else {
      breaker(ctx, 164, y + 64, 146);
      breaker(ctx, 1372, y + 64, 146);
      ctx.font = 'italic 900 92px sans-serif';
      ctx.fillStyle = row ? '#f5fcf3' : '#60ecd3';
      ctx.fillText(row ? club : venue, 768, y + 98, 1024);
    }
    ctx.fillStyle = row === 1 ? '#ffba40' : '#49d6ba';
    ctx.fillRect(0, y + 117, 1536, 5);
  }
  ctx.fillStyle = '#263846';
  ctx.fillRect(0, 384, 1536, 128);
  for (let x = 0; x < 1536; x += 48) {
    for (let y = 389; y < 510; y += 40) {
      ctx.fillStyle = '#879ba2';
      ctx.fillRect(x + 1, y, 44, 36);
      ctx.fillStyle = '#fffbea';
      ctx.fillRect(x + 6, y + 3, 34, 26);
    }
  }
  return print(ctx);
}

function videoBoard() {
  const ctx = canvas(1024, 576);
  const water = ctx.createLinearGradient(0, 0, 900, 576);
  water.addColorStop(0, '#128985');
  water.addColorStop(.56, '#06334a');
  water.addColorStop(1, '#06172b');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, 1024, 576);
  for (let i = 0; i < 22; i++) {
    ctx.strokeStyle = i % 7 === 0 ? '#ffcf5266' : '#29ddcf47';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, i * 34);
    ctx.bezierCurveTo(560, i * 37, 755, i * 32 - 405, 1100, i * 31 - 320);
    ctx.stroke();
  }
  breaker(ctx, 242, 291, 438);
  varsity(ctx, 'HARBOR', 724, 185, 461, 112);
  varsity(ctx, 'TIDE', 716, 358, 455, 158);
  ctx.fillStyle = '#071d31';
  ctx.fillRect(0, 501, 1024, 75);
  ctx.textAlign = 'center';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillStyle = '#71eed7';
  ctx.fillText('B R E A K W A T E R    F I E L D', 512, 554);
  return print(ctx);
}

type Bowl = {
  center: number; halfLength: number; halfWidth: number;
  club: string; venue: string; screen: THREE.Texture; cutaway: typeof clearSightline;
};

// Moving the corners out along their normals fans the rows out round the bends
// without stretching either straightaway or leaving seams between sections.
function section(index: number, side: number, bowl?: Bowl) {
  const { center = 50, halfLength: x = 55, halfWidth: z = 22 } = bowl ?? {};
  function edge(i: number, depth: number) {
    const r = 17 + depth;
    if (i <= 8) return [-x + i * x / 4, -z - r];
    if (i >= 12 && i <= 16) return [x + r, -z + z / 2 * (i - 12)];
    const angle = (i < 12 ? i - 12 : i - 16) * Math.PI / 8;
    return [x + r * Math.cos(angle), (i < 12 ? -z : z) + r * Math.sin(angle)];
  }
  function at(t: number, depth: number, y: number): Point {
    const a = edge(index, depth), b = edge(index + 1, depth);
    return [center + side * (a[0] + (b[0] - a[0]) * t), y, side * (a[1] + (b[1] - a[1]) * t)];
  }
  return at;
}

export function grandstands(scene: THREE.Scene, low: boolean, bowl?: Bowl) {
  const structures = new Panels(), crowd = new Panels(), strips = new Panels(), screens = new Panels();
  const iron = new Fixtures(), flags: Point[] = [];
  const random = randomStream(28988);
  for (const side of [-1, 1]) for (let i = 0; i < 20; i++) {
    const at = section(i, side, bowl);
    const portal = i === 9 || i === 18;
    const screen = i === 13 || i === 14;
    const light = .76 + side * (i < 8 ? .19 : -.09);
    function face(depth: number, bottom: number, top: number, ink: number, shade = 1, a = 0, b = 1) {
      structures.quad(at(a, depth, bottom), at(b, depth, bottom), at(b, depth, top), at(a, depth, top),
        ink, shade, undefined, light);
    }
    function stripe(row: number, depth: number, y: number, h: number, a = 0, b = 1) {
      strips.quad(at(a, depth, y), at(b, depth, y), at(b, depth, y + h), at(a, depth, y + h),
        0xffffff, .92, [0, 1 - (row + .98) / 4, 1, 1 - (row + .02) / 4]);
    }
    function slab(d: number, back: number, y: number, ink: number, shade = .9) {
      structures.quad(at(0, d, y), at(1, d, y), at(1, back, y), at(0, back, y), ink, shade, undefined, light);
    }
    if (portal) {
      face(6.64, 0, 5.25, 0x08131d);
      for (const t of [0, 1]) {
        structures.quad(at(t, 0, 0), at(t, 6.64, 0), at(t, 6.64, 5.25), at(t, 0, 5.25), 0x394953, .41);
        iron.rod(0x0e4955, at(t, 0, 0), at(t, 0, 4.7), .19);
      }
      face(0, 4.15, 5.25, 0x0d3644);
      stripe(1, -.04, 4.28, .88);
      slab(0, 6.64, 5.25, 0x384552);
    } else {
      face(0, -.2, 1.94, 0x093443, .37);
      face(0, 1.94, 2.11, 0x5ca8a3);
      slab(0, .62, 2.1, 0x4c6671);
      if (!bowl && i % 3 !== 1) stripe(i % 3 === 2 ? 0 : 2, -.02, .35, 1.14, .06, .94);
      else for (let k = 0; k < 8; k++) face(-.02, .1, 1.83, 0x0e4353, .64, k / 8, (k + .98) / 8);
      iron.rod(0xb2c1c4, at(0, .19, 2.66), at(1, .19, 2.66), .039);
      for (const t of [0, .25, .5, .75]) iron.rod(0x9dabae, at(t, .19, 2.1), at(t, .19, 2.66), .027);
    }

    function seats(upper: boolean) {
      const start = upper ? 17.6 : .62, base = upper ? 17.85 : 2.1;
      const rows = upper ? 21 : 23, rise = upper ? .54 : .45;
      const first = portal && !upper ? 7 : 0;
      const visitor = side === 1 && i >= 6 && i <= 10;
      for (let j = first; j < rows; j++) {
        const d = start + j * .86, y = base + j * rise;
        slab(d, d + .86, y, 0x6d8190);
        face(d + .86, y, y + rise, 0x738493, .42);
        const a = at(0, d, y), b = at(1, d, y);
        const width = Math.hypot(a[0] - b[0], a[2] - b[2]);
        const aisle = .65 / width;
        const n = Math.round((width - 1.3) / .56);
        const u = Math.floor(random() * (64 - n));
        const row = visitor && random() < .8 ? 6 + Math.floor(random() * 2) : Math.floor(random() * 6);
        const cover = upper ? (i < 8 && j > 9 ? .6 : 1) : (j > 18 ? .54 : 1);
        // Inclined cutouts at each tread retain parallax, silhouettes and gaps over real seats.
        const top = d + (bowl && side < 0 && i < 8 ? -.29 : .65);
        crowd.quad(at(aisle, d + .38, y), at(1 - aisle, d + .38, y),
          at(1 - aisle, top, y + 2.16), at(aisle, top, y + 2.16), 0xffffff, .5,
          [u / 64, 1 - (row + .95) / 16, (u + n) / 64, 1 - (row + .025) / 16], light * cover);
      }
      const rail = (j: number, h: number) => at(0, start + j * .86, base + j * rise + h);
      iron.rod(0xabbac0, rail(first, .87), rail(rows, .87), .04);
      for (let j = first; j <= rows; j += low ? 6 : 3) iron.rod(0x96acb6, rail(j, 0), rail(j, .87), .03);
    }
    seats(false);
    if (i === 1 || i === 5 || i === 12 || i === 16) {
      const tip = at(.71, 6.25, 8.15);
      iron.rod(0xc7c7b9, at(.71, 6.25, 5.71), tip, .033);
      flags.push(tip);
    }

    face(20.4, 12.45, 13.28, 0x283a45, .42);
    slab(20.4, 21, 13.28, 0x849399);
    face(21, 13.28, 16.5, 0x142331);
    for (let pane = 0; pane < 7; pane++) {
      const a = (pane + .04) / 7, b = (pane + .96) / 7;
      face(20.94, 13.48, 16.25, pane % 3 ? 0x508294 : 0x416e84, .23, a, b);
      face(20.9, 14.19, 14.31, 0x76949c, .5, a, b);
      if (pane % 2) face(20.92, 15.72, 15.8, 0xd8cdb3, 1, a + .02, b - .02);
    }
    slab(17.25, 21, 16.23, 0x293744, .6);
    face(17.25, 16.23, 17.85, 0xa7b6be, .58);
    stripe(i % 3, 17.21, 16.43, 1.19);
    slab(17.25, 17.6, 17.85, 0xc4cbd0);
    if (screen) {
      face(18, 17.85, 31.19, 0x102331);
      face(17.98, 30.97, 31.17, 0x34cbbc);
      if (i === 13) screens.quad(at(.04, 17.96, 18.24), at(1.96, 17.96, 18.24),
        at(1.96, 17.96, 30.55), at(.04, 17.96, 30.55), 0xffffff, 1, [0, 0, 1, 1]);
      continue;
    }
    seats(true);
    face(35.66, 29.19, 30.85, 0x345467, .41);
    face(35.66, 30.85, 31.02, 0xd8dddc);
    if (i < 8) {
      // A shallow scalloped canopy with paired cantilever spars and a deep front beam.
      const sail = (t: number, d: number) => at(t, d, 36.5 - .16 * (d - 20) + Math.sin(t * Math.PI) * 1.8);
      for (let j = 0; j < 6; j++) {
        structures.quad(sail(j / 6, 19), sail((j + 1) / 6, 19), sail((j + 1) / 6, 37), sail(j / 6, 37),
          j < 3 ? 0xc3d1ce : 0xb1c1c6, .97);
      }
      iron.rod(0x83929d, at(0, 36, 29), sail(0, 36), .21);
      iron.rod(0x4d6375, at(0, 36, 31), sail(0, 19), .13);
      iron.rod(0x637786, sail(0, 37), sail(0, 19), .16);
      face(19, 35.67, 36.69, 0x20475b);
      stripe(3, 18.95, 35.86, .72, .17, .83);
    } else if (i === 10 || i === 17) {
      for (const t of [.38, .62]) {
        iron.rod(0x9eabb1, at(t, 36, 30), at(t, 36, 40.55), .18);
        iron.rod(0x73879a, at(t, 36, 31), at(1 - t, 36, 38.53), .09);
      }
      face(35.47, 38.13, 40.8, 0x263843, 1, .16, .84);
      stripe(3, 35.4, 38.38, 2.17, .17, .83);
    } else {
      const tip = at(.5, 36, 35 + (i % 2));
      iron.rod(0xc9cfd4, at(.5, 36, 30), tip, .073);
      flags.push(tip);
    }
  }
  const cutaway = bowl?.cutaway ?? clearSightline;
  cutaway(structures.add(scene, null, 0, true).material);
  const fans = crowd.add(scene, spectators(low), .35, !!bowl).material;
  cutaway(fans);
  cutaway(strips.add(scene, ribbons(bowl?.club, bowl?.venue)).material);
  cutaway(screens.add(scene, bowl?.screen ?? videoBoard()).material);
  cutaway(iron.add(scene, low, false));
  return { flags, react: animateCrowd(fans) };
}
