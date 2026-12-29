import * as THREE from 'three';
import { daylight } from '../football/stadium';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';
import { spectators } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { animateCrowd } from '../sideline/crowd';
import { boundary, diamond, fence, type Ground } from './diamond';
import type { Frame } from './match';
import { waterfront } from './waterfront';

const teal = 0x0c4852, steel = 0xb3c1ba, gold = 0xffbe37;
export const firstRoof = 1, thirdRoof = 2;

function lettering() {
  const ctx = canvas(1024, 1024);
  const signs = ['BEACON  PARK', 'HARBOR', 'THE  CAPTAINS', 'MESA  TORCHES', 'PIER  27', '290', '330', '348'];
  ctx.textAlign = 'center';
  for (const [i, title] of signs.entries()) {
    const y = i * 128;
    ctx.fillStyle = ['#112b39', '#075268', '#0b2f43', '#922c23', '#edb346'][i] ?? '#0f4851';
    ctx.fillRect(0, y, 1024, 128);
    ctx.fillStyle = i === 4 ? '#231e24' : i > 4 ? '#ffe184' : '#fff6d7';
    ctx.font = i === 0 ? 'bold 89px Georgia, serif' : 'italic 900 96px sans-serif';
    ctx.fillText(title, 512, y + 98, 720);
    if (i === 1 || i === 2) {
      breaker(ctx, 100, y + 64, 144);
      breaker(ctx, 924, y + 64, 144);
    } else if (i <= 4) {
      for (const x of [88, 936]) {
        ctx.save();
        ctx.translate(x, y + 64);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-19, -19, 38, 38);
        ctx.restore();
      }
    }
    if (i < 5) {
      ctx.fillStyle = i === 4 ? '#653e2e' : '#f5b863';
      ctx.fillRect(0, y + 5, 1024, 4);
      ctx.fillRect(0, y + 119, 1024, 4);
    }
  }
  return print(ctx, 8);
}

// Offset each corner along the bisector so that all the terraces meet, including
// the tighter fan of seating behind the catcher.
function section(i: number) {
  const points = boundary.length;
  const at = (index: number) => boundary[(index + points) % points];
  function offset(index: number): Ground {
    const [x, z] = at(index), [ax, az] = at(index - 1), [bx, bz] = at(index + 1);
    const a = new THREE.Vector2(z - az, ax - x).normalize(), b = new THREE.Vector2(bz - z, x - bx).normalize();
    const divisor = 1 + a.dot(b);
    return a.add(b).multiplyScalar(1 / divisor).toArray();
  }
  const [x, z] = at(i), [u, v] = at(i + 1), [dx, dz] = offset(i), [du, dv] = offset(i + 1);
  return (t: number, d: number, y: number): Point =>
    [x + dx * d + (u - x + (du - dx) * d) * t, y, z + dz * d + (v - z + (dv - dz) * d) * t];
}

function grandstand(scene: THREE.Scene, low: boolean, fixtures: Fixtures) {
  const structure = new Panels(), fans = new Panels(), signs = new Panels();
  const first = new Panels(), third = new Panels();
  const random = randomStream(277);
  for (let i = 0; i < boundary.length; i++) {
    const at = section(i), [x, , z] = at(.5, 0, 0);
    const outfield = i < fence.length - 1, behind = x < -12 && Math.abs(z) < 1;
    const dugout = !outfield && x > 8 && x < 17;
    const visitor = z < -13 && !outfield;
    const height = outfield ? 3.15 : dugout ? 2.76 : 1.64;
    const light = .83 + .15 * Math.sin(i + .7);
    function face(d: number, y: number, h: number, color: number, shade = .8, a = 0, b = 1) {
      structure.quad(at(a, d, y), at(b, d, y), at(b, d, y + h), at(a, d, y + h), color, shade);
    }
    function slab(d: number, back: number, y: number, color: number) {
      structure.quad(at(0, d, y), at(1, d, y), at(1, back, y), at(0, back, y), color, .82);
    }
    function label(row: number, d: number, y: number, h: number, margin = .07) {
      signs.quad(at(margin, d, y), at(1 - margin, d, y), at(1 - margin, d, y + h), at(margin, d, y + h),
        0xffffff, .89, [0, 1 - (row + .98) / 8, 1, 1 - (row + .02) / 8]);
    }
    if (dugout) {
      const color = visitor ? 0x932a26 : teal;
      face(0, 0, height, 0x091828, .33);
      face(-.04, .45, .12, 0x976646);
      face(-.04, .81, .23, 0x754933);
      slab(-2, 0, height, 0x133748);
      face(-2, 2.18, .58, color);
      label(visitor ? 3 : 1, -2.02, 2.27, .4, .32);
      fixtures.rod(color, at(0, -2, 1.17), at(1, -2, 1.17), .095);
      for (let j = 0; j <= 8; j++) {
        const a = j / 8;
        fixtures.rod(steel, at(a, -2, 0), at(a, -2, j % 4 ? 1.12 : 2.24), .044);
        if (j % 4 === 0) continue;
        const shirt = visitor ? 0xf7efe8 : 0x0e6b79, skin = j % 2 ? 0xa96843 : 0x67402d;
        fixtures.rod(shirt, at(a, -.77, .7), at(a, -.83, 1.38), .197);
        fixtures.oval(skin, at(a, -.85, 1.5), .11, .16, .11);
        fixtures.oval(color, at(a, -.89, 1.59), .14, .075, .14);
        for (const s of [-1, 1]) {
          const shoulder = at(a + s * .011, -.85, 1.29), hand = at(a + s * .012, -1.15, .86);
          fixtures.rod(skin, shoulder, hand, .072);
          const knee = at(a + s * .008, -1.16, .55);
          fixtures.rod(0xd8e2d9, at(a + s * .007, -.77, .75), knee, .104);
          fixtures.rod(color, knee, at(a + s * .008, -1.2, .06), .074);
        }
      }
    } else {
      face(0, -.1, height, 0x072532, .38);
      const n = outfield ? 6 : 9;
      for (let j = 0; j < n; j++) face(-.012, .03, height - .1, i % 3 ? 0x105058 : 0x10454f,
        .47, (j + .014) / n, (j + .986) / n);
      if (outfield) {
        if ([0, 4, 10, 15, 19].includes(i)) label(i === 10 ? 7 : i === 0 || i === 19 ? 5 : 6, -.04, .57, 1.22, .27);
        else if (i % 2) label(i % 5, -.05, .62, 1.45);
      } else if (!behind && (Math.abs(z) > 12 || x < -12)) label(i % 2 ? 4 : visitor ? 3 : 1, -.05, .35, .88);
      face(-.05, height - .09, .13, outfield ? gold : 0x1c7980);
    }
    slab(0, 1.12, height, 0x6f807d);
    fixtures.rod(steel, at(0, .27, height + .68), at(1, .27, height + .68), .041);
    for (const t of [0, .25, .5, .75]) fixtures.rod(steel, at(t, .27, height), at(t, .27, height + .68), .027);
    if (behind) {
      face(.2, height, 1.6, 0x0c3540);
      label(0, .15, height + .77, .8, .01);
    }
    if (x > 104) {
      face(.85, height, 1.55, 0x113231, .48);
      continue;
    }
    const rows = outfield ? 7 : 12;
    function tier(start: number, base: number, count: number) {
      for (let row = 0; row < count; row++) {
        const d = start + .86 * row, y = base + .47 * row;
        slab(d, d + .86, y, 0x738084);
        face(d + .86, y, .47, 0x6d7880, .45);
        const a = at(0, d, y), b = at(1, d, y);
        const w = Math.hypot(a[0] - b[0], a[2] - b[2]), aisle = .48 / w;
        const n = Math.min(62, Math.round((w - .95) / .56)), u = Math.floor((64 - n) * random());
        const r = visitor && random() < .82 ? 6 + Math.floor(random() * 2) : Math.floor(random() * 6);
        const shadow = row > count - 4 && !outfield ? .62 : 1;
        fans.quad(at(aisle, d + .24, y), at(1 - aisle, d + .24, y), at(1 - aisle, d + .49, y + 2.14),
          at(aisle, d + .49, y + 2.14), 0xffffff, .46, [u / 64, 1 - (r + .95) / 16, (u + n) / 64, 1 - (r + .02) / 16],
          light * shadow);
      }
      fixtures.rod(steel, at(0, start, base + .8), at(0, start + .86 * count, base + .47 * count + .8), .037);
      for (let j = 0; j < count; j += 3) {
        const d = start + j * .86, y = base + j * .47;
        fixtures.rod(steel, at(0, d, y), at(0, d, y + .87), .031);
      }
    }
    tier(1, height, rows);
    const back = 1 + rows * .86, y = height + .47 * rows;
    face(back, y, 1.5, 0x663d30, .56);
    face(back, y + 1.47, .15, 0xdac4a4);
    if (outfield) continue;
    face(back + .07, y + 1.6, 2.1, 0x152735);
    for (let j = 0; j < 6; j++) {
      const a = j / 6, b = (j + .94) / 6;
      face(back, y + 1.64, 1.76, j % 2 ? 0x487582 : 0x6c8f95, .28, a, b);
      face(back - .02, y + 2.79, .06, 0x99a698, .85, a, b);
    }
    slab(8.8, back + 1, y + 3.49, 0x282f39);
    face(8.8, y + 3.49, 1.03, teal);
    label(i % 5, 8.74, y + 3.54, .9);
    tier(8.8, y + 4.52, 7);
    face(14.8, y + 7.8, 2.5, 0x8e4d3a);
    const roof = y + 12, cover = z > 0 ? first : third;
    cover.quad(at(0, 4.2, roof), at(1, 4.2, roof), at(1, 15, roof), at(0, 15, roof), 0x1e4f51);
    cover.quad(at(0, 4.2, roof - .43), at(1, 4.2, roof - .43), at(1, 4.2, roof), at(0, 4.2, roof), 0x197070);
    cover.quad(at(0, 14.8, y + 9.1), at(0, 4.2, roof - .38), at(0, 4.2, roof),
      at(0, 14.8, y + 9.48), steel);
    fixtures.rod(teal, at(0, 14.8, y + 8), at(0, 14.8, roof), .19);
  }
  first.add(scene, null, 0, true).layers.set(firstRoof);
  third.add(scene, null, 0, true).layers.set(thirdRoof);
  structure.add(scene, null, 0, true);
  signs.add(scene, lettering());
  return animateCrowd(fans.add(scene, spectators(low), .36, true).material);
}

function outfieldBoard(scene: THREE.Scene, fixtures: Fixtures) {
  const ctx = canvas(1024, 512), map = print(ctx);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(25, 12.5),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  board.rotation.y = -Math.PI / 2;
  board.position.set(109, 11.7, 0);
  scene.add(board);
  fixtures.box(0x10383b, [109.65, 11.7, 0], 1.21, 13.7, 26.1);
  fixtures.box(gold, [109, 18.26, 0], .18, .23, 26.2);
  for (const z of [-10, 10]) fixtures.box(teal, [109.6, 3, z], 1.3, 6, 1.25);
  let last = '';
  return (s: Frame) => {
    const tag = [s.homeScore, s.awayScore, s.inning, s.batting, s.outs, s.balls, s.strikes, s.bases].join(':');
    if (last === tag) return;
    last = tag;
    ctx.fillStyle = '#09242f';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffca65';
    ctx.font = 'bold 68px Georgia, serif';
    ctx.fillText('B E A C O N   P A R K', 512, 80);
    breaker(ctx, 77, 51, 126);
    breaker(ctx, 947, 51, 126);
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i ? '#9e392d' : '#076978';
      ctx.fillRect(20, 115 + i * 131, 676, 120);
      ctx.font = 'italic 900 78px sans-serif';
      ctx.fillStyle = '#f3f8de';
      ctx.fillText(i ? 'TORCHES' : 'CAPTAINS', 288, 202 + i * 131);
      ctx.fillText(String(i ? s.awayScore : s.homeScore), 618, 202 + i * 131);
    }
    ctx.fillStyle = '#ffd363';
    ctx.fillText(`${s.batting ? '▲' : '▼'} ${s.inning}`, 863, 186);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(944 - 82 * i, i === 1 ? 252 : 316);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = s.bases & (1 << i) ? '#ffd363' : '#48616b';
      ctx.fillRect(-29, -29, 58, 58);
      ctx.restore();
    }
    ctx.font = 'bold 56px monospace';
    ctx.fillStyle = '#f6e5b4';
    ctx.fillText(`BALL ${s.balls}   STRIKE ${s.strikes}   OUT ${s.outs}`, 512, 464);
    map.needsUpdate = true;
  };
}

export function beaconPark(scene: THREE.Scene, low: boolean) {
  const clock = { value: 0 }, fixtures = new Fixtures();
  daylight(scene, low, clock, 37);
  diamond(scene, low);
  const crowd = grandstand(scene, low, fixtures), board = outfieldBoard(scene, fixtures);
  waterfront(scene, fixtures, clock);
  fixtures.add(scene, low, false);
  return (seconds: number, live: Frame, pressure: number) => {
    clock.value = seconds;
    board(live);
    crowd(seconds, live, pressure);
  };
}
