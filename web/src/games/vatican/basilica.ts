import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec3 } from '../../scene';
import { brush, type Studio } from './art';
import { buildSanctuary } from './basilica-altar';
import { buildCupola } from './basilica-cupola';
import { archway, barrel, Bay, effigy, half, marbleColumn, oval, pilaster, sheet, strand, type Works } from './basilica-masonry';
import { tesserae } from './basilica-mosaic';
import { lightDirection } from './daylight';

const nave = [-4.85, -14, -24, -34, -43.74];
const spring = 14.25, radius = 9.2;

// Project the actual plinth footprints into the second UV set, so contact shade
// darkens bounced light without covering the sun falling through the windows.
function floorPlan(s: Studio) {
  const plan = document.createElement('canvas');
  const scale = s.high ? 14 : 8;
  plan.width = 44 * scale;
  plan.height = 92 * scale;
  const c = brush(plan);
  c.fillStyle = 'white';
  c.fillRect(0, 0, plan.width, plan.height);
  c.scale(scale, scale);
  c.translate(22, 92);
  c.fillStyle = '#2a2a2a';
  c.shadowColor = '#00000097';
  const solid: Studio['solid'] = (id, at, size, yaw = 0, step) => {
    s.solid(id, at, size, yaw, step);
    if (at[1] - size[1] / 2 > .01) return;
    c.save();
    c.translate(at[0], at[2]);
    c.rotate(-yaw);
    for (const r of [.53, 2.36]) {
      c.shadowBlur = r * scale;
      c.fillRect(-size[0] / 2, -size[2] / 2, size[0], size[2]);
    }
    c.restore();
  };
  const map = new THREE.CanvasTexture(plan);
  map.channel = 1;
  return { solid, map };
}

function pavement({ b, m }: Works, contact: THREE.Texture) {
  m.compass.aoMap = m.sectile.aoMap = contact;
  for (const [z, length, width, count] of [[0, 49, 9.2, 5], [-49, 22, 22, 1], [-71, 21, 9.2, 2]]) {
    const aisle = 22 - width / 2;
    for (const [left, breadth] of [[-22, aisle], [-width / 2, width], [width / 2, aisle]]) {
      const centre = breadth === width;
      const flag = sheet(1, 1, (u, v) => [left + breadth * u, 0, z - length * v],
        centre ? [1, count] : [Math.round(breadth / 2.42), Math.round(length / 2.42)]);
      const pos = flag.getAttribute('position'), uv = flag.getAttribute('uv').clone();
      for (let i = 0; i < 4; i++) uv.setXY(i, .5 + pos.getX(i) / 44, -pos.getZ(i) / 92);
      flag.setAttribute('uv1', uv);
      b.add(centre ? m.compass : m.sectile, flag);
    }
  }
}

// Low has no volumetric pass. Fade each shaft by its visible chord length.
function lowSunbeams({ b }: Works) {
  const haze = new THREE.ShaderMaterial({
    name: 'Incense in the clerestory light', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 eye, face;
      varying float height;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        face = normalMatrix * normal;
        height = uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eye, face;
      varying float height;
      void main() {
        float chord = max(0., dot(normalize(eye), normalize(face)));
        float fade = smoothstep(.0, .92, height) * (1. - smoothstep(.9, 1., height));
        gl_FragColor = vec4(1., .82, .52, .113 * chord * chord * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const across = new THREE.Vector3(-lightDirection.z, 0, lightDirection.x).normalize();
  const rise = new THREE.Vector3().crossVectors(lightDirection, across);
  function shaft(window: Vec3, breadth: number, length: number) {
    b.add(haze, sheet(20, 1, (u, v) => {
      const a = Math.PI * 2 * u;
      return new THREE.Vector3(...window).addScaledVector(lightDirection, length * (v - 1))
        .addScaledVector(across, breadth * Math.cos(a)).addScaledVector(rise, breadth * Math.sin(a)).toArray();
    }));
  }
  for (const z of [...nave, -76]) shaft([9.3, 16.55, z], 1.66, 19.8);
  for (const i of [1.5, 2.5, 3.5]) {
    const a = i * Math.PI / 8;
    shaft([10.89 * Math.sin(a), 36, -60 + 10.89 * Math.cos(a)], 1.32, 26);
  }
}

function entrance(w: Works) {
  const { m } = w;
  const f = new Bay(w, [0, 0, -.4], Math.PI);
  for (const side of [-1, 1]) {
    f.box(m.stone, [side * 12.5, 7.125, -.2], [19, 14.25, .4], `south-${side}`);
    f.box(m.marble, [side * 3.29, 4.18, .22], [.58, 8.36, .5], `portal-${side}`);
    f.box(m.bronze, [side * 3.11, 4.02, .48], [.18, 8.04, .09]);
    pilaster(f, side * 4.18, 12.32, .99);
    pilaster(f, side * 7.83, 12.32, .99);
    f.box(m.ebony, [side * 6.05, 2.18, .11], [2.12, 4.36, .29]);
    for (const i of [-1, 1]) for (let j = 0; j < 4; j++) {
      const x = side * 6.05 + .49 * i;
      f.box(m.bronze, [x, .62 + j, .29], [.88, .88, .1]);
      f.box(m.ebony, [x, .62 + j, .35], [.77, .77, .06]);
    }
    f.arch(m.cream, [side * 6.05, 4.36, .32], 1.05, .24, .34);
    f.add(m.portraits, oval(2, 3.5, side + 1), [side * 6.05, 8.3, .04]);
    f.add(m.gold, new THREE.TorusGeometry(1.06, .105, 6, 24).scale(1, 1.72, 1), [side * 6.05, 8.3, .1]);
    retable(new Bay(w, [side * 17, 0, -.4], Math.PI), `south-chapel-${side}`, 2 + side);
  }
  f.box(m.stone, [0, 11.125, -.2], [6, 6.25, .4]);
  f.box(m.cream, [0, 8.23, .26], [7.16, .45, .68]);
  f.box(m.gold, [0, 8.5, .21], [7.45, .11, .68]);
  f.arch(m.marble, [0, 8.58, .25], 3.13, .48, .25);
  f.arch(m.gold, [0, 8.58, .3], 3.21, .11);
  f.add(m.glory, oval(4.03, 2.31), [0, 9.88, .05]);
  f.box(m.stone, [0, 19, -.2], [20, 9.5, .4]);
  f.plane(m.frieze, [0, 12.83, .02], [18.35, .79]);
  f.box(m.marble, [0, 13.9, .19], [18.8, .42, .64]);
  f.arch(m.gold, [0, 14.25, .21], 7.87, .38, .22, 32);
  f.add(m.glass, oval(6.33, 6.33), [0, 17.83, .03]);
  f.add(m.marble, new THREE.TorusGeometry(3.23, .26, 7, 40), [0, 17.83, .12]);
}

function shell(w: Works) {
  const { m, b } = w;
  entrance(w);
  for (const side of [-1, 1]) {
    const x = side * 21.75;
    for (const [south, north] of side < 0 ? [[0, -92]] : [[0, -21.5], [-26.5, -92]]) {
      const at = (south + north) / 2, length = south - north;
      b.box(m.stone, [x, 7.125, at], [.5, 14.25, length]);
      w.solid(`basilica-wall-${side}-${at}`, [x, 7.125, at], [.5, 14.25, length]);
      b.box(m.verde, [x - side * .24, .34, at], [.31, .68, length]);
      b.box(m.ochre, [x - side * .26, 3.56, at], [.18, .25, length]);
    }
    for (const [z, length] of [[-24.5, 49], [-81.5, 21]]) {
      b.box(m.roof, [16.1 * side, 13.96, z], [11.8, .51, length]);
      if (side > 0) b.box(m.roof, [0, 23.8, z], [20.4, .49, length]);
      b.box(m.cream, [10 * side, 23.46, z], [.36, .24, length]);
    }
    b.box(m.stone, [side * 15.6, 7, -81.85], [12.8, 14, .5]);
    w.solid(`basilica-choir-wall-${side}`, [side * 15.6, 7, -81.85], [12.8, 14, .5]);
    retable(new Bay(w, [17 * side, 0, -81.59]), `choir-chapel-${side}`, side + 1);
    b.box(m.stone, [side * 9.54, 18.88, -86.5], [.68, 9.76, 11]);
    for (const z of [-49, -71]) {
      b.box(m.stone, [side * 16.5, 19, z], [11, 9.75, .52]);
      const arch = new Bay(w, [side * 17, 0, z + .36]);
      archway(arch, 7.75, 4.12, 14.19, .72);
      for (const sign of [-1, 1]) {
        arch.box(m.stone, [sign * 4.38, 7, -.36], [.52, 14.2, .72], `jamb-${z}-${side}-${sign}`);
      }
    }
  }
  b.box(m.stone, [21.75, 10.125, -24], [.5, 8.25, 5]);
  b.box(m.stone, [0, 7.125, -91.7], [44, 14.25, .6]);
  w.solid('basilica-north', [0, 7.125, -91.7], [44, 14.25, .6]);
  b.box(m.stone, [0, 18.9, -91.7], [19.8, 9.81, .6]);
  for (const side of [-1, 1]) {
    b.box(m.roof, [side * 16.55, 23.8, -60], [10.9, .48, 22]);
    b.box(m.roof, [0, 23.8, -60 + side * 11.2], [22.22, .48, 1.03]);
  }
}

function retable(f: Bay, id: string, index: number, museum = false) {
  const { m } = f.works;
  for (const side of [-1, 1]) {
    const x = side * 3.05;
    marbleColumn(f, x, .69, 0, 6.7, .36);
    f.solid(`${id}-column-${side}`, [x, .71, .63], [.94, 1.42, 1.02]);
    f.box(m.marble, [side * 2.68, 3, .17], [.36, 6, .35]);
    f.box(m.gold, [side * 2.56, 3, .35], [.079, 6, .076]);
    f.add(m.marble, new THREE.BoxGeometry(3.87, .3, .89).rotateZ(-side * .37),
      [side * 1.8, 7.61, .57]);
  }
  f.box(m.marble, [0, 6.54, .48], [7.53, .99, 1.09]);
  f.box(m.jasper, [0, 6.54, 1.05], [7.37, .56, .11]);
  f.box(m.gold, [0, 6.91, 1.08], [7.72, .15, .16]);
  f.add(m.glory, oval(1.01, 1.01), [0, 7.53, .61]);
  if (museum) {
    f.plane(m.museums, [0, 6.53, 1.14], [5.58, .55]);
    return;
  }
  f.box(m.shade, [0, 3.35, .13], [4.86, 5.71, .28]);
  f.box(m.gold, [0, 3.43, .28], [3.37, 5.21, .18]);
  f.add(m.portraits, sheet(1, 1, (u, v) => [3.1 * (u - .5), 1.03 + 4.89 * v, .39],
    [.25, 1], [index % 4 / 4, 0]));
  f.box(m.marble, [0, .63, .9], [4.19, 1.26, 1.5], id);
  f.box(m.verde, [0, .61, 1.69], [3.93, 1, .1]);
  f.box(m.jasper, [0, .61, 1.75], [3.36, .78, .064]);
  f.box(m.gold, [0, .61, 1.79], [.081, .62, .082]);
  f.box(m.gold, [0, .7, 1.79], [.46, .079, .084]);
  f.box(m.cream, [0, 1.33, .96], [4.61, .15, 1.84]);
}

function pier(w: Works, side: number, south: number, north: number, index: number) {
  const { m } = w;
  const width = south - north, z = (south + north) / 2;
  const f = new Bay(w, [side * radius, 0, z], -side * half);
  f.box(m.stone, [0, 6.05, -1.68], [width, 12.1, 3.36]);
  f.solid(`pier-${side}-${index}`, [0, 6, -1.48], [width, 12, 4.39]);
  if (width < 2) {
    pilaster(f, 0, 12.08, .79);
    return;
  }
  for (const sign of [-1, 1]) pilaster(f, sign * (width / 2 - .48), 12.08, .87);
  const aisle = new Bay(w, [side * 12.56, 0, z], side * half);
  pilaster(aisle, 0, 8.93, 1.14);
  aisle.solid(`aisle-${side}-${index}`, [0, 1, .39], [1.42, 2, .78]);
  // At the crossing the diagonal statue niche occupies this face.
  if (Math.abs(z + 60) < 12) return;
  const r = Math.min(.77, width * .5 - .93);
  f.plane(m.shade, [0, 2.89, .02], [2 * r, 3.17]);
  f.add(m.ochre, sheet(24, 1, (u, v) => [
    -r * v * Math.cos(u * Math.PI), 4.47 + r * v * Math.sin(u * Math.PI),
    .049 + v * (.067 + .051 * Math.cos(u * Math.PI * 24)),
  ]));
  f.arch(m.cream, [0, 4.47, .17], r, .14, .18);
  f.arch(m.gold, [0, 4.47, .2], r + .025, .037);
  f.box(m.verde, [0, .67, .18], [2 * r, 1.34, .57]);
  f.box(m.marble, [0, 1.35, .36], [2 * r + .18, .17, .75]);
  effigy(f, [0, 1.43, .34], 2.66 + r * .58, index + side);
  f.box(m.jasper, [0, 6.76, .067], [2 * r - .097, 2.02, .13]);
  f.box(m.ochre, [0, 6.76, .13], [2 * r - .24, 1.9, .07]);
  f.plane(m.insignia, [0, 6.76, .171], [2 * r - .32, 1.76]);
  f.add(m.portraits, oval(r * 1.72, 2.47, index % 4), [0, 9.58, .088]);
  f.add(m.gold, new THREE.TorusGeometry(1, .081, 5, 24).scale(r * .88, 1.27, 1), [0, 9.58, .12]);
}

function arcade(w: Works, side: number, z: number, index: number) {
  const { m } = w;
  const f = new Bay(w, [side * radius, 0, z], -side * half);
  archway(f, 6.92, 3.1, 12.06, 3.36);
  for (const sign of [-1, 1]) {
    f.box(m.marble, [sign * 3.09, 3.46, -1.68], [.16, 6.92, 3.36]);
    f.box(m.ochre, [sign * 3, 3.49, -1.68], [.04, 5.81, 2.66]);
    f.box(m.jasper, [sign * 2.97, 3.49, -1.68], [.066, 5.39, 2.17]);
    f.box(m.cream, [sign * 3.08, 6.74, -1.69], [.45, .28, 3.72]);
    f.add(m.gold, oval(1.46, 1.46), [sign * 2.19, 10.71, .046]);
    f.add(m.portraits, oval(1.26, 1.26, (index + sign + 1) % 4), [sign * 2.19, 10.71, .059]);
  }
  const chapel = new Bay(w, [side * 21.5, 0, z], -side * half);
  retable(chapel, `chapel-${side}-${index}`, index + side + 1, side === 1 && z === -24);
}

function clerestory(w: Works, side: number, z: number) {
  const { m } = w;
  const f = new Bay(w, [side * radius, 0, z], -side * half);
  f.box(m.stone, [0, 14.43, -.34], [4.2, .41, .68]);
  archway(f, 16.85, 2.1, 19.45, .68, false);
  f.plane(m.glass, [0, 16.76, -.32], [4.2, 4.44]);
  for (const x of [-1.05, 0, 1.05]) {
    const h = 2.23 + Math.sqrt(2.1 ** 2 - x * x);
    f.box(m.bronze, [x, 14.61 + h / 2, -.19], [.072, h, .12]);
  }
  for (const y of [15.75, 16.85]) f.box(m.bronze, [0, y, -.19], [4.2, .11, .17]);
  f.box(m.cream, [0, 19.29, .71], [5.5, .24, 1.51]);
  for (const sign of [-1, 1]) {
    f.add(m.cream, sheet(12, 1, (u, v) => {
      const a = .18 * Math.PI * (sign < 0 ? u : 1 - u);
      return [sign * 2.75, spring + radius * Math.sin(a), v * radius * (1 - Math.cos(a))];
    }));
    const points = Array.from({ length: 7 }, (_, i) => .18 * Math.PI * i / 6);
    f.add(m.gold, strand(points.map(a => [sign * 2.75, spring + radius * Math.sin(a), radius * (1 - Math.cos(a))]), .125));
  }
}

function vault(w: Works, south: number, north: number, centres: number[]) {
  const { b, m } = w;
  const length = south - north, z = (south + north) / 2;
  // Keep the lunettes open right through the vault to the glass. The low,
  // transverse springers stop short of each splay instead of masking the sun.
  b.add(m.vault, sheet(36, 1, (u, v) => {
    const t = (.18 + .64 * u) * Math.PI;
    return [-radius * Math.cos(t), spring + radius * Math.sin(t), north + length * v];
  }, [9, centres.length * 5]));
  for (let j = 0; j <= 9; j++) {
    const t = (.18 + .64 * j / 9) * Math.PI;
    b.box(m.gold, [-9.15 * Math.cos(t), spring + 9.15 * Math.sin(t), z], [.116, .13, length]);
  }
  const rows = centres.length * 5;
  for (let j = 1; j < rows; j++) {
    b.add(m.gold, sheet(36, 1, (u, v) => {
      const t = (.18 + .64 * u) * Math.PI;
      return [-9.166 * Math.cos(t), spring + 9.166 * Math.sin(t), south - j * length / rows + .072 * v];
    }));
  }
  for (const centre of centres) {
    b.add(m.insignia, oval(2.38, 3.04).rotateX(half), [0, 23.27, centre]);
    b.add(m.gold, new THREE.TorusGeometry(1.21, .082, 5, 28).scale(1, 1.27, 1).rotateX(half), [0, 23.27, centre]);
  }
  for (const side of [-1, 1]) {
    const f = new Bay(w, [side * radius, 0, z], -side * half);
    f.box(m.stone, [0, 13.13, -1.68], [length, 2.25, 3.36]);
    f.box(m.stone, [0, 21.55, -.34], [length, 4.3, .68]);
    for (const [y, h, d, mat] of [
      [12.06, .22, .59, m.marble], [12.24, .14, .41, m.gold], [13.48, .13, .51, m.gold],
      [13.67, .28, .79, m.cream], [13.91, .23, .56, m.ochre], [14.14, .23, .92, m.marble],
    ] as const) f.box(mat, [0, y, d * .37], [length, h, d]);
    f.plane(m.frieze, [0, 12.88, .12], [length, 1.17]);
    for (let x = -length / 2 + .25; x < length / 2; x += .53) f.box(m.cream, [x, 13.92, .55], [.23, .24, .23]);
    for (const c of centres) clerestory(w, side, c);
    for (let i = 0; i <= centres.length; i++) {
      const a = i ? centres[i - 1] - 2.1 : south, b = i < centres.length ? centres[i] + 2.1 : north;
      f.box(m.stone, [side * ((a + b) / 2 - z), 16.81, -.34], [a - b, 5.24, .68]);
      const start = b + (i < centres.length ? .65 : 0), end = a - (i ? .65 : 0);
      f.add(m.vault, sheet(12, 1, (u, v) => {
        const t = .18 * Math.PI * u;
        return [side * ((start + end) / 2 - z) + (.5 - v) * (end - start),
          spring + radius * Math.sin(t), radius * (1 - Math.cos(t))];
      }, [3, 2]));
    }
    const aisle = new Bay(w, [side * 17.02, 8.94, south]);
    aisle.add(m.vault, barrel(4.49, length, 24, [8, centres.length * 5]));
    for (const x of [-4.46, 4.46]) aisle.box(m.cream, [x, 2.34, -length / 2], [.19, 4.74, length]);
  }
  for (const location of [south - .18, ...centres.slice(1).map(c => c + 5), north + .18]) {
    const chord = new Bay(w, [0, 0, location]);
    for (const x of [-17.02, 0, 17.02]) {
      const y = x ? 8.94 : spring, r = x ? 4.34 : 9.03;
      chord.arch(m.ochre, [x, y, .16], r, .18, .32, 32);
      chord.add(m.gold, barrel(r - .024, .123, 32), [x, y, .061]);
    }
  }
}

function transept(w: Works, side: number) {
  const { m } = w;
  const f = new Bay(w, [side * 21.5, 0, -60], -side * half);
  f.add(m.vault, barrel(radius, 10.58, 40, [15, 5]), [0, spring, 10.55]);
  for (const sign of [-1, 1]) {
    f.box(m.stone, [sign * 7, 19.04, -.25], [8, 9.69, .5]);
    f.box(m.stone, [sign * 10.1, 19, 5.25], [1.8, 9.62, 10.5]);
    pilaster(f, sign * 5.26, 12.15, 1.56);
    pilaster(f, sign * 8.24, 12.15, 1.26);
    f.solid(`transept-pier-${side}-${sign}`, [sign * 5.26, 1, .49], [2.04, 2, .98]);
    f.solid(`transept-end-${side}-${sign}`, [sign * 8.24, 1, .41], [1.68, 2, .82]);
  }
  f.box(m.stone, [0, 22.24, -.25], [6, 3.12, .5]);
  f.plane(m.glass, [0, 17.51, -.26], [6, 6.55]);
  archway(f, 17.57, 3, 20.78, .5, false);
  f.box(m.marble, [0, 13.12, .19], [20, 2.21, .43]);
  f.plane(m.frieze, [0, 12.99, .42], [19.34, .91]);
  f.arch(m.gold, [0, spring, .31], 8.93, .33, .32, 36);
  retable(f, `transept-${side}`, side + 2);
  f.add(m.glass, oval(2.72, 2.72), [0, 10.04, .05]);
  f.add(m.gold, new THREE.TorusGeometry(1.38, .092, 6, 28), [0, 10.04, .1]);
}

export function buildBasilica(s: Studio) {
  const plan = floorPlan(s);
  const w = { s, b: new DressingBatch(), m: tesserae(s), solid: plan.solid };
  shell(w);
  for (const side of [-1, 1]) {
    const piers = [[-.41, -1.75], [-7.95, -10.9], [-17.1, -20.9], [-27.1, -30.9],
      [-37.1, -40.64], [-46.84, -50.8], [-69.2, -72.9], [-79.1, -81.85]];
    piers.forEach(([south, north], i) => pier(w, side, south, north, i));
    [...nave, -76].forEach((z, i) => arcade(w, side, z, i));
    transept(w, side);
  }
  vault(w, -.4, -49, nave);
  vault(w, -71, -81, [-76]);
  buildCupola(w);
  buildSanctuary(w);
  pavement(w, plan.map);
  if (!s.high) lowSunbeams(w);
  w.b.finish(s.root, 'San Pietro');
}
