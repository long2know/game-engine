import * as THREE from 'three';
import { brush } from '../art';
import { lightDirection } from '../daylight';
import { line, oval, wash, type Brush, type Rect } from '../museums-paint';
import { crumple, fractures, scarring } from './car-damage';
import { coachTextures, streetPanorama } from './car-paint';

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
  upholstery: { colour: 0xffffff, tile: [768, 928, 224, 96] },
  ivory: { colour: 0xe2dcc8, finish: 10 },
  front: { colour: 0x344a56, finish: 3 },
  side: { colour: 0x263b46, finish: 3 },
  rear: { colour: 0x1c313b, finish: 3 },
  dials: { colour: 0xffffff, finish: 9, tile: [0, 256, 512, 256] },
  speedometer: { colour: 0xffffff, finish: 9, tile: [512, 256, 256, 256] },
  radio: { colour: 0xffffff, finish: 9, tile: [768, 256, 256, 256] },
  plate: { colour: 0xffffff, finish: 6, tile: [0, 512, 256, 64] },
  period: { colour: 0xffffff, finish: 6, tile: [0, 576, 256, 64] },
  trade: { colour: 0xffffff, finish: 8, tile: [0, 640, 256, 128] },
  lamp: { colour: 0xfff7dc, finish: 4, tile: [512, 768, 256, 128] },
  tail: { colour: 0xdb0b08, finish: 5, tile: [512, 768, 256, 128] },
  ruby: { colour: 0x851e17, finish: 12 },
  amber: { colour: 0xff871a, finish: 12 },
  lens: { colour: 0xe5e9e4, finish: 12, tile: [512, 768, 256, 128] },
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
    oval(g, x, 211, 29, 29, '#717b7e'); oval(g, x, 211, 24, 24, '#232629');
    line(g, [[x - 10, 192], [x - 6, 200]], '#ebd7b4', 4);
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

function paintAtlas(high: boolean, fronts: CanvasImageSource) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = high ? 1024 : 512;
  const g = brush(canvas);
  g.scale(canvas.width / 1024, canvas.width / 1024);
  g.fillStyle = 'white'; g.fillRect(0, 0, 1024, 1024);
  streetPanorama(g, fronts);
  instruments(g);
  for (let i = 0; i < 4; i++) lettering(g, i);
  coachTextures(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.flipY = false;
  return map;
}

const varyings = /* glsl */`
  varying vec4 vFinish;
  varying vec4 vWear;
`;

// Each moving fitting carries its pivot once in the model, not a matrix per instance.
export const fitting = { door: 1, wheel: 2, steering: 3, speed: 4, revs: 5 };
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
    else if (mount.x == ${fitting.wheel}.) {
      v.yz = mat2(motor.x, motor.y, -motor.y, motor.x) * v.yz;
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
  uniform vec3 coachSun;
  vec3 streetLight(sampler2D atlas, vec3 eyeRay, vec3 n, float rough) {
    vec3 reflected = inverseTransformDirection(reflect(-eyeRay, n), viewMatrix);
    // Finite-distance facades slide across the car as it travels. Use the ray
    // footprint rather than longitude derivatives across the panorama seam.
    vec3 ray = normalize(reflected + .067 * (vStreet.xyz - vec3(0., 1., 0.)));
    vec2 scan = vec2(.5 + atan(ray.x, ray.z) * .15915494 + vStreet.w, .194 - .178 * max(-.245, ray.y));
    float pixel = max(length(dFdx(ray)), length(dFdy(ray)));
    float size = float(textureSize(atlas, 0).x);
    float level = log2(max(1., size * min(.015625, max(.16 * pixel, .13 * rough * rough))));
    vec3 street = textureLod(atlas, scan, level).rgb;
    street *= (.95 + 1.24 * street) * (.67 + .33 * smoothstep(-.64, .03, ray.y));
    float haze = pow(max(.0, dot(reflected, coachSun)), 19.) * smoothstep(.38, .75, ray.y);
    return street + vec3(.52, .405, .28) * haze;
  }
`;

// Non-instanced fairings and chrome use the same finite-distance street
// reflection as the cars. The panorama is not an albedo texture.
export function bikeFinish(m: THREE.MeshStandardMaterial, atlas: THREE.Texture) {
  m.map = atlas;
  m.onBeforeCompile = shader => {
    shader.uniforms.coachSun = { value: lightDirection };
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
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.104, .081, .064), .51 * splash + .32 * chips);
        roughnessFactor += .21 * splash + .105 * (dust.b - .5);
      `)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        #include <lights_fragment_maps>
        vec3 reflection = streetLight(map, geometryViewDir, nonPerturbedNormal, .61 * material.roughness);
        if (outbreak) reflection *= vec3(.074, .103, .164);
        if (dusk) reflection *= vec3(.34, .365, .518);
        radiance = mix(radiance, reflection, .91 - .37 * splash);
      `);
  };
}

export function glazing(atlas: THREE.Texture) {
  return new THREE.ShaderMaterial({
    name: 'Roma / cristalli', vertexColors: true,
    uniforms: { atlas: { value: atlas }, coachSun: { value: lightDirection }, outbreak: { value: false }, dusk: { value: false } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */`
      ${mechanism}
      varying vec3 toEye, surface, tint;
      varying vec3 pane;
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
      varying vec3 toEye, surface, tint;
      varying vec3 pane;
      void main() {
        vec3 eye = normalize(toEye), n = normalize(surface);
        float facing = dot(eye, n);
        float edge = pow(1. - min(1., abs(facing)), 5.);
        float band = smoothstep(.83, 1., pane.y);
        vec2 margin = min(pane.xy, 1. - pane.xy);
        float border = 1. - smoothstep(.0, .018, min(margin.x, margin.y));
        float tinting = 1. - smoothstep(.011, .034, tint.r);
        vec3 sky = streetLight(atlas, eye, n, .068) * vec3(.86, .99, 1.05);
        if (outbreak) sky *= vec3(.071, .117, .166);
        if (dusk) sky *= vec3(.31, .358, .522);
        // Two interfaces reflect about 8% head-on. Absorption tints only
        // transmitted light; keep the reflection independent of the tint.
        float fresnel = .079 + .89 * edge;
        float absorb = .157 + .236 * tinting + .134 * band;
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
        gl_FragColor = vec4(glass * (1. - .67 * border), min(.98, film + .34 * border));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function carFinish(high: boolean, fronts: CanvasImageSource) {
  const material = new THREE.MeshPhysicalMaterial({
    name: 'Roma / carrozzeria', vertexColors: true, side: THREE.DoubleSide, map: paintAtlas(high, fronts),
    clearcoat: 1, clearcoatRoughness: .125,
  });
  material.userData.noShadow = true;
  material.userData.movingShadow = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.coachSun = { value: lightDirection };
    shader.vertexShader = `${varyings}
      ${mechanism}
    ${shader.vertexShader}`.replace('#include <color_vertex>', /* glsl */`
      vColor = vec4(color, 1.);
      vFinish = vec4(.78, 0., 0., 0.);
      vWear = vec4(.25 + .078 * position.z + .045 * position.x, .985 - .219 * min(1., position.y), 0., 1.);
      float part = coach.x;
      if (part == 1. || part == 10. || (part == 8. && mod(motor.w, 5.) < 2.)) {
        vMapUv = vec2(${whiteUV});
        if (part != 10.) vColor.rgb *= instanceColor;
        float age = mod(motor.w, 7.) / 6.;
        float chroma = max3(instanceColor) - min(instanceColor.r, min(instanceColor.g, instanceColor.b));
        float pearl = part == 10. ? .0 : 1. - smoothstep(.05, .45, chroma);
        vWear.x += .005 * (mod(motor.w, 8.) - 4.);
        vWear.z = (.32 + .51 * age) * (1. - smoothstep(.28, .97, position.y));
        vFinish = vec4(.33 + .074 * age, .056 + .29 * pearl, .94 - .21 * age, 0.);
      } else if (part == 2.) vFinish = vec4(.137, .97, 0., 0.);
      else if (part == 3.) {
        vMapUv = vec2(${whiteUV});
        vFinish = vec4(.186, .14, .96, 0.);
      }
      else if (part == 4.) vFinish = vec4(.265, .42, .91, .87 * step(.5, motor.z));
      else if (part == 5.) vFinish = vec4(.238, .11, .81, .065 * motor.z + 1.86 * step(1.5, motor.z));
      else if (part == 6. || part == 8.) vMapUv.x += mod(motor.w, 4.) * .25;
      else if (part == 7.) vFinish = vec4(.336, .76, 0., 0.);
      else if (part == 9.) vFinish = vec4(.57, .08, 0., .61 * step(.5, motor.z));
      else if (part == 11.) vFinish = vec4(.647, .0, .0, .0);
      else if (part == 12.) vFinish = vec4(.254, .21, .79, .0);
      else if (part == 13.) vFinish = vec4(.073, .99, .0, .0);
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
      if (mount.x == ${fitting.wheel}.) {
        // The wheel rotates through the shade of the arch and the road contact.
        float h = transformed.y / mount.z;
        vWear.w *= 1. - .52 * smoothstep(1.32, 1.94, h);
        vColor.rgb *= .59 + .41 * vWear.w;
      }
    `);
    shader.fragmentShader = varyings + fractures + shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${reflection}`)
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
      ${scarring}
    `).replace('#include <normal_fragment_begin>', /* glsl */`
      #include <normal_fragment_begin>
      if (vCrash.w >= 0. && vCrash.z > 0.) {
        vec3 fold = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        normal = normalize(mix(normal, fold, min(.87, 1.58 * vCrash.z)));
        nonPerturbedNormal = normal;
      }
    `).replace('#include <lights_physical_fragment>', /* glsl */`
      #include <lights_physical_fragment>
      material.clearcoat *= vFinish.z * (1. - dirt) * (1. - scuff);
      material.clearcoatRoughness = min(1., material.clearcoatRoughness + .44 * dirt + .12 * (1. - vFinish.z) + .32 * scuff);
    `).replace('#include <lights_fragment_maps>', /* glsl */`
      #include <lights_fragment_maps>
      // Feed the reflection into Three's two BRDF lobes before Fresnel and
      // energy conservation, not as a bright decal over the finished paint.
      if (vFinish.z > .0 || vFinish.y > .5) {
        float gloss = vFinish.z > .0 ? material.clearcoatRoughness : material.roughness;
        vec3 street = streetLight(map, geometryViewDir, nonPerturbedNormal, gloss);
        if (outbreak) street *= vec3(.074, .103, .164);
        if (dusk) {
          vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, nonPerturbedNormal), viewMatrix);
          street *= vec3(.319, .364, .496);
          street += eveningSky(ray) * smoothstep(.11, .83, ray.y);
        }
        radiance = mix(radiance, street, .29 + .68 * metalnessFactor);
        clearcoatRadiance = street * vWear.w;
      }
      irradiance *= vWear.w;
      radiance *= vWear.w;
    `).replace('#include <opaque_fragment>', /* glsl */`
      outgoingLight += vFinish.w * diffuseColor.rgb * (dusk ? 3.6 : 1.);
      #include <opaque_fragment>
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
