import * as THREE from 'three';
import type { RenderContext, SceneMesh } from './scene';

type Family = 'concrete' | 'paint' | 'tile';
type Finish = 'wall' | 'floor' | 'paint' | 'rim' | 'rail' | 'tile' | 'metal' | 'cover' | 'receiver';

const finishes: Record<Finish, number> = {
  wall: 0, floor: 1, paint: 2, rim: 3, rail: 4, tile: 5, metal: 6, cover: 7, receiver: 8,
};

function meanAlbedo(texture: THREE.Texture) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d')!;
  context.drawImage(texture.image as HTMLImageElement, 0, 0, 32, 32);
  const data = context.getImageData(0, 0, 32, 32).data;
  const mean = new THREE.Vector3(), linear = new THREE.Color();
  for (let i = 0; i < data.length; i += 4) {
    linear.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace);
    mean.x += linear.r;
    mean.y += linear.g;
    mean.z += linear.b;
  }
  return mean.set(1024 / Math.max(12, mean.x), 1024 / Math.max(12, mean.y), 1024 / Math.max(12, mean.z));
}

function relief(seed: number, family: Family, anisotropy: number) {
  const size = 128;
  const heights = new Float32Array(size * size);
  const data = new Uint8Array(size * size * 4);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const wrap = (i: number) => i & (size - 1);
  const index = (x: number, y: number) => wrap(y) * size + wrap(x);
  const cast = family === 'concrete';
  const pits = family === 'tile' ? .045 : cast ? .22 : .092;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[index(x, y)] = (random() - .5) * pits;
      if (random() < .018) heights[index(x, y)] -= pits * 1.24;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = index(x, y);
      const dx = heights[index(x - 1, y)] - heights[index(x + 1, y)];
      const dy = heights[index(x, y - 1)] - heights[index(x, y + 1)];
      const n = Math.hypot(dx, dy, 1);
      data.set([128 + 127 * dx / n, 128 + 127 * dy / n, 128 + 127 / n,
        255 * THREE.MathUtils.clamp(.56 + .5 * random() - 2 * heights[i], 0, 1)], 4 * i);
    }
  }
  // RGB is tangent-space relief; A is independently authored roughness variation.
  const texture = new THREE.DataTexture(data, size, size);
  texture.name = `W1 ${family} surface response`;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const surface = /* glsl */`
  uniform vec3 w1Gain;
  uniform vec3 w1Finish;
  uniform vec4 w1Cover;
  uniform float w1Water;
  varying vec3 w1Position, w1Normal;

  float w1Noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(dot(i, vec2(127.1, 311.7)) + vec4(0.0, 127.1, 311.7, 438.8)) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
  }

  float w1Joint(float p, float spacing, float width) {
    float d = abs(fract(p / spacing + .5) - .5) * spacing;
    return 1.0 - smoothstep(width, width + max(.001, fwidth(p)), d);
  }
`;

const color = /* glsl */`
  vec3 pW1 = w1Position;
  vec3 nW1 = normalize(w1Normal);
  float yW1 = pW1.y;
  float wallU = abs(nW1.x) > .5 ? pW1.z : pW1.x;
  float modeW1 = w1Finish.x;
  float weightW1 = 1.0;
  if (modeW1 == 3.0) weightW1 = 1.0 - abs(nW1.y);
  vec3 sampleW1 = clamp(texture2D(map, vMapUv).rgb * w1Gain, vec3(.16), vec3(2.7));
  if (modeW1 == 7.0 || modeW1 == 8.0) sampleW1 = vec3(dot(sampleW1, vec3(.2126, .7152, .0722)));
  vec3 patina = mix(vec3(1.0), sampleW1, w1Finish.y);
  float wetW1 = 0.0;
  float polishW1 = 0.0;
  if (modeW1 == 0.0) {
    float pore = w1Noise(vec2(wallU * 2.6, yW1 * 1.7));
    float track = w1Noise(vec2(wallU * 11.8, yW1 * .69));
    float face = 1.0 - abs(nW1.y);
    float tide = .99 + .067 * pore + .045 * track;
    float skirt = (1.0 - smoothstep(tide, tide + .016, yW1)) * face;
    wetW1 = (1.0 - smoothstep(.08, .68 + .28 * pore, yW1)) * face;
    float seam = w1Joint(yW1 - .07, 1.51, .004);
    seam = max(seam, .55 * w1Joint(wallU + .78 * mod(floor((yW1 - .07) / 1.51), 2.0), 2.27, .004));
    patina *= mix(vec3(.81, .94, .94), vec3(1.08, 1.035, .96), pore);
    patina *= mix(vec3(1.0), vec3(.63, .74, .73), .68 * skirt);
    patina *= (1.0 - .28 * seam * face) * (1.0 - .21 * face * smoothstep(.45, .92, track) * (.25 + .75 * wetW1));
  } else if (modeW1 == 1.0) {
    float marbling = w1Noise(pW1.xz * 1.67);
    vec2 edge = abs(pW1.xz - vec2(2.70, -.70)) - vec2(1.24, 1.74);
    float drip = max(edge.x, edge.y);
    wetW1 = (1.0 - smoothstep(-.05, .37 + .46 * marbling, drip)) * (.44 + .56 * marbling);
    float joint = max(w1Joint(pW1.x + .14, 2.84, .005), w1Joint(pW1.z + 1.24, 2.26, .004));
    float plinth = 1.0 - smoothstep(.98, 1.45, length((pW1.xz - vec2(.16, -3.97)) * vec2(.92, 1.17)));
    patina *= mix(vec3(.83, .91, .88), vec3(1.16, 1.09, .99), marbling);
    patina *= 1.0 - max(.33 * joint, .25 * plinth);
  } else if (modeW1 == 2.0) {
    float chips = w1Noise(vec2(wallU * 16.0, yW1 * 14.0));
    float bleed = w1Noise(vec2(wallU * 25.0, yW1 * 4.1));
    float edgeWear = smoothstep(.70, .92, abs(nW1.y)) * smoothstep(.49, .85, chips);
    float chip = max(smoothstep(.72, .89, bleed) * smoothstep(.46, .74, chips), .35 * edgeWear);
    patina = mix(patina, vec3(.66, .52, .43), chip * .72);
    polishW1 = edgeWear * .46;
  } else if (modeW1 == 3.0) {
    float scale = w1Noise(vec2(wallU * 28.0, yW1 * 35.0));
    float inner = 1.0 - smoothstep(1.005, 1.024,
      max(abs(pW1.x - 2.70), abs(pW1.z + .70) - .50));
    float lineY = w1Water + .042 + .014 * scale;
    float line = 1.0 - smoothstep(.016, .038, abs(yW1 - lineY));
    wetW1 = inner * (1.0 - smoothstep(w1Water + .05, w1Water + .15, yW1));
    patina *= mix(vec3(1.0), vec3(1.62, 1.49, 1.18), line * inner * (.38 + .62 * scale));
    patina *= 1.0 - .23 * w1Joint(wallU - .20, .25, .003) * inner;
  } else if (modeW1 == 4.0) {
    float grip = 1.0 - smoothstep(.18, .32, abs(pW1.x - 3.33));
    grip *= smoothstep(.70, .83, yW1) * (.62 + .38 * w1Noise(vec2(pW1.x * 26.0, pW1.z * 31.0)));
    patina = mix(patina, vec3(2.45, 2.14, 1.72), grip * .68);
    polishW1 = grip * .92;
    wetW1 = 1.0 - smoothstep(.18, .30, yW1);
  } else if (modeW1 == 5.0) {
    float grout = max(w1Joint(wallU + .01, .242, .003), w1Joint(yW1 - .12, .164, .003));
    float cell = w1Noise(floor(vec2((wallU + .01) / .242, (yW1 - .12) / .164)) * vec2(1.7, 2.1));
    patina *= mix(vec3(.65, .77, .77), vec3(1.18, 1.11, 1.02), cell) * (1.0 - .60 * grout);
    wetW1 = 1.0 - smoothstep(.16, .45, yW1);
  } else if (modeW1 == 7.0) {
    vec2 inset = w1Cover.zw - abs(pW1.xz - w1Cover.xy);
    float rim = 1.0 - smoothstep(.007, .057, min(inset.x, inset.y));
    rim *= mix(.18, 1.0, smoothstep(.08, .73, abs(nW1.y)));
    float damage = w1Noise(vec2(wallU * 91.0, yW1 * 112.0));
    float abrasion = rim * smoothstep(.42, .78, damage);
    patina *= mix(1.0, mix(.86, 1.27, smoothstep(.26, .79, damage)), rim);
    polishW1 = .68 * abrasion;
  }
  patina *= mix(vec3(1.0), vec3(.62, .72, .67), wetW1 * .72);
  diffuseColor.rgb *= mix(vec3(1.0), patina, weightW1);
`;

interface Treatment {
  finish: Finish;
  family: Family;
  grain: number;
  fill: number;
}

export async function loadDressingMaterials(ctx: RenderContext) {
  const loader = new THREE.TextureLoader();
  const local = (file: string) => loader.loadAsync(new URL(`materials/${file}`, ctx.baseUrl).href);
  const [concrete, paint, tile, inspection] = await Promise.all([
    local('concrete.webp'), local('paint.webp'), local('tile.webp'), local('inspection.png'),
  ]);
  const anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const atlas = { concrete, paint, tile };
  const detail = Object.fromEntries(Object.entries(atlas).map(([name, map], i) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = anisotropy;
    return [name, { map, gain: meanAlbedo(map), relief: relief(ctx.scene.seed + 11 * i, name as Family, anisotropy) }];
  })) as Record<Family, { map: THREE.Texture; gain: THREE.Vector3; relief: THREE.DataTexture }>;
  inspection.colorSpace = THREE.SRGBColorSpace;
  inspection.anisotropy = anisotropy;
  const cover = ctx.scene.objects.find(object => object.id === 'enamel-source')!;
  const coverBounds = new THREE.Vector4(cover.at[0], cover.at[2], cover.size[0] / 2, cover.size[2] / 2);

  function treat(material: THREE.MeshStandardMaterial, { finish, family, grain, fill }: Treatment) {
    const data = detail[family];
    material.map = data.map;
    material.normalMap = data.relief;
    material.roughnessMap = data.relief;
    material.normalScale.setScalar(finish === 'receiver' ? .43 : family === 'concrete' ? .72 : .82);
    material.customProgramCacheKey = () => 'w1-patina';
    material.onBeforeCompile = shader => {
      shader.uniforms.w1Gain = { value: data.gain };
      shader.uniforms.w1Finish = { value: new THREE.Vector3(finishes[finish], grain, fill) };
      shader.uniforms.w1Cover = { value: coverBounds };
      shader.uniforms.w1Water = { value: ctx.scene.basin.level };
      shader.vertexShader = `varying vec3 w1Position, w1Normal;\n${shader.vertexShader}`
        .replace('#include <project_vertex>', `
          #include <project_vertex>
          w1Position = (modelMatrix * vec4(transformed, 1.0)).xyz;
          w1Normal = mat3(modelMatrix) * objectNormal;
        `);
      shader.fragmentShader = `${surface}\n${shader.fragmentShader}`
        .replace('#include <map_fragment>', color)
        .replace('#include <roughnessmap_fragment>', `
          float roughnessFactor = roughness;
          float variation = texture2D(roughnessMap, vRoughnessMapUv).a - .65;
          roughnessFactor *= mix(1.0, 1.0 + .22 * variation - .23 * wetW1 - .44 * polishW1, weightW1);
        `)
        .replace('#include <normal_fragment_maps>', `
          vec3 originalW1Normal = normal;
          #include <normal_fragment_maps>
          normal = weightW1 == 0.0 ? originalW1Normal : normalize(mix(originalW1Normal, normal, weightW1));
        `)
        .replace('#include <lights_fragment_maps>', `
          #include <lights_fragment_maps>
          // Diffuse sky fill on dressed finishes only, separate from the authored bake.
          float skyW1 = .37 + .25 * max(0.0, nW1.x) + .24 * max(0.0, nW1.y);
          skyW1 += .30 * (1.0 - smoothstep(1.2, 8.0, length(pW1 - vec3(2.1, 2.8, -7.7))));
          irradiance += vec3(.82, .93, 1.0) * (w1Finish.z * weightW1 * skyW1);
        `);
    };
    material.needsUpdate = true;
    return material;
  }

  return { treat, inspection };
}

export function meterUvs(mesh: SceneMesh, period: number) {
  const { geometry } = mesh;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const point = new THREE.Vector3();
  mesh.updateMatrix();
  for (const { start, count, materialIndex = 0 } of geometry.groups) {
    const axis = materialIndex >> 1, sign = materialIndex % 2 === 0 ? 1 : -1;
    for (let i = start; i < start + count; i++) {
      const vertex = geometry.index?.getX(i) ?? i;
      point.fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrix);
      if (axis === 0) uv.setXY(vertex, -sign * point.z / period, point.y / period);
      else if (axis === 1) uv.setXY(vertex, point.x / period, -sign * point.z / period);
      else uv.setXY(vertex, sign * point.x / period, point.y / period);
    }
  }
  uv.needsUpdate = true;
}
