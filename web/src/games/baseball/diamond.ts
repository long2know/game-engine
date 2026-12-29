import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { breaker, canvas, grassGrain, grassSurface, print, randomStream } from '../football/stadium-art';

export type Ground = [x: number, z: number];
export const bases: Ground[] = [[0, 0], [19.4, 19.4], [38.8, 0], [19.4, -19.4], [0, 0]];
export const fence = Array.from({ length: 21 }, (_, i): Ground => {
  const angle = (i - 10) * Math.PI / 40;
  const r = 106 - 35 * Math.sin(angle) ** 2;
  return [r * Math.cos(angle), r * Math.sin(angle)];
});
const sides: Ground[] = [[54, 65], [43, 61], [31, 51], [18, 39], [5, 27], [-5, 17]];
const backstop = [135, 150, 165, 195, 210, 225].map((angle): Ground => {
  const a = angle * Math.PI / 180;
  return [14.5 * Math.cos(a), 14.5 * Math.sin(a)];
});
export const boundary: Ground[] = [...fence, ...sides, ...backstop, ...sides.map(([x, z]): Ground => [x, -z]).reverse()];

export function moundHeight(x: number, z: number) {
  return .24 * THREE.MathUtils.clamp((2.79 - Math.hypot(x - 18.44, z)) / 1.78, 0, 1);
}

function chalkAndClay(ctx: CanvasRenderingContext2D) {
  const random = randomStream(371);
  function path(points: Ground[], close = false) {
    const shape = new Path2D();
    points.forEach(([x, z]) => shape.lineTo(x, z));
    if (close) shape.closePath();
    return shape;
  }
  function circle(x: number, z: number, r: number) {
    const shape = new Path2D();
    shape.arc(x, z, r, 0, 2 * Math.PI);
    return shape;
  }
  const park = path(boundary, true);
  ctx.fillStyle = '#96644e';
  ctx.fillRect(-20, -74, 148, 148);
  ctx.save();
  ctx.clip(park);
  ctx.fillStyle = '#337e43';
  ctx.fill(park);
  ctx.save();
  ctx.translate(19, 0);
  ctx.rotate(Math.PI / 4);
  for (let i = -16; i < 16; i += 2) {
    ctx.fillStyle = '#aacf611e';
    ctx.fillRect(-128, 7 * i, 256, 7);
    ctx.fillStyle = '#15351b26';
    ctx.fillRect(7 * i, -128, 7, 256);
  }
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#214b21';
  ctx.lineWidth = 9.5;
  ctx.stroke(park);
  ctx.lineWidth = 9.18;
  ctx.strokeStyle = '#a66948';
  ctx.stroke(park);
  for (let i = 0; i < 5; i++) {
    ctx.lineWidth = 3.8 - i * .72;
    ctx.strokeStyle = '#351d2230';
    ctx.stroke(park);
  }
  ctx.restore();

  const dirt = path([[-1.52, -1.52], [26.8, -29.84]]);
  dirt.arc(18.44, 0, 29.95, -1.19, 1.19);
  dirt.lineTo(26.8, 29.84);
  dirt.lineTo(-1.52, 1.52);
  dirt.closePath();
  const grass = path([[3, 0], [19.4, 16.4], [35.8, 0], [19.4, -16.4]], true);
  dirt.addPath(grass);
  ctx.lineWidth = .27;
  ctx.strokeStyle = '#295f31';
  ctx.stroke(dirt);
  ctx.fillStyle = '#bf8056';
  ctx.fill(dirt, 'evenodd');
  for (const [x, z] of bases.slice(0, 4)) ctx.fill(circle(x, z, x ? 3.16 : 4.38));
  ctx.fill(circle(18.44, 0, 2.87));
  ctx.save();
  ctx.clip(dirt, 'evenodd');
  for (let i = 0; i < 110; i++) {
    ctx.lineWidth = .04 + random() * .074;
    ctx.strokeStyle = i % 2 ? '#e8ad7e5a' : '#83553a54';
    ctx.stroke(circle(18.44, 0, 19 + i * .123));
  }
  ctx.restore();
  ctx.strokeStyle = '#fdf5df';
  ctx.lineWidth = .116;
  for (const side of [-1, 1]) {
    ctx.stroke(path([[0, 0], [62.6, side * 62.6]]));
    ctx.strokeRect(-.83, side * .36, 1.84, side * 1.2);
    ctx.stroke(path([[-1.02, side * .88], [-2.55, side * .88], [-2.55, 0]]));
    ctx.stroke(path([[11.7, side * 16.35], [12.53, side * 15.52], [20.3, side * 23.29], [19.47, side * 24.12]]));
    ctx.stroke(circle(-2, side * 11.3, 1.9));
    ctx.save();
    ctx.translate(8, side * 17.8);
    ctx.rotate(side * Math.PI / 4 + (side < 0 ? Math.PI : 0));
    ctx.globalAlpha = .87;
    breaker(ctx, 0, 0, 7.6);
    ctx.restore();
  }
  ctx.stroke(path([[9.7, 9.7], [9.05, 10.35], [18.75, 20.05]]));
  for (const [x, z] of [[.19, -.81], [.1, .82], [-1.3, 0], ...bases.slice(1, 4)]) {
    const patch = ctx.createRadialGradient(x, z, .08, x, z, 1.5);
    patch.addColorStop(0, '#6839238c');
    patch.addColorStop(1, '#a9674200');
    ctx.fillStyle = patch;
    ctx.fillRect(x - 1.5, z - 1.5, 3, 3);
    for (let i = 0; i < 480; i++) {
      const a = random() * 6.28, d = random() * 1.33;
      ctx.fillStyle = i % 3 ? '#7246294a' : '#ffcb878a';
      ctx.fillRect(x + Math.cos(a) * d, z + Math.sin(a) * d, random() * .19, .033);
    }
  }
  grassGrain(ctx, random);
}

export function diamond(scene: THREE.Scene, low: boolean) {
  const turf = grassSurface(scene, low, 54, 148);
  chalkAndClay(turf.ctx);
  const white = new THREE.MeshLambertMaterial({ color: 0xfff6dc });
  const base = new RoundedBoxGeometry(.49, .104, .49, 2, .029);
  for (const [x, z] of bases.slice(1, 4)) {
    const bag = new THREE.Mesh(base, white);
    bag.position.set(x, .045, z);
    bag.rotation.y = Math.PI / 4;
    bag.castShadow = bag.receiveShadow = !low;
    scene.add(bag);
  }
  const shape = new THREE.Shape();
  shape.moveTo(-.2, 0);
  shape.lineTo(.02, .22);
  shape.lineTo(.24, .22);
  shape.lineTo(.24, -.22);
  shape.lineTo(.02, -.22);
  shape.closePath();
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .019, bevelEnabled: false }), white);
  plate.rotation.x = -Math.PI / 2;
  plate.receiveShadow = !low;
  scene.add(plate);

  const dirt = canvas(512, 512), random = randomStream(968);
  const clayColor = dirt.createRadialGradient(256, 256, 18, 256, 256, 259);
  clayColor.addColorStop(0, '#925732');
  clayColor.addColorStop(.35, '#c28a64');
  clayColor.addColorStop(1, '#b9764e');
  dirt.fillStyle = clayColor;
  dirt.fillRect(0, 0, 512, 512);
  for (const [x, z] of [[224, 276], [270, 235], [183, 277]]) {
    const scuff = dirt.createRadialGradient(x, z, 3, x, z, 32);
    scuff.addColorStop(0, '#502811cc');
    scuff.addColorStop(1, '#804c2700');
    dirt.fillStyle = scuff;
    dirt.fillRect(x - 32, z - 32, 64, 64);
  }
  for (let i = 0; i < 26000; i++) {
    dirt.fillStyle = i % 3 ? '#632c195b' : '#ffe3a76b';
    dirt.fillRect(random() * 512, random() * 512, random() * 3.5, 1.5);
  }
  grassGrain(dirt, random);
  const clay = new THREE.MeshLambertMaterial({ map: print(dirt, 8) });
  const hill = new THREE.CylinderGeometry(1.01, 2.79, .24, 56);
  const { position, uv } = hill.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, .5 + position.getX(i) / 5.58, .5 - position.getZ(i) / 5.58);
  const mound = new THREE.Mesh(hill, clay);
  mound.position.set(18.44, .12, 0);
  mound.receiveShadow = !low;
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(.155, .03, .61), white);
  rubber.position.set(18.67, .25, 0);
  rubber.receiveShadow = !low;
  scene.add(mound, rubber);
}
