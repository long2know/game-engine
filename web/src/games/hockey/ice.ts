import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';

export const half = 30, width = 14, curve = 7.5, line = 27, post = 1.22, net = 1.12;
const red = '#d43451', blue = '#2575bf', navy = '#0c4667', pi = Math.PI;
type Paint = CanvasRenderingContext2D;

function circle(ctx: Paint, x: number, z: number, r: number, ink: string, stroke = 0) {
  ctx.beginPath();
  ctx.arc(x, z, r, 0, 2 * pi);
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = ink;
    ctx.stroke();
  } else {
    ctx.fillStyle = ink;
    ctx.fill();
  }
}

function centerIce(ctx: Paint) {
  ctx.save();
  ctx.globalAlpha = .84;
  circle(ctx, 0, 0, 4.45, '#e9f9ff');
  circle(ctx, 0, 0, 4.43, blue, .095);
  circle(ctx, 0, 0, 4, navy, .63);
  circle(ctx, 0, 0, 3.59, '#02a5ac', .086);
  circle(ctx, 0, 0, 3.48, '#84cede', .037);
  for (const s of [-1, 1]) {
    const word = s < 0 ? 'HARBOR' : 'ICEBREAKERS';
    for (let i = 0; i < word.length; i++) {
      ctx.save();
      ctx.rotate(-s * (i - (word.length - 1) / 2) * (s < 0 ? .21 : .147));
      ctx.translate(0, s * 4);
      ctx.scale(.0054, .0054);
      ctx.font = '900 100px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(word[i], 0, 34);
      ctx.restore();
    }
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(i * .142);
      circle(ctx, 4 * s, 0, i === 0 ? .146 : .065, i === 0 ? '#ffce51' : '#41e4d5');
      ctx.restore();
    }
  }
  breaker(ctx, 0, .04, 6.78);
  ctx.restore();
  circle(ctx, 0, 0, .26, '#f6fdff');
  circle(ctx, 0, 0, .195, blue);
}

function zone(ctx: Paint) {
  ctx.fillStyle = blue;
  ctx.fillRect(8.1, -width, .34, width * 2);
  ctx.strokeStyle = ctx.fillStyle = red;
  ctx.lineWidth = .074;
  ctx.fillRect(line - .04, -width, .08, width * 2);
  ctx.beginPath();
  ctx.moveTo(line, -1.88);
  ctx.arc(line, 0, 1.88, -pi / 2, pi / 2, true);
  ctx.closePath();
  ctx.fillStyle = '#92d4f1';
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.beginPath();
    ctx.moveTo(line, 3.3);
    ctx.lineTo(half, 4.8);
    ctx.stroke();
    for (const x of [6.45, 20.5]) {
      circle(ctx, x, 6.4, .325, red, .065);
      ctx.fillStyle = red;
      ctx.fillRect(x - .21, 6.16, .42, .48);
    }
    ctx.translate(20.5, 6.4);
    circle(ctx, 0, 0, 4.3, red, .08);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      ctx.save();
      ctx.scale(a, b);
      ctx.fillRect(.63, 4.24, .077, .64);
      ctx.beginPath();
      ctx.moveTo(.57, 1.32);
      ctx.lineTo(.57, .24);
      ctx.lineTo(1.7, .24);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

function paint(low: boolean) {
  const size = low ? 2048 : 4096, ctx = canvas(size, size / 2), random = randomStream(2219);
  ctx.setTransform(size / (2 * half), 0, 0, size / (4 * width), size / 2, size / 4);
  const frost = ctx.createLinearGradient(0, -width, 0, width);
  frost.addColorStop(0, '#c0dbe9');
  frost.addColorStop(.16, '#e0eff4');
  frost.addColorStop(.55, '#e8f4fa');
  frost.addColorStop(.93, '#d6eaf4');
  frost.addColorStop(1, '#b9d5e7');
  ctx.fillStyle = frost;
  ctx.fillRect(-half, -width, 2 * half, 2 * width);
  for (let z = -width; z < width; z += 1.72) {
    ctx.fillStyle = random() > .55 ? '#a7c8dd20' : '#ffffff1f';
    ctx.fillRect(-half, z, 2 * half, 1.7);
    ctx.fillStyle = '#ffffff3f';
    ctx.fillRect(-half, z, 2 * half, .034);
  }
  ctx.fillStyle = red;
  ctx.fillRect(-.17, -width, .34, 2 * width);
  ctx.fillStyle = '#f6f9ff';
  for (let i = -34; i < 35; i++) ctx.fillRect(-.095, i * .41, .19, .19);
  for (const end of [-1, 1]) {
    ctx.save();
    if (end < 0) ctx.rotate(pi);
    zone(ctx);
    ctx.restore();
  }
  centerIce(ctx);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, side * 10.1);
    ctx.scale(.013, .013);
    ctx.font = 'italic 900 100px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3c739685';
    ctx.fillText('SIDELINE', -295, 32);
    ctx.fillStyle = '#0083949c';
    ctx.fillText('HOCKEY', 295, 32);
    ctx.restore();
  }
  // Marks sit above the paint, as if the logos were frozen beneath the surface.
  for (let i = 0; i < (low ? 2900 : 6700); i++) {
    const x = random() * 60 - 30, z = random() * 28 - 14;
    const angle = 2 * pi * random(), r = .7 + 8 * random();
    ctx.strokeStyle = i % 4 ? '#ffffff73' : '#6287a928';
    ctx.lineWidth = .009 + random() * .021;
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * r, z + Math.sin(angle) * r, r, pi + angle, pi + angle + .62 * random());
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(-half, -width, half * 2, width * 2, curve);
  ctx.strokeStyle = '#1a63831c';
  for (const w of [.19, .57, 1.35]) {
    ctx.lineWidth = w;
    ctx.stroke();
  }
  return print(ctx, low ? 2 : 8);
}

export function ice(scene: THREE.Scene, low: boolean) {
  const outline = new THREE.Shape();
  for (let i = 0; i < 4; i++) {
    const x = i === 0 || i === 3 ? half - curve : curve - half;
    const z = i < 2 ? width - curve : curve - width;
    outline.absarc(x, z, curve, i * pi / 2, (i + 1) * pi / 2, false);
  }
  const surface = new THREE.ShapeGeometry(outline, 8).rotateX(-pi / 2);
  const { position, uv } = surface.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, .5 + position.getX(i) / (2 * half), .5 - position.getZ(i) / (2 * width));
  const material = new THREE.MeshPhongMaterial({
    map: paint(low), specular: 0x171d22, shininess: 44, toneMapped: false,
  });
  material.onBeforeCompile = shader => {
    // Mirror the rink's rows of ceiling lamps on the polished ice.
    shader.vertexShader = 'varying vec3 rinkPoint;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nrinkPoint = position;');
    shader.fragmentShader = 'varying vec3 rinkPoint;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        vec2 ceiling = rinkPoint.xz + 14.0 * (rinkPoint.xz - cameraPosition.xz) / cameraPosition.y;
        vec2 bulb = abs(mod(ceiling + vec2(3., 5.), vec2(6., 10.)) - vec2(3., 5.));
        float light = (1.0 - smoothstep(1.1, 2.45, bulb.x)) * exp(-1.15 * bulb.y * bulb.y);
        outgoingLight += vec3(.10, .11, .12) * light;
        #include <opaque_fragment>
      `);
  };
  const mesh = new THREE.Mesh(surface, material);
  mesh.receiveShadow = !low;
  scene.add(mesh);
}
