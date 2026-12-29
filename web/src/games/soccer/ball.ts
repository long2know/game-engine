import * as THREE from 'three';
import { canvas, print } from '../football/stadium-art';
import { ink } from '../sideline/field';
import type { Frame } from './match';
import type { goalNet } from './net';

function leather() {
  const ctx = canvas(1024, 512);
  for (const sides of [5, 6]) {
    const dark = sides === 5;
    ctx.setTransform(1, 0, 0, 1, dark ? 256 : 768, 256);
    ctx.fillStyle = dark ? '#102139' : '#fffcf4';
    ctx.fillRect(-256, -256, 512, 512);
    for (let y = -222; y < 222; y += 6) {
      for (let x = -220 + (y % 12 ? 3 : 0); x < 220; x += 6) {
        ctx.fillStyle = '#07172723';
        ctx.fillRect(x, y, 2, 2);
        ctx.fillStyle = '#ffffff1c';
        ctx.fillRect(x, y + 2, 2, 1);
      }
    }
    function seam(radius: number, ink: string, width: number) {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const angle = i * Math.PI * 2 / sides;
        ctx.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
      }
      ctx.closePath();
      ctx.lineWidth = width;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    if (dark) {
      for (let i = 0; i < sides; i++) {
        ctx.fillStyle = '#08717a';
        ctx.fill(new Path2D('M35 31 L184 0 L62 48 Z'));
        ctx.fillStyle = '#44dec3';
        ctx.fill(new Path2D('M88 14 L188 -6 L146 6 Z'));
        ctx.rotate(2 * Math.PI / sides);
      }
      seam(38, '#ffbf44', 6);
    }
    seam(224, '#081220', 9);
    seam(218, dark ? '#1b3b51' : '#d6d6cf', 5);
    ctx.setLineDash([8, 6]);
    ctx.lineCap = 'round';
    seam(210, '#061d3290', 4);
    seam(209, dark ? '#6f959f' : '#fffdf5', 2);
    ctx.setLineDash([]);
  }
  return print(ctx);
}

// Truncate each edge a third of the way along. Each original vertex gives a
// pentagon, each triangle a hexagon. Recess the last two rings at the joins.
function ballMesh(low: boolean) {
  const vertices: THREE.Vector3[] = [], phi = (1 + Math.sqrt(5)) / 2;
  for (const s of [-1, 1]) for (const t of [-phi, phi]) {
    vertices.push(new THREE.Vector3(0, s, t), new THREE.Vector3(s, t, 0), new THREE.Vector3(t, 0, s));
  }
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const steps = low ? 3 : 5;
  function panel(points: THREE.Vector3[]) {
    const center = new THREE.Vector3();
    for (const p of points) center.add(p);
    center.divideScalar(points.length);
    const u = points[0].clone().sub(center), v = center.clone().normalize().cross(u);
    const angle = (p: THREE.Vector3) => Math.atan2(p.dot(v), p.dot(u));
    points.sort((a, b) => angle(a) - angle(b));
    const start = positions.length / 3, n = points.length * steps;
    const tile = points.length === 5 ? .25 : .75, scale = 224 / 512 / u.lengthSq();
    function vertex(p: THREE.Vector3, radius: number) {
      uv.push(tile + scale * p.dot(u) / 2, .5 + scale * p.dot(v));
      positions.push(...p.setLength(radius).toArray());
    }
    vertex(center.clone(), .11);
    for (const t of [.39, .73, .935, .978, 1]) {
      const ring = positions.length / 3;
      for (let i = 0; i < n; i++) {
        const edge = Math.floor(i / steps);
        const p = points[edge].clone().lerp(points[(edge + 1) % points.length], i % steps / steps);
        vertex(p.lerp(center, 1 - t), t === 1 ? .1085 : t > .95 ? .1097 : .11);
        const a = ring + i, b = ring + (i + 1) % n;
        if (ring === start + 1) indices.push(start, a, b);
        else indices.push(a - n, a, b, b, b - n, a - n);
      }
    }
  }
  const cut = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().lerp(b, 1 / 3);
  const neighbors = (a: THREE.Vector3, b: THREE.Vector3) => a !== b && a.distanceToSquared(b) < 4.01;
  for (const [i, a] of vertices.entries()) {
    panel(vertices.filter(b => neighbors(a, b)).map(b => cut(a, b)));
    for (let j = i + 1; j < vertices.length; j++) {
      const b = vertices[j];
      if (!neighbors(a, b)) continue;
      for (const c of vertices.slice(j + 1)) {
        if (neighbors(a, c) && neighbors(b, c)) panel([cut(a, b), cut(b, a), cut(b, c), cut(c, b), cut(c, a), cut(a, c)]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const ball = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: leather(), roughness: .52 }));
  ball.castShadow = ball.receiveShadow = !low;
  return ball;
}

export function matchBall(scene: THREE.Scene, low: boolean, net: ReturnType<typeof goalNet>) {
  const ball = ballMesh(low), axis = new THREE.Vector3(), position = new THREE.Vector3();
  const ctx = canvas(64, 64), shade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, '#fff');
  shade.addColorStop(.35, '#ffffffdf');
  shade.addColorStop(.68, '#ffffff44');
  shade.addColorStop(1, '#ffffff00');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.55, .5).rotateX(-Math.PI / 2), ink(0x071a17, .86));
  shadow.material.map = print(ctx);
  scene.add(ball, shadow);
  let tick = 0;
  return (a: Frame, b: Frame, alpha: number, seconds: number) => {
    const blend = a.phase === 'live' && b.phase === 'live' ? alpha : 1;
    const { lerp } = THREE.MathUtils;
    position.set(lerp(a.ballX, b.ballX, blend), lerp(a.ballY, b.ballY, blend), lerp(a.ballZ, b.ballZ, blend));
    net(a, b, alpha, seconds, position);
    const { x, y, z } = position;
    const dx = x - ball.position.x, dz = z - ball.position.z, roll = Math.hypot(dx, dz);
    if (b.tick < tick || b.phase === 'ready') ball.quaternion.identity();
    else if (roll > .0001 && roll < 6) ball.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), roll / Math.max(.11, y));
    tick = b.tick;
    ball.position.copy(position);
    shadow.position.set(x, .026, z);
    shadow.material.opacity = .86 / (1 + .9 * y);
    shadow.scale.setScalar(1 + .28 * y);
  };
}
