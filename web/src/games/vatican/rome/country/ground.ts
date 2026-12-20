import * as THREE from 'three';
import type { Studio } from '../../art';
import { skyPlate } from '../../daylight';
import { seed } from '../../museums-paint';
import aggregate from '../forum/breccia.webp';
import turf from '../forum/prato.webp';
import { centre, extent, height, hillside, resolution, terrain, trails, type TrailMap } from './plan';

async function surface(high: boolean, { data }: TrailMap, ripples: THREE.Vector4[]) {
  const loader = new THREE.TextureLoader();
  const [grass, stone] = await Promise.all([loader.loadAsync(turf), loader.loadAsync(aggregate)]);
  for (const map of [grass, stone]) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = high ? 8 : 4;
  }
  const field = new THREE.DataTexture(data, resolution, resolution);
  field.magFilter = THREE.LinearFilter;
  field.minFilter = THREE.LinearMipmapLinearFilter;
  field.generateMipmaps = true;
  field.needsUpdate = true;
  const soil = new THREE.MeshStandardMaterial({ name: 'Campagna / sentiero', map: grass, roughness: .92 });
  soil.userData.localWear = true;
  soil.userData.noShadow = true;
  soil.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { bridleway: { value: field }, gravel: { value: stone }, hoofRings: { value: ripples } });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */`
        uniform sampler2D bridleway, gravel, clouds;
        uniform vec4 hoofRings[${ripples.length}];
        ${skyPlate}
        void main() {`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 ground = vMapUv;
        vec2 local = ground - vec2(${terrain.minX}., ${terrain.minZ}.);
        vec4 useMap = texture2D(bridleway, local / ${2 * extent}.);
        vec4 broad = texture2D(strata, ground * .0117);
        vec4 tuft = texture2D(strata, ground * .163 + .046 * broad.rb);
        vec2 scatter = mat2(.882, -.471, .471, .882) * ground;
        vec4 grain = texture2D(strata, scatter * .77 + .13 * broad.rg);
        vec4 grit = texture2D(strata, ground * 3.51 + .072 * grain.gb);
        float clump = tuft.b * .43 + tuft.g * .32 + grain.b * .25;
        float sunlit = smoothstep(.23, .81, .47 * broad.r + .28 * broad.b + .25 * tuft.g);
        vec3 lawn = texture2D(map, ground * .171 + .064 * tuft.rg).rgb;
        lawn *= mix(vec3(.21, .51, .28), vec3(.81, 1.08, .57), sunlit);
        lawn *= (.62 + .7 * clump) * (1. - .49 * useMap.a);
        vec3 wheat = mix(vec3(.31, .146, .034), vec3(.624, .392, .102), sunlit);
        lawn = mix(lawn, wheat * (.58 + .82 * clump), saturate(2. * useMap.b - 1.));
        vec3 bed = texture2D(gravel, scatter * .425 + .064 * tuft.rg).rgb;
        float pebbles = bed.g - .586;
        float dist = 6. * useMap.r + .48 * (grain.g - .5) + .83 * (tuft.g - .5);
        float rut = abs(dist - .91);
        float groove = 1. - smoothstep(.12, .46, rut);
        float path = 1. - smoothstep(1.42, 2.44, dist + .46 * (grit.r - .5));
        float middle = (1. - smoothstep(.11, .76, dist)) * smoothstep(.43, .78, clump);
        float mud = smoothstep(.05, .77, useMap.g + .75 * (clump - .5) + .4 * pebbles) * smoothstep(.0, .22, useMap.g);
        float damp = useMap.g * (.37 + .37 * groove + .74 * (1. - clump) - .4 * pebbles);
        float pool = smoothstep(.85, 1.04, damp);
        float ripple = .0;
        if (damp > .7) for (int i = 0; i < ${ripples.length}; i++) {
          vec4 stamp = hoofRings[i];
          float age = weatherTime - stamp.z;
          if (stamp.w <= .0 || age <= .0 || age > .79) continue;
          float r = length(ground - stamp.xy);
          float front = r - .95 * age;
          ripple += stamp.w * sin(67. * front) * exp(-72. * front * front) * (1. - smoothstep(.06, .79, age));
        }
        float wear = smoothstep(.16, .81, .54 * clump + .46 * broad.b);
        float dirt = max(max(path * (1. - .92 * middle - .43 * wear * (1. - groove)), mud), 1. - 2. * useMap.b);
        vec3 earth = bed * mix(vec3(.32, .198, .117), vec3(.62, .47, .334), broad.r);
        earth *= (.42 + .86 * clump + .14 * grit.r) * (1. - .37 * groove);
        earth = mix(earth, vec3(.092, .044, .019) * (.26 + .57 * tuft.b + .79 * grain.r + .49 * pebbles), mud);
        diffuseColor.rgb *= mix(lawn, earth, dirt) * (1. - .63 * pool);
        float relief = (.004 * grain.g + .014 * tuft.b + .0012 * grit.g + .003 * pebbles)
          * (.76 + .29 * dirt) - .017 * groove * path;
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(.91, .47 + .19 * grain.b, mud);
        roughnessFactor = mix(roughnessFactor, .106, pool);
      `)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        #include <normal_fragment_begin>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 u = cross(dy, normal), v = cross(normal, dx);
        float area = dot(dx, u);
        vec3 slope = (u * dFdx(relief) + v * dFdy(relief)) * (1. - .954 * pool)
          + (u * dFdx(ripple) + v * dFdy(ripple)) * .0039 * pool;
        normal = normalize(max(1e-10, abs(area)) * normal - sign(area) * slope);
      `)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        #include <lights_fragment_maps>
        // Shallow standing water reflects the same moving sky as the rider sees.
        if (pool > .001) {
          vec3 reflected = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          float mu = max(.0, dot(reflected, lightDirection));
          vec2 skyUv = cloudUv(reflected, lightDirection, weatherTime, mu);
          vec3 sky = daylightSky(textureLod(clouds, skyUv, 2.8).rgb, skyUv.y);
          sky *= smoothstep(.035, .28, reflected.y);
          radiance = mix(radiance, sky, pool);
        }
      `);
  };
  return soil;
}

function stones(s: Studio, field: TrailMap) {
  const random = seed(528);
  const gravel = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: .87 }), s.high ? 4608 : 2112);
  gravel.material.userData.noShadow = true;
  gravel.name = 'Campagna / breccia';
  gravel.userData.cameraIgnore = true;
  gravel.raycast = () => {};
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), tint = new THREE.Color();
  let i = 0;
  for (const path of trails) for (const p of path) {
    const angle = random() * 2 * Math.PI, r = 1.14 + .79 * random();
    const x = p.x + r * Math.cos(angle), z = p.z + r * Math.sin(angle);
    const count = random() ** 2 * (s.high ? 29 : 13);
    for (let j = 0; j < count && i < gravel.instanceMatrix.count; j++) {
      const dx = x + random() * 1.05 - .52, dz = z + random() * 1.05 - .52;
      const span = .012 + random() ** 3 * .073;
      if (field.pathDistance(dx, dz) < .42) continue;
      gravel.setMatrixAt(i, matrix.makeRotationY(6.28 * random()).scale(size.set(span, .46 * span, .74 * span))
        .setPosition(dx, height(dx, dz), dz));
      gravel.setColorAt(i++, tint.setHex(random() < .78 ? 0x917357 : 0x68584a).multiplyScalar(.39 + random()));
    }
  }
  gravel.count = i;
  s.root.add(gravel);
}

export async function buildGround(s: Studio, map: TrailMap, ripples: THREE.Vector4[]) {
  const material = await surface(s.high, map, ripples);
  stones(s, map);
  function patch(name: string, width: number, rows: number, point: (i: number, j: number) => [number, number]) {
    const positions = [], uv = [], indices = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= width; i++) {
      const [x, z] = point(i, j), k = positions.length / 3;
      positions.push(x, hillside(x, z), z);
      uv.push(x, z);
      if (i < width && j < rows)
        indices.push(k, k + width + 1, k + 1, k + 1, k + width + 1, k + width + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    s.root.add(mesh);
    return mesh;
  }
  patch('Campagna / pascolo', extent * 2, extent * 2, (i, j) => [i - extent, j + centre - extent]);
  for (const side of [-1, 1]) for (const east of [false, true]) {
    const strip = patch('Campagna / colline', extent * 2, 52, (i, j) => {
      const r = extent + j * (3.2 + j * .195);
      const across = (i / extent - 1) * r * side;
      return east ? [side * r, centre - across] : [across, centre + side * r];
    });
    strip.userData.cameraIgnore = true;
  }
}
