import * as THREE from 'three';
import type { Vec3 } from '../../../../scene';
import { half, sheet } from '../../basilica-masonry';
import { line, oval, seed, wash } from '../../museums-paint';
import { airliner } from './station-airliner';
import { dark, end, ivory, length, mid, start, steel, wall, type Station } from './station-kit';
import { grain, paint } from './station-paint';

const left = -7.2, right = 16.4;

function glazing(s: Station) {
  const map = paint('Pensilina / vetro', s.high, 512, 512, c => {
    const rand = seed(106);
    wash(c, 0, 0, 512, 512, s.air ? ['#a2c2d4', '#e5f1f5', '#7195aa', '#afd0da'] :
      ['#688597', '#b9d3dd', '#7c959f', '#3c5a67']);
    for (let i = 0; i < 5; i++) {
      const x = rand() * 760;
      line(c, [[x, 0], [x - 217, 512]], '#31475127', 12);
      line(c, [[x + 8, 0], [x - 209, 512]], '#ebfbff3a', 3);
    }
    for (let x = 0; x < 512; x += 64) for (let y = 0; y < 512; y += 128) {
      c.fillStyle = `rgba(25,52,65,${rand() * .22})`;
      c.fillRect(x, y, 64, 128);
      wash(c, x, y, 64, 128, ['#091f324f', '#fdfffb12', '#fffcf220', '#1837481f', '#142d394f']);
      c.strokeStyle = '#293e47';
      c.lineWidth = 3.6;
      c.strokeRect(x, y, 64, 128);
      c.fillStyle = '#e5f9ffad';
      c.fillRect(x + 2, y + 2, 1.4, 124);
      c.fillRect(x + 3, y + 125, 59, 1.2);
      c.fillStyle = '#23374365';
      c.fillRect(x + 60, y + 2, 2.5, 124);
      if (s.high) for (let j = 0; j < 25; j++) {
        c.fillStyle = '#15282d1d';
        c.fillRect(x + rand() * 64, y + 1, rand() * 1.3, rand() ** 2 * 57);
      }
    }
    grain(c, 512, 512, 21);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshStandardMaterial({ name: map.name, map, color: 0x87969a,
    emissive: 0xcdd7df, emissiveMap: map, roughness: .21, metalness: .16 });
  material.userData.noShadow = true;
  return material;
}

function windowGlass(s: Station) {
  const map = paint('Vetrata', s.high, 256, 256, c => {
    const random = seed(583);
    wash(c, 0, 0, 256, 256, ['#486778', '#c0d8df', '#b0cbd7', '#577388', '#233d48']);
    for (let i = 0; i < 110; i++) {
      c.fillStyle = i % 3 ? '#f7f5d63b' : '#13293430';
      c.fillRect(random() * 256, 0, .5 + random() * 1.4, random() ** 2 * 251);
    }
    grain(c, 256, 256, 32, 1, 3);
  });
  const glass = new THREE.MeshStandardMaterial({ name: map.name, map, emissiveMap: map, emissive: 0x747f88,
    transparent: true, opacity: .098, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    roughness: .14, metalness: .09 });
  glass.onBeforeCompile = shader => {
    // Mirror the two real rows of diffusers in the apron windows, without
    // an extra camera or a reflection pass. The station is translated only.
    shader.vertexShader = 'varying vec3 vPane;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvPane = position;');
    shader.fragmentShader = 'varying vec3 vPane;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      vec3 sight = normalize(vViewPosition);
      vec3 reflected = inverseTransformDirection(reflect(-sight, normal), viewMatrix);
      float grazing = pow(1. - saturate(dot(normal, sight)), 4.);
      float distanceToLight = (5.326 - vPane.y) / max(.05, reflected.y);
      vec2 hit = vPane.xz + reflected.xz * distanceToLight;
      float strip = min(abs(hit.x - 2.56), abs(hit.x - 5.79));
      float glow = (1. - smoothstep(.09, .41, strip)) * smoothstep(.09, .23, reflected.y)
        * (1. - smoothstep(3.21, 3.58, abs(mod(hit.y + 4., 8.) - 4.))) * step(0., distanceToLight);
      float band = abs(vPane.y - 1.88);
      float safety = 1. - smoothstep(.019, .036, band);
      float dots = length(vec2(mod(vPane.z, .218) - .109, band - .113));
      safety += 1. - smoothstep(.028, .041, dots);
      float base = 1. - smoothstep(.0, .46, vPane.y - 1.39);
      outgoingLight += vec3(1.19, 1.28, 1.35) * glow;
      outgoingLight = mix(outgoingLight, vec3(.61, .683, .714), .73 * safety);
      diffuseColor.a += .51 * grazing + .064 * glow + .37 * safety + .13 * base;
      #include <opaque_fragment>`);
  };
  return glass;
}

function column(s: Station, z: number, top: number, colour: number) {
  const x = 7.88;
  s.pipe(colour, [x, s.deck, z], [x, top, z], .263);
  s.pipe(steel, [x, s.deck, z], [x, 1.43, z], .308);
  s.pipe(dark, [x, 1.424, z], [x, 1.456, z], .282);
  s.pipe(steel, [x, 6.17, z], [x, 6.45, z], .293);
  if (!s.high && Math.abs(z) > 14) return;
  // Fluted jacketing, expansion rings and the service hatch below the sign.
  function band(tint: number, y: number, h: number, r: number) {
    s.piece(tint, new THREE.CylinderGeometry(r, r, h, 36), [x, y + .5 * h, z]);
  }
  s.piece(0xd1d5d5, new THREE.CylinderGeometry(.268, .268, 1.027, 36, 1, true), [x, 1.969, z], 'soffit');
  for (const y of [1.46, 2.36, 2.484, 3.19]) {
    band(dark, y - .009, .015, .273);
    band(steel, y, .026, .28);
  }
  band(s.stop.accent, 2.384, .095, .272);
  s.box(dark, [x - .25, 2.046, z], [.047, .411, .253]);
  s.box(steel, [x - .272, 2.046, z], [.012, .399, .241]);
  for (const side of [-1, 1]) for (const y of [1.866, 2.226])
    s.pipe(dark, [x - .278, y, z + side * .103], [x - .282, y, z + side * .103], .006);
  for (let i = 0; i < 6; i++)
    s.box(dark, [x - .279, 2.016 + .023 * i, z], [.005, .007, .166]);
  s.box(ivory, [x - .279, 1.926, z], [.006, .051, .119]);
  for (let i = 0; i < 22; i++)
    s.box(dark, [x - .283, 1.93, z + (i - 10.5) * .0046], [.003, .026, i % 3 ? .0015 : .003]);
}

function canopy(s: Station, glass: THREE.Material) {
  const n = s.high ? 20 : 12, color = s.air ? 0xdce8ee : 0xd4c7af;
  // The Termini canopy sweeps back up over the galleria. Fiumicino
  // has a single light, tied bow truss over both train and concourse.
  const height = (x: number) => s.air ? 7.55 + 3.65 * Math.sin((x - left) * Math.PI / (right - left)) :
    8.93 + .097 * x - 1.46 * Math.cos((x - 2.1) * .38);
  const rib = (i: number, z: number, drop = 0): Vec3 => {
    const x = left + (right - left) * i / n;
    return [x, height(x) - drop, z];
  };
  s.b.add(glass, sheet(n, 1, (u, v) => rib(u * n, start + v * length), [3, 12]));
  for (let z = start; z <= end; z += 8) {
    if (!s.air && z < end) {
      s.piece(0xd9ceb9, sheet(n, 1, (u, v) => rib(u * n, z + 1.12 + 5.76 * v, .05)), [0, 0, 0], 'soffit');
    }
    for (let i = 0; i < n; i++) {
      s.beam(color, rib(i, z, .14), rib(i + 1, z, .14), s.air ? .29 : .69, s.air ? .26 : .52);
      if (s.air && (s.high || Math.abs(z) < 18)) {
        s.beam(steel, rib(i, z, .93), rib(i + 1, z, .93), .115);
        s.beam(steel, rib(i, z, i % 2 ? .93 : .19), rib(i + 1, z, i % 2 ? .19 : .93), .087);
      }
    }
    s.shadow(7.88, z, 1.97, 1.72);
    if (s.air) column(s, z, height(7.88), color);
    else {
      s.box(color, [7.88, 5.86, z], [.66, 10.12, .7]);
      s.box(0x8c7d67, [7.88, 1.05, z], [.71, .5, .77]);
      if (s.high || Math.abs(z) < 13) for (const dz of [-.23, 0, .23])
        s.box(0xe9ddc5, [7.54, 5.86, z + dz], [.076, 9.35, .07]);
    }
    for (const x of [5.29, 10.5]) {
      s.beam(color, [7.88, 6.26, z], [x, height(x) - .2, z], s.air ? .23 : .45, .38);
    }
    s.sign('marker', [7.39, s.deck + 2.03, z], [.61, .61]);
    s.box(steel, [7.535, s.deck + 2.03, z], [.203, .117, .14]);
    for (const x of [2.56, 5.79]) s.pipe(dark, [x, 5.45, z], [x, height(x), z], .04);
  }
  for (let i = 1; i < n; i += 2) s.beam(steel, rib(i, start, .09), rib(i, end, .09), .094);
  for (const x of [2.56, 5.79]) s.box(steel, [x, 5.47, mid], [.38, .16, length]);
  s.box(dark, [7.88, 5.44, mid], [.19, .21, length]);
  s.box(0x827c71, [-5.2, .12, mid], [4, 1.36, length]);
  s.box(ivory, [-3.33, 1.21, mid], [.22, .82, length]);
  s.pipe(steel, [-3.33, 1.89, start], [-3.33, 1.89, end], .052);
  for (let z = start + 4; z < end; z += 8) {
    s.b.plane(glass, [left, height(left) / 2, z], [8, height(left)], half);
    s.box(color, [left + .18, height(left) / 2, z + 3.76], [.35, height(left), .45]);
    s.box(dark, [left + .06, 3.14, z], [.09, 1.56, 8]);
    s.sign(z % 16 ? 'route' : 'name', [left + .23, 3.13, z], [6.1, z % 16 ? 1.34 : .96], half);
    for (const dz of [-3, -1, 1, 3]) s.pipe(steel, [-3.33, 1.61, z + dz], [-3.33, 1.89, z + dz], .033);
    for (const x of [2.56, 5.79]) {
      s.lamp(s.air ? 0xecfbff : 0xffefc9, [x, 5.326, z], [.29, .132, 6.74]);
      if (s.high) for (const dz of [-3.37, 3.37]) s.box(dark, [x, 5.338, z + dz], [.32, .162, .072]);
    }
    s.b.add(s.tiles, new THREE.PlaneGeometry(right - wall, 8).rotateX(-half), [(right + wall) / 2, s.deck, z]);
    if (z % 16 === 0 || (z + 8) % 32 === 0) {
      const airside = s.air && z === 0, x = airside ? 12.7 : 7.88;
      s.sign(z % 16 === 0 ? 'name' : 'exit', [x, 3.97, z], [6.39, .93], -half, true);
      const length = airside ? height(x) - 4.4 : 1.09;
      for (const dz of [-2.75, 2.75]) s.box(steel, [x, 4.4 + length / 2, z + dz], [.076, length, .076]);
    }
  }
  return height(right);
}

function headhouse(s: Station, glass: THREE.Material, h: number) {
  s.box(0xbba988, [14.94, 5.25, mid], [3.12, .61, length]);
  s.box(0xeadfc5, [13.4, 5.35, mid], [.14, .93, length]);
  for (let z = start + 4; z < end; z += 8) {
    s.b.plane(glass, [right, h / 2, z], [8, h], -half);
    s.box(ivory, [right - .16, h / 2, z + 3.76], [.36, h, .5]);
    s.box(ivory, [13.61, 2.87, z - 3.74], [.56, 4.2, .5]);
    s.box(0x806a53, [right - .23, 3.55, z], [.16, 2.37, 8]);
    s.piece(0xbb9f7e, new THREE.PlaneGeometry(7.98, 2.37).rotateY(-half), [right - .32, 3.55, z], 'soffit');
    s.box(steel, [right - .264, 2.382, z], [.137, .048, 7.98]);
    if (s.high || Math.abs(z) < 14) {
      s.box(0x887e6b, [13.61, .98, z - 3.74], [.581, .354, .528]);
      for (const y of [1.18, 4.735]) s.box(steel, [13.61, y, z - 3.74], [.59, .041, .53]);
      s.shadow(13.61, z - 3.74, 1.44, 1.37);
      // Recess the glazed entrances behind the columns.
      for (const dz of [-3.21, -1.61, 0, 1.61, 3.21]) {
        s.box(dark, [16.346, 1.586, z + dz], [.107, 1.57, .062]);
        s.box(steel, [16.284, 1.586, z + dz], [.039, 1.57, .04]);
      }
      for (const dy of [.88, 1.54, 2.28]) s.box(steel, [16.329, dy, z], [.105, .056, 7.63]);
      for (const dz of [-.139, .139]) {
        s.pipe(dark, [16.197, 1.503, z + dz], [16.197, 2.017, z + dz], .019);
        for (const dy of [1.546, 1.97]) s.pipe(steel, [16.197, dy, z + dz], [16.394, dy, z + dz], .014);
      }
      s.box(0x717671, [16.359, .934, z], [.057, .179, 7.61]);
      for (let j = -3; j <= 3; j++) {
        const seam = z + j * 1.06;
        s.box(0x564735, [16.069, 3.55, seam], [.026, 2.32, .012]);
        if (s.high) for (const dy of [2.59, 4.54])
          s.pipe(steel, [16.068, dy, seam + .071], [16.096, dy, seam + .071], .019);
      }
    }
    s.lamp(0xffedba, [14.8, 4.88, z], [.27, .19, 6.69]);
    if (z % 16 === 0) {
      for (const side of [-1, 1]) {
        const u = z + side * 2.64;
        s.sign(side > 0 ? 'poster' : 'route', [15.94, 2.32, u], [1.83, side > 0 ? 1.72 : .43]);
        s.box(steel, [15.85, 3.26, u], [.23, .086, 1.94]);
        s.lamp(0xffe9af, [15.79, 3.219, u], [.119, .026, 1.73]);
      }
      s.sign('title', [15.96, 7.26, z], [7.1, 1.78]);
      s.sign('board', [11.65, 2.72, z], [4.23, 2.64], -half, true);
      for (const dz of [-1.84, 1.84]) {
        s.box(steel, [11.65, 1.13, z + dz], [.24, .66, .14]);
        s.box(dark, [11.65, .826, z + dz], [.31, .052, .212]);
        if (s.high || Math.abs(z) < 12) {
          s.box(dark, [11.65, 1.371, z + dz], [.258, .061, .163]);
          s.shadow(11.65, z + dz, .69, .47);
        }
      }
      s.shadow(11.65, z, 2.05, 6.4);
    } else {
      s.sign('exit', [15.97, 4.06, z], [5.75, .9]);
      for (const dz of [-2.53, -1.27, 0, 1.27, 2.53]) {
        s.box(steel, [10.51, 1.31, z + dz], [1.49, 1.02, .25]);
        s.box(dark, [10.51, 1.86, z + dz], [1.53, .13, .27]);
        s.lamp(0x60ffb4, [9.74, 1.7, z + dz], [.06, .16, .14]);
        s.shadow(10.51, z + dz, 2.4, .8);
      }
    }
  }
}

// Two travelators flank a level pedestrian lane: continue from the platform
// at Z = -8 toward the terminals without stepping up onto either belt.
function link(s: Station, z: number, glass: THREE.Material, clear: THREE.Material) {
  s.box(0xb8b8b0, [22.8, .635, z], [12.8, .3, 8]);
  for (const x of [19.6, 26]) s.b.add(s.tiles, new THREE.PlaneGeometry(6.4, 8).rotateX(-half), [x, s.deck, z]);
  s.box(steel, [22.1, 4.65, z], [14.2, .36, 8]);
  s.b.plane(glass, [29.2, 2.65, z], [8, 3.7], -half);
  s.sign('exit', [15.07, 3.91, z], [5.51, .86]);
  s.sign('exit', [28.99, 3.77, z], [6.1, .95]);
  for (const side of [-1, 1]) {
    s.b.plane(clear, [22.8, 2.65, z + side * 3.94], [12.8, 3.7], side < 0 ? 0 : Math.PI);
    s.box(steel, [22.8, 1, z + side * 3.94], [12.8, .4, .14]);
    for (const x of [19.6, 22.8, 26, 29.1]) s.box(ivory, [x, 2.65, z + side * 3.94], [.17, 3.7, .15]);
    s.box(dark, [16.07, .855, z + side * 2.5], [12.36, .11, 1.68]);
    s.piece(0xffffff, new THREE.PlaneGeometry(12.36, 1.68).rotateX(-half), [16.07, .914, z + side * 2.5], 'belt');
    for (const dz of [.065, 1.83, 3.6]) s.box(dark, [29.08, 2.05, z + side * dz], [.107, 2.5, .095]);
    s.box(0xe3b545, [29.03, 1.91, z + side * 1.84], [.059, .12, 3.52]);
  }
  for (const dz of [-3.42, -1.58, 1.58, 3.42]) {
    s.box(steel, [16.1, 1.12, z + dz], [12.45, .55, .16]);
    s.b.plane(clear, [16.095, 1.55, z + dz], [11.842, .352]);
    s.pipe(dark, [10.174, 1.78, z + dz], [22.016, 1.78, z + dz], .079);
    for (const side of [-1, 1]) {
      const bend = new THREE.TorusGeometry(.215, .079, s.high ? 7 : 5, s.high ? 9 : 5, Math.PI).rotateZ(-side * half);
      s.piece(dark, bend, [16.095 + side * 5.921, 1.565, z + dz]);
    }
    s.lamp(0x94f4ff, [16.07, 1.38, z + dz], [12.4, .026, .185]);
    for (let x = 10.25; x < 22; x += 1.94) s.box(steel, [x, 1.56, z + dz], [.052, .38, .065]);
  }
  for (let x = 17; x < 29; x += 2) s.lamp(0xeafaff, [x, 4.41, z], [.34, .08, 6.05]);
}

export function baggageTrain(s: Station, x: number, z: number) {
  const yellow = 0xdab344;
  for (let i = 0; i < 3; i++) {
    const at = z + i * 3.15;
    const truck = !i;
    s.box(truck ? yellow : steel, [x, .142, at], [1.31, .29, 2.55]);
    s.shadow(x, at, 2.24, 3.58, -.36);
    for (const end of [-1, 1]) {
      const u = at + end * .91;
      s.pipe(0x21252a, [x - .731, -.076, u], [x + .731, -.076, u], .277);
      s.pipe(steel, [x - .743, -.076, u], [x - .734, -.076, u], .147);
    }
    if (truck) {
      s.box(yellow, [x, .537, at - .61], [1.276, .515, 1.18]);
      s.box(dark, [x, .694, at + .473], [1.202, .93, 1.15]);
      s.box(0x385266, [x, 1.32, at + .473], [1.206, .961, 1.15]);
      for (const side of [-1, 1]) s.box(yellow, [x - .603, 1.309, at + .473 + side * .546], [.074, 1.21, .081]);
      s.box(ivory, [x, 1.849, at + .473], [1.354, .119, 1.283]);
      s.lamp(0xff941c, [x, 2.002, at + .91], [.156, .186, .168]);
      s.box(dark, [x - .65, .53, at - .58], [.023, .211, .66]);
    } else {
      s.pipe(dark, [x, .116, at - 1.93], [x, .116, at - 1.21], .049);
      s.box(0x516b77, [x, .71, at], [1.18, .931, 2.34]);
      s.box(ivory, [x, 1.219, at], [1.34, .104, 2.51]);
      for (const dz of [-1.15, -.41, .41, 1.15]) s.box(steel, [x - .614, .763, at + dz], [.066, .962, .079]);
      s.box(yellow, [x - .653, .263, at], [.04, .092, 2.4]);
    }
  }
}

export function apronPaving(high: boolean, repeats: number) {
  const tar = paint('Pista / calcestruzzo', high, 1024, 1024, c => {
    const random = seed(919);
    c.fillStyle = '#8c8a86'; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 64; i++) {
      const x = i % 8 * 128, y = Math.floor(i / 8) * 128;
      c.fillStyle = `rgba(226,226,218,${random() * .14})`;
      c.fillRect(x + 1, y + 1, 126, 126);
      c.strokeStyle = '#464341a8'; c.strokeRect(x, y, 128, 128);
    }
    for (let j = 0; j < 2600; j++)
      oval(c, 1024 * random(), 1024 * random(), 1 + 6 * random(), .35 + 1.5 * random(), '#342d2833');
    for (const x of [164, 235, 552, 618]) for (let i = 0; i < 14; i++)
      line(c, [[x + 13 * random(), random() * 391], [x + 12 * random(), 669 + random() * 355]], '#241e1a09', 2 + 12 * random());
    grain(c, 1024, 1024, 64);
    grain(c, 1024, 1024, 29, 6);
  });
  tar.wrapT = THREE.RepeatWrapping;
  tar.repeat.y = repeats;
  return new THREE.MeshStandardMaterial({ map: tar, roughness: .82 });
}

function apron(s: Station) {
  const sky = paint('Pista / cielo', s.high, 1024, 256, c => {
    const rand = seed(171);
    wash(c, 0, 0, 1024, 256, ['#5489b6', '#7ea9c9', '#96b7d1', '#e7e3d7']);
    for (let i = 0; i < (s.high ? 98 : 49); i++) {
      c.save();
      c.translate(rand() * 1024, 96 + rand() * 139);
      c.scale(1, .085 + rand() * .15);
      for (let j = 0; j < 6; j++) {
        const x = rand() * 81, y = rand() * 37, radius = 9 + rand() * 37;
        const cloud = c.createRadialGradient(x, y, 0, x, y, radius);
        cloud.addColorStop(0, '#fff9ec3d');
        cloud.addColorStop(.53, '#fffef510');
        cloud.addColorStop(1, '#ffffff00');
        c.fillStyle = cloud;
        c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      }
      c.restore();
    }
    grain(c, 1024, 256, 8);
  });
  s.b.plane(new THREE.MeshBasicMaterial({ name: sky.name, map: sky }), [73, 24.6, mid], [220, 55], -half);
  s.box(0x9a9b98, [44.9, -.56, mid], [57.1, .4, 219]);
  s.b.add(apronPaving(s.high, 4),
    new THREE.PlaneGeometry(57.1, 219).rotateX(-half), [44.9, -.357, mid]);
  for (const x of [26.93, 46.9]) for (let i = 0; i < 16; i++)
    s.box(0xf6efe0, [x, -.341, -8 + i * 2.4], [.18, .02, 1.41]);
  for (const [x, z] of [[28.5, 1], [26.7, -3.7], [32, 18.7], [31, -6]]) {
    s.box(0x30323a, [x, -.29, z], [.49, .11, .49]);
    s.piece(0xe56123, new THREE.CylinderGeometry(.048, .21, .67, 9), [x, .06, z]);
    s.piece(0xfffcf2, new THREE.CylinderGeometry(.097, .135, .15, 9), [x, .11, z]);
  }
  for (const x of [26, 36.92, 49]) s.box(0xffcc38, [x, -.348, mid], [.23, .02, 160]);
  baggageTrain(s, 28.18, 3.69);
  for (let z = -64; z < 96; z += 16) {
    s.box(0xc1c7c5, [64, 1, z], [6, 3.15, 15.83]);
    s.box(0x506a7a, [60.84, 1.46, z], [.37, .95, 15.88]);
    if (s.high) {
      s.box(0x7d898d, [64, 2.61, z], [6.68, .17, 15.99]);
      for (const dz of [-6, -2, 2, 6]) s.box(0xb3b9ba, [60.72, 1.25, z + dz], [.23, 2.59, .216]);
    }
  }
  const x = 53, z = 34;
  s.pipe(ivory, [x, -.4, z], [x, 12.8, z], 1.49);
  s.pipe(steel, [x, 12, z], [x, 13.12, z], 2.94);
  s.piece(0x264e60, new THREE.CylinderGeometry(3.68, 2.84, 2.44, 12), [x, 14.33, z]);
  s.pipe(ivory, [x, 15.49, z], [x, 16.12, z], 3.91);
  if (s.high) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, u = Math.sin(a), v = Math.cos(a);
      s.beam(dark, [x + 2.86 * u, 13.09, z + 2.86 * v], [x + 3.7 * u, 15.54, z + 3.7 * v], .134);
    }
    for (const dz of [-2, 1.75]) s.pipe(steel, [x, 16, z + dz], [x, 18.13, z + dz], .053);
    s.pipe(dark, [x, 12.89, z], [x, 13.16, z], 3.08);
  }
  s.pipe(dark, [x, 16, z], [x, 19, z], .13);
  s.lamp(0xff391f, [x, 19, z], [.44, .48, .44]);
  airliner(s);
}

function terminal(s: Station, glass: THREE.Material, h: number) {
  const clear = windowGlass(s);
  for (let z = start + 4; z < end; z += 8) {
    const entry = (z + 8) % 32 === 0;
    if (entry) {
      link(s, z, glass, clear);
      s.b.plane(glass, [right, (h + 4.65) / 2, z], [8, h - 4.65], -half);
      s.sign('title', [right - .14, 6.1, z], [6.41, 1.6]);
      s.sign('board', [12.16, 2.82, z - 5.1], [3.82, 2.39]);
      s.box(steel, [12.22, 1.21, z - 5.1], [.35, .88, 3.13]);
    } else {
      s.b.plane(clear, [right, h / 2, z], [8, h], -half);
      s.box(steel, [right, 1.07, z], [.24, .56, 8]);
      s.box(steel, [right, 5.3, z], [.15, .12, 8]);
      if (s.high || Math.abs(z) <= 16) {
        s.box(dark, [right, 1.342, z], [.236, .046, 7.99]);
        s.box(0xbec7c4, [right, 1.39, z], [.225, .043, 7.99]);
        for (const dz of [-1.33, 1.33]) {
          s.box(dark, [right, h / 2, z + dz], [.086, h, .093]);
          s.box(steel, [right - .046, h / 2, z + dz], [.038, h, .068]);
          for (const y of [1.49, 5.3]) s.box(0xbec8c7, [right - .048, y, z + dz], [.078, .173, .106]);
        }
      }
    }
    s.box(ivory, [right, h / 2, z + 4], [.26, h, .23]);
  }
  apron(s);
}

export function railHall(s: Station) {
  const glass = glazing(s), h = canopy(s, glass);
  if (s.air) terminal(s, glass, h);
  else headhouse(s, glass, h);
}
