import * as THREE from 'three';
import { brush } from './art';
import { arms, fountains, obeliskZ, plaque, sides, type Yard } from './piazza-stone';

const width = 180, depth = 150;

// One repeat of fan-laid basalt. The irregularity belongs to each sett,
// not to the screen: the rounded shoulders and the chipped joints mip together.
function sampietrini(high: boolean) {
  const n = high ? 1024 : 512, texels = new Uint8Array(n * n * 4);
  let seed = 1656;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const stones = Array.from({ length: 32 * 36 }, () => ({
    value: 111 + 32 * rand() + 15 * rand(), tint: 17 * rand() - 7, chip: rand() * .096,
  }));
  for (let x = 0; x < n; x++) {
    const u = 32 * x / n, arc = (u % 8) / 4 - 1;
    const bow = 2.02 * Math.sqrt(1.19 - arc * arc);
    for (let y = 0; y < n; y++) {
      const v = 36 * y / n + bow, row = Math.floor(v);
      const across = u + .5 * (row & 1) + .056 * Math.cos(Math.PI * v / 2 + Math.PI * u / 8) + .159;
      const col = Math.floor(across), stone = stones[(row % 36) * 32 + col % 32];
      const a = Math.abs(across - col - .5), b = Math.abs(v - row - .5);
      const d = .491 - Math.max(a, b, (a + b + stone.chip) * .56) - .025 * rand();
      const ridge = Math.min(1, Math.max(0, d * 17));
      const l = 62 + (stone.value - 62) * ridge + 34 * (rand() - .5) + (rand() < .018 ? -35 : 0);
      const i = 4 * (y * n + x);
      texels[i] = l + stone.tint;
      texels[i + 1] = l;
      texels[i + 2] = l - stone.tint - 3;
      texels[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(texels, n, n);
  map.name = 'Sampietrini / rounded basalt';
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width / 5.76, depth / 5.76);
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

function occlusion() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1280;
  const c = brush(canvas);
  c.setTransform(canvas.width / width, 0, 0, canvas.height / depth, canvas.width / 2, 0);
  c.fillStyle = 'white';
  c.fillRect(-width / 2, 0, width, depth);
  c.globalCompositeOperation = 'multiply';
  const shade = (x: number, z: number, inner: number, outer: number, grey: string) => {
    const g = c.createRadialGradient(x, z, inner, x, z, outer);
    g.addColorStop(0, grey);
    g.addColorStop(1, 'white');
    c.fillStyle = g;
    c.fillRect(x - outer, z - outer, outer * 2, outer * 2);
  };
  shade(0, obeliskZ, 2.04, 4.482, '#212121');
  for (const side of sides) {
    shade(side * fountains.x, fountains.z, fountains.r - .05, fountains.r + 1.51, '#252525');
    shade(side * 13.82, 8.87, 1.44, 3, '#252525');
    for (const x of [4.49, 11.36, 15.48, 22.35]) shade(side * x, 1, 1.13, 2.67, '#323232');
    for (let j = 0; j <= arms.bays; j++) {
      const a = THREE.MathUtils.lerp(arms.start, arms.end, j / arms.bays);
      const x = (r: number) => side * (arms.focus + Math.cos(a) * r);
      const z = (r: number) => arms.z + Math.sin(a) * r;
      shade(x(38.6), z(38.6), 3.2, 7.62, '#cecece');
      for (const r of arms.radii) shade(x(r), z(r), .613, 1.414, '#555555');
    }
  }
  return new THREE.CanvasTexture(canvas);
}

// Cut the travertine ribbons and compass directly into the lit cobbles.
// This keeps even the long sightline level and free of coplanar decals.
const stonework = /* glsl */`
  varying vec2 vSquare;
  float fillet(float d, float halfWidth) {
    float edge = clamp(fwidth(d) * .59, .002, .29);
    return 1. - smoothstep(halfWidth - edge, halfWidth + edge, abs(d));
  }
  vec3 piazzaStone(vec3 basalt) {
    vec2 p = vSquare;
    float grain = .86 + .53 * basalt.r;
    vec3 cream = vec3(.692,.577,.431) * grain;
    vec3 porphyry = vec3(.383,.152,.108) * grain;
    vec3 slate = vec3(.102,.095,.087) * grain;
    vec2 q = vec2(.755 * p.x, p.y - ${arms.z.toFixed(1)});
    float a = atan(q.y, q.x), r = length(q);
    float ring = min(abs(r - 31.21), abs(r - 28.86));
    float spoke = sin(a * 8.) * .125 * r;
    float vault = min(fillet(spoke, .115), step(3.41, r) * step(r,31.19) * step(.32,abs(q.x)));
    float lane = abs(p.x) - (2.799 + .012 * p.y);
    float border = abs(lane) - .217;
    float bands = max(vault, max(fillet(ring, .213), fillet(r - 3.382, .228)));
    bands = max(bands, fillet(lane, .155) * step(p.y, 79.1));
    vec3 c = mix(basalt, cream, bands);
    c = mix(c, porphyry, max(fillet(border,.053) * step(p.y,79.1), fillet(r - 30.65,.084)));
    float rosette = r - 1.54 - 1.114 * cos(8. * a);
    c = mix(c, porphyry, fillet(rosette,.136));
    c = mix(c, cream, max(fillet(rosette,.055), fillet(r - 2.918, .06)));

    float apron = p.y + .009 * p.x*p.x;
    vec2 slab = vec2((p.x + .57 * mod(floor(apron / .694), 2.)) / 1.28, apron / .694);
    vec2 joint = min(fract(slab), 1. - fract(slab));
    float seam = smoothstep(.0,.021,min(joint.x, joint.y));
    vec3 flag = cream * (.625 + .177 * seam + .101 * sin(dot(floor(slab),vec2(3.42,7.64))));
    c = mix(c, flag, step(apron,12.492));
    c = mix(c, cream, max(fillet(apron - 12.54,.245), fillet(apron - 13.114,.082)));

    float font = length(vec2(abs(p.x) - ${fountains.x.toFixed(2)}, p.y - ${fountains.z.toFixed(2)}));
    c = mix(c, slate, fillet(font - 4.787,.45));
    c = mix(c, cream, fillet(abs(font - 4.78) - .24,.12));
    c = mix(c, porphyry, fillet(font - 4.78,.119));

    vec2 v = p - vec2(0.,${obeliskZ.toFixed(1)});
    float rad = length(v), turn = atan(v.x, v.y);
    float blade = mod(turn + .19634954, .39269908) - .19634954;
    float tip = 6.321 + cos(8. * (turn - blade));
    float crosscut = abs(sin(blade)) * rad - (tip - rad) * .172;
    vec3 rose = mix(slate, cream, .183);
    rose = mix(rose, mix(cream, porphyry, step(.0,blade)), 1. - smoothstep(-.016,.016,crosscut));
    rose = mix(rose, cream, max(fillet(crosscut,.032), fillet(rad - 7.66,.124)));
    rose = mix(rose, porphyry, fillet(rad - 9.495,.309));
    rose = mix(rose, cream, fillet(abs(rad - 9.496) - .396,.097));
    return mix(c, rose, 1. - smoothstep(9.96,10.,rad));
  }
`;

function markers({ b }: Yard) {
  const winds = ['Tramontana', 'Tramont. Greco', 'Greco', 'Greco Levante', 'Levante', 'Levante Scirocco',
    'Scirocco', 'Ostro Scirocco', 'Ostro', 'Ostro Libeccio', 'Libeccio', 'Ponente Libeccio',
    'Ponente', 'Ponente Maestro', 'Maestro', 'Tramont. Maestro'];
  const plate = plaque('Rosa dei venti / sixteen marbles', 1024, 640, c => {
    for (const [i, label] of winds.entries()) {
      const x = (i % 4) * 256 + 128, y = Math.floor(i / 4) * 160 + 80;
      c.fillStyle = '#eadbc0';
      c.fillRect(x - 128, y - 80, 256, 160);
      c.lineWidth = 4;
      c.strokeStyle = '#875849';
      c.beginPath();
      c.ellipse(x, y, 119, 71, 0, 0, 2 * Math.PI);
      c.stroke();
      c.fillStyle = '#574236';
      c.textAlign = 'center';
      c.font = 'bold 19px Georgia, serif';
      c.fillText(label.toUpperCase(), x, y + 29, 196);
      c.beginPath();
      c.moveTo(x, y - 59);
      c.lineTo(x + 17, y);
      c.lineTo(x, y - 11);
      c.lineTo(x - 17, y);
      c.fill();
    }
  });
  for (let i = 0; i < winds.length; i++) {
    const yaw = Math.PI - i * Math.PI / 8;
    const disc = new THREE.CircleGeometry(1, 32).scale(.935, .539, 1).rotateX(-Math.PI / 2).rotateY(yaw);
    const uv = disc.getAttribute('uv');
    for (let j = 0; j < uv.count; j++)
      uv.setXY(j, (i % 4 + uv.getX(j)) / 4, (3 - Math.floor(i / 4) + uv.getY(j)) / 4);
    b.add(plate, disc, [8.46 * Math.sin(yaw), .005, obeliskZ + 8.46 * Math.cos(yaw)]);
  }
  const centre = plaque('Centro del colonnato', 256, 256, c => {
    c.fillStyle = '#e7d7b9';
    c.fillRect(0, 0, 256, 256);
    for (const r of [93, 114, 122]) {
      c.beginPath();
      c.arc(128, 128, r, 0, Math.PI * 2);
      c.lineWidth = r === 93 ? 4 : 9;
      c.strokeStyle = '#83493e';
      c.stroke();
    }
    c.fillStyle = '#43392b';
    c.font = 'bold 21px Georgia, serif';
    c.textAlign = 'center';
    c.fillText('CENTRO', 128, 108);
    c.fillText('DEL', 128, 136);
    c.fillText('COLONNATO', 128, 164);
  });
  for (const side of sides)
    b.add(centre, new THREE.CircleGeometry(.823, 36).rotateX(-Math.PI / 2), [arms.focus * side, .005, arms.z]);
}

export function paving(w: Yard) {
  const map = sampietrini(w.s.high);
  const stone = new THREE.MeshStandardMaterial({
    name: 'Piazza / basalt and travertine', map, bumpMap: map, bumpScale: .893, roughness: .781,
    aoMap: occlusion(),
  });
  stone.userData.noShadow = true;
  stone.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vSquare;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSquare = position.xz;');
    shader.fragmentShader = stonework + shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb = piazzaStone(diffuseColor.rgb);');
  };
  w.b.add(stone, new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), [0, 0, depth / 2]);
  markers(w);
}
