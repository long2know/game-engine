import * as THREE from 'three';
import type { Studio } from '../art';
import type { CommonSurfaces } from '../surfaces';
import type { contactMask } from './edges';
import { grade, settlement } from './grade';
import { installPavement } from './pavement';
import type { Town } from './plan';
import { trevi } from './sites';
import { streetCut } from './trevi-plan';
import cover from './ground.webp';
import shelter from './skylight.webp';
import turf from './forum/prato.webp';

export type { Town };
export { grade };

// Keep a cheap distant index range. Only cells containing a repair need
// subdivision, and both index ranges end on the exact same DEM edges.
function groundPatch(t: Town['terrain'], left: number, top: number, nx: number, nz: number, cut: ReturnType<typeof streetCut>) {
  const { minX, minZ, spacing, columns, heights, detail } = t;
  const xyz: number[] = [], uv: number[] = [], relief: number[] = [];
  const far: number[] = [], near: number[] = [];
  const vertex = (x: number, y: number, z: number, offset: number) => {
    xyz.push(x, y, z);
    uv.push(x, z);
    relief.push(offset);
  };
  function quad(indices: number[], k: number, stride: number) {
    indices.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
  }
  for (let r = top; r <= top + nz; r++) for (let c = left; c <= left + nx; c++)
    vertex(minX + c * spacing, heights[r * columns + c], minZ + r * spacing, 0);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (left + i >= cut.left && left + i < cut.right && top + j >= cut.top && top + j < cut.bottom) continue;
    const k = j * (nx + 1) + i;
    quad(far, k, nx + 1);
    if (!detail) continue;
    const { tiles, steps, offsets } = detail;
    const width = (columns - 1) * tiles, x0 = (left + i) * tiles, z0 = (top + j) * tiles;
    let disturbed = false;
    for (let v = z0; v < z0 + tiles && !disturbed; v++) for (let u = x0; u < x0 + tiles; u++)
      if (offsets[v * width + u]) { disturbed = true; break; }
    if (!disturbed) { quad(near, k, nx + 1); continue; }
    for (let v = z0; v < z0 + tiles; v++) for (let u = x0; u < x0 + tiles; u++) {
      const n = offsets[v * width + u] ? steps : 1;
      for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
        const x = minX + (u + a / n) * spacing / tiles, z = minZ + (v + b / n) * spacing / tiles;
        if (a < n && b < n) quad(near, relief.length, n + 1);
        vertex(x, grade(t, x, z), z, settlement(t, x, z));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('settlement', new THREE.Float32BufferAttribute(relief, 1));
  geometry.setIndex(near.length > far.length ? far.concat(near) : far);
  geometry.computeVertexNormals();
  geometry.setDrawRange(0, far.length);
  return { geometry, far: far.length, near: near.length, x: minX + left * spacing, z: minZ + top * spacing };
}

export async function buildTerrain(s: Studio, { terrain }: Town, art: CommonSurfaces, contact: ReturnType<typeof contactMask>,
  pause?: () => Promise<void>) {
  const { minX, minZ, spacing, columns, heights } = terrain, rows = heights.length / columns;
  const [bitmap, grass, skyline] = await Promise.all([
    new THREE.ImageBitmapLoader().loadAsync(cover),
    new THREE.TextureLoader().loadAsync(turf),
    new THREE.TextureLoader().loadAsync(shelter),
  ]);
  skyline.flipY = false;
  const grid = new THREE.Vector4(minZ, minX, (rows - 1) * spacing, (columns - 1) * spacing);
  await pause?.();
  const mask = new THREE.Texture(bitmap);
  mask.needsUpdate = true;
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
  surface.addEventListener('dispose', () => {
    mask.dispose();
    skyline.dispose();
    bitmap.close();
    grass.dispose();
    contact.map.dispose();
  });
  surface.onBeforeCompile = shader => {
    shader.uniforms.landUse = { value: mask };
    shader.uniforms.wallFoot = { value: contact.map };
    shader.uniforms.streetOrigin = { value: contact.origin };
    shader.uniforms.turf = { value: grass };
    shader.uniforms.roadScale = { value: grid };
    shader.vertexShader = `attribute float settlement; varying float vSettlement;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSettlement = settlement;');
    shader.fragmentShader = `varying float vSettlement;
      uniform sampler2D landUse, turf, wallFoot;
      uniform vec2 streetOrigin;
      uniform vec4 roadScale;
      ${shader.fragmentShader}`.replace('#include <map_fragment>', /* glsl */`
        #include <map_fragment>
        vec2 screen = (vMapUv.yx * 2.44 - roadScale.xy) / roadScale.zw;
        vec3 cover = texture2D(landUse, screen).rgb;
        vec3 grain = texture2D(strata, vMapUv * .46).rgb;
        float speckle = texture2D(mineral, vMapUv * 2.71).r;
        vec3 lawn = texture2D(turf, vMapUv * .266).rgb * (.51 + .41 * grain.b + .167 * grain.r);
        // Variation in canopy cover and dry grass must survive the last
        // mip of the grass scan on the far side of a large piazza.
        vec3 grove = texture2D(strata, via * vec2(.0047, .0083)).rgb;
        vec3 meadow = texture2D(strata, via * .037 + .121 * grove.rg).rgb;
        float lush = smoothstep(.31, .74, dot(grove, vec3(.37, .19, .08)) + .21 * meadow.r + .15 * meadow.b);
        float loam = smoothstep(.54, .75, .56 * meadow.g + .44 * grove.b);
        lawn *= mix(vec3(.95, .837, .87), vec3(.264, .46, .423), lush);
        lawn *= .68 + .42 * (meadow.b - .5) + .26 * (grove.r - .5);
        lawn = mix(lawn, vec3(.106, .079, .049) * (.62 + .51 * grain.r), loam * .69);
        vec3 road = vec3(.094, .087, .083) * (.51 + .51*speckle + .36*grain.r);
        vec3 stone = diffuseColor.rgb * vec3(1.25, 1.15, 1.07);
        diffuseColor.rgb = mix(mix(stone, road, cover.b), lawn, smoothstep(.02, .85, cover.g)) * cover.r;
        float hollow = smoothstep(.006, .032, -vSettlement + .006 * (grain.b - .5));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.48, .42, .36), hollow);
        diffuseColor.rgb *= 1. + .19 * smoothstep(.004, .016, vSettlement);
        vec2 footprint = (vMapUv * 2.44 - streetOrigin) / 32.;
        vec2 delta = abs(footprint - .5);
        float shadow = texture2D(wallFoot, footprint).r * (1. - smoothstep(.34, .48, max(delta.x, delta.y)));
        float stain = smoothstep(.43, .69, grain.g * .52 + speckle * .23 + grain.r * .25);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.27, .24, .19), clamp(shadow * (.98 + .41 * stain), .0, 1.));
        diffuseColor.a = cover.r;
      `);
  };
  const headlights = installPavement(surface, s.high);
  const cut = streetCut(terrain);
  const x0 = minX + cut.left * spacing, x1 = minX + cut.right * spacing;
  const z0 = minZ + cut.top * spacing, z1 = minZ + cut.bottom * spacing;
  const opening = new THREE.Shape([
    new THREE.Vector2(x0, -z0), new THREE.Vector2(x1, -z0),
    new THREE.Vector2(x1, -z1), new THREE.Vector2(x0, -z1),
  ]);
  opening.holes.push(new THREE.Path(cut.rim.map(([x, z]) => new THREE.Vector2(x, -z))));
  const apron = new THREE.ShapeGeometry(opening);
  apron.rotateX(-Math.PI / 2).translate(0, trevi.height, 0);
  const uv = apron.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, -uv.getY(i));
  apron.setAttribute('settlement', new THREE.BufferAttribute(new Float32Array(uv.count), 1));
  s.root.add(new THREE.Mesh(apron, surface));
  const patches: ReturnType<typeof groundPatch>[] = [], span = 16;
  for (let j = 0; j < rows - 1; j += span) for (let i = 0; i < columns - 1; i += span) {
    if (pause && !i) await pause();
    const patch = groundPatch(terrain, i, j, Math.min(span, columns - 1 - i), Math.min(span, rows - 1 - j), cut);
    s.root.add(new THREE.Mesh(patch.geometry, surface));
    if (patch.near > patch.far) patches.push(patch);
  }
  const range = s.high ? 82 : 49;
  function update(x: number, z: number) {
    for (const p of patches) {
      const near = x >= p.x - range && x <= p.x + span * spacing + range &&
        z >= p.z - range && z <= p.z + span * spacing + range;
      p.geometry.setDrawRange(near ? p.far : 0, near ? p.near : p.far);
    }
  }
  return { update, headlights, horizon: { skyline, grid }, grass };
}
