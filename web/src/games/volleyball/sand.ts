import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';

function sandGrain(low: boolean) {
  const n = low ? 512 : 1024, ctx = canvas(n, n), image = ctx.createImageData(n, n);
  const rand = randomStream(872), { sin, cos, PI } = Math;
  for (let j = 0; j < n; j++) {
    const y = 2 * PI * j / n;
    for (let i = 0; i < n; i++) {
      const x = 2 * PI * i / n, k = (j * n + i) * 4;
      const drift = sin(2 * x + cos(4 * y)) + .6 * sin(3 * y + sin(4 * x));
      const ridge = sin(19 * y + 5 * x + 1.4 * drift + sin(x * 8 + 2 * y));
      const grains = (rand() - .5) * (rand() < .08 ? .42 : .155);
      const w = 1 + .025 * drift + .033 * ridge + grains;
      image.data[k] = 223 * w;
      image.data[k + 1] = 184 * w;
      image.data[k + 2] = 134 * w;
      image.data[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.scale(n / 512, n / 512);
  for (let i = 0; i < 390; i++) {
    const x = 512 * rand(), y = 512 * rand(), r = .12 + rand() ** 3 * .95;
    ctx.fillStyle = '#64433966';
    ctx.fillRect(x, y, 1.7 * r, r);
    ctx.fillStyle = '#ffebbe99';
    ctx.fillRect(x, y + r, 1.6 * r, r * .58);
  }
  const texture = print(ctx, 8);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(36, 32);
  return texture;
}

export function beach(scene: THREE.Scene, low: boolean) {
  const shape = new THREE.PlaneGeometry(180, 160, low ? 116 : 218, low ? 104 : 194).rotateX(-Math.PI / 2);
  const points = shape.getAttribute('position'), color = new THREE.Color(), colors: number[] = [];
  const { smoothstep, lerp } = THREE.MathUtils;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const shore = .43 * x - .903 * z;
    const edge = Math.max(Math.abs(x) - 8, Math.abs(z) - 4);
    const dune = Math.sin(.52 * x + Math.sin(.67 * z)) * Math.cos(.83 * z);
    const w = 1 - .1 * smoothstep(edge, -.65, 1.1) + .045 * dune;
    const damp = smoothstep(shore + .39 * dune, 8.25, 11.64);
    color.setRGB(lerp(w, .51, damp), lerp(w, .48, damp), lerp(w, .64, damp)).toArray(colors, i * 3);
    points.setY(i, Math.max(0, shore - 8.41) * -.164 + .15 * dune * smoothstep(edge, 2.5, 7));
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const map = sandGrain(low);
  const floor = new THREE.Mesh(shape, low ? new THREE.MeshLambertMaterial({ map, vertexColors: true }) :
    new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .029, vertexColors: true, roughness: .95 }));
  floor.receiveShadow = !low;
  scene.add(floor);
}

function imprint() {
  const ctx = canvas(128, 64);
  for (const [dy, color] of [[3, '#ffdfada6'], [-1, '#66422b78'], [1, '#a2653f64']] as const) {
    ctx.fillStyle = color;
    ctx.shadowBlur = 4;
    ctx.shadowColor = color;
    for (const [x, y, w, h] of [[28, 35, 19, 13], [53, 40, 19, 8], [78, 33, 21, 18]]) {
      ctx.beginPath();
      ctx.ellipse(x, y + dy, w, h, -.06, 0, 2 * Math.PI);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(108 - i ** 2 * .64, dy + 17 + i * 7.3, 5.7 - i * .58, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return print(ctx);
}

export function footprints(scene: THREE.Scene, low: boolean, reduced: boolean) {
  const limit = low ? 176 : 340;
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.409, .208).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: imprint(), transparent: true, depthWrite: false, toneMapped: false, opacity: .54 }), limit);
  const last = Array.from({ length: 8 }, () => new THREE.Vector3());
  const airborne = new Set<number>(), rand = randomStream(641), matrix = new THREE.Matrix4();
  const motes = Array.from({ length: low ? 112 : 240 }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3() }));
  const dust = new THREE.BufferGeometry();
  const positions = new THREE.Float32BufferAttribute(new Float32Array(motes.length * 3), 3);
  dust.setAttribute('position', positions);
  const spray = new THREE.Points(dust, new THREE.PointsMaterial({
    color: 0xffdcab, size: .028, opacity: .81, depthWrite: false, transparent: true,
  }));
  marks.frustumCulled = spray.frustumCulled = false;
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.renderOrder = -2;
  scene.add(marks);
  if (!reduced) scene.add(spray);
  let cursor = 0, particle = 0, tick = -1;
  function stamp(x: number, z: number, yaw: number) {
    marks.setMatrixAt(cursor % limit, matrix.makeRotationY(-yaw).setPosition(x, .004, z));
    marks.count = Math.min(limit, ++cursor);
    marks.instanceMatrix.needsUpdate = true;
  }
  function clear() {
    cursor = 0;
    airborne.clear();
    for (const v of last) v.set(99, 0, 99);
    for (const p of motes) p.at.y = -1;
    const seed = randomStream(85);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 24; i++) {
        const a = (seed() * 2 - 1) * Math.PI;
        stamp(side * (1 + 6.81 * seed()), -3.6 + 7.2 * seed(), a);
      }
      for (let i = 0; i < 10; i++) stamp(side * (8.7 - .574 * i), side * (-4.3 + .28 * i + .24 * (i % 2)),
        (side > 0 ? Math.PI : 0) - .4 + .14 * seed());
    }
  }
  function plant(i: number, foot: THREE.Vector3, yaw: number, speed: number) {
    if (foot.y > .224) airborne.add(i);
    if (foot.y > .13) return;
    const landed = airborne.delete(i);
    if (!landed && last[i].distanceToSquared(foot) < .108) return;
    stamp(foot.x + .064 * Math.cos(yaw), foot.z + .064 * Math.sin(yaw), yaw);
    last[i].copy(foot);
    if (reduced || !landed && speed < 1.95) return;
    for (let j = 0; j < 12; j++) {
      const sand = motes[particle++ % motes.length];
      sand.at.set(foot.x, .028, foot.z);
      sand.v.set((rand() - .5) * 1.65 - .15 * speed * Math.cos(yaw), .3 + rand() * 1.58,
        (rand() - .5) * 1.65 - .15 * speed * Math.sin(yaw));
    }
  }
  function update(now: number, dt: number) {
    if (tick < 0 || now < tick) clear();
    tick = now;
    if (reduced) return;
    let count = 0;
    for (const p of motes) {
      if (p.at.y < 0) continue;
      p.at.addScaledVector(p.v, dt);
      p.v.y -= 9.8 * dt;
      p.at.toArray(positions.array, count++ * 3);
    }
    positions.needsUpdate = count > 0;
    dust.setDrawRange(0, count);
  }
  return { update, plant };
}
