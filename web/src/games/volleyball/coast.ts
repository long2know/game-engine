import * as THREE from 'three';
import { randomStream } from '../football/stadium-art';
import { Panels, type Point } from '../football/stadium-geometry';

const vertex = /* glsl */`
  varying vec3 point;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    point = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Work in display colours for both halves of the horizon. The sun path uses
// the actual view ray, so the reflection travels with the broadcast boom.
const horizon = /* glsl */`
  varying vec3 point;
  uniform float time;
  uniform sampler2D field;
  const vec3 sun = vec3(.606, .061, -.793);
  float grain(vec2 p) { return texture2D(field, p / 128.).r; }
  float haze(vec2 p) {
    return .52 * grain(p) + .28 * grain(p * 2.18) + .14 * grain(p * 5.12) + .06 * grain(p * 11.4);
  }
`;

const sky = horizon + /* glsl */`
  void main() {
    vec3 ray = normalize(point - cameraPosition);
    float h = max(.0, ray.y);
    float d = length(ray - sun);
    vec3 color = mix(vec3(1., .684, .416), vec3(.978, .343, .398), smoothstep(-.01,.14,h));
    color = mix(color, vec3(.47,.292,.56), smoothstep(.093,.311,h));
    color = mix(color, vec3(.066,.143,.334), smoothstep(.28,.64,h));
    vec2 skyUV = ray.xz / (h + .073);
    vec2 uv = vec2(skyUV.x * .84 + time * .012, skyUV.y * 2.25);
    float vapor = haze(uv + vec2(17.,5.));
    float bank = smoothstep(.46,.66,vapor) * smoothstep(.018,.132,h);
    vec3 coral = mix(vec3(1.,.652,.383), vec3(.383,.19,.372), smoothstep(.48,.69,vapor));
    color = mix(color,coral,.85 * bank);
    color += vec3(.21,.124,.043) * smoothstep(.49,.599,haze(uv*2.3)) * smoothstep(.03,.25,h);
    color += vec3(.44,.317,.113) * exp(-d*4.2) + vec3(.91,.52,.238) * exp(-d*15.);
    color = mix(color,vec3(1.,.997,.855),1.-smoothstep(.033,.0348,d));
    gl_FragColor = vec4(color,1.);
  }
`;

const sea = horizon + /* glsl */`
  void main() {
    vec3 ray = normalize(point - cameraPosition);
    vec2 p = mat2(.903,.43,.43,-.903) * point.xz;
    float t = time * .37;
    float d = p.y - 11.4 + .44 * sin(.57 * p.x + t) + .21 * sin(t * 2.7 + .81 * p.x);
    if (d < 0.) discard;
    p.y += .24*sin(.68*p.x - t) + .14*sin(p.x*1.31 + p.y*.71 + t);
    float wash = grain(vec2(p.x*2., p.y * 3. + t*1.51));
    float chop = grain(vec2(p.x * 1.19,p.y*4.4 + t*1.9));
    float wave = .52*chop + .48*grain(vec2(p.x*2.86 + t, p.y*8.6 + t*2.3));
    float depth = smoothstep(0.,15.,d);
    float grazing = 1. - smoothstep(.004,.187,abs(ray.y));
    vec3 color = mix(vec3(.18,.662,.658),vec3(.088,.276,.429),depth);
    vec3 reflection = mix(vec3(.43,.294,.522),vec3(.945,.576,.492),wave);
    color = mix(color,reflection, grazing * (.46 + .53*wave));
    color += (wave-.52)*vec3(.4,.41,.37);
    float light = distance(normalize(ray.xz),sun.xz);
    float glitter = exp(-light*light*54.) * smoothstep(.48,.76,wave);
    color += vec3(.63,.225,.075)*exp(-light*light*12.) * (.45 + grazing);
    color += vec3(1.51,1.12,.494)*glitter;
    float crest = abs(sin(.93*d + t*2.1 + .245*sin(p.x) + .21*chop));
    float surf = (1.-smoothstep(.02,.19,crest)) * (1.-smoothstep(1.,9.,d));
    surf = max(surf,1.-smoothstep(.09,.85,d));
    surf += .39*smoothstep(.678,.84,wave)*smoothstep(.03,.14,abs(ray.y));
    color = mix(color,vec3(1.,.91,.799),surf*(.43 + .57 * wash));
    gl_FragColor = vec4(color,1.);
  }
`;

function islands(scene: THREE.Scene) {
  const silhouettes = new Panels(), rand = randomStream(381);
  const here = (a: number, r: number, h: number): Point => [Math.sin(a) * r, h, -Math.cos(a) * r];
  for (const [from, to, radius, height, color] of [
    [-1.7, .47, 146, 14, 0xaa637c], [.92, 2.46, 146, 19, 0x9a5571],
    [-1.75, .25, 91, 6, 0x673f65], [1.17, 2.56, 82, 7, 0x603956],
  ]) {
    let prev = 0;
    for (let i = 1; i <= 146; i++) {
      const a = THREE.MathUtils.lerp(from, to, i / 146);
      const b = a - (to - from) / 146;
      const y = height * Math.sin(Math.PI * i / 146) ** .65 *
        (.59 + .23 * Math.sin(a * 17) + .14 * Math.cos(a * 31) + .13 * rand());
      silhouettes.quad(here(b, radius, -.6), here(a, radius, -.6), here(a, radius, y), here(b, radius, prev), color, 1.28);
      prev = y;
    }
  }
  for (const [a, r, size] of [[-.12, 48, .82], [.36, 58, 1.1], [.405, 64, .63], [.962, 56, 1], [1.49, 49, .87]]) {
    const boat = (x: number, y: number) => here(a + x * size / r, r, y * size - .12);
    silhouettes.quad(boat(-1.12, 0), boat(.89, 0), boat(1.29, .28), boat(-1.38, .28), 0x3f3447);
    silhouettes.quad(boat(-1.13, .45), boat(-.15, .45), boat(-.15, 3.73), boat(-.19, 3.71), 0xffd695, .72);
    silhouettes.quad(boat(-.06, .45), boat(1.52, .62), boat(.05, 3.41), boat(-.06, 3.62), 0xf7ab76, .61);
    silhouettes.quad(boat(-.15, .1), boat(-.09, .1), boat(-.09, 3.85), boat(-.15, 3.85), 0x432f47);
  }
  silhouettes.add(scene, null, 0, true).material.fog = false;
}

export function coast(scene: THREE.Scene, low: boolean) {
  const key = new THREE.DirectionalLight(0xffc582, 3.5);
  key.position.set(11, 7.7, -14.5);
  key.castShadow = !low;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 10, bottom: -9, near: .15, far: 41 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.intensity = .81;
  key.shadow.normalBias = .012;
  key.shadow.bias = -.00012;
  key.shadow.radius = 2.4;
  const fill = new THREE.DirectionalLight(0xffe2ee, 1.05);
  fill.position.set(-9, 7, 11);
  scene.add(key, key.target, fill, new THREE.HemisphereLight(0xffe9fa, 0xee9479, 1.69));
  scene.fog = new THREE.Fog(0xf58c79, 19, 74);

  const rand = randomStream(137), bytes = new Uint8Array(128 * 128);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(256 * rand());
  const noise = new THREE.DataTexture(bytes, 128, 128, THREE.RedFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.generateMipmaps = true;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.anisotropy = low ? 1 : 4;
  noise.needsUpdate = true;
  const uniforms = { time: { value: 0 }, field: { value: noise } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(347, 48, 24), new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: sky, side: THREE.BackSide, depthWrite: false, uniforms, toneMapped: false,
  }));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(570, 570).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: sea, uniforms, toneMapped: false,
  }));
  water.position.y = -.19;
  dome.renderOrder = -4;
  scene.add(dome, water);
  islands(scene);
  return (seconds: number) => { uniforms.time.value = seconds; };
}
