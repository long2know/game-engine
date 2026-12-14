import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { airUniforms, canalAirGLSL } from './atmosphere-air';
import type { RenderContext, Vec3 } from './scene';

const waterline = 1.46;
const near = 1.85, far = 20.3;
const westEdge = (depth: number) => -.55 + .18 * depth;
const eastEdge = (depth: number) => 4.75 + .016 * depth;

const masonryVertex = /* glsl */`
  attribute float stonework;
  varying vec3 vLocal, vWorld, vNormal, vTint;
  varying float vStonework;
  void main() {
    vLocal = position;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal = mat3(modelMatrix) * normal;
    vTint = color;
    vStonework = stonework;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const masonryFragment = /* glsl */`
  uniform vec3 sunlight;
  varying vec3 vLocal, vWorld, vNormal, vTint;
  varying float vStonework;
  ${canalAirGLSL}

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float weathering(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), u.x), u.y);
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 albedo = vTint;
    if (vStonework > .0) {
      vec2 face = vec2(abs(n.z) > .66 ? vLocal.x : vLocal.z, vLocal.y);
      if (n.y > .72) face = vLocal.xz;
      vec2 grid = face * vec2(.81, 2.56);
      vec2 width = fwidth(grid);
      grid.x += .5 * mod(floor(grid.y), 2.0);
      vec2 cell = fract(grid), edge = min(cell, 1.0 - cell);
      float stone = hash(floor(grid));
      vec2 seam = smoothstep(vec2(.013, .023), vec2(.039, .057) + .55 * width, edge);
      float courses = step(.75, vStonework) * (1.0 - smoothstep(.22, .66, max(width.x, width.y)));
      float runningStain = sin(7.7 * face.x + .68 * sin(2.8 * face.y)) * sin(17.2 * face.x + face.y);
      float grain = weathering(face * vec2(8.7, 5.3)) - .5;
      float damp = (1.0 - smoothstep(waterline + .04, waterline + .71, vLocal.y)) * (1.0 - max(0.0, n.y));
      albedo *= (1.0 + courses * (.25 * (stone - .5) - .25 * (1.0 - seam.x * seam.y)))
        * (1.0 + .045 * runningStain + .19 * grain)
        * mix(vec3(1.0), vec3(.58, .69, .65), damp * (.73 + .17 * runningStain));
    }

    vec3 diffuse = vec3(.55, .63, .73) * (.93 + .25 * n.y) + sunlight * max(0.0, dot(n, toSun));
    gl_FragColor = vec4(canalAir(albedo * diffuse, vWorld, -vLocal.z), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const waterVertex = /* glsl */`
  varying vec3 vLocal, vWorld;
  varying float vAcross;
  void main() {
    vLocal = position;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vAcross = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const waterFragment = /* glsl */`
  varying vec3 vLocal, vWorld;
  varying float vAcross;
  ${canalAirGLSL}

  float ripple(float phase) {
    return sin(phase) * (1.0 - smoothstep(.55, 2.2, fwidth(phase)));
  }

  void main() {
    vec3 view = normalize(cameraPosition - vWorld);
    float grazing = pow(1.0 - clamp(view.y, 0.0, 1.0), 5.0);
    float openWater = smoothstep(.02, .38, min(vAcross, 1.0 - vAcross));
    float wind = ripple(6.9 * vLocal.z + .8 * sin(2.4 * vLocal.x))
      + .36 * ripple(16.1 * vLocal.z - 1.7 * vLocal.x);
    wind *= .67 + .33 * sin(2.9 * vLocal.x + .9 * vLocal.z);
    vec3 reflection = mix(vec3(.16, .29, .29), vec3(.46, .62, .65), openWater);
    vec3 water = mix(vec3(.081, .20, .195), reflection, .44 + .48 * grazing);
    water += vec3(.098, .137, .142) * wind * (.23 + .77 * openWater);
    gl_FragColor = vec4(canalAir(water, vWorld, -vLocal.z), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function face(a: Vec3, b: Vec3, c: Vec3, d?: Vec3) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(d ? [...a, ...b, ...c, ...d] : [...a, ...b, ...c], 3));
  geometry.setIndex(d ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
  geometry.computeVertexNormals();
  return geometry;
}

class VistaSolids {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number, stonework = 0) {
    const count = geometry.getAttribute('position').count;
    const tint = new THREE.Color(color);
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) tint.toArray(rgb, i * 3);
    geometry.deleteAttribute('uv');
    geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    geometry.setAttribute('stonework', new THREE.BufferAttribute(new Float32Array(count).fill(stonework), 1));
    this.parts.push(geometry);
  }

  box(at: Vec3, size: Vec3, color: number, stonework = 0, yaw = 0) {
    this.add(new THREE.BoxGeometry(...size).rotateY(yaw).translate(...at), color, stonework);
  }

  post(at: Vec3, top: number, bottom: number, height: number, color: number, sides = 10) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, sides).translate(...at), color);
  }

  brace(from: Vec3, to: Vec3, thickness: number, color: number) {
    const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
    const axis = end.clone().sub(start);
    const center = start.lerp(end, .5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    this.add(new THREE.BoxGeometry(thickness, axis.length(), thickness)
      .applyQuaternion(rotation).translate(center.x, center.y, center.z), color);
  }

  finish(material: THREE.ShaderMaterial) {
    const geometry = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    return new THREE.Mesh(geometry, material);
  }
}

function retainingBank(solids: VistaSolids, west: boolean) {
  const edge = west ? westEdge : eastEdge;
  const outside = west ? -14.6 : 7.25, side = west ? 1 : -1;
  const crest = west ? 2.29 : 2.04, bottom = -1.25;
  const stone = west ? 0xa9997b : 0x92907a;
  const a: Vec3 = [edge(near), crest, -near], b: Vec3 = [edge(far), crest, -far];
  const toeA: Vec3 = [a[0] + side * .28, bottom, a[2]], toeB: Vec3 = [b[0] + side * .28, bottom, b[2]];
  const outerA: Vec3 = [outside, crest, a[2]], outerB: Vec3 = [outside, crest, b[2]];
  const front: Vec3 = [outside, bottom, a[2]];
  solids.add(west ? face(toeA, toeB, b, a) : face(toeB, toeA, a, b), stone, 1);
  solids.add(west ? face(outerA, a, b, outerB) : face(a, outerA, outerB, b), 0x88816a, .4);
  solids.add(west ? face(front, toeA, a, outerA) : face(toeA, front, outerA, a), stone, 1);

  const count = west ? 15 : 12;
  const length = (far - near) / count, slope = west ? .18 : .016;
  const shades = west ? [0xc4b491, 0xbcab89, 0xc5b898, 0xb5a585] : [0xa7a391, 0xb5ae97, 0xaaa18a];
  for (let i = 0; i < count; i++) {
    const depth = near + (i + .5) * length;
    solids.box([edge(depth) - side * .14, crest + .063, -depth], [.61, .184, length * Math.hypot(1, slope) - .027],
      shades[i % shades.length], .4, -Math.atan(slope));
  }
  if (west) {
    const end = a[0] - .40;
    const span = (end - outside) / 10;
    for (let i = 0; i < 10; i++) {
      solids.box([outside + (i + .5) * span, crest + .044, a[2] - .09],
        [span - .024, .142, .33], shades[(i + 2) % shades.length], .4);
    }
  }
}

function lockCrossing(solids: VistaSolids) {
  const depth = 13.4;
  const left = westEdge(depth) - .32, right = eastEdge(depth) + .22;
  const center = (left + right) * .5, span = right - left;
  for (const x of [left, right]) {
    solids.box([x, 1.48, -depth], [.72, 3.54, 1.13], 0x9b947f, 1);
    solids.box([x, 3.27, -depth], [.87, .17, 1.27], 0xb9ac91, .4);
    solids.box([x, 4.03, -depth - .27], [.16, 1.42, .20], 0x696e61);
    const inward = x === left ? .54 : -.54;
    solids.brace([x, 4.13, -depth - .27], [x + inward, 4.72, -depth - .27], .085, 0x747369);
  }
  solids.box([center, 3.17, -depth], [span, .18, .78], 0x686b5c);
  solids.box([center, 3.30, -depth], [span, .082, .87], 0x8c8574);
  solids.box([center, 4.74, -depth - .27], [span + .24, .24, .24], 0x686b5d);
  solids.box([center, 4.88, -depth - .27], [span + .34, .055, .30], 0x898778);
  solids.box([center, 3.85, -depth + .38], [span, .064, .052], 0x787665);
  for (let i = 0; i <= 5; i++) {
    solids.box([left + i / 5 * span, 3.57, -depth + .38], [.046, .54, .048], 0x777566);
  }
}

function worksShed(solids: VistaSolids, x: number, depth: number, width: number,
  base: number, wallTop: number, ridge: number) {
  const length = 2.7;
  const front = -depth + length * .5, rear = front - length;
  solids.box([x, (base + wallTop) * .5, -depth], [width, wallTop - base, length], 0x777f79);
  const eave = width * .5 + .13;
  const a: Vec3 = [x - eave, wallTop, front + .17], b: Vec3 = [x, ridge, front + .17];
  const c: Vec3 = [x + eave, wallTop, front + .17];
  const d: Vec3 = [a[0], wallTop, rear - .17], e: Vec3 = [x, ridge, rear - .17], f: Vec3 = [c[0], wallTop, rear - .17];
  solids.add(face(a, b, e, d), 0x75796f);
  solids.add(face(b, c, f, e), 0x878a80);
  solids.add(face(a, c, b), 0x717870);
  solids.add(face(f, d, e), 0x717870);
  solids.box([x, wallTop - .43, front + .014], [width * .71, .31, .035], 0x414d49);
  for (const offset of [-.22, 0, .22]) {
    solids.box([x + offset * width, wallTop - .43, front + .041], [.042, .34, .035], 0x858980);
  }
}

function distantWorks(solids: VistaSolids) {
  solids.box([-3.7, .53, -22.68], [21.9, 3.62, 4.66], 0x777c70);
  solids.box([2.4, 1.56, -19.98], [5.15, 2.36, .44], 0x86887b, 1);
  worksShed(solids, -1.74, 20.24, 3.22, 2.29, 4.82, 5.63);
  worksShed(solids, 1.18, 21.02, 2.54, 2.29, 5.18, 5.86);
  worksShed(solids, -8.50, 15.18, 3.85, 2.29, 4.57, 5.26);
  solids.post([-9.47, 5.24, -15.44], .135, .19, 2.8, 0x727975);
  worksShed(solids, 5.99, 7.95, 1.83, 2.04, 3.51, 3.93);

  for (const [x, depth, crown, radius] of [[1.82, 23.22, 7.64, .25], [4.57, 22.35, 6.67, .20]]) {
    const height = crown - 2.33;
    solids.post([x, crown - height * .5, -depth], radius, radius * 1.51, height, 0x707b78);
    solids.post([x, crown - .08, -depth], radius * 1.18, radius * 1.18, .19, 0x646e6a);
  }
  for (const [x, depth, height, radius] of [[4.54, 19.65, 2.20, .68], [6.11, 20.12, 1.78, .65]]) {
    solids.post([x, 2.04 + height * .5, -depth], radius, radius, height, 0x747e78, 14);
    solids.post([x, 2.09 + height, -depth], radius * .85, radius * 1.035, .12, 0x92968d, 14);
  }
}

export function addCanalVista(ctx: RenderContext): void {
  const opening = ctx.scene.sky.openings.find(({ id }) => id === 'north-aperture');
  if (!opening) return;

  const group = new THREE.Group();
  group.name = 'W1 / north canal vista';
  group.position.set(opening.at[0], 0, opening.at[2]);

  // The banks end on the north side, short of the east notch's reflected sightlines.
  const solids = new VistaSolids();
  retainingBank(solids, true);
  retainingBank(solids, false);
  solids.box([2.24, .31, -near + .22], [5.0, 2.43, .47], 0xa29275, 1);
  lockCrossing(solids);
  distantWorks(solids);
  const sun = ctx.scene.sun;
  const exteriorAir = { ...airUniforms(ctx.scene), waterline: { value: waterline } };
  const bank = solids.finish(new THREE.ShaderMaterial({
    name: 'Canal / sunlit stone and distant works',
    uniforms: {
      ...exteriorAir,
      sunlight: { value: new THREE.Color(...sun.color).multiplyScalar(sun.intensity * .32) },
    },
    vertexColors: true,
    vertexShader: masonryVertex,
    fragmentShader: masonryFragment,
  }));
  bank.name = 'Canal / banks, crossing and works';

  const water = face([westEdge(near), waterline, -near], [eastEdge(near), waterline, -near],
    [eastEdge(far), waterline, -far], [westEdge(far), waterline, -far]);
  water.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  const channel = new THREE.Mesh(water, new THREE.ShaderMaterial({
    name: 'Canal / wind-ruffled water',
    uniforms: exteriorAir,
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
  }));
  channel.name = 'Canal / water';

  group.add(bank, channel);
  ctx.world.add(group);
}
