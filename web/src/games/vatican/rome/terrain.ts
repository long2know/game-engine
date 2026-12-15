import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import type { Studio } from '../art';
import type { Surfaces } from '../surfaces';
import planUrl from './streets.json?url';
import cover from './ground.webp';
import turf from './forum/prato.webp';

export { planUrl };

interface Terrain {
  minX: number;
  minZ: number;
  spacing: number;
  columns: number;
  heights: number[];
}

export interface Town {
  terrain: Terrain;
  blocks: [height: number, ...outline: number[]][];
  roads: [name: string, ...points: number[]][];
  border: Vec2[][];
  banks: Vec2[][];
  trees: Vec2[];
}

export async function loadTown(): Promise<Town> {
  const response = await fetch(planUrl);
  if (!response.ok) throw new Error(`Could not open the streets of Rome (HTTP ${response.status}).`);
  return response.json();
}

// Same diagonal and sample order as Simulation.HeightField.
export function grade({ minX, minZ, spacing, columns, heights }: Terrain, x: number, z: number) {
  const u = THREE.MathUtils.clamp((x - minX) / spacing, 0, columns - 1);
  const v = THREE.MathUtils.clamp((z - minZ) / spacing, 0, heights.length / columns - 1);
  const col = Math.min(Math.floor(u), columns - 2);
  const row = Math.min(Math.floor(v), heights.length / columns - 2);
  const i = row * columns + col, f = u - col, g = v - row;
  const a = heights[i], b = heights[i + 1], c = heights[i + columns], d = heights[i + columns + 1];
  return f + g <= 1 ? a + f * (b - a) + g * (c - a) : d + (1 - f) * (c - d) + (1 - g) * (b - d);
}

export async function buildTerrain(s: Studio, { terrain }: Town, art: Surfaces) {
  const { minX, minZ, spacing, columns, heights } = terrain, rows = heights.length / columns;
  const loader = new THREE.TextureLoader();
  const [mask, grass] = await Promise.all([loader.loadAsync(cover), loader.loadAsync(turf)]);
  mask.flipY = false;
  grass.colorSpace = THREE.SRGBColorSpace;
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  grass.anisotropy = s.high ? 8 : 2;
  const map = art.paving.clone(), bumpMap = art.depth.clone();
  map.repeat.setScalar(1 / 2.44);
  bumpMap.repeat.copy(map.repeat);
  const surface = new THREE.MeshStandardMaterial({
    name: 'Roma / sampietrini and garden paths', map, bumpMap, bumpScale: .021, roughness: .817, alphaTest: .21,
  });
  surface.userData.noShadow = true;
  surface.onBeforeCompile = shader => {
    shader.uniforms.landUse = { value: mask };
    shader.uniforms.turf = { value: grass };
    shader.uniforms.roadScale = { value: new THREE.Vector4(minZ, minX, (rows - 1) * spacing, (columns - 1) * spacing) };
    shader.fragmentShader = `uniform sampler2D landUse, turf;
      uniform vec4 roadScale;
      ${shader.fragmentShader}`.replace('#include <map_fragment>', /* glsl */`
        #include <map_fragment>
        vec2 screen = (vMapUv.yx * 2.44 - roadScale.xy) / roadScale.zw;
        vec3 cover = texture2D(landUse, screen).rgb;
        vec3 grain = texture2D(strata, vMapUv * .46).rgb;
        float speckle = texture2D(mineral, vMapUv * 2.71).r;
        vec3 lawn = texture2D(turf, vMapUv * .266).rgb * (.51 + .41 * grain.b + .167 * grain.r);
        vec3 road = vec3(.094, .087, .083) * (.51 + .51*speckle + .36*grain.r);
        vec3 stone = diffuseColor.rgb * vec3(1.25, 1.15, 1.07);
        diffuseColor.rgb = mix(mix(stone, road, cover.b), lawn, smoothstep(.02, .85, cover.g)) * cover.r;
        diffuseColor.a = cover.r;
      `);
  };
  for (let j = 0; j < rows - 1; j += 20) for (let i = 0; i < columns - 1; i += 20) {
    const nx = Math.min(20, columns - 1 - i), nz = Math.min(20, rows - 1 - j);
    const patch = new THREE.PlaneGeometry(1, 1, nx, nz);
    const { position, uv } = patch.attributes;
    for (let n = 0; n < position.count; n++) {
      const col = i + n % (nx + 1), row = j + Math.floor(n / (nx + 1));
      const x = minX + col * spacing, z = minZ + row * spacing;
      position.setXYZ(n, x, heights[row * columns + col], z);
      uv.setXY(n, x, z);
    }
    patch.computeVertexNormals();
    s.root.add(new THREE.Mesh(patch, surface));
  }
}
