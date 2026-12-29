import * as THREE from 'three';
import { makeResponse, makeWeather, type Response } from './dressing-response';
import type { RenderContext, SceneMesh, Vec3 } from './scene';

type Swatch = 'concrete' | 'paint' | 'tile';
export type SurfaceDetail = Record<Swatch, { map: THREE.Texture; gain: THREE.Vector3 }>;

const finishes = {
  plaster: { id: 0, swatch: 'concrete', response: 'plaster', normal: .65 },
  formwork: { id: 1, swatch: 'concrete', response: 'concrete', normal: .81 },
  floor: { id: 2, swatch: 'concrete', response: 'concrete', normal: .69 },
  paint: { id: 3, swatch: 'paint', response: 'paint', normal: .76 },
  rim: { id: 4, swatch: 'tile', response: 'tile', normal: .72 },
  rail: { id: 5, swatch: 'paint', response: 'metal', normal: .46 },
  tile: { id: 6, swatch: 'tile', response: 'tile', normal: .65 },
  metal: { id: 7, swatch: 'concrete', response: 'metal', normal: .59 },
  cover: { id: 8, swatch: 'paint', response: 'paint', normal: .71 },
  receiver: { id: 9, swatch: 'concrete', response: 'concrete', normal: .43 },
  tread: { id: 10, swatch: 'concrete', response: 'concrete', normal: .82 },
  service: { id: 11, swatch: 'concrete', response: 'plaster', normal: .65 },
} as const satisfies Record<string, { id: number; swatch: Swatch; response: Response; normal: number }>;

type Finish = keyof typeof finishes;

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

const surface = /* glsl */`
  ${Object.entries(finishes).map(([name, finish]) => `#define W1_${name.toUpperCase()} ${finish.id}.0`).join('\n')}
  uniform vec3 w1Gain;
  uniform vec2 w1Finish;
  uniform vec3 w1Box;
  uniform vec4 w1Basin;
  uniform float w1Water;
  uniform sampler2D w1Weather;
  uniform mat4 w1NorthFrame, w1LouverFrame;
  uniform vec2 w1NorthHalf, w1LouverHalf;
  uniform vec3 w1SkyRadiance;
  varying vec3 w1Position, w1Normal, w1Local;

  vec2 w1Plane(vec3 p, vec3 n) {
    if (n.y >= max(n.x, n.z)) return p.xz;
    return n.x >= n.z ? p.zy : p.xy;
  }

  float w1Cell(vec2 q) {
    vec3 h = fract(vec3(q.xyx) * vec3(.1031, .1030, .0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }

  float w1Strip(float d, float halfWidth, float pixel) {
    return clamp((min(d + .5 * pixel, halfWidth) - max(d - .5 * pixel, -halfWidth)) / pixel, 0.0, 1.0);
  }

  float w1Aperture(mat4 frame, vec2 halfSize, vec3 reflection, float spread) {
    vec3 p = (frame * vec4(w1Position, 1.0)).xyz;
    vec3 ray = mat3(frame) * reflection;
    if (p.z >= 0.0 || ray.z <= 0.0) return 0.0;
    // Integrate the rough reflection footprint over the opening, scaled by ray.z to avoid grazing divides.
    vec2 offset = p.xy * ray.z - p.z * ray.xy;
    vec2 width = max(vec2(.02), spread * sqrt(p.xy * p.xy + p.z * p.z));
    return w1Strip(offset.x, halfSize.x * ray.z, width.x) * w1Strip(offset.y, halfSize.y * ray.z, width.y);
  }

  // Integrate the line over the pixel, rather than widening distant hairline joints.
  float w1Joint(float p, float spacing, float width) {
    float pixel = max(.0012, fwidth(p));
    float d = (fract(p / spacing + .5) - .5) * spacing;
    return mix(w1Strip(d, width, pixel), 2.0 * width / spacing, smoothstep(.30, .85, pixel / spacing));
  }

  float w1Edge() {
    vec3 d = max(w1Box - abs(w1Local), vec3(0.0));
    return max(min(d.x, d.y), min(max(d.x, d.y), d.z));
  }

  float w1Runoff(vec2 p, vec2 origin, float width, float reach, float bleed) {
    float fall = origin.y - p.y;
    float track = abs(p.x - origin.x + width * (bleed - .5));
    return (1.0 - smoothstep(width * .24, width, track)) *
      smoothstep(-.02, .06, fall) * (1.0 - smoothstep(reach * .22, reach, fall));
  }
`;

const color = /* glsl */`
  vec3 pW1 = w1Position;
  vec3 axisW1 = abs(normalize(w1Normal));
  float yW1 = pW1.y;
  float upright = 1.0 - smoothstep(.24, .92, axisW1.y);
  float modeW1 = w1Finish.x;
  bool tread = modeW1 == W1_TREAD;
  bool plaster = modeW1 == W1_PLASTER || modeW1 == W1_SERVICE;
  bool mineral = plaster || modeW1 == W1_FORMWORK || tread;
  bool enamel = modeW1 == W1_PAINT || modeW1 == W1_COVER;
  vec2 qW1 = w1Plane(pW1, axisW1);
  if (modeW1 == W1_FLOOR || modeW1 == W1_COVER) qW1 = pW1.xz;
  if (modeW1 == W1_PAINT || modeW1 == W1_METAL || modeW1 == W1_RAIL) {
    qW1 = pW1.xy + vec2(.56, .38) * pW1.z;
  }
  vec4 bands = modeW1 == W1_RECEIVER ? vec4(.5) :
    texture2D(w1Weather, mat2(.111, .028, -.028, .111) * qW1 + vec2(.15, .41));
  vec3 swatch = clamp(texture2D(map, vMapUv).rgb * w1Gain, vec3(.16), vec3(2.7));
  if (modeW1 == W1_COVER || modeW1 == W1_RECEIVER || modeW1 == W1_METAL) {
    swatch = vec3(dot(swatch, vec3(.2126, .7152, .0722)));
  }
  vec3 patina = mix(vec3(1.0), swatch, w1Finish.y);
  vec3 substrate = diffuseColor.rgb;
  float primer = 0.0;
  float wetW1 = 0.0;
  float sheenW1 = 0.0;
  float roughW1 = 0.0;
  float heightW1 = 0.0;
  float metalW1 = 0.0;
  float edgeW1 = w1Box.x > 0.0 ? w1Edge() : 1.0;
  vec2 basin = max(w1Basin.xy - pW1.xz, pW1.xz - w1Basin.zw);
  float fromBasin = max(basin.x, basin.y);

  if (mineral) {
    float bleed = texture2D(w1Weather, qW1 * vec2(.48, .16) + vec2(.38 + .043 * bands.g, .12)).b;
    float tide = .42 + .68 * bands.r + .24 * (bands.g - .5) + .038 * (bleed - .5);
    float stain = upright * (1.0 - smoothstep(tide - .18, tide + .10, yW1));
    float salts = upright * w1Strip(yW1 - tide, .016 + .015 * bands.b, max(.024, fwidth(yW1 - tide)));
    float seep = smoothstep(.30, .71, .59 * bands.g + .41 * bands.r);
    float run = seep * smoothstep(.50, .81, bleed) * upright * (.15 + .85 * stain);
    wetW1 = stain * (1.0 - smoothstep(.09, tide, yW1)) * (.52 + .48 * bands.g);
    patina *= mix(vec3(1.0), vec3(.70, .81, .75), .73 * stain);
    patina *= 1.0 - .23 * run;
    patina *= mix(vec3(1.0), vec3(1.22, 1.18, 1.06), salts * (.42 + .58 * bands.b));
    roughW1 += .12 * salts;
    heightW1 += .0013 * salts;
    if (plaster) {
      float skim = smoothstep(.22, .76, .68 * bands.r + .32 * bands.g);
      float skimLoss = smoothstep(.56, .80, .62 * bands.b + .38 * bleed) * (.10 + .90 * stain);
      patina *= mix(vec3(.77, .87, .87), vec3(1.23, 1.16, 1.07), skim);
      patina *= mix(vec3(1.0), vec3(.72, .69, .62), .75 * skimLoss);
      roughW1 += .13 * skimLoss - .055 * skim;
      heightW1 += .008 * (bands.g - .5) - .0028 * skimLoss;
      if (modeW1 == W1_SERVICE && w1Normal.z < -.5) {
        // Runoff starts at the washdown penetration and under the isolator enclosure.
        float waterRun = w1Runoff(qW1, vec2(-2.01, 1.765), .106, .79, bleed);
        float rustRun = w1Runoff(qW1, vec2(3.535, .95), .089, .68, bleed);
        patina *= mix(vec3(1.0), vec3(.62, .68, .59), waterRun * (.44 + .56 * bleed));
        patina *= mix(vec3(1.0), vec3(.66, .52, .39), rustRun * (.38 + .62 * bands.b));
        wetW1 = max(wetW1, waterRun * .33);

        vec2 head = vec2(abs(pW1.x) - 1.49, yW1 - mix(2.54, 2.60, step(0.0, pW1.x)));
        float split = head.x - .36 * head.y + .032 * (bleed - .5);
        float reach = smoothstep(-.015, .034, head.y) * (1.0 - smoothstep(.20, .52, head.y));
        float crack = w1Strip(split, .006, max(.002, fwidth(split))) * reach;
        float skimEdge = (1.0 - smoothstep(.011, .046, abs(split))) * reach * bands.g;
        patina *= 1.0 + .22 * skimEdge - .56 * crack;
        roughW1 += .12 * skimEdge + .11 * rustRun;
        heightW1 -= .0025 * crack;
      }
    } else {
      vec2 panel = vec2(qW1.x + .23, qW1.y - .17);
      vec2 pitch = vec2(2.18, .96);
      float t = w1Cell(floor(panel / pitch));
      vec2 footprint = fwidth(panel) / pitch;
      t = mix(t, .5, smoothstep(.22, .8, max(footprint.x, footprint.y)));
      float seam = max(w1Joint(panel.x, pitch.x, .0045), w1Joint(panel.y, pitch.y, .0055));
      vec2 tie = (fract(panel / pitch + vec2(.50, 0.0)) - .5) * pitch;
      float socket = w1Strip(length(tie), .014, max(.006, length(fwidth(panel))));
      float shutter = texture2D(w1Weather, qW1 * vec2(.18, .77) + .28).a;
      patina *= mix(vec3(.80, .89, .91), vec3(1.16, 1.10, 1.02), .55 * t + .45 * bands.r);
      patina *= 1.0 - upright * (.31 * seam + .46 * socket);
      patina *= mix(.91, 1.075, shutter);
      heightW1 += .0016 * shutter - upright * (.0028 * seam + .005 * socket);
      roughW1 += .10 * upright * max(socket, seam) + .09 * (t - .5);
      if (tread) {
        float track = 1.0 - smoothstep(.29, .75, abs(w1Local.x));
        float lip = max(w1Box.y - w1Local.y, w1Box.z - w1Local.z);
        float abrasion = (1.0 - smoothstep(.019, .089, lip)) * (.45 + .55 * track) * (.62 + .38 * bands.b);
        float top = axisW1.y * step(0.0, w1Local.y);
        patina *= mix(vec3(1.0), vec3(1.36, 1.29, 1.17), max(abrasion, .43 * top * track));
        wetW1 *= 1.0 - .74 * abrasion;
        roughW1 -= .17 * abrasion;
        heightW1 -= .0015 * abrasion;
      }
    }
  } else if (modeW1 == W1_FLOOR) {
    float joint = max(w1Joint(pW1.x + .14, 2.84, .005), w1Joint(pW1.z + 1.24, 2.26, .004));
    float path = mix(.97, .04, smoothstep(-1.75, 3.40, pW1.z));
    float scrub = (1.0 - smoothstep(.33, 1.44, abs(pW1.x + path + .57 * (bands.r - .5)))) * (.36 + .64 * bands.g);
    // The slab darkens before a continuous film collects in the low spots. Open joints stay matte.
    float splash = 1.0 - smoothstep(.24, 1.36, length(max(basin, vec2(0.0))));
    float damp = splash * (.45 * bands.g + .34 * bands.b + .21 * bands.a + .12 * joint + .065 * (1.0 - swatch.g));
    wetW1 = smoothstep(.16, .60, damp);
    float polish = scrub * (.34 + .31 * bands.a);
    sheenW1 = max(polish, smoothstep(.44, .61, damp)) * (1.0 - .82 * joint);
    float plinth = 1.0 - smoothstep(.91, 1.57, length((pW1.xz - vec2(.16, -3.97)) * vec2(.90, 1.24)));
    patina *= mix(vec3(.73, .81, .80), vec3(1.22, 1.16, 1.04), .62 * bands.r + .38 * bands.g);
    patina *= 1.0 + .20 * scrub - max(.29 * joint, .21 * plinth);
    heightW1 += .006 * (bands.b - .5) - .0022 * joint;
    roughW1 += .12 * joint - .31 * scrub - .30 * sheenW1;
  } else if (enamel) {
    vec4 erosion = texture2D(w1Weather, .58 * qW1 + vec2(.61, .26));
    float chalk = smoothstep(.33, .77, .66 * bands.r + .34 * bands.b);
    float wear = .27 + .65 * (1.0 - smoothstep(.54, 1.22, yW1)) + .18 * axisW1.y;
    float eroded = .64 * erosion.b + .36 * erosion.g + .11 * (erosion.a - .5);
    if (modeW1 == W1_COVER) {
      vec2 lip = w1Local.xz / w1Box.xz;
      float front = smoothstep(.77, .98, lip.y) * smoothstep(.33, .72, erosion.r);
      float corner = smoothstep(.68, .97, abs(lip.x)) * smoothstep(.66, .97, abs(lip.y));
      eroded += .22 * max(front, corner);
      wear = 1.0 - smoothstep(.006, .034 + .037 * erosion.g, edgeW1);
    } else {
      eroded += .17 * (erosion.a - .5) + .13 * (1.0 - swatch.g);
    }
    float loss = wear * smoothstep(.49, .74, eroded);
    float bare = smoothstep(.45, .78, loss);
    if (modeW1 == W1_COVER) {
      // The baked donor keeps its authored hue when the diagnostic swaps material.color.
      float scab = mix(.55, 1.55, smoothstep(.29, .77, erosion.a));
      patina *= mix(.92, 1.14, chalk) * mix(1.0, scab, loss);
    } else {
      patina *= mix(vec3(.88, .94, .97), vec3(1.21, 1.16, 1.02), chalk);
      primer = min(1.0, 1.6 * loss);
      substrate = mix(vec3(.23, .137, .076), vec3(.075, .069, .058), bare) * (.69 + .62 * erosion.a);
      metalW1 += .28 * bare;
    }
    roughW1 += .17 * chalk + .28 * loss - .16 * bare;
    heightW1 -= .0017 * loss + .0007 * bare;
  } else if (modeW1 == W1_RIM || modeW1 == W1_TILE) {
    bool rim = modeW1 == W1_RIM;
    float liner = rim ? upright * (1.0 - smoothstep(.004, .035, fromBasin)) : upright;
    vec2 pitch = rim ? vec2(.25, .25) : vec2(.242, .164);
    vec2 grid = qW1 + (rim ? vec2(-.20, .19) : vec2(.01, -.12));
    float grout = max(w1Joint(grid.x, pitch.x, .0040), w1Joint(grid.y, pitch.y, .0038)) * liner;
    float glaze = w1Cell(floor(grid / pitch) + vec2(6.7, 2.3));
    vec2 tilePixel = fwidth(grid) / pitch;
    glaze = mix(glaze, .5, smoothstep(.22, .8, max(tilePixel.x, tilePixel.y)));
    float tide = rim ? w1Water + .040 + .024 * (bands.b - .5) : .22 + .29 * bands.r;
    float scale = liner * w1Strip(yW1 - tide, .018, max(.027, fwidth(yW1 - tide))) * (.36 + .64 * bands.b);
    wetW1 = liner * (1.0 - smoothstep(tide - .065, tide + .11, yW1)) * (.62 + .38 * bands.g);
    patina *= mix(vec3(.79, .85, .86), vec3(1.19, 1.14, 1.04), .67 * glaze * liner + .33 * bands.g);
    patina *= mix(vec3(1.0), vec3(.52, .56, .50), grout * (.70 + .30 * wetW1));
    patina *= mix(vec3(1.0), vec3(1.31, 1.29, 1.15), scale);
    roughW1 += .24 * grout + .14 * scale - .14 * liner;
    heightW1 += .0016 * scale - .0026 * grout;
    if (rim) {
      float run = w1Box.x < w1Box.z ? w1Local.z + w1Box.z : w1Local.x + w1Box.x;
      float seam = w1Joint(run, .50, .004) * (1.0 - liner);
      float lip = (1.0 - smoothstep(.003, .031, edgeW1)) * (.56 + .44 * bands.a) * (1.0 - liner);
      float splash = (1.0 - upright) * smoothstep(.34, .72, .58 * bands.b + .42 * bands.a - .65 * fromBasin);
      wetW1 = max(wetW1, splash);
      sheenW1 = splash * splash * (1.0 - seam);
      patina *= 1.0 + .29 * lip - .41 * seam;
      roughW1 += .18 * seam - .20 * lip - .16 * sheenW1;
      heightW1 -= .0024 * seam + .0016 * lip;
    }
  } else if (modeW1 == W1_METAL || modeW1 == W1_RAIL) {
    float handling = smoothstep(.42, .80, .62 * bands.b + .38 * bands.g);
    float polish = handling * .55;
    if (modeW1 == W1_RAIL) {
      float center = .5 * (w1Basin.x + w1Basin.z) + .63;
      float grip = (1.0 - smoothstep(.12, .30, abs(pW1.x - center))) * smoothstep(.70, .86, yW1);
      polish = grip * (.62 + .38 * handling);
      wetW1 = (1.0 - smoothstep(.18, .37, yW1)) * .69;
    }
    float oxidation = smoothstep(.37, .82, .72 * bands.r + .28 * bands.g) * (1.0 - polish);
    patina *= mix(vec3(.81, .74, .66), vec3(1.10, 1.07, 1.02), 1.0 - oxidation);
    patina = mix(patina, vec3(2.04, 1.94, 1.73), polish * .77);
    roughW1 += .20 * oxidation - .29 * polish;
    metalW1 += .18 * polish;
  }

  if (modeW1 == W1_FORMWORK || modeW1 == W1_RIM || tread) {
    vec4 fracture = texture2D(w1Weather, .61 * qW1 + vec2(.34, .68));
    float chip = (1.0 - smoothstep(.003, .019 + .044 * fracture.g, edgeW1)) *
      smoothstep(.53, .78, .65 * fracture.b + .35 * fracture.r);
    vec3 broken = mix(vec3(.65, .68, .63), vec3(1.46, 1.33, 1.14), smoothstep(.22, .77, fracture.a));
    patina *= mix(vec3(1.0), broken, chip);
    roughW1 += .17 * chip;
    heightW1 -= .0055 * chip;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb * patina, substrate, primer);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(.49, .63, .59), wetW1 * .81);
`;

interface Treatment {
  finish: Finish;
  grain: number;
  box?: Vec3;
}

export async function loadDressingMaterials(ctx: RenderContext) {
  const loader = new THREE.TextureLoader();
  const local = (file: string) => loader.loadAsync(new URL(`materials/${file}`, ctx.baseUrl).href);
  const [concrete, paint, tile, inspection] = await Promise.all([
    local('concrete.webp'), local('paint.webp'), local('tile.webp'), local('inspection.png'),
  ]);
  const anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const atlas = { concrete, paint, tile };
  const detail = Object.fromEntries(Object.entries(atlas).map(([name, map]) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = anisotropy;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    return [name, { map, gain: meanAlbedo(map) }];
  })) as SurfaceDetail;
  const profiles = [...new Set(Object.values(finishes).map(style => style.response))];
  const responses = new Map(profiles.map((profile, i) =>
    [profile, makeResponse(ctx.scene.seed + 11 * i, profile, anisotropy)]));
  const weather = makeWeather(ctx.scene.seed + 71, anisotropy);
  inspection.colorSpace = THREE.SRGBColorSpace;
  inspection.anisotropy = anisotropy;
  const basinBounds = new THREE.Vector4(...ctx.scene.basin.min, ...ctx.scene.basin.max);

  const { sky } = ctx.scene;
  function aperture(id: string) {
    const opening = sky.openings.find(o => o.id === id);
    if (!opening) throw new Error(`Missing Pump Works light opening: ${id}`);
    const u = new THREE.Vector3(...opening.halfU), v = new THREE.Vector3(...opening.halfV);
    const half = new THREE.Vector2(u.length(), v.length());
    const outward = new THREE.Vector3().crossVectors(u, v).normalize();
    const frame = new THREE.Matrix4().makeBasis(u.normalize(), v.normalize(), outward);
    return { frame: frame.setPosition(...opening.at).invert(), half };
  }
  const north = aperture('north-aperture'), louver = aperture('louver-aperture');
  const skyRadiance = new THREE.Color(...sky.tint).multiplyScalar(sky.radiance);

  function treat(material: THREE.MeshStandardMaterial, { finish, grain, box }: Treatment) {
    const style = finishes[finish];
    const { map, gain } = detail[style.swatch];
    material.map = map;
    material.normalMap = responses.get(style.response)!;
    material.normalScale.setScalar(style.normal);
    material.customProgramCacheKey = () => 'w1-surface';
    const finishParams = new THREE.Vector2(style.id, grain);
    const halfBox = box ? new THREE.Vector3(...box).multiplyScalar(.5) : new THREE.Vector3();
    material.onBeforeCompile = shader => {
      shader.uniforms.w1Gain = { value: gain };
      shader.uniforms.w1Finish = { value: finishParams };
      shader.uniforms.w1Box = { value: halfBox };
      shader.uniforms.w1Basin = { value: basinBounds };
      shader.uniforms.w1Water = { value: ctx.scene.basin.level };
      shader.uniforms.w1Weather = { value: weather };
      shader.uniforms.w1NorthFrame = { value: north.frame };
      shader.uniforms.w1NorthHalf = { value: north.half };
      shader.uniforms.w1LouverFrame = { value: louver.frame };
      shader.uniforms.w1LouverHalf = { value: louver.half };
      shader.uniforms.w1SkyRadiance = { value: skyRadiance };
      shader.vertexShader = `varying vec3 w1Position, w1Normal, w1Local;\n${shader.vertexShader}`
        .replace('#include <project_vertex>', `
          #include <project_vertex>
          w1Position = (modelMatrix * vec4(transformed, 1.0)).xyz;
          w1Normal = mat3(modelMatrix) * objectNormal;
          w1Local = transformed;
        `);
      shader.fragmentShader = `${surface}\n${shader.fragmentShader}`
        .replace('#include <map_fragment>', color)
        .replace('#include <roughnessmap_fragment>', `
          // A is independent roughness; the filtered RGB vector also supplies unresolved normal variance.
          vec4 responseW1 = texture2D(normalMap, vNormalMapUv);
          vec3 reliefW1 = (255.0 * responseW1.rgb - 128.0) / 127.0;
          float varianceW1 = max(0.0, 1.0 - dot(reliefW1, reliefW1));
          float roughnessFactor = clamp(roughness + .20 * (responseW1.a - .5) + roughW1
            - .34 * wetW1 + .30 * varianceW1 * normalScale.x * normalScale.x, .14, 1.0);
        `)
        .replace('#include <metalnessmap_fragment>', `
          #include <metalnessmap_fragment>
          metalnessFactor = clamp(metalnessFactor + metalW1, 0.0, 1.0);
        `)
        .replace('#include <normal_fragment_maps>', `
          reliefW1.xy *= normalScale * (1.0 - .62 * wetW1);
          vec3 grainNormalW1 = normalize(tbn * reliefW1);
          // Joints, chips and deposits carry metric relief in addition to the UV0 grain.
          vec3 dxW1 = dFdx(-vViewPosition), dyW1 = dFdy(-vViewPosition);
          vec3 cxW1 = cross(dyW1, normal), cyW1 = cross(normal, dxW1);
          float detW1 = dot(dxW1, cxW1) * faceDirection;
          vec3 slopeW1 = cxW1 * dFdx(heightW1) + cyW1 * dFdy(heightW1);
          normal = normalize(max(abs(detW1), 1e-8) * grainNormalW1 - sign(detW1) * slopeW1);
        `)
        .replace('#include <lights_fragment_end>', `
          float glossW1 = enamel || modeW1 == W1_METAL || modeW1 == W1_RAIL ? 1.0 : .56 * sheenW1;
          if (glossW1 > .005 && roughnessFactor < .76) {
            vec3 rayW1 = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
            float spreadW1 = .08 + 1.15 * roughnessFactor * material.roughness;
            glossW1 *= 1.0 - smoothstep(.39, .76, roughnessFactor);
            float skyW1 = .50 * w1Aperture(w1NorthFrame, w1NorthHalf, rayW1, spreadW1)
                        + .36 * w1Aperture(w1LouverFrame, w1LouverHalf, rayW1, spreadW1);
            // Supplement the broad probe response before Three applies Fresnel and metal tint.
            radiance += w1SkyRadiance * (skyW1 * glossW1);
          }
          #include <lights_fragment_end>
        `);
    };
    material.needsUpdate = true;
    return material;
  }

  return { treat, inspection, detail };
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
