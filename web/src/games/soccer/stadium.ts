import * as THREE from 'three';
import { daylight, occlusion, type Shade } from '../football/stadium';
import { breaker, canvas, print } from '../football/stadium-art';
import { grandstands } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { matchBall } from './ball';
import { center, cutaway, goals, pitch } from './pitch';
import { touchline } from './touchline';

function comet(ctx: CanvasRenderingContext2D, x: number, y: number, width: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 128, width / 128);
  ctx.translate(-64, -64);
  const star = new Path2D('M4 89L67 51L76 21L88 47L122 38L98 65L112 91L80 79L52 105L61 76ZM9 104L55 78L49 90Z');
  ctx.strokeStyle = '#a91d25';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke(star);
  ctx.fillStyle = '#fffaf3';
  ctx.fill(star);
  ctx.fillStyle = '#ffb92c';
  ctx.fill(new Path2D('M36 77L74 55L78 40L85 55L103 50L90 64L97 77L80 71L65 84L70 66Z'));
  ctx.restore();
}

function screen() {
  const ctx = canvas(1024, 576);
  const sky = ctx.createLinearGradient(0, 0, 1024, 540);
  sky.addColorStop(0, '#0b9e98');
  sky.addColorStop(.58, '#082338');
  sky.addColorStop(.58, '#8a1727');
  sky.addColorStop(1, '#ef4629');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 576);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 3 ? '#ffffff0d' : '#ffffff20';
    ctx.fillRect(i * 44, 0, 3, 576);
  }
  breaker(ctx, 263, 210, 425);
  comet(ctx, 786, 210, 376);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fffefa';
  ctx.font = 'italic 900 55px sans-serif';
  ctx.fillText('HARBOR ATHLETIC', 239, 432, 406);
  ctx.fillText('MESA UNITED', 777, 432, 402);
  ctx.fillStyle = '#082339';
  ctx.fillRect(0, 477, 1024, 99);
  ctx.fillStyle = '#71efd6';
  ctx.font = '900 48px sans-serif';
  ctx.fillText('S I D E L I N E    S O C C E R', 512, 545);
  return print(ctx);
}

function signage() {
  const ctx = canvas(1536, 768);
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 102px sans-serif';
  const words = ['HARBOR ATHLETIC', 'SIDELINE   SOCCER', 'MESA UNITED', 'B R E A K W A T E R'];
  for (let i = 0; i < 6; i++) {
    ctx.setTransform(1, 0, 0, 1, 0, i * 128);
    const away = i === 2 || i === 5, crest = away ? comet : breaker;
    ctx.fillStyle = ['#042336', '#50ebca', '#bc2026', '#123660', '#066273', '#e52e23'][i];
    ctx.fillRect(0, 0, 1536, 128);
    ctx.fillStyle = i === 1 ? '#07173523' : '#ffffff21';
    for (let x = 0; x < 1536; x += 80) {
      if (i < 4 && x > 224 && x < 1380) continue;
      ctx.fill(new Path2D(`M${x} 0h38l-72 128h-38z`));
    }
    if (i < 4) {
      ctx.fillStyle = ['#f1fcfa', '#082238', '#fffbf5', '#ffce4a'][i];
      ctx.fillText(words[i], 768, 101, 1050);
      if (i !== 1) for (const x of [137, 1399]) crest(ctx, x, 64, 152);
      ctx.fillStyle = '#1225394d';
      for (let j = 0; j < 128; j += 4) ctx.fillRect(0, j, 1536, 1);
    } else {
      ctx.fillStyle = away ? '#fffdf8' : '#12c2ab';
      ctx.fillRect(0, 10, 1536, 9);
      ctx.fillRect(0, 109, 1536, 9);
      for (const x of [212, 768, 1324]) crest(ctx, x, 64, 148);
    }
  }
  return print(ctx);
}

function perimeter(scene: THREE.Scene, low: boolean, shade: Shade) {
  const screens = new Panels(), cases = new Fixtures();
  const v = (row: number, top: boolean) => 1 - (row + (top ? .01 : .99)) / 6;
  function panel(a: Point, b: Point, row: number) {
    const dx = b[0] - a[0], dz = b[2] - a[2], size = Math.hypot(dx, dz);
    const angle = -Math.atan2(dz, dx), sections = Math.round(size / 1.6);
    const rear = (t: number, h: number, d: number): Point => [a[0] + t * dx + d * dz / size, h, a[2] + t * dz - d * dx / size];
    cases.box(0x314455, rear(.5, .5, .09), size, 1, .16, angle);
    cases.box(0x52677b, rear(.5, .989, .09), size, .043, .188, angle);
    for (let i = 0; i < sections; i++) {
      cases.box(0x657985, rear(i / sections, .5, .194), .052, .95, .061, angle);
      cases.box(0x1a2027, rear(i / sections, .046, .273), .097, .092, .51, angle);
    }
    screens.quad(a, b, [b[0], .966, b[2]], [a[0], .966, a[2]], 0xffffff, .96, [0, v(row, false), 1, v(row, true)]);
    shade.project([a[0], .5, a[2]], [b[0], .5, b[2]], .32);
  }
  for (const s of [-1, 1]) {
    const at = (x: number, z: number): Point => [center + s * x, .04, s * z];
    if (s > 0) {
      for (const [a, b, row] of [[-45, -32.5, 0], [-32.5, -20, 3], [-5, 5, 1], [20, 32.5, 2], [32.5, 45, 1]]) {
        panel(at(a, -39.2), at(b, -39.2), row);
      }
    } else {
      for (let i = 0; i < 8; i++) panel(at(i * 11.25 - 45, -39.2), at((i + 1) * 11.25 - 45, -39.2), i % 4);
    }
    for (const d of [-1, 1]) {
      const bend = (a: number) => at(45 + 15.2 * Math.cos(a), d * 24 + 15.2 * Math.sin(a));
      for (let i = 0; i < 3; i++) {
        const a = (i - (d < 0 ? 3 : 0)) * Math.PI / 6;
        panel(bend(a), bend(a + Math.PI / 6), i === 1 ? 1 : s > 0 && d < 0 ? 2 : 0);
      }
    }
    for (let i = 0; i < 4; i++) panel(at(60.2, i * 12 - 24), at(60.2, i * 12 - 12), [3, 0, 1, 0][i]);

    // Draped supporter colours along the front rails, including the away block.
    for (const i of [0, 2, 5, 6, 7]) {
      const row = s > 0 && i >= 6 ? 5 : 4;
      function fold(t: number, top: boolean): Point {
        const ripple = Math.cos(31 * t + i);
        return [center + s * ((i - 3.5) * 11.25 + (t - .5) * 8.4),
          (top ? 2.69 : 1.45 + .032 * ripple) - .13 * Math.sin(2 * Math.PI * t) ** 2,
          s * (-40.8 + .053 * ripple)];
      }
      for (let j = 0; j < 32; j++) {
        const a = j / 32, b = (j + 1) / 32;
        screens.quad(fold(a, false), fold(b, false), fold(b, true), fold(a, true), 0xffffff, .72,
          [a, v(row, false), b, v(row, true)], .8 + .14 * Math.sin(31 * a + i));
      }
    }
  }
  cases.add(scene, low, true);
  screens.add(scene, signage());
}

function flags(scene: THREE.Scene, low: boolean, shade: Shade, tips: Point[], clock: { value: number }) {
  const ctx = canvas(512, 960);
  ctx.fillStyle = '#09536a';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#0ad5ad';
  ctx.fillRect(0, 52, 512, 44);
  ctx.fillRect(0, 225, 512, 44);
  breaker(ctx, 256, 160, 360);
  ctx.fillStyle = '#dc3022';
  ctx.fillRect(0, 320, 512, 320);
  comet(ctx, 256, 480, 374);
  ctx.fillStyle = '#ffe120';
  ctx.fillRect(0, 640, 512, 320);
  ctx.fillStyle = '#ff4f0a';
  ctx.fillRect(0, 640, 256, 160);
  ctx.fillRect(256, 800, 256, 160);
  const poles = new Fixtures(), cloth = new Panels();
  function flag([x, y, z]: Point, width: number, row: number) {
    const at = (t: number, d: number): Point => [x + width * t, y - width * (.09 * t + .61 * d), z - width * t * .4];
    for (let i = 0; i < 10; i++) {
      const a = i / 10, b = (i + 1) / 10;
      cloth.quad(at(a, 1), at(b, 1), at(b, 0), at(a, 0), 0xffffff, .86,
        [a, 1 - (row + .995) / 3, b, 1 - (row + .005) / 3], .92 + .08 * Math.sin(a * 8));
    }
  }
  for (const tip of tips) flag(tip, tip[1] > 30 ? 2.82 : 1.57, tip[0] > 81 && tip[2] < -20 ? 1 : 0);
  for (const x of [.06, 104.94]) for (const z of [-33.94, 33.94]) {
    const base: Point = [x, 0, z], top: Point = [x, 1.59, z];
    poles.rod(0xfff9dc, base, top, .023);
    poles.rod(0xf95619, base, [x, .19, z], .033);
    poles.oval(0xffdc41, top, .033, .033, .033);
    flag(top, .5, 2);
    shade.project(base, top, .028);
  }
  poles.add(scene, low, true);
  const material = cloth.add(scene, print(ctx), 0, true).material;
  cutaway(material);
  const clip = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    clip(shader, renderer);
    shader.uniforms.clock = clock;
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float wave = sin(uv.x * 8. - 4.7 * clock + position.z) * uv.x * (position.y < 2. ? .06 : .31);
      transformed.y += wave * .3;
      transformed.z += wave;
    `);
  };
}

export function createSoccerStadium(scene: THREE.Scene, low: boolean): { update(seconds: number): void; ball: THREE.Object3D } {
  const clock = { value: 0 }, shade = occlusion(low);
  daylight(scene, low, clock, center);
  const tips = grandstands(scene, low, {
    center, halfLength: 45, halfWidth: 24, cutaway, screen: screen(),
    club: 'H A R B O R   A T H L E T I C', venue: 'S I D E L I N E   S O C C E R',
  });
  flags(scene, low, shade, tips, clock);
  perimeter(scene, low, shade);
  goals(scene, low, shade);
  touchline(scene, low, shade);
  pitch(scene, low, shade);
  const ball = matchBall(low);
  scene.add(ball);
  return { ball, update(seconds) { clock.value = seconds; } };
}
