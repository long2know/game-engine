import * as THREE from 'three';
import { along, type Shade } from '../football/stadium';
import { canvas, grassGrain, grassSurface, print, randomStream } from '../football/stadium-art';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { goalNet } from './net';

export const center = 52.5, benches = [center - 13, center + 13];
const halfGoal = 3.66, height = 2.44, radius = .06;

// Fan the foreground rows out under the broadcast boom, keeping the lower
// tier visible in portrait without slicing holes through the roof and boxes.
export function cutaway(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 p = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      vec3 offset = vec3(0.);
      if (viewMatrix[2].z > .25) offset.z = .8 * max(0., p.z - 39.);
      if (viewMatrix[0].z < -.25) offset.x = .55 * min(0., p.x + 7.);
      if (viewMatrix[0].z > .25) offset.x = .55 * max(0., p.x - 112.);
      mvPosition.xyz += mat3(viewMatrix) * offset;
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
}

function wear(ctx: CanvasRenderingContext2D, random: () => number) {
  // Broken-edged stamps let the mowing pattern show through thinning grass.
  function brush(colors: string[]) {
    const tip = canvas(96, 96);
    for (let i = 0; i < 2600; i++) {
      const u = random() * 2 - 1, v = random() * 2 - 1, density = 1 - u * u - v * v;
      if (density <= 0) continue;
      tip.globalAlpha = density * random();
      tip.fillStyle = colors[i % colors.length];
      tip.fillRect(45 + u * 45, 46 + v * 45, 1 + random() * 6, 1 + random() * 4);
    }
    return tip.canvas;
  }
  const straw = brush(['#c6af65', '#969746', '#a79955', '#d4c57d']);
  const earth = brush(['#66472f', '#8b6945', '#ab8659', '#765634']);
  function scuff(tip: HTMLCanvasElement, x: number, z: number, w: number, d: number, strength: number) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(random() * 1.3 - .65);
    ctx.globalAlpha = strength;
    ctx.drawImage(tip, -w, -d, 2 * w, 2 * d);
    ctx.restore();
  }
  for (let i = 0; i < 370; i++) {
    const x = random() * 105, z = (random() + random() - 1) * 34;
    scuff(straw, x, z, 1 + random() * 4, .6 + random() * 2.4, .05 + random() * .1);
  }
  for (const x of [11, center, 94]) {
    for (let i = 0; i < 21; i++) {
      const approach = x === center ? 1.6 : 1;
      scuff(i % 3 ? straw : earth, x + (random() - .5) * approach, random() - .5,
        .2 + random() * approach, .12 + random() * .54, .1 + random() * .26);
    }
  }
  for (const end of [0, 105]) {
    ctx.save();
    ctx.translate(end, 0);
    if (end) ctx.scale(-1, 1);
    // The keeper shuffles across the mouth in a shallow arc, digging in at
    // each change of direction. Keep the heaviest soil just off the line.
    for (let i = 0; i < 84; i++) {
      const z = (random() + random() - 1) * 5.3;
      const x = .55 + 1.4 * random() + .22 * Math.cos(z * .85);
      scuff(straw, x + random(), z, .6 + random() * 1.65, .5 + random() * 1.5, .08 + random() * .23);
      scuff(earth, x, z, .09 + random() * .42, .21 + random() * .78, .16 + random() * .51);
    }
    for (const s of [-1, 1]) {
      scuff(straw, .52, s * 33.5, 1.6, 1.46, .42);
      scuff(earth, .55, s * 33.5, .65, .55, .34);
      scuff(straw, 5.45, s * 8, 1.7, 1.24, .31);
    }
    ctx.restore();
  }
}

function lawn(ctx: CanvasRenderingContext2D) {
  const random = randomStream(5113);
  ctx.fillStyle = '#255239';
  ctx.fillRect(-22, -48, 149, 96);
  ctx.fillStyle = '#376e41';
  ctx.fillRect(-5.8, -38.3, 116.6, 76.6);
  // Three 5.5 m cuts up to each penalty area, twelve 6 m cuts in between.
  let x = 0;
  for (let i = 0; i < 18; i++) {
    const w = i < 3 || i >= 15 ? 5.5 : 6;
    ctx.fillStyle = i % 2 ? '#478841' : '#397b3c';
    ctx.fillRect(x, -35.2, w, 70.4);
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = `rgba(193,222,111,${random() * .033})`;
      ctx.fillRect(x + j * w / 4, -35.2, w / 4, 70.4);
    }
    x += w;
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#0a503908' : '#def68107';
    ctx.fillRect(-1.2, -34 + i * 68 / 12, 107.4, 68 / 12);
  }
  wear(ctx, random);
  grassGrain(ctx, random);
  for (let i = 0; i < 3200; i++) {
    const keeper = i % 7 === 0;
    const x = keeper ? (i % 2 ? 105 : 0) + (i % 2 ? -1 : 1) * random() * 3.6 : random() * 105;
    const z = (random() - .5) * (keeper ? 8 : 68), length = .07 + random() * .25;
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(keeper ? .98 + random() * 1.2 : random() * Math.PI);
    ctx.fillStyle = keeper ? '#482d1873' : '#092e1b51';
    ctx.fillRect(0, 0, length, .055);
    ctx.fillStyle = '#dbcb7950';
    ctx.fillRect(-.04, -.035, length * .8, .034);
    ctx.fillRect(length, .066, .046, .044);
    ctx.restore();
  }
}

function paint(ctx: CanvasRenderingContext2D) {
  const r = radius, circle = 9.15 - r;
  ctx.fillStyle = ctx.strokeStyle = '#fffef4';
  ctx.lineWidth = 2 * r;
  function spot(x: number) {
    ctx.beginPath();
    ctx.arc(x, 0, .11, 0, 2 * Math.PI);
    ctx.fill();
  }
  // The outside of the paint, not the centre of the brush, sets the dimensions.
  ctx.strokeRect(r, -34 + r, 105 - 2 * r, 68 - 2 * r);
  ctx.fillRect(center - r, -34, 2 * r, 68);
  ctx.beginPath();
  ctx.arc(center, 0, circle, 0, 2 * Math.PI);
  ctx.stroke();
  spot(center);
  for (const end of [0, 105]) {
    ctx.save();
    ctx.translate(end, 0);
    if (end) ctx.scale(-1, 1);
    spot(11);
    for (const depth of [5.5, 16.5]) {
      const z = halfGoal + depth - r;
      ctx.beginPath();
      ctx.moveTo(r, -z);
      ctx.lineTo(depth - r, -z);
      ctx.lineTo(depth - r, z);
      ctx.lineTo(r, z);
      ctx.stroke();
    }
    const angle = Math.acos((16.5 - r - 11) / circle);
    ctx.beginPath();
    ctx.arc(11, 0, circle, -angle, angle);
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(1, s);
      ctx.beginPath();
      ctx.arc(r, 34 - r, 1 - r, -Math.PI / 2, 0);
      ctx.stroke();
      ctx.fillRect(10.15 - r, 34.12, 2 * r, .4);
      ctx.fillRect(-.52, 34 - 10.15 - r, .4, 2 * r);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.setLineDash([.48, .33]);
  ctx.lineWidth = .09;
  for (const x of benches) ctx.strokeRect(x - 6.2, -39.4, 12.4, 4.4);
}

export function pitch(scene: THREE.Scene, low: boolean, shade: Shade) {
  const { ctx } = grassSurface(scene, low, center, 96);
  lawn(ctx);
  paint(ctx);
  shade.paint(ctx);
}

function twine() {
  const ctx = canvas(128, 128);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#fff';
  for (const e of [0, 124]) {
    ctx.fillRect(e, 0, 4, 128);
    ctx.fillRect(0, e, 128, 4);
  }
  for (const x of [0, 128]) for (const y of [0, 128]) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = print(ctx);
  map.colorSpace = THREE.NoColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// Fade only the goal between an end-on camera and the pitch, preserving a
// reference to the goal line and the frame's shadow without hiding play.
function foreground(material: THREE.Material) {
  material.transparent = true;
  material.onBeforeCompile = shader => {
    const varying = 'varying float coverage;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      float x = (mvPosition.xyz * mat3(viewMatrix)).x + cameraPosition.x;
      coverage = ((cameraPosition.x < 0. && x < 1.) || (cameraPosition.x > 105. && x > 104.)) ? .19 : 1.;
    `);
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.a *= coverage;
    `);
  };
}

export function goals(scene: THREE.Scene, low: boolean, shade: Shade) {
  const frame = new Fixtures(), net = new Panels(), free: boolean[] = [];
  const white = 0xffffff, w = halfGoal + radius, h = height + radius;
  function rod(a: Point, b: Point, r: number, ink = white) {
    frame.rod(ink, a, b, r);
    shade.project(a, b, r);
  }
  // UVs count ~12 cm mesh openings. Mip-filtered cord coverage stays stable
  // as the panels sag and recede, even below a pixel per cell on Low.
  function grid(cols: number, rows: number, at: (u: number, v: number) => Point, side = false) {
    const step = low ? 4 : 2, n = Math.ceil(cols / step), m = Math.ceil(rows / step);
    function vertex(u: number, v: number) {
      // Only the shared seam between the roof and back can move at an edge.
      free.push(u > 0 && u < 1 && v > 0 && (!side || v < 1));
      return at(u, v);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const u = i / n, a = (i + 1) / n, v = j / m, b = (j + 1) / m;
      net.quad(vertex(u, v), vertex(a, v), vertex(a, b), vertex(u, b), white, .94,
        [u * cols, v * rows, a * cols, b * rows]);
    }
  }
  for (const s of [-1, 1]) {
    const line = center + s * (center - radius);
    const at = (depth: number, y: number, z: number): Point => [line + s * depth, y, z];
    const sag = (t: number) => Math.sin(Math.PI * t);
    const roof = (u: number, v: number) => at((1.92 + .08 * sag(u)) * v,
      h - v * (.11 + .12 * sag(u)) - .065 * sag(v), w * (2 * u - 1));
    const foot = (u: number, v: number) => at(2.18 * v, .027, w * (2 * u - 1));
    rod(at(0, h, -w), at(0, h, w), radius);
    rod(foot(0, 1), foot(1, 1), .026);
    grid(62, 16, roof);
    grid(62, 20, (u, v) => {
      const p = along(foot(u, 1), roof(u, 1), v);
      p[0] += s * .12 * sag(u) * sag(v);
      return p;
    });
    for (const d of [-1, 1]) {
      const z = d * w, k = d < 0 ? 0 : 1, support = at(2.88, 2.67, z + .44 * d);
      rod(at(0, 0, z), at(0, h, z), radius);
      frame.oval(white, at(0, h, z), radius, radius, radius);
      shade.contact(line, z, .16, .13);
      rod(foot(k, 0), foot(k, 1), .026);
      rod(at(2.88, 0, support[2]), support, .027, 0x174454);
      shade.contact(support[0], support[2], .12, .1);
      rod(support, roof(k, 1), .01);
      rod(roof(k, 1), foot(k, 1), .008);
      rod(roof(k, 0), roof(k, 1), .009);
      grid(16, 20, (u, v) => {
        const p = along(foot(k, u), roof(k, u), v);
        p[2] += d * .055 * sag(u) * sag(v);
        return p;
      }, true);
    }
  }
  foreground(frame.add(scene, low, true));
  const mesh = net.add(scene, twine(), 0, true), material = mesh.material;
  material.alphaMap = material.map;
  material.map = null;
  material.forceSinglePass = true;
  material.depthWrite = false;
  foreground(material);
  return goalNet(mesh, free);
}
