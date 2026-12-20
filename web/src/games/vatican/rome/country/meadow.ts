import * as THREE from 'three';
import { seed } from '../../museums-paint';
import { streetSeed } from '../sites';
import { blades, bracken, flower, sward, wheatHeads } from './meadow-plants';
import { centre, extent } from './plan';

type Sample = (x: number, z: number) => number;
type Plant = 'prato' | 'avena' | 'papaveri' | 'margherite' | 'felci' | 'grano' | 'spighe';

const sway = /* glsl */`
  #include <begin_vertex>
  vec2 foot = instanceMatrix[3].xz;
  mat2 axes = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz);
  float age = clamp(.5 + .5 * axes[0].x, .0, 1.);
  float range = distance(foot, cameraPosition.xz) / meadowRange.y;
  float fade = 1. - smoothstep(meadowRange.x, 1., range + .105 * age);
  float stem = max(.0, position.y * instanceMatrix[1].y);
  float gust = sin(.83 * meadowTime - dot(foot, vec2(.19, .07)));
  float eddy = sin(2.03 * meadowTime - dot(foot, vec2(.51, -.23)));
  float ripple = sin(4.8 * meadowTime + dot(foot, vec2(3.68, 1.84)) + position.x * 9.);
  vec2 breeze = vec2(.86, .47) * (.12 + .15 * gust + .084 * eddy + .041 * ripple)
    + vec2(-.47, .86) * (.08 * eddy + .03 * ripple);

  // A short wake behind the hooves lets the parted stems spring back up.
  vec2 delta = foot - meadowHorse.xy + axes * position.xz * .26;
  vec2 trail = meadowHorse.zw;
  float along = clamp(dot(delta, trail) / max(.001, dot(trail, trail)), .0, 1.);
  delta -= along * trail;
  float d2 = dot(delta, delta);
  float press = (1. - smoothstep(.048, 1.77, d2)) * (1. - .72 * along);
  vec2 bend = breeze * (.22 + stem) + .94 * press * delta * inversesqrt(.034 + d2);
  // Convert the world-space bend back through yaw and uniform horizontal scale.
  transformed.xz += (bend * axes) * (stem / dot(axes[0], axes[0]));
  transformed.y *= 1. - .73 * press - .25 * dot(breeze, breeze);
  transformed *= fade;
  transformed.y -= .065 * (1. - fade);
  vNormal = normalize(vNormal + normalMatrix * vec3(bend.x, .0, bend.y) * (.73 * stem));
  vColor.rgb *= 1. - .29 * press;
`;

function lushness(x: number, z: number) {
  return .5 + .22 * Math.sin(x * .32 + z * .19 + 1.3 * Math.cos(z * .47)) +
    .17 * Math.cos(z * .14 - x * .38) + .11 * Math.sin(1.6 * x + .82 * z);
}

export function buildMeadow(high: boolean, height: Sample, cover: Sample, crop: Sample) {
  const root = new THREE.Group();
  root.name = 'Campagna / prato';
  root.userData.cameraIgnore = true;
  const clock = { value: 0 }, horseWake = { value: new THREE.Vector4() };
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), tint = new THREE.Color();

  function layer(kind: Plant, geometry: THREE.BufferGeometry, cell: number, steps: number, salt: number,
    map: THREE.Texture | null = null) {
    const grass = kind === 'prato' || kind === 'avena', fern = kind === 'felci';
    const wheat = kind === 'grano' || kind === 'spighe', single = grass || wheat;
    const spread = single ? 0 : fern ? 1.21 : .93;
    const capacity = steps * steps * (single ? 1 : fern ? 3 : 6);
    const range = new THREE.Vector2(kind === 'grano' ? .71 : .59, cell * 2 - spread);
    const material = new THREE.MeshStandardMaterial({
      name: `Campagna / ${kind}`, vertexColors: true, side: THREE.DoubleSide, roughness: .93,
      map, alphaTest: map ? .29 : 0, alphaToCoverage: !!map,
    });
    material.userData.noShadow = material.userData.localWear = true;
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { meadowTime: clock, meadowHorse: horseWake, meadowRange: { value: range } });
      shader.vertexShader = `uniform float meadowTime;\nuniform vec2 meadowRange;\nuniform vec4 meadowHorse;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', sway);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        .replace('#include <lights_fragment_begin>', /* glsl */`
          #include <lights_fragment_begin>
          #if NUM_DIR_LIGHTS > 0
            float rim = saturate(-dot(geometryViewDir, directLight.direction));
            float back = saturate(.32 - dot(geometryNormal, directLight.direction));
            reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(diffuseColor.rgb * vec3(1.17, 1., .67))
              * (.31 * back + .15 * rim * rim);
          #endif
        `);
    };

    function plant(mesh: THREE.InstancedMesh, col: number, row: number) {
      const random = seed(streetSeed(col, row) ^ salt);
      mesh.count = 0;
      for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
        const x = (col + (i + random()) / steps) * cell, z = (row + (j + random()) / steps) * cell;
        const lush = lushness(x, z);
        if (!single) {
          // Broken drifts of one species, rather than evenly mixed confetti.
          const patch = .5 + .27 * Math.sin(.35 * x - .21 * z + 3 * lush) + .23 * Math.sin(.42 * z + .19 * x);
          const rate = fern ? .037 + .54 * lush ** 3 : .065 + .55 * (kind === 'papaveri' ? patch : 1 - patch) ** 2;
          if (random() > rate) continue;
        }
        const n = single ? 1 : fern ? 1 + Math.floor(3 * random()) : 2 + Math.floor(5 * random());
        for (let k = 0; k < n; k++) {
          const a = random() * Math.PI * 2, r = k ? spread * Math.sqrt(random()) : 0;
          const u = x + r * Math.sin(a), v = z + r * Math.cos(a);
          if (Math.abs(u) > extent || Math.abs(v - centre) > extent) continue;
          const grain = crop(u, v), density = wheat ? grain : cover(u, v) * (1 - grain);
          if (random() >= density) continue;
          const size = wheat ? (.89 + .16 * random() + .064 * lush) * (.68 + .32 * density) :
            (.73 + .51 * random()) * (.57 + .43 * density);
          const width = size * (.88 + .38 * random());
          const tall = wheat ? size : size * (.82 + .34 * random()) * (grass ? .71 + .61 * lush : 1);
          matrix.makeRotationY(a).scale(scale.set(width, tall, width)).setPosition(u, height(u, v), v);
          if (map && Math.abs(u) < extent - .5 && Math.abs(v - centre) < extent - .5) {
            // Follow the grade across a wide spray without tilting the stalks.
            const dx = height(u + .5, v) - height(u - .5, v), dz = height(u, v + .5) - height(u, v - .5);
            const m = matrix.elements;
            m[1] = dx * m[0] + dz * m[2];
            m[9] = dx * m[8] + dz * m[10];
          }
          const dry = .78 * (1 - lush) + .22 * random();
          if (wheat) tint.setRGB(1.04, .83 + .24 * dry, .71 + .36 * dry);
          else if (grass || fern) tint.setRGB(.52 + .93 * dry, 1.08 - .17 * dry, 1.16 - .45 * dry);
          else tint.setRGB(1, .83 + .35 * random(), .79 + .29 * random());
          mesh.setColorAt(mesh.count, tint.multiplyScalar(.76 + .46 * random()));
          mesh.setMatrixAt(mesh.count++, matrix);
        }
      }
      if (!mesh.count) return;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
      mesh.computeBoundingSphere();
      mesh.boundingSphere!.radius += wheat ? 1.65 : 1; // wind and hoof displacement
    }

    // Recycle only the entering strip. A plant fades before its tile can
    // leave the ring, even if it's an outlying flower in a cluster.
    const slots = Array.from({ length: 25 }, () => {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(THREE.DynamicDrawUsage);
      mesh.name = material.name;
      mesh.raycast = () => {};
      mesh.visible = false;
      mesh.count = 0;
      root.add(mesh);
      return { mesh, col: NaN, row: NaN };
    });
    const wrap = (i: number) => THREE.MathUtils.euclideanModulo(i, 5);
    return (eye: THREE.Vector3) => {
      const x = Math.floor(eye.x / cell), z = Math.floor(eye.z / cell);
      for (let col = x - 2; col <= x + 2; col++) for (let row = z - 2; row <= z + 2; row++) {
        const slot = slots[wrap(col) + 5 * wrap(row)], { mesh } = slot;
        const dx = Math.max(0, Math.abs(eye.x - (col + .5) * cell) - cell / 2);
        const dz = Math.max(0, Math.abs(eye.z - (row + .5) * cell) - cell / 2);
        if (dx * dx + dz * dz >= 4 * cell * cell ||
            Math.abs((col + .5) * cell) > extent + spread + cell / 2 ||
            Math.abs((row + .5) * cell - centre) > extent + spread + cell / 2) {
          mesh.visible = false;
          continue;
        }
        if (slot.col !== col || slot.row !== row) {
          plant(mesh, col, row);
          slot.col = col;
          slot.row = row;
        }
        mesh.visible = mesh.count > 0;
      }
    };
  }

  const turf = sward(high), grain = sward(high, true);
  const layers = [
    layer('prato', turf.geometry, high ? 24 : 16, high ? 36 : 22, 9105, turf.map),
    layer('avena', blades(high), high ? 6 : 5, high ? 18 : 12, 393),
    layer('papaveri', flower(high, true), high ? 15 : 11, high ? 8 : 6, 4319),
    layer('margherite', flower(high, false), high ? 15 : 11, high ? 8 : 6, 7941),
    layer('felci', bracken(high), high ? 18 : 13, high ? 7 : 5, 237),
    layer('grano', grain.geometry, high ? 54 : 49, high ? 48 : 41, 8457, grain.map),
    layer('spighe', wheatHeads(high), high ? 5 : 4, high ? 11 : 8, 4181),
  ];
  let last = NaN;
  function update(eye: THREE.Vector3, horse: THREE.Vector3, seconds: number, reduced: boolean) {
    clock.value = reduced ? 0 : seconds;
    const wake = horseWake.value, dt = seconds - last;
    const dx = wake.x + wake.z - horse.x, dz = wake.y + wake.w - horse.z;
    const lag = !reduced && dt >= 0 && dt < .32 && dx * dx + dz * dz < 25 ? Math.exp(-5.8 * dt) : 0;
    wake.set(horse.x, horse.z, lag * dx, lag * dz);
    last = seconds;
    for (const visit of layers) visit(eye);
  }
  return { root, update };
}
