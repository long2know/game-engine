import * as THREE from 'three';
import { brush } from '../../art';
import { skyPlate } from '../../daylight';
import { platforms } from './layout';
import { meshSampler, rowSpacing, sections } from './express-ground';
import { airportJunction, localRoad, motorway, shore, span, streetMix, type RailPlan, type Survey } from './express-plan';
import coverage from './express.webp';
import database from './express.json?url';

export async function loadExpress() {
  const [response, cover] = await Promise.all([fetch(database), new THREE.TextureLoader().loadAsync(coverage)]);
  if (!response.ok) throw new Error(`Could not open the airport railway (HTTP ${response.status}).`);
  const survey: Survey = await response.json();
  cover.flipY = false;
  return { cover, survey };
}
export type ExpressMap = Awaited<ReturnType<typeof loadExpress>>;

// Sample the actual field margins and sealed yards for planting and shading.
export function vegetation(cover: ExpressMap['cover']) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1016;
  const c = brush(canvas);
  c.drawImage(cover.image, 0, 0, canvas.width, canvas.height);
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height).data;
  return (x: number, m: number, channel = 2) => {
    const d = THREE.MathUtils.clamp(m, 0, 31999);
    const strip = Math.floor(d / 8000);
    const u = strip * 256 + THREE.MathUtils.clamp(Math.floor(128 + x / 4), 0, 255);
    const v = Math.floor((d - 8000 * strip + 64) / 8);
    return pixels[4 * (v * canvas.width + u) + channel];
  };
}

function farmland(cover: THREE.Texture, grass: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ name: 'Agro Romano / bonifica', map: cover, roughness: .95 });
  material.userData.localWear = material.userData.noShadow = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.turf = { value: grass };
    const vary = 'varying vec2 field;\nvarying vec4 street;\n';
    shader.vertexShader = 'attribute vec4 accessRoad;\n' + vary + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      field = vec2(position.x, ${platforms.termini[2]}. - modelMatrix[3].z - position.z);
      street = accessRoad;
    `);
    shader.fragmentShader = vary + shader.fragmentShader
      .replace('void main() {', /* glsl */`
        uniform sampler2D turf, clouds;
        ${skyPlate}
        void main() {`)
      .replace('#include <map_fragment>', /* glsl */`
        float x = field.x, m = clamp(field.y, .0, 31999.);
        float strip = floor(m / 8000.);
        vec2 at = vec2(512. * strip + clamp(256. + .5 * x, 5., 507.), 16. + .25 * (m - strip * 8000.));
        vec2 pixel = vec2(2048., 2032.);
        vec2 stepUv = field * vec2(.5, .25) / pixel;
        vec4 cover = textureGrad(map, at / pixel, dFdx(stepUv), dFdy(stepUv));
        vec2 skew = mat2(.88, .476, -.476, .88) * field;
        vec4 swath = texture2D(strata, skew * .0029);
        vec4 patchwork = texture2D(strata, field * .0107 + .19 * swath.rg);
        vec4 clump = texture2D(strata, skew * .063 + .119 * patchwork.rb);
        vec4 grain = texture2D(strata, field * .62 + .23 * clump.rg);
        float speck = .29 * clump.b + .38 * grain.r + .33 * clump.g;
        float crop = saturate(cover.g + .17 * (patchwork.g - .5) + .12 * (speck - .5));
        float rows = x * .88 + field.y * .177 + .28 * patchwork.r + 1.63 * swath.r;
        vec3 slope = inverseTransformDirection(cross(dFdx(vViewPosition), dFdy(vViewPosition)), viewMatrix);
        float hillside = 1. - smoothstep(.89, .985, abs(slope.y));
        float suburb = smoothstep(14200., 14800., m) * (1. - smoothstep(18300., 19100., m));
        float cutting = max(hillside, suburb * (1. - smoothstep(64., 142., abs(x))));
        float furrow = (1. - cutting) * (1. - smoothstep(.21, .54, cover.r));
        float line = cos(6.283 * rows) * (1. - smoothstep(.12, .6, fwidth(rows)));
        float band = cos(.54 * rows) * (1. - smoothstep(1., 6., fwidth(rows)));
        float rut = abs(abs(mod(.93 * rows, 16.) - 8.) - .85);
        float tyre = (1. - smoothstep(.04, .19 + fwidth(rows), rut)) * (1. - smoothstep(.5, 1.4, fwidth(rows)));
        vec3 leaf = texture2D(turf, field * .228 + .14 * clump.gr).rgb;
        vec3 meadow = leaf * mix(vec3(.193, .402, .273), vec3(.89, 1.08, .659), crop);
        vec3 stubble = mix(vec3(.255, .137, .048), vec3(.603, .39, .147), patchwork.g);
        vec3 soil = mix(vec3(.086, .044, .019), vec3(.293, .147, .076), patchwork.r);
        meadow = mix(meadow, stubble, smoothstep(.515, .74, crop));
        meadow = mix(meadow, soil, smoothstep(.79, .925, crop));
        meadow *= (.38 + .94 * speck) * (1. + furrow * (.25 * line + .106 * band - .4 * tyre));
        meadow *= (1. - .61 * cover.b) * (.55 + .88 * patchwork.r);
        float bank = vMapUv.x;
        float verge = 1. - smoothstep(8., 21., abs(x + 2.3) + 4. * clump.b);
        vec3 vergeGrass = leaf * mix(vec3(.19, .36, .104), vec3(.79, .72, .44), .5 * clump.r + .5 * patchwork.g);
        float green = max(.95 * verge, 1. - smoothstep(3., 10., bank));
        meadow = mix(meadow, vergeGrass * (.44 + .76 * speck), green);
        float dist = abs(vMapUv.y);
        float paved = (1. - smoothstep(10., 10.45, dist)) * smoothstep(76., 110., abs(m - ${airportJunction}.));
        vec3 tar = vec3(.085, .082, .081) * (.62 + .6 * speck + .21 * patchwork.r);
        float lane = min(abs(dist - 1.31), abs(dist - 8.87));
        float dash = 1. - smoothstep(.18, .29, abs(fract(.08333 * field.y) - .5));
        float mark = min(lane, abs(dist - 5.09) + .6 * (1. - dash));
        float width = max(.095, fwidth(dist));
        tar += .45 * (1. - smoothstep(.0, width + .092, mark)) * min(1., .19 / width) * paved;
        float yard = max(1. - smoothstep(5., 7.2, abs(x + 2.3)),
          (1. - smoothstep(1180., 1800., m)) * (1. - smoothstep(36., 43., abs(x))));
        vec3 stone = mix(vec3(.114, .092, .073), vec3(.372, .334, .28), grain.g);
        float industrial = smoothstep(.63, .78, cover.r) * (1. - smoothstep(.86, .98, cover.r));
        float scrub = smoothstep(.25, .71, .39 * swath.r + .42 * patchwork.g + .19 * clump.b);
        float waste = saturate(cover.r - .39 * green + .49 * (speck - .5) + .22 * (patchwork.r - .5)
          - .51 * industrial * scrub);
        vec3 city = mix(stone * (.39 + .71 * clump.r), tar, smoothstep(.61, .94, cover.r));
        float road = smoothstep(.86, .977, cover.r) * smoothstep(2., 5., abs(street.x) - 3.8) * (1. - hillside)
          * (1. - suburb * (1. - smoothstep(9., 15., abs(x))));
        meadow = mix(meadow, city, max(road, smoothstep(.29, .83, waste)) * smoothstep(5., 11., bank));
        meadow *= cover.a;
        meadow = mix(meadow, tar * (.79 + .18 * smoothstep(.13, .62, abs(dist - 5.09))),
          paved * smoothstep(9., 16., bank) * (1. - smoothstep(480., 605., abs(x))));
        float t = abs(street.x);
        float fringe = min(abs(t - 3.47), t + .32 * (1. - dash));
        float paint = 1. - smoothstep(.022, .126 + fwidth(t), fringe);
        vec3 edge = mix(tar, stone, smoothstep(3.84, 4.29, t));
        edge += .319 * paint * min(1., .125 / max(.01, fwidth(t)));
        vec3 brush = mix(leaf * vec3(.39, .62, .31), soil, smoothstep(.27, .83, .51 * patchwork.r + .49 * clump.g));
        meadow = mix(meadow, brush * (.39 + 1.1 * speck), cutting * (1. - paved) * (1. - road) * .84);
        float wheels = 1. - smoothstep(.16, .51, abs(abs(t - 1.8) - .68));
        edge *= (.94 + .22 * grain.g) * (1. - .186 * wheels);
        float gutter = 1. - smoothstep(.06, .28, abs(t - 3.91));
        edge *= 1. - gutter * .48;
        float path = (1. - smoothstep(1.24, 1.45, abs(street.z))) * smoothstep(-.22, .08, street.w)
          * smoothstep(3.84, 4.25, street.x);
        float joint = (1. - smoothstep(.016, .061 + fwidth(x), abs(fract(x * .93) - .5)))
          * (1. - smoothstep(.14, .63, fwidth(x)));
        vec3 pavers = stone * vec3(1.18, 1.12, .99) * (1. - .32 * joint);
        meadow = mix(meadow, pavers, path);
        edge = mix(edge, pavers, path);
        meadow = mix(meadow, edge, street.y * (1. - smoothstep(4.41, 4.82, t)) * smoothstep(6., 11., bank));
        meadow = mix(meadow, stone * (.32 + .94 * texture2D(strata, field * 2.8).b), yard);
        float water = 1. - smoothstep(-.21, .42, bank + .32 * (grain.r - .5));
        meadow = mix(meadow, soil * .62, 1. - smoothstep(.25, 1.91, bank));
        meadow *= .66 + .41 * smoothstep(.26, .73, .53 * swath.r + .47 * swath.g);
        diffuseColor.rgb *= mix(meadow, vec3(.035, .054, .023) * (.71 + .37 * clump.g), water);
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .251, water);
      `)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        #include <normal_fragment_begin>
        vec2 ripple = texture2D(strata, field * vec2(.051, .19) + .235 * patchwork.rg + vec2(.0, weatherTime * .033)).gb - .5;
        vec3 wave = normalize(vec3(.046 * ripple.x, 1., .095 * ripple.y));
        normal = normalize(mix(normal, mat3(viewMatrix) * wave, water));
      `)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        #include <lights_fragment_maps>
        if (water > .0) {
          vec3 ray = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          vec2 skyUv = cloudUv(ray, lightDirection, weatherTime, max(.0, dot(ray, lightDirection)));
          vec3 sky = daylightSky(textureLod(clouds, skyUv, 3.).rgb, skyUv.y);
          float fresnel = pow(1. - saturate(dot(normal, geometryViewDir)), 4.);
          vec3 trees = vec3(.039, .075, .032) * (.61 + .66 * patchwork.g);
          float openSky = smoothstep(.012, .17, ray.y - .074 * clump.r) * smoothstep(.0, 13., -bank);
          // Intersect the rippled reflection ray with the iron bridge's
          // span and paired piers, in the same frame as the road deck.
          float divisor = ray.x - .176 * ray.z;
          if (abs(m - 8134.) < 140. && divisor < -.001) {
            float t = (-80. + .176 * (8134. - m) - x) / divisor;
            float z = abs(8134. - m + ray.z * t);
            float y = ray.y * t;
            float pier = 1. - smoothstep(1., 1.55, min(abs(z - 14.), abs(z - 52.)));
            float deck = 1. - smoothstep(.56, .91, abs(y - 7.9));
            float shade = step(.0, t) * (1. - smoothstep(8.2, 8.6, y)) * (1. - smoothstep(59., 65., z));
            openSky *= 1. - .91 * shade * max(pier, deck);
          }
          radiance += water * mix(trees, sky, openSky) * (.37 + 1.21 * fresnel);
        }
      `);
  };
  return material;
}

export function landscape(cover: THREE.Texture, grass: THREE.Texture, high: boolean, plan: RailPlan) {
  const material = farmland(cover, grass);
  const spacing = rowSpacing(high), rows = span / spacing, columns = sections.length;
  return (root: THREE.Group) => {
    // The two unrendered apron rows give both neighbours exactly the same
    // triangle normals on their shared edge, including across a ring refill.
    const g = new THREE.PlaneGeometry(1, 1, columns - 1, rows + 2);
    const { position, uv } = g.attributes;
    const access = new THREE.BufferAttribute(new Float32Array(position.count * 4), 4);
    g.setAttribute('accessRoad', access);
    g.setDrawRange(6 * (columns - 1), rows * 6 * (columns - 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 800);
    root.add(new THREE.Mesh(g, material));
    let start = 0;
    const surface = meshSampler((i, m) => {
      const row = 1 + (start - m) / spacing;
      return row >= 0 && row <= rows + 2 ? position.getY(row * columns + i) : plan.ground(sections[i], m);
    }, high);
    return (center: number) => {
      start = center + span / 2;
      for (let row = -1; row <= rows + 1; row++) {
        const z = row * spacing - span / 2, m = center - z;
        const road = motorway(m), street = localRoad(m), fade = streetMix(m), path = plan.pathAt(m);
        for (let col = 0; col < columns; col++) {
          const x = sections[col], i = (row + 1) * columns + col;
          const bank = shore(x, m);
          position.setXYZ(i, x, plan.ground(x, m, bank, road, street), z);
          uv.setXY(i, Math.min(bank, 24), x - road);
          access.setXYZW(i, x - street, fade, path ? m - path.m : 0, path ? path.end - x : -700);
        }
      }
      position.needsUpdate = uv.needsUpdate = access.needsUpdate = true;
      g.computeVertexNormals();
      return surface;
    };
  };
}
