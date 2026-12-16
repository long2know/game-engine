import * as THREE from 'three';
import { brush } from '../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../museums-paint';

// All surfaces share a draw. The finish number selects paint, optics and metal response;
// the optional rectangle addresses the district's single, procedurally painted atlas.
export interface Skin { colour: number; finish?: number; tile?: Rect }
export const skins = {
  enamel: { colour: 0xffffff, finish: 1 },
  chrome: { colour: 0xd5dbdf, finish: 2 },
  mirror: { colour: 0x8ea6b7, finish: 2 },
  alloy: { colour: 0xa2a4a5, finish: 7 },
  steel: { colour: 0x656972, finish: 7 },
  rubber: { colour: 0x222429 },
  tread: { colour: 0x191b1d },
  black: { colour: 0x0d1014 },
  canvas: { colour: 0x383331 },
  ivory: { colour: 0xe2dcc8, finish: 7 },
  front: { colour: 0xffffff, finish: 3, tile: [0, 256, 256, 128] },
  driver: { colour: 0xffffff, finish: 3, tile: [256, 256, 256, 128] },
  side: { colour: 0xd2d8d9, finish: 3, tile: [512, 256, 256, 128] },
  rear: { colour: 0xd2d8d9, finish: 3, tile: [768, 256, 256, 128] },
  plate: { colour: 0xffffff, finish: 6, tile: [0, 512, 256, 64] },
  period: { colour: 0xffffff, finish: 6, tile: [0, 576, 256, 64] },
  trade: { colour: 0xffffff, finish: 8, tile: [0, 640, 256, 128] },
  lamp: { colour: 0xfff7dc, finish: 4, tile: [512, 768, 256, 128] },
  tail: { colour: 0xdb0b08, finish: 5, tile: [512, 768, 256, 128] },
  ruby: { colour: 0x851e17, finish: 7 },
  amber: { colour: 0xff871a, finish: 7 },
  lens: { colour: 0xe5e9e4, finish: 7, tile: [512, 768, 256, 128] },
  mesh: { colour: 0xffffff, tile: [512, 896, 256, 128] },
} satisfies Record<string, Skin>;

// A narrow latitude strip of the sky, ochre tenements and pines. The shader looks
// up the reflected direction, rather than sticking scenery to the windows.
function reflections(g: Brush) {
  const random = seed(37);
  wash(g, 0, 0, 1024, 256, ['#7195bd', '#c1e5ff', '#ebe9db', '#564e43']);
  for (let x = 0; x < 1024;) {
    const width = 34 + Math.floor(random() * 74), roof = 72 + random() * 93;
    g.fillStyle = ['#916849', '#c99d71', '#80604b', '#debe8b', '#a58369'][Math.floor(random() * 5)];
    g.fillRect(x, roof, width, 206 - roof);
    g.fillStyle = '#49372b'; g.fillRect(x, roof - 3, width, 6);
    for (let y = roof + 10; y < 198; y += 24) {
      for (let u = x + 7; u < x + width - 7; u += 14) {
        g.fillStyle = '#f8ddab'; g.fillRect(u - 1, y - 2, 8, 2);
        g.fillStyle = '#27262a'; g.fillRect(u, y, 6, 13);
      }
      g.fillStyle = '#feebc097'; g.fillRect(x, y + 15, width, 1.5);
    }
    x += width;
  }
  for (const x of [42, 96, 162, 446, 642, 703, 960]) {
    const y = 98 + random() * 52;
    line(g, [[x, 212], [x + 3, y + 26], [x - 8, y + 12]], '#483a31', 4);
    for (let i = 0; i < 32; i++) oval(g, x + random() * 65 - 32, y + 24 * random(), 12, 9, '#243229a8');
  }
  wash(g, 0, 206, 1024, 50, ['#534c43', '#927f6d']);
}

function cabin(g: Brush, index: number, occupied: boolean) {
  const side = index === 1 || index === 2;
  g.save();
  g.translate(256 * index, occupied ? 384 : 256);
  g.beginPath(); g.rect(0, 0, 256, 128); g.clip();
  wash(g, 0, 0, 256, 128, ['#10171d', '#263c48', '#4c5c61', '#212830']);
  g.fillStyle = '#171f22';
  for (const x of side ? [125] : [24, 232]) g.fillRect(x, 0, 9, 108);
  for (const x of side ? [199] : [61, 195]) {
    g.fillStyle = '#141c22';
    g.fillRect(x - 8, 63, 16, 14);
    g.beginPath(); g.roundRect(x - 21, 32, 42, 37, 9); g.fill();
    g.beginPath(); g.roundRect(x - 37, 74, 74, 80, 17); g.fill();
  }
  if (occupied && index < 2) {
    const x = side ? 157 : 193;
    oval(g, x + 2, 105, 44, 37, '#1b2025');
    g.fillStyle = '#342d29'; g.fillRect(x - 10, 57, 22, 22);
    oval(g, x, 44, 21, 27, '#52433a');
    oval(g, x + (side ? 6 : 0), 32, 22, 18, '#231f1d');
    if (side) {
      line(g, [[x - 18, 40], [x - 25, 53], [x - 16, 52]], '#52433a', 1, '#52433a');
      line(g, [[x - 4, 94], [95, 100], [53, 84]], '#26282b', 14);
    }
  }
  if (index === 0 || index === 1) {
    g.beginPath(); g.ellipse(side ? 53 : 194, 119, side ? 13 : 38, 33, -.29, 0, Math.PI * 2);
    g.strokeStyle = '#171a1c'; g.lineWidth = 5; g.stroke();
    if (!side) {
      g.fillStyle = '#141719'; g.fillRect(107, 9, 42, 12); g.fillRect(125, 0, 6, 9);
    }
  }
  wash(g, 0, 96, 256, 32, ['#10192300', '#0f1418']);
  if (index === 3) {
    g.fillStyle = '#93643d94';
    for (let i = 26; i < 122; i += 10) g.fillRect(0, i, 256, .8);
  }
  g.restore();
}

function lettering(g: Brush, i: number) {
  g.save(); g.translate(256 * i, 512);
  const plates = ['EL 482 RC', 'FP 751 NA', 'DV 046 LT', 'GH 300 ML'];
  g.fillStyle = '#fffdef'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#134393'; g.fillRect(0, 0, 23, 64); g.fillRect(233, 0, 23, 64);
  g.textAlign = 'center'; g.font = 'bold 18px sans-serif';
  g.fillStyle = '#ffffff'; g.fillText('I', 12, 50); g.fillText('RM', 244, 51, 16);
  for (const x of [12, 244]) oval(g, x, 15, 5, 5, '#ffc53d');
  g.fillStyle = '#15191e'; g.font = 'bold 48px monospace'; g.fillText(plates[i], 128, 47, 194);
  g.fillRect(0, 64, 256, 64);
  g.font = 'bold 38px sans-serif'; g.fillStyle = '#f6eee2';
  g.fillText(`ROMA  ${[614028, 889305, 395772, 268116][i]}`, 128, 110, 229);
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

function paintAtlas(high: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = high ? 1024 : 512;
  const g = brush(canvas), random = seed(381);
  g.scale(canvas.width / 1024, canvas.width / 1024);
  g.fillStyle = 'white'; g.fillRect(0, 0, 1024, 1024);
  reflections(g);
  for (let i = 0; i < 4; i++) {
    cabin(g, i, false); cabin(g, i, true); lettering(g, i);
  }
  // Sill dust, vertical wash marks, gravel flecks and the odd parking scuff.
  wash(g, 0, 768, 512, 256, ['white', 'white', '#f8f8f8', '#c1c1c1']);
  for (let i = 0; i < 120; i++) {
    g.fillStyle = '#806c560b';
    g.fillRect(random() * 507, 810 + random() * 162, 1 + random() * 4, 28 + random() * 64);
  }
  for (let i = 0; i < 2800; i++) {
    oval(g, 507 * random(), 1003 - 184 * random() ** 3, 1.36 * random(), 2.2 * random(), '#54250b63', -.8);
  }
  for (const x of [86, 336, 450]) for (let i = 0; i < 8; i++) {
    const y = 940 + random() * 12;
    line(g, [[x + random() * 11, y], [x + random() * 19 + 11, y - 2]], '#41312b81', .86);
  }
  wash(g, 512, 768, 256, 128, ['#a2adb4', '#ffffff', '#a2a29e', '#ffffff']);
  g.fillStyle = '#62514345';
  for (let i = 512; i < 768; i += 7) g.fillRect(i, 768, 2, 128);
  g.fillStyle = '#111315'; g.fillRect(512, 896, 256, 128);
  g.fillStyle = '#3a4045';
  for (let y = 899; y < 1022; y += 9) for (let x = 514; x < 762; x += 12) g.fillRect(x + y % 2 * 5, y, 7, 3);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.flipY = false;
  return map;
}

const varyings = /* glsl */`
  varying vec4 vFinish;
  varying vec3 vWear;
`;

export function carFinish(high: boolean) {
  const material = new THREE.MeshStandardMaterial({
    name: 'Roma / carrozzeria', vertexColors: true, side: THREE.DoubleSide, map: paintAtlas(high),
  });
  material.userData.noShadow = true;
  material.userData.movingShadow = true;
  material.onBeforeCompile = shader => {
    // coach.yz is the axle in local space, or zero on fixed parts. Keep normals,
    // rims and tread turning together without a separate draw per wheel.
    shader.vertexShader = `${varyings}
      attribute vec3 coach;
      attribute vec4 motor;
    ${shader.vertexShader}`.replace('#include <color_vertex>', /* glsl */`
      vColor = vec4(color, 1.);
      vFinish = vec4(.78, 0., 0., 0.);
      vWear = vec3(.25 + .081 * position.z + .035 * position.x, .985 - .219 * min(1., position.y), 0.);
      float part = coach.x;
      if (part == 1. || (part == 8. && mod(motor.w, 5.) < 2.)) {
        vMapUv = vec2(.875);
        vColor.rgb *= instanceColor;
        vWear.x += .006 * (mod(motor.w, 8.) - 4.);
        vWear.z = (.2 + .073 * mod(motor.w, 7.)) * (1. - .88 * smoothstep(.35, .98, position.y));
        vFinish = vec4(.24 + .18 * vWear.z, .17, .039, 0.);
      } else if (part == 2.) vFinish = vec4(.16, .78, .44, 0.);
      else if (part == 3.) {
        vMapUv.y += step(.5, motor.z) * .125;
        vFinish = vec4(.14, .08, .176, 0.);
      } else if (part == 4.) vFinish = vec4(.21, .23, .17, .87 * step(.5, motor.z));
      else if (part == 5.) vFinish = vec4(.22, .06, .023, .065 * motor.z + 1.86 * step(1.5, motor.z));
      else if (part == 6. || part == 8.) vMapUv.x += mod(motor.w, 4.) * .25;
      else if (part == 7.) vFinish = vec4(.38, .42, .041, 0.);
      mat2 turnWheel = mat2(motor.x, motor.y, -motor.y, motor.x);
    `).replace('#include <beginnormal_vertex>', /* glsl */`
      #include <beginnormal_vertex>
      if (coach.y > 0.) objectNormal.yz = turnWheel * objectNormal.yz;
    `).replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      if (coach.y > 0.) transformed.yz = coach.yz + turnWheel * (position.yz - coach.yz);
    `);
    shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <metalnessmap_fragment>', /* glsl */`
      #include <metalnessmap_fragment>
      float dirt = vWear.z > .0 ? vWear.z * (1. - texture2D(map, vWear.xy).g) : .0;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.084, .064, .044), dirt);
      roughnessFactor = vFinish.x + .42 * dirt;
      metalnessFactor = vFinish.y;
    `).replace('#include <opaque_fragment>', /* glsl */`
      if (vFinish.z > .0) {
        vec3 eyeRay = normalize(vViewPosition);
        vec3 reflected = inverseTransformDirection(reflect(-eyeRay, normal), viewMatrix);
        vec2 scan = vec2(.5 + atan(reflected.x, reflected.z) * .15915494, .198 - .187 * max(-.21, reflected.y));
        float edge = pow(1. - clamp(dot(normal, eyeRay), .0, 1.), 3.);
        vec3 street = texture2D(map, scan, 1.15).rgb;
        street = mix(street * vec3(.79, .94, 1.), vec3(.127, .186, .24), .19);
        outgoingLight += street * (1. + 1.43 * edge) * vFinish.z * (1. - dirt);
      }
      outgoingLight += vFinish.w * diffuseColor.rgb;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function contactShade() {
  const w = 128, h = 256, data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = Math.abs((2 * i + 1) / w - 1), y = Math.abs((2 * j + 1) / h - 1);
    const ambient = .81 * (1 - THREE.MathUtils.smoothstep((x ** 5 + y ** 5) ** .2, .44, .975));
    const tyre = .93 * Math.exp(-49 * (x - .595) ** 2 - 101 * (y - .51) ** 2);
    data[4 * (i + j * w) + 3] = Math.round(255 * (ambient + tyre * (1 - ambient)));
  }
  const map = new THREE.DataTexture(data, w, h);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.userData.noShadow = true;
  return material;
}
