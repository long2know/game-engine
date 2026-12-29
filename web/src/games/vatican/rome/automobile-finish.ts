import * as THREE from 'three';
import { lightDirection, movingReceiver, skyPlate } from '../../../engine/outdoor-light';
import { brush } from '../art';
import { duskHorizon } from '../dusk';
import { line, oval, wash, type Brush, type Rect } from '../museums-paint';
import { crumple, fractures, scarring } from './car-damage';
import { coachTextures, streetPanorama } from './car-paint';
import { reflectedStreet, type streetReflection } from './street-reflection';

// The paint, optics and upholstery share an atlas. Only clear glass needs a second pass.
export interface Skin { colour: number; finish?: number; tile?: Rect }
export const whiteUV = 1008 / 1024;
export const skins = {
  enamel: { colour: 0xffffff, finish: 1 },
  chrome: { colour: 0xd9dddf, finish: 2 },
  mirror: { colour: 0xa6bac4, finish: 13 },
  alloy: { colour: 0xb2b3b3, finish: 7 },
  steel: { colour: 0x797f86, finish: 7 },
  rubber: { colour: 0x26282b, finish: 11 },
  tread: { colour: 0x3f4041, finish: 11, tile: [768, 768, 256, 96] },
  tyre: { colour: 0x595957, finish: 11, tile: [768, 864, 256, 64] },
  whitewall: { colour: 0xded4be, finish: 11 },
  black: { colour: 0x0d1014 },
  canvas: { colour: 0x383331 },
  upholstery: { colour: 0xffffff, finish: 19, tile: [768, 928, 224, 96] },
  vinyl: { colour: 0x34373c, finish: 20 },
  ivory: { colour: 0xe2dcc8, finish: 10 },
  walnut: { colour: 0x884e30, finish: 16 },
  hide: { colour: 0x252629, finish: 17 },
  badge: { colour: 0x812730, finish: 18 },
  front: { colour: 0x344a56, finish: 3 },
  side: { colour: 0x263b46, finish: 3 },
  rear: { colour: 0x1c313b, finish: 3 },
  dials: { colour: 0xffffff, finish: 9, tile: [0, 256, 512, 256] },
  speedometer: { colour: 0xffffff, finish: 9, tile: [512, 256, 256, 256] },
  radio: { colour: 0xffffff, finish: 9, tile: [768, 256, 256, 256] },
  plate: { colour: 0xffffff, finish: 6, tile: [0, 512, 256, 64] },
  period: { colour: 0xffffff, finish: 6, tile: [0, 576, 256, 64] },
  trade: { colour: 0xffffff, finish: 8, tile: [0, 640, 256, 128] },
  lamp: { colour: 0xfff7dc, finish: 4, tile: [512, 768, 128, 128] },
  running: { colour: 0xf1f8ff, finish: 4, tile: [640, 768, 128, 128] },
  tail: { colour: 0xdb0b08, finish: 5, tile: [640, 768, 128, 128] },
  ruby: { colour: 0x851e17, finish: 12 },
  amber: { colour: 0xff871a, finish: 12, tile: [640, 768, 128, 128] },
  housing: { colour: 0x535963, finish: 12, tile: [640, 768, 128, 128] },
  lens: { colour: 0xe5e9e4, finish: 12, tile: [640, 768, 128, 128] },
  mesh: { colour: 0xffffff, tile: [512, 896, 256, 128] },
} satisfies Record<string, Skin>;

export function lensUV(u: number, radius: number): [number, number] {
  const a = u * 2 * Math.PI;
  return [.5 + .5 * radius * Math.cos(a), .5 + .5 * radius * Math.sin(a)];
}

function instruments(g: Brush) {
  g.save();
  g.translate(0, 256);
  g.fillStyle = '#101316'; g.fillRect(0, 0, 1024, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const x of [128, 384, 640]) {
    const old = x === 640, tach = x === 384, ink = old ? '#443626' : '#f2f8f8';
    oval(g, x, 128, 119, 119, old ? '#ede1cc' : '#879096');
    oval(g, x, 128, 115, 115, old ? '#d6c6a9' : '#101619');
    g.font = 'bold 18px sans-serif';
    for (let i = 0; i <= 45; i++) {
      const a = Math.PI * (.75 + i / 30), dx = Math.cos(a), dy = Math.sin(a);
      const r = i % 5 ? 100 : 88, colour = tach && i > 34 ? '#fc5637' : ink;
      line(g, [[x + dx * 109, 128 + dy * 109], [x + dx * r, 128 + dy * r]], colour, i % 5 ? 2 : 4);
      if (!(i % 5)) {
        g.fillStyle = colour;
        g.fillText(String(i * (tach ? .2 : 4)), x + dx * 71, 128 + dy * 71);
      }
    }
    g.fillStyle = ink; g.font = '13px sans-serif';
    g.fillText(tach ? '× 1000' : 'km/h', x, 97);
    g.fillStyle = '#242722'; g.fillRect(x - 38, 177, 76, 20);
    g.fillStyle = old ? '#e2dbc4' : '#b9e6dc'; g.font = 'bold 16px monospace';
    g.fillText(tach ? '  19°C ' : '083 216', x, 187);
    const cowl = g.createRadialGradient(x, 134, 67, x, 128, 116);
    cowl.addColorStop(0, '#10101300'); cowl.addColorStop(.87, '#10101312'); cowl.addColorStop(1, '#10101391');
    g.fillStyle = cowl; g.beginPath(); g.arc(x, 128, 115, 0, 2 * Math.PI); g.fill();
  }
  wash(g, 789, 25, 214, 104, ['#244a53', '#152328']);
  g.fillStyle = '#c4ecdf'; g.font = 'bold 25px sans-serif'; g.fillText('RADIO ROMA', 896, 62);
  g.font = 'bold 19px monospace'; g.fillText('FM   97.3', 896, 98);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = '#3c4346'; g.fillRect(789 + 36 * i, 142, 33, 26);
    g.fillStyle = '#d4ddd7'; g.fillText(String(i + 1), 805 + 36 * i, 155);
  }
  for (const x of [823, 896, 969]) {
    oval(g, x, 211, 32, 36, '#050708');
    for (let j = -3; j <= 3; j++) {
      const a = j * .54;
      line(g, [[x + 32 * Math.sin(a), 211 - 36 * Math.cos(a)],
        [x + 35 * Math.sin(a), 211 - 41 * Math.cos(a)]], '#c1ccc9', 1.7);
    }
  }
  g.restore();
}

function lettering(g: Brush, i: number) {
  g.save(); g.translate(256 * i, 512);
  const plates = ['EL 482 RC', 'FP 751 NA', 'DV 046 LT', 'GH 300 ML'];
  wash(g, 0, 0, 256, 64, ['#cecbc2', '#fffdef', '#edece5']);
  g.fillStyle = '#134393'; g.fillRect(0, 0, 23, 64); g.fillRect(233, 0, 23, 64);
  g.textAlign = 'center'; g.font = 'bold 18px sans-serif';
  g.fillStyle = '#ffffff'; g.fillText('I', 12, 50); g.fillText('RM', 244, 51, 16);
  for (const x of [12, 244]) oval(g, x, 15, 5, 5, '#ffc53d');
  g.fillStyle = '#15191e'; g.font = 'bold 48px monospace'; g.fillText(plates[i], 128, 47, 194);
  g.fillRect(0, 64, 256, 64);
  g.font = 'bold 38px sans-serif'; g.fillStyle = '#f6eee2';
  g.fillText(`ROMA  ${[614028, 889305, 395772, 268116][i]}`, 128, 110, 229);
  for (const y of [9, 73]) for (const x of [29, 227]) {
    oval(g, x, y, 2.7, 2.7, '#505254'); oval(g, x, y - .6, 1.8, 1.8, '#b4b4b3');
  }
  g.translate(0, 128);
  const ink = ['#206164', '#9e3d21', '#17436a', '#5d703b'][i];
  g.fillStyle = '#f2eedb'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = ink; g.fillRect(0, 5, 256, 8); g.fillRect(0, 89, 256, 39);
  g.font = 'italic bold 45px serif';
  g.fillText(['IDRAULICA', 'IL FORNO', 'TRASPORTI', 'FIORI'][i], 128, 60, 234);
  g.font = 'bold 18px sans-serif'; g.fillText(['RIONE', 'DI VIA LUNGA', 'PONTE', 'E GIARDINI'][i], 128, 81);
  g.fillStyle = '#fff7da'; g.fillText('R  O  M  A', 128, 115);
  g.restore();
}

function paintAtlas(high: boolean, fronts?: CanvasImageSource) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = brush(canvas);
  g.scale(canvas.width / 1024, canvas.width / 1024);
  g.fillStyle = 'white'; g.fillRect(0, 0, 1024, 1024);
  streetPanorama(g, fronts);
  instruments(g);
  for (let i = 0; i < 4; i++) lettering(g, i);
  coachTextures(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 6;
  map.wrapS = THREE.RepeatWrapping;
  map.flipY = false;
  return map;
}

const varyings = /* glsl */`
  varying vec4 vFinish;
  varying vec4 vWear;
  centroid varying vec2 vDoor, vGrain;
  flat varying float vPart;
`;

// Each moving fitting carries its pivot once in the model, not a matrix per instance.
export const fitting = { door: 1, wheel: 2, steering: 3, speed: 4, revs: 5, caliper: 6 };
const mechanism = /* glsl */`
  attribute vec4 mount;
  attribute vec4 motor;
  attribute vec4 controls;
  ${crumple}
  varying vec4 vStreet;
  void locateStreet(vec3 local) {
    vStreet.xyz = mat3(modelMatrix) * (mat3(instanceMatrix) * local);
    vStreet.w = dot(instanceMatrix[3].xz, vec2(.004, -.006));
  }
  mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  vec3 articulate(vec3 v) {
    if (mount.x == ${fitting.door}.) v.xz = mat2(controls.x, controls.y, -controls.y, controls.x) * v.xz;
    else if (mount.x == ${fitting.wheel}. || mount.x == ${fitting.caliper}.) {
      if (mount.x == ${fitting.wheel}.) v.yz = mat2(motor.x, motor.y, -motor.y, motor.x) * v.yz;
      if (mount.w < 0.) v.xz = turn(controls.z) * v.xz;
    } else if (mount.x == ${fitting.steering}.) {
      v.yz = turn(.34) * v.yz;
      v.xy = turn(-2. * controls.z) * v.xy;
      v.yz = turn(-.34) * v.yz;
    } else if (mount.x == ${fitting.speed}. || mount.x == ${fitting.revs}.) {
      float gauge = mount.x == ${fitting.speed}. ? controls.w / 50. : step(.5, motor.z) * (.104 + .015 * controls.w);
      v.xy = turn(-4.71239 * min(1., gauge)) * v.xy;
    }
    return v;
  }
`;

const reflection = /* glsl */`
  varying vec4 vStreet;
  // Near a narrow tube's silhouette each pixel can span most of the
  // panorama. A coarser mip would bleed in the adjacent instrument tiles.
  vec3 reflectedBand(vec3 eyeRay, vec3 n, float footprint) {
    float altitude = dot(reflect(-eyeRay, n), viewMatrix[1].xyz);
    float spread = min(1., .095 + 1.46 * footprint);
    float horizon = smoothstep(.19 - spread, .19 + spread, altitude);
    return mix(vec3(.181, .158, .139), vec3(.769, .868, 1.02), mix(horizon, .436, smoothstep(.47, 1.19, footprint)));
  }
  vec3 streetLight(sampler2D atlas, vec3 eyeRay, vec3 n, float rough, vec3 sun) {
    vec3 reflected = inverseTransformDirection(reflect(-eyeRay, n), viewMatrix);
    // Finite-distance facades slide across the car as it travels. Use the ray
    // footprint rather than longitude derivatives across the panorama seam.
    vec3 ray = normalize(reflected + .067 * (vStreet.xyz - vec3(0., 1., 0.)));
    vec2 scan = vec2(.5 + atan(ray.x, ray.z) * .15915494 + vStreet.w, .194 - .178 * max(-.245, ray.y));
    float pixel = max(length(dFdx(ray)), length(dFdy(ray)));
    float size = float(textureSize(atlas, 0).x);
    float level = log2(max(1., size * min(.0234, max(.24 * pixel, .149 * rough * rough))));
    vec3 street = textureLod(atlas, scan, level).rgb;
    street *= (.95 + 1.24 * street) * (.67 + .33 * smoothstep(-.64, .03, ray.y));
    float haze = pow(max(.0, dot(reflected, sun)), 19.) * smoothstep(.38, .75, ray.y);
    return street + vec3(.52, .405, .28) * haze;
  }
`;

const carEnvironment = /* glsl */`
  uniform sampler2D clouds;
  uniform bool hasClouds;
  ${skyPlate}
  ${reflectedStreet}
  vec3 carLight(sampler2D atlas, vec3 point, vec3 eye, vec3 n, float rough) {
    vec3 ray = inverseTransformDirection(reflect(-eye, n), viewMatrix);
    vec3 street = streetLight(atlas, eye, n, rough, lightDirection);
    float pixel = max(length(dFdx(ray)), length(dFdy(ray)));
    if (outbreak) street *= vec3(.074, .103, .164);
    else if (dusk) {
      street *= vec3(.319, .364, .496);
      street += eveningSky(ray) * smoothstep(.11, .83, ray.y);
    } else if (ray.y > .19) {
      // A roof sees the distant sky, not the tops of the shopfronts.
      // Filter by angular spread, not by a discontinuous longitude.
      float mu = max(.0, dot(ray, lightDirection));
      vec2 uv = cloudUv(ray, lightDirection, weatherTime, mu);
      float cone = max(pixel, .67 * rough * rough);
      float mip = log2(max(1., .159 * float(textureSize(clouds, 0).x) * cone));
      vec3 sky = hasClouds ? daylightSky(textureLod(clouds, uv, mip).rgb, uv.y) : openSky(ray.y);
      sky += vec3(.95, .83, .72) * pow(mu, 24.);
      street = mix(street, sky, smoothstep(.19, .59, ray.y));
    }
    return streetReturn(street, point, eye, n, rough);
  }
`;

// Non-instanced fairings and chrome use the same finite-distance street
// reflection as the cars. The panorama is not an albedo texture.
export function bikeFinish(m: THREE.MeshStandardMaterial, atlas: THREE.Texture) {
  m.map = atlas;
  m.userData.localWear = true;
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec4 vStreet;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        vStreet.xyz = mat3(modelMatrix) * position;
        vStreet.w = dot(modelMatrix[3].xz, vec2(.004, -.006));
        vMapUv = position.zy + vec2(.61, -.32) * position.x;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${reflection}`)
      .replace('#include <map_fragment>', '')
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        vec4 dust = texture2D(strata, 2.91 * vMapUv);
        vec2 marks = vec2(.25 + .181 * vMapUv.x, .975 - .228 * clamp(vMapUv.y, .0, .93));
        float splash = (1. - texture2D(map, marks).g) * (.43 + .57 * dust.g);
        float chips = smoothstep(.76, .94, dust.a + .29 * (dust.g - .5));
        float scuff = smoothstep(.63, .83, .55 * dust.g + .45 * dust.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.104, .081, .064), .62 * splash + .38 * chips);
        diffuseColor.rgb *= 1. + .116 * (dust.b - .5) - .13 * scuff;
        roughnessFactor += .21 * splash + .105 * (dust.b - .5) + .137 * scuff;
      `)
      .replace('#include <lights_physical_fragment>', /* glsl */`
        #include <lights_physical_fragment>
        float footprint = max(length(dFdx(nonPerturbedNormal)), length(dFdy(nonPerturbedNormal)));
        float roll = smoothstep(.042, .309, footprint) * smoothstep(.33, .62, metalnessFactor);
        material.roughness = mix(material.roughness, .49, .83 * roll);
      `)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        #include <lights_fragment_maps>
        vec3 reflection = streetLight(map, geometryViewDir, nonPerturbedNormal, .61 * material.roughness, lightDirection);
        vec3 broad = reflectedBand(geometryViewDir, nonPerturbedNormal, footprint);
        reflection = mix(reflection, broad, .82 * roll);
        if (outbreak) reflection *= vec3(.074, .103, .164);
        if (dusk) reflection *= vec3(.34, .365, .518);
        radiance = mix(radiance, reflection, .91 - .37 * splash);
        reflectedLight.directSpecular *= 1. - .81 * roll;
        reflectedLight.directDiffuse *= 1. - .28 * roll;
        irradiance = mix(irradiance, .56 * irradiance + .77 * reflection, roll);
      `)
      .replace('#include <opaque_fragment>', /* glsl */`
        #include <opaque_fragment>
        bool diffuseSkin = false;
        ${movingReceiver}
      `);
  };
}

export function glazing(atlas: THREE.Texture, probe: ReturnType<typeof streetReflection>) {
  return new THREE.ShaderMaterial({
    name: 'Roma / cristalli', vertexColors: true,
    uniforms: { ...probe.uniforms, atlas: { value: atlas }, lightDirection: { value: lightDirection },
      clouds: { value: null }, hasClouds: { value: false }, weatherTime: { value: 0 },
      outbreak: { value: false }, dusk: { value: false } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */`
      ${mechanism}
      centroid varying vec3 toEye, surface, tint;
      centroid varying vec3 pane;
      void main() {
        mat4 mv = modelViewMatrix * instanceMatrix;
        vec3 local = mount.yzw + articulate(crumple(position) - mount.yzw);
        locateStreet(local);
        vec4 p = mv * vec4(local, 1.);
        surface = mat3(mv) * articulate(normal);
        toEye = -p.xyz;
        tint = color;
        pane = vec3(uv, normal.z);
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: /* glsl */`
      #include <common>
      ${reflection}
      ${fractures}
      uniform sampler2D atlas;
      uniform bool outbreak, dusk;
      uniform vec3 lightDirection;
      uniform float weatherTime;
      ${duskHorizon}
      ${carEnvironment}
      centroid varying vec3 toEye, surface, tint;
      centroid varying vec3 pane;
      void main() {
        vec3 eye = normalize(toEye), n = normalize(surface);
        float facing = dot(eye, n);
        float edge = pow(1. - min(1., abs(facing)), 5.);
        float band = smoothstep(.83, 1., pane.y);
        vec2 margin = min(pane.xy, 1. - pane.xy);
        // Resolve the frit around the glass as an area, not at the
        // centre of each pixel. Mip out the dots before they shimmer.
        vec2 footprint = max(fwidth(pane.xy), vec2(.0003));
        vec2 edgeWidth = (.015 - margin) / footprint;
        float border = saturate(.5 + max(edgeWidth.x, edgeWidth.y));
        vec2 pattern = pane.xy * vec2(156., 69.);
        vec2 dots = fract(pattern) - .5;
        float distanceToEdge = min(margin.x, margin.y);
        float fade = 1. - smoothstep(.018, .047, distanceToEdge);
        float spot = 1. - smoothstep(.12, .39, length(dots));
        float frit = fade * mix(spot, .23, smoothstep(.23, .85, length(fwidth(pattern))));
        float tinting = 1. - smoothstep(.011, .034, tint.r);
        vec3 sky = carLight(atlas, cameraPosition - toEye * mat3(viewMatrix), eye, n, .082);
        // Two interfaces reflect about 8% head-on. Absorption tints only
        // transmitted light; keep the reflection independent of the tint.
        float fresnel = .079 + .88 * edge;
        float absorb = .119 + .284 * tinting + .173 * band;
        float film = fresnel + (1. - fresnel) * absorb;
        vec3 glass = mix(tint * (1. - .48 * band), sky, fresnel / film);
        float dust = 1. - texture2D(atlas, vec2(.012 + .476 * pane.x, .978 - .195 * pane.y)).g;
        float deposit = dust * (1. - smoothstep(.0, .24, min(margin.x, pane.y)));
        glass = mix(glass, vec3(.31, .273, .23), .25 * deposit);
        film += .157 * deposit;
        float wire = 13. * pane.y;
        float width = max(.004, fwidth(wire));
        float heat = (1. - smoothstep(.0, width, abs(fract(wire) - .5))) * min(1., .013 / width);
        if (pane.z > .5) glass = mix(glass, vec3(.24, .108, .042), heat);
        // Inside the car the glass reflects the darker cabin, not a second skyline.
        if (facing < .0) { film = .046 + .054 * tinting; glass = tint; }
        if (vCrash.w < 0.) {
          float crack = fractures();
          glass = mix(glass, vec3(.61, .77, .83), crack);
          film = mix(film, .83, crack);
        }
        float ceramic = mix(frit, 1., border);
        gl_FragColor = vec4(glass * (1. - .67 * ceramic), min(.98, film + .34 * ceramic));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function carFinish(high: boolean, fronts: CanvasImageSource | undefined, probe: ReturnType<typeof streetReflection>) {
  const material = new THREE.MeshPhysicalMaterial({
    name: 'Roma / carrozzeria', vertexColors: true, side: THREE.DoubleSide, map: paintAtlas(high, fronts),
    clearcoat: 1, clearcoatRoughness: .096,
  });
  material.userData.noShadow = true;
  material.userData.movingShadow = true;
  material.userData.localWear = true;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, probe.uniforms, { hasClouds: { value: !!fronts } });
    shader.vertexShader = `${varyings}
      ${mechanism}
    ${shader.vertexShader}`.replace('#include <color_vertex>', /* glsl */`
      vColor = vec4(color, 1.);
      vFinish = vec4(.78, 0., 0., 0.);
      vWear = vec4(.25 + .078 * position.z + .045 * position.x, .985 - .219 * min(1., position.y), 0., 1.);
      float part = coach.x;
      vPart = part;
      vGrain = position.xy + vec2(.69, -.47) * position.z;
      vDoor = part == 1. && uv.y < .0 ? uv + vec2(.0, 2.) : vec2(2.);
      if (part == 1. || part == 10. || (part == 8. && mod(motor.w, 5.) < 2.)) {
        vMapUv = vec2(${whiteUV});
        if (part != 10.) vColor.rgb *= instanceColor;
        float age = mod(motor.w, 7.) / 6.;
        float chroma = max3(instanceColor) - min(instanceColor.r, min(instanceColor.g, instanceColor.b));
        float pearl = part == 10. ? .0 : 1. - smoothstep(.05, .45, chroma);
        vWear.x += .005 * (mod(motor.w, 8.) - 4.);
        vWear.z = (.32 + .51 * age) * (1. - smoothstep(.28, .97, position.y));
        vFinish = vec4(.298 + .104 * age, .087 + .27 * pearl, .99 - .17 * age, 0.);
      } else if (part == 2.) vFinish = vec4(.137, .97, 0., 0.);
      else if (part == 3.) {
        vMapUv = vec2(${whiteUV});
        vFinish = vec4(.186, .14, .96, 0.);
      }
      else if (part == 4.) vFinish = vec4(.198, .57, .97, 1.48 * step(.5, motor.z));
      else if (part == 5.) vFinish = vec4(.238, .11, .81, .065 * motor.z + 1.86 * step(1.5, motor.z));
      else if (part == 6. || part == 8.) vMapUv.x += mod(motor.w, 4.) * .25;
      else if (part == 7.) vFinish = vec4(.336, .76, 0., 0.);
      else if (part == 9.) vFinish = vec4(.57, .08, 0., .61 * step(.5, motor.z));
      else if (part == 11.) vFinish = vec4(.647, .0, .0, .0);
      else if (part == 12.) vFinish = vec4(.254, .21, .79, .0);
      else if (part == 13.) vFinish = vec4(.073, .99, .0, .0);
      else if (part == 15.) vFinish = vec4(.92, .0, .0, -.01);
      else if (part == ${skins.upholstery.finish}.) vFinish = vec4(.81, .0, .0, .0);
      else if (part == ${skins.vinyl.finish}.) vFinish = vec4(.57, .0, .0, .0);
      else if (part == ${skins.badge.finish}.) {
        vWear.xyz = vec3(uv, -3.);
        vFinish = vec4(.31, .14, .78, .0);
        vMapUv = vec2(${whiteUV});
      } else if (part == 16. || part == 17.) {
        vWear.xy = uv;
        vWear.z = part == 16. ? -1. : -2.;
        vFinish = part == 16. ? vec4(.346, .02, .72, .0) : vec4(.51, .0, .19, .0);
        vMapUv = vec2(${whiteUV});
      }
      if (part == 4. || part == 5.) {
        float dead = smoothstep(.19, .52, max(condition.y, part == 4. ? zones.x : zones.y));
        vColor.rgb *= 1. - .93 * dead;
        vFinish.w *= 1. - dead;
      } else if (part == 9.) vFinish.w *= 1. - condition.y;
    `).replace('#include <beginnormal_vertex>', /* glsl */`
      #include <beginnormal_vertex>
      objectNormal = articulate(objectNormal);
    `).replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = mount.yzw + articulate(crumple(position) - mount.yzw);
      locateStreet(transformed);
      vWear.w = .68 + .32 * smoothstep(.11, .62, transformed.y);
      if (mount.x == ${fitting.wheel}. || mount.x == ${fitting.caliper}.) {
        // The wheel rotates through the shade of the arch and the road contact.
        float h = transformed.y / mount.z;
        vWear.w *= 1. - .52 * smoothstep(1.32, 1.94, h);
        vColor.rgb *= .59 + .41 * vWear.w;
      }
    `);
    shader.fragmentShader = varyings + fractures + shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${reflection}`)
      .replace('void main() {', `${carEnvironment}\nvoid main() {`)
      .replace('#include <metalnessmap_fragment>', /* glsl */`
      #include <metalnessmap_fragment>
      float dirt = .0;
      if (vWear.z > .0) {
        float residue = 1. - texture2D(map, vWear.xy).g;
        vec2 grit = texture2D(strata, vWear.xy * vec2(13., 4.7)).ba;
        dirt = vWear.z * saturate(residue * (.95 + .69 * grit.x) + .22 * smoothstep(.48, .84, grit.y));
      }
      if (outbreak && vFinish.z > .0) {
        vec3 ash = texture2D(strata, vWear.xy * vec2(2.3, 1.7)).rgb;
        float soot = smoothstep(.28, .77, .57 * ash.r + .28 * ash.g + .15 * ash.b);
        dirt = max(dirt, .21 + .65 * soot);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.124, .092, .068), dirt);
      roughnessFactor = vFinish.x + .39 * dirt;
      metalnessFactor = vFinish.y * (1. - dirt);
      float grainHeight = .0;
      bool lacquer = vPart == ${skins.enamel.finish}. || vPart == ${skins.ivory.finish}.;
      bool textile = vPart == ${skins.upholstery.finish}.;
      bool vinyl = vPart == ${skins.vinyl.finish}.;
      if (lacquer) {
        // Keep metallic grain fixed to the uncrumpled panel. At street
        // distances the mip chain averages it into the base coat.
        vec2 fleck = texture2D(strata, vGrain * 14.).ab - .5;
        float pearl = smoothstep(.07, .37, metalnessFactor);
        float visible = 1. - smoothstep(.001, .006, length(fwidth(vGrain)));
        diffuseColor.rgb *= 1. + (.018 + .049 * pearl) * fleck.x * visible;
        roughnessFactor += .047 * fleck.y * visible;
      } else if (vinyl || textile) {
        vec2 nap = texture2D(strata, vGrain * vec2(5.7, 7.1)).ba - .5;
        diffuseColor.rgb *= 1. + .164 * nap.x + .081 * nap.y;
        roughnessFactor += .12 * nap.y;
        grainHeight = (vinyl ? .000112 : .000216) * nap.x;
      } else if (vWear.z < -2.5) {
        // The enamel horn button spans only a few dozen pixels. Filter
        // the brass aqueduct and rim in its own turning plane, rather
        // than drawing the wires separately at sub-pixel widths.
        vec2 p = vWear.xy;
        vec2 arch = vec2((abs(p.x) - .3) / .258, max(.0, p.y + .15) / .4);
        float bridge = max(abs(length(arch) - 1.) * .27, -.4 - p.y);
        float rail = max(abs(p.y - .45), abs(p.x) - .55);
        float edge = abs(length(p) - .842);
        float outline = min(min(bridge, rail), edge);
        float pixel = clamp(.52 * length(fwidth(p)), .014, .32);
        float brass = (1. - smoothstep(.047 - pixel, .047 + pixel, outline)) * min(1., .137 / pixel);
        diffuseColor.rgb *= 1.04 - .36 * smoothstep(.64, .99, length(p));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.721, .505, .213), brass);
        metalnessFactor += .61 * brass;
        grainHeight = .00034 * brass;
      } else if (vWear.z < .0) {
        // Unwrap both distances around the torus. Grain must turn with
        // the wheel, not with the camera or the world-space weather.
        vec2 p = vWear.xy;
        vec4 pores = texture2D(strata, p * vec2(10., 1.)) - .5;
        vec4 fibres = texture2D(strata, p * vec2(2., 1.) + .011 * pores.rg) - .5;
        float hold = pow2(sin(6.283185 * p.x + .19)) * (.44 + .61 * fibres.g);
        if (vWear.z > -1.5) {
          float wood = sin(p.y * 87.9646 + 5.1 * fibres.r + 2.1 * fibres.g + .52 * pores.r);
          diffuseColor.rgb *= 1. + vec3(.27, .36, .41) * (wood + .83 * fibres.b) + .32 * pores.a;
          roughnessFactor += .086 * wood - .1 * hold;
          grainHeight = .000033 * wood;
        } else {
          float pit = smoothstep(.18, .39, pores.a + .51 * fibres.b);
          diffuseColor.rgb *= 1. + .42 * fibres.b - .45 * pit + .66 * pores.a;
          roughnessFactor += .27 * pores.g - .216 * hold;
          grainHeight = .000071 * (pores.a - pit);
        }
      }
      ${scarring}
    `).replace('#include <normal_fragment_begin>', /* glsl */`
      #include <normal_fragment_begin>
      // Neighbouring pixels can straddle the edge of a dent. Taking these
      // derivatives only on the dented side can spread NaNs through the HDR mips.
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      if (vWear.z < .0 || vinyl || textile) {
        vec3 u = cross(dy, normal), v = cross(normal, dx);
        float area = dot(dx, u);
        vec3 slope = u * dFdx(grainHeight) + v * dFdy(grainHeight);
        normal = normalize(max(1e-10, abs(area)) * normal - sign(area) * slope);
        nonPerturbedNormal = normal;
      }
      if (vCrash.w >= 0. && vCrash.z > 0.) {
        vec3 fold = cross(dx, dy);
        fold *= inversesqrt(max(dot(fold, fold), 1e-18));
        normal = normalize(mix(normal, fold, min(.87, 1.58 * vCrash.z)));
        nonPerturbedNormal = normal;
      }
    `).replace('#include <lights_physical_fragment>', /* glsl */`
      #include <lights_physical_fragment>
      // Filter the narrow specular lobe across the footprint of a
      // polished rim. A single bright pixel on a thin rail flickers.
      float curvature = max(length(dFdx(nonPerturbedNormal)), length(dFdy(nonPerturbedNormal)));
      float polish = smoothstep(.49, .79, metalnessFactor);
      float micro = polish * smoothstep(.019, .168, curvature);
      material.roughness = mix(material.roughness, .49, .83 * micro);
      material.clearcoat *= vFinish.z * (1. - dirt) * (1. - scuff);
      float paintSpread = smoothstep(.014, .097, curvature);
      material.clearcoatRoughness = min(1., material.clearcoatRoughness + .44 * dirt + .12 * (1. - vFinish.z)
        + .32 * scuff + .13 * paintSpread);
    `).replace('#include <lights_fragment_maps>', /* glsl */`
      #include <lights_fragment_maps>
      // Feed the reflection into Three's two BRDF lobes before Fresnel and
      // energy conservation, not as a bright decal over the finished paint.
      if (vFinish.z > .0 || vFinish.y > .5) {
        float gloss = vFinish.z > .0 ? material.clearcoatRoughness : material.roughness;
        vec3 street = carLight(map, tourPoint, geometryViewDir, nonPerturbedNormal, gloss);
        vec3 broad = reflectedBand(geometryViewDir, nonPerturbedNormal, curvature);
        if (outbreak) broad *= vec3(.074, .103, .164);
        if (dusk) broad *= vec3(.319, .364, .496);
        street = mix(street, broad, .91 * micro * (1. - vFinish.z));
        // The side panels see reflected pavement and shaded wheels,
        // not the same sky exposure as the roof and bonnet.
        float rim = 1. - smoothstep(.17, .71, abs(vcN.y));
        float shade = 1. - smoothstep(.11, .76, vStreet.y);
        street *= 1. - rim * shade * .31;
        irradiance *= 1. - .33 * rim * shade;
        // The pigment scatters a broad return under a continuous, much
        // sharper dielectric film. Keep those lobes separate on dark cars.
        vec3 base = lacquer ? mix(street, broad, .51 + .34 * dirt) : street;
        radiance = mix(radiance, base, .39 + .57 * metalnessFactor);
        clearcoatRadiance = street * vWear.w;
      }
      float access = vWear.w;
      if (vFinish.w < .0) {
        // The wheel well sees a narrow strip of ground, not open sky.
        access *= .23;
        reflectedLight.directSpecular *= .036;
        reflectedLight.directDiffuse *= .16;
      }
      irradiance *= access;
      radiance *= access;
    `).replace('#include <aomap_fragment>', /* glsl */`
      #include <aomap_fragment>
      // Once opposing sides of a rolled moulding cover the same pixel,
      // integrate their light instead of alternating sky and road.
      float strip = smoothstep(.064, .34, curvature) * polish;
      reflectedLight.directSpecular *= 1. - .93 * strip;
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular,
        vWear.w * diffuseColor.rgb * (.23 * irradiance + .47 * radiance), strip);
    `).replace('#include <opaque_fragment>', /* glsl */`
      outgoingLight += max(.0, vFinish.w) * diffuseColor.rgb * (dusk ? 3.6 : 1.);
      // Integrate the gap over the current pixel. A black tube as thin
      // as the seam breaks up on a receding car and can also z-fight.
      float joint = max(abs(vDoor.x - .5) - .5, -vDoor.y);
      float span = clamp(1.33 * fwidth(joint), .0006, .096);
      float gap = max(.0, min(joint + .5 * span, .0039) - max(joint - .5 * span, -.0039)) / span;
      float lip = 1. - smoothstep(.002, .009 + .44 * span, abs(joint));
      outgoingLight *= 1. - .78 * gap - .146 * lip;
      #include <opaque_fragment>
      bool diffuseSkin = false;
      ${movingReceiver}
    `);
  };
  return material;
}

export const footprint = { track: .585, wheelbase: .49 };

export function contactShade() {
  const w = 128, h = 256, data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = Math.abs((2 * i + 1) / w - 1), y = Math.abs((2 * j + 1) / h - 1);
    const ambient = .77 * (1 - THREE.MathUtils.smoothstep((x ** 5 + y ** 5) ** .2, .41, .977));
    const dx = x - footprint.track, dz = y - footprint.wheelbase;
    const tyre = .55 * Math.exp(-36 * dx * dx - 83 * dz * dz) + .44 * Math.exp(-112 * dx * dx - 606 * dz * dz);
    const p = 4 * (i + j * w);
    data[p] = 2; data[p + 1] = 2; data[p + 2] = 3;
    data[p + 3] = Math.round(255 * (ambient + tyre * (1 - ambient)));
  }
  const map = new THREE.DataTexture(data, w, h);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.userData.noShadow = true;
  return material;
}
