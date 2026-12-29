import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';
import { spectators } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point, Uniforms } from '../football/stadium-geometry';
import { animateCrowd } from '../sideline/crowd';
import { court } from './court';
import { goals } from './goals';
import type { Frame } from './match';

const steel = 0x889aba, navy = 0x0e1933, white = 0xffffff;

function lighting(scene: THREE.Scene, low: boolean) {
  const key = new THREE.DirectionalLight(0xfff8f1, 2.28);
  key.position.set(13, 24, 8);
  key.target.position.x = 20;
  key.castShadow = !low;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -26, right: 26, bottom: -24, top: 24, near: 1, far: 52 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00015;
  key.shadow.normalBias = .012;
  key.shadow.radius = 2.6;
  key.shadow.intensity = .73;
  const rim = new THREE.DirectionalLight(0xbddaff, 1.16);
  rim.position.set(32, 15, -10);
  rim.target = key.target;
  scene.add(key, key.target, rim, new THREE.HemisphereLight(0xebf5ff, 0xb7c7dc, 1.48));
  scene.background = new THREE.Color(0x0c1834);
  scene.fog = new THREE.Fog(0x102040, 36, 91);
}

function graphics() {
  const ctx = canvas(1024, 512);
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 81px sans-serif';
  ['HARBOR  ATHLETIC', 'TEAM  HANDBALL', 'MESA  UNITED', 'P I E R  /  0 7'].forEach((name, i) => {
    ctx.setTransform(1, 0, 0, 1, 0, i * 128);
    ctx.fillStyle = ['#075260', '#193e92', '#b41f3d', '#131e43'][i];
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#f7ffff13';
    for (let x = -24; x < 1130; x += 74)
      ctx.fill(new Path2D(`M${x} 0h30l-89 128h-30z`));
    ctx.fillStyle = ['#6cffee', '#ffffff', '#fffce9', '#ffcf59'][i];
    ctx.fillText(name, 512, 93, 745);
    if (i === 0) for (const x of [84, 940]) breaker(ctx, x, 64, 128);
    else {
      for (const x of [0, 863]) for (let k = 0; k < 3; k++)
        ctx.fill(new Path2D(`M${x + 60 + k * 31} 26h18l-55 76h-18z`));
    }
    ctx.fillStyle = '#11173d45';
    for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 1024, 1);
  });
  return print(ctx, 4);
}

function scoreboard(scene: THREE.Scene, screens: Panels) {
  const ctx = canvas(1024, 136), map = print(ctx, 4);
  cutaway(screens.add(scene, map).material);
  const wash = ctx.createLinearGradient(0, 0, 1024, 0);
  wash.addColorStop(0, '#009997');
  wash.addColorStop(.31, '#035063');
  wash.addColorStop(.31, '#081127');
  wash.addColorStop(.69, '#081127');
  wash.addColorStop(.69, '#831732');
  wash.addColorStop(1, '#d51b3b');
  ctx.textAlign = 'center';
  let last = '';
  return (s: Frame) => {
    const secs = Math.ceil(s.clock / s.hz);
    const time = `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, '0')}`;
    const key = `${s.homeScore} ${time} ${s.awayScore}`;
    if (key === last) return;
    last = key;
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1024, 136);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 58px sans-serif';
    ctx.fillText('HARBOR', 160, 90);
    ctx.fillText('MESA', 865, 90);
    ctx.font = '900 88px monospace';
    ctx.fillText(String(s.homeScore), 376, 98, 100);
    ctx.fillText(String(s.awayScore), 648, 98, 100);
    ctx.font = '900 61px monospace';
    ctx.fillStyle = '#ffe164';
    ctx.fillText(time, 512, 88, 158);
    map.needsUpdate = true;
  };
}

function benches(scene: THREE.Scene, low: boolean, screens: Panels) {
  const kit = new Uniforms(low), gear = new Fixtures(), rnd = randomStream(813);
  for (const s of [-1, 1]) {
    const x = 20 + 9.26 * s, z = -12.28, jersey = s < 0 ? 0x04647a : 0xf7f7f0;
    const stripe = s < 0 ? 0x19d9c7 : 0xe33727, shorts = s < 0 ? navy : stripe;
    gear.box(steel, [x, .32, z], 7.5, .1, .26);
    for (let i = -4; i <= 4; i++) {
      const seat = x + i * .79;
      gear.box(0x263d68, [seat, .42, z], .66, .098, .48);
      gear.box(0x314e8b, [seat, .76, z - .22], .64, .7, .079);
      gear.box(stripe, [seat, 1.09, z - .22], .625, .065, .087);
      gear.box(steel, [seat, .17, z], .079, .34, .38);
      if (i === -1 || i === 3) continue;
      const skin = [0xc88957, 0x7a4028, 0xe6ae7d, 0x593125][Math.floor(rnd() * 4)];
      const lean = rnd() * .17, head: Point = [seat - .065 * s, 1.32 - .44 * lean, z + .12 + lean];
      const shirt = i === 4 ? stripe : jersey;
      kit.fit(shirt, [seat, .51, z], [seat, 1.15 - .39 * lean, head[2]], 0,
        [[0, .183, .139], [.56, .198, .161], [.84, .219, .14], [1, .088, .07]]);
      gear.rod(skin, [seat, 1.07, head[2]], head, .072);
      gear.oval(skin, head, .105, .139, .123);
      gear.oval(0x30201c, [head[0], head[1] + .089, head[2] - .016], .115, .048 + rnd() * .064, .126);
      for (const d of [-1, 1]) {
        const knee: Point = [seat + d * .178, .49, z + .39];
        const elbow: Point = [seat + d * .269, .75, z + .14 + lean];
        gear.rod(shirt, [seat + .143 * d, 1.03, head[2]], elbow, .092);
        gear.rod(skin, elbow, [seat + d * .141, .61, knee[2]], .066);
        gear.rod(shorts, [seat + d * .125, .52, z], knee, .116);
        gear.rod(skin, knee, [knee[0], .082, knee[2] + .066], .074);
        gear.oval(white, [knee[0], .067, knee[2] + .11], .079, .069, .147);
      }
    }
    gear.box(0x147778, [x + 4.24 * s, .27, z], .72, .54, .5);
    gear.box(white, [x + 4.24 * s, .56, z], .76, .056, .54);
    for (let n = -2; n <= 2; n++) {
      const a = x + 4.24 * s + n * .126;
      gear.rod(0xf58b24, [a, .58, z], [a, .831, z], .05);
      gear.oval(white, [a, .842, z], .042, .035, .042);
    }
  }
  gear.box(navy, [20, .52, -12.2], 8.96, 1.04, .85);
  gear.box(steel, [20, 1.03, -12.2], 9.04, .078, .88);
  for (const x of [17.4, 19.1, 20.9, 22.6]) gear.box(navy, [x, 1.19, -12.28], .53, .31, .058);
  screens.quad([15.55, .055, -11.76], [24.45, .055, -11.76], [24.45, .98, -11.76],
    [15.55, .98, -11.76], white, .93, [0, 0, 1, 1]);
  gear.add(scene, low, true);
  kit.add(scene, null, low);
}

// Let the boom travel through the near seats, keeping the far walls and floor in shot.
function cutaway(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 worldSeat = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      if ((cameraPosition.z > 12. && worldSeat.z > 12.3) ||
          (cameraPosition.x < -1. && worldSeat.x < -3.))
        gl_Position.z = -2. * abs(gl_Position.w);
    `);
  };
}

// Front rail and aisle extrusion for half the seating bowl, relative to centre court.
const sections = [
  [-19, -13.5, -.27, -1], [-12, -13.5, -.14, -1], [-4, -13.5, 0, -1],
  [4, -13.5, 0, -1], [12, -13.5, .14, -1], [19, -13.5, .27, -1],
  [22, -12.5, .74, -.77], [24.6, -8, 1, -.31], [24.6, -3, 1, -.12],
  [24.6, 3, 1, .12], [24.6, 8, 1, .31], [22, 12.5, .74, .77], [19, 13.5, .27, 1],
];

function stands(scene: THREE.Scene, low: boolean, screens: Panels) {
  const deck = new Panels(), ads = new Panels(), crowd = new Panels(), rail = new Fixtures();
  const random = randomStream(555), { lerp } = THREE.MathUtils;
  for (const sign of [-1, 1]) for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i], b = sections[i + 1];
    const visitor = sign > 0 && i >= 5 && i < 9, entry = i === 6 || i === 10;
    function at(u: number, d: number, y: number): Point {
      return [20 + sign * lerp(a[0] + a[2] * d, b[0] + b[2] * d, u), y,
        sign * lerp(a[1] + a[3] * d, b[1] + b[3] * d, u)];
    }
    function wall(d: number, y: number, h: number, ink: number, l = 0, r = 1) {
      deck.quad(at(l, d, y), at(r, d, y), at(r, d, y + h), at(l, d, y + h), ink, .52);
    }
    function board(d: number, y: number, h: number, row: number) {
      const display = row === -1 ? screens : ads;
      display.quad(at(.01, d, y), at(.99, d, y), at(.99, d, y + h), at(.01, d, y + h), white, .94,
        row === -1 ? [0, 0, 1, 1] : [0, 1 - (row + .987) / 4, 1, 1 - (row + .013) / 4]);
    }
    function tier(depth: number, base: number, rise: number, rows: number, first = 0) {
      for (let j = first; j < rows; j++) {
        const d = depth + .82 * j, y = base + rise * j;
        deck.quad(at(0, d, y), at(1, d, y), at(1, d + .82, y), at(0, d + .82, y), 0x496185);
        wall(d + .82, y, rise, 0x223159);
        wall(d + .812, y + .06, .038, 0xffcb71, .006, .058);
        const begin = at(0, d, y), end = at(1, d, y);
        const width = Math.hypot(end[0] - begin[0], end[2] - begin[2]);
        const start = Math.floor(random() * 28), gap = .47 / width;
        const count = Math.round((width - .94) / .54);
        const r = visitor ? 6 + Math.floor(2 * random()) : Math.floor(6 * random());
        const light = (base < 5 ? .89 : .54) - .032 * j;
        crowd.quad(at(gap, d + .25, y), at(1 - gap, d + .25, y), at(1 - gap, d + .43, y + 2.15),
          at(gap, d + .43, y + 2.15), white, .52, [start / 64, 1 - (r + .97) / 16,
            (start + count) / 64, 1 - (r + .014) / 16], light);
      }
      const edge = (j: number, h: number) => at(0, depth + .82 * j, base + rise * j + h);
      rail.rod(steel, edge(first, .8), edge(rows, .8), .032);
      for (let j = first; j < rows; j += 2) rail.rod(steel, edge(j, 0), edge(j, .8), .024);
    }
    if (entry) {
      wall(4.1, 0, 3.24, 0x070d1d);
      for (const u of [0, 1]) deck.quad(at(u, 0, 0), at(u, 4.1, 0), at(u, 4.1, 3.24), at(u, 0, 3.24), 0x173366);
      wall(.01, 2.49, .78, navy);
      wall(-.01, 2.65, .33, 0x1adfc0, .38, .62);
    } else {
      wall(0, -.1, 1.07, navy);
      wall(-.02, .89, .065, 0x38cde0);
      board(-.03, .07, .77, i === 8 ? 3 : visitor ? 2 : i % 2);
    }
    tier(0, .97, .46, 10, entry ? 5 : 0);
    wall(8.2, 5.57, 1.57, navy);
    deck.quad(at(0, 7.57, 6.32), at(1, 7.57, 6.32), at(1, 8.2, 6.32), at(0, 8.2, 6.32), 0x23355a);
    wall(7.57, 6.32, 1.3, navy);
    wall(7.55, 6.32, .058, visitor ? 0xff3353 : 0x28e8dc);
    board(7.54, 6.48, 1.02, i === 8 ? -1 : visitor ? 2 : i % 3 === 0 ? 3 : i % 2);
    const rows = low ? 6 : 10;
    tier(7.57, 7.62, .55, rows);
    wall(7.57 + rows * .82, 7.62 + rows * .55, 8, navy);
    for (const u of [.2, .5, .8]) wall(7.54 + rows * .82, 10 + rows * .55, .28, 0xe6f5ff, u - .084, u + .084);
  }
  const fans = crowd.add(scene, spectators(low), .33).material;
  for (const m of [fans, rail.add(scene, low, false), deck.add(scene, null, 0, true).material,
    ads.add(scene, graphics()).material]) cutaway(m);
  return animateCrowd(fans);
}

export function arena(scene: THREE.Scene, low: boolean, reduced: boolean) {
  lighting(scene, low);
  court(scene, low);
  const screens = new Panels();
  benches(scene, low, screens);
  const react = stands(scene, low, screens), score = scoreboard(scene, screens);
  const net = goals(scene, low, reduced);
  return {
    react,
    update(s: Frame) {
      score(s);
      net(s);
    },
  };
}
