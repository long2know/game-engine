import * as THREE from 'three';
import { daylight, occlusion, type Shade } from '../football/stadium';
import { canvas, grassGrain, grassSurface, print, randomStream } from '../football/stadium-art';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { terraces } from './terraces';

const gold = 0xffc443, white = 0xfffdf4;

function turf(scene: THREE.Scene, low: boolean, shade: Shade) {
  const { ctx } = grassSurface(scene, low, 50, 96);
  const rand = randomStream(7453);
  ctx.fillStyle = '#2a6248';
  ctx.fillRect(-24, -48, 148, 96);
  ctx.fillStyle = '#397f45';
  ctx.fillRect(-11.5, -37, 123, 74);
  for (let x = -10; x < 110; x += 5) {
    ctx.fillStyle = x % 10 === 0 ? '#3c8848' : '#48914a';
    ctx.fillRect(x, -35.45, 5, 70.9);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = `rgba(11,76,55,${.08 * rand()})`;
      ctx.fillRect(x + i * 1.25, -35.45, 1.25, 70.9);
    }
  }
  for (let z = -35; z < 35; z += 5) {
    ctx.fillStyle = z % 10 === 0 ? '#0a503b17' : '#cbe57d0c';
    ctx.fillRect(-9, z, 118, 5);
  }
  // Concentrate the torn nap between the two 15 m lines.
  for (let i = 0; i < 420; i++) {
    ctx.save();
    ctx.translate(rand() * 100, (rand() + rand() - 1) * 34);
    ctx.rotate(rand() * 3.14);
    const wear = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.5);
    wear.addColorStop(0, '#d2ac611d');
    wear.addColorStop(1, '#b4894800');
    ctx.fillStyle = wear;
    ctx.fillRect(-2, -2, 4, 4);
    for (let j = 0; j < 12; j++) {
      const u = (rand() - .5) * 2.7, v = (rand() - .5) * 1.6;
      ctx.fillStyle = '#202f175b';
      ctx.fillRect(u, v, .07 + rand() * .16, .065);
      ctx.fillStyle = '#ecd68859';
      ctx.fillRect(u + .05, v - .033, .086, .04);
    }
    ctx.restore();
  }

  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(50 + s * 54.5, 0);
    ctx.rotate(s * Math.PI / 2);
    ctx.fillStyle = '#0c513757';
    ctx.fillRect(-35, -4.5, 70, 9);
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 4px sans-serif';
    for (const z of [-19, 19]) {
      ctx.fillStyle = '#f7ffda72';
      ctx.fillText('SEVENS', z, 1.44, 19);
      ctx.fillStyle = '#f2ca6885';
      for (const dx of [-10.5, 10.5]) ctx.fillRect(z + dx, -1.52, .23, 3.04);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(50, 0);
  ctx.scale(.095, .095);
  ctx.fillStyle = '#083944ab';
  ctx.fill(new Path2D('M-61 -28Q-4 -62 61 -28Q46 33 -16 48Q-64 23 -61 -28Z'));
  ctx.fillStyle = '#ffca47de';
  ctx.fill(new Path2D('M-54 -26Q0 -56 53 -26L48 -21Q0 -46 -54 -20ZM-51 2Q-21 4 31 -7Q-9 15 -48 12Z'));
  ctx.fillStyle = '#f9fee4ed';
  ctx.fill(new Path2D('M-31 -22H34L30 -12Q-2 12 -8 36L-29 28Q-17 6 9 -10H-34Z'));
  ctx.restore();

  ctx.strokeStyle = ctx.fillStyle = '#fbffec';
  ctx.lineWidth = .145;
  ctx.strokeRect(-9, -35, 118, 70);
  for (const x of [0, 22, 50, 78, 100]) ctx.fillRect(x - .08, -35, .16, 70);
  ctx.fillRect(49.5, -.075, 1, .15);
  for (const x of [5, 95]) for (const z of [-27.5, -17.5, -2.8, 2.8, 17.5, 27.5])
    ctx.fillRect(x - .07, z - 2.5, .14, 5);
  for (const x of [40, 60]) for (let z = -30; z <= 30; z += 10)
    ctx.fillRect(x - .07, z - 2.5, .14, 5);
  for (const z of [-30, -20, 20, 30]) {
    for (const x of [5, 15, 22, 31, 40, 50, 60, 69, 78, 85, 95]) ctx.fillRect(x - 2.5, z - .07, 5, .14);
  }
  ctx.lineWidth = .08;
  ctx.setLineDash([.42, .38]);
  for (const x of [34, 54]) ctx.strokeRect(x, -39, 12, 2.1);
  grassGrain(ctx, rand);
  shade.paint(ctx);
}

function uprights(scene: THREE.Scene, low: boolean, shade: Shade, clock: { value: number }) {
  const posts = new Fixtures(), labels = new Panels(), flags = new Panels();
  const ctx = canvas(160, 512);
  ctx.fillStyle = '#073e49';
  ctx.fillRect(0, 0, 160, 512);
  ctx.fillStyle = '#ffca47';
  for (const y of [14, 447]) ctx.fillRect(0, y, 160, 14);
  ctx.fillStyle = '#f6fff5';
  ctx.font = 'italic 900 162px sans-serif';
  ctx.fillText('7', 24, 242, 112);
  ctx.font = '900 29px sans-serif';
  ctx.fillText('SEVENS', 12, 306, 136);
  ctx.fillStyle = '#30dec9';
  ctx.fill(new Path2D('M0 364L80 401L160 364V395L80 432L0 395Z'));
  function pole(a: Point, b: Point, radius: number, color = white) {
    posts.rod(color, a, b, radius);
    shade.project(a, b, radius);
  }
  function pennant(x: number, y: number, z: number, width: number, ink: number) {
    const at = (u: number, h: number): Point => [x + u * width, y - (h * .44 + .12 * u) * width, z - .35 * u * width];
    for (let i = 0; i < 8; i++) {
      const a = i / 8, b = (i + 1) / 8;
      flags.quad(at(a, 1), at(b, 1), at(b, 0), at(a, 0), i === 1 ? white : ink, .78, [a, 0, b, 1]);
    }
  }
  for (const x of [0, 100]) {
    pole([x, 2.93, -2.87], [x, 2.93, 2.87], .07);
    for (const z of [-2.87, 2.87]) {
      pole([x, 1.65, z], [x, 13.6, z], .073);
      posts.oval(gold, [x, 13.6, z], .085, .091, .085);
      pennant(x, 13.58, z, .96, gold);
      posts.box(0x073a42, [x, .94, z], .54, 1.88, .54);
      shade.project([x, 0, z], [x, 1.88, z], .31);
      shade.contact(x, z, .54, .48);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        const at = (u: number, y: number): Point =>
          [x + .273 * Math.sin(a) + u * Math.cos(a), y, z + .273 * Math.cos(a) - u * Math.sin(a)];
        labels.quad(at(-.266, .035), at(.266, .035), at(.266, 1.86), at(-.266, 1.86), white, .68, [0, 0, 1, 1]);
      }
    }
  }
  for (const x of [-9, 0, 22, 50, 78, 100, 109]) for (const side of [-1, 1]) {
    const z = side * (x > 0 && x < 100 ? 37.3 : 35.08);
    pole([x, 0, z], [x, 1.68, z], .027);
    pole([x, 0, z], [x, .26, z], .044, 0xed4a22);
    pennant(x, 1.68, z, .66, x === 0 || x === 100 ? 0xff4422 : gold);
  }
  posts.add(scene, low, true);
  labels.add(scene, print(ctx));
  const weave = canvas(32, 16);
  weave.fillStyle = '#fff';
  weave.fillRect(0, 0, 32, 16);
  weave.fillStyle = '#c7ccc2';
  weave.fillRect(30, 0, 1, 16);
  const fabric = flags.add(scene, print(weave), 0, true);
  fabric.material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float wind = sin(uv.x * 7.3 - clock * 6. + position.x * .2) * uv.x;
      transformed.z += .13 * wind;
      transformed.y += .047 * wind;
    `);
  };
}

export function rugbyGround(scene: THREE.Scene, low: boolean) {
  const clock = { value: 0 }, shade = occlusion(low);
  daylight(scene, low, clock);
  const stands = terraces(scene, low, shade);
  uprights(scene, low, shade, clock);
  turf(scene, low, shade);
  return { ...stands, clock };
}
