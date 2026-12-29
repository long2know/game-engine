import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';
import { spectators } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { animateCrowd } from '../sideline/crowd';
import type { Frame } from './match';
import { beacon } from './ring-art';

const navy = 0x0c1628, steel = 0x44536a, white = 0xffffff;

function sightline(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 seat = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      float nearSide = dot(seat.xz, cameraPosition.xz);
      if (nearSide > dot(seat.xz, seat.xz) - 5. || (seat.y > 4. && cameraPosition.y > 4. && nearSide > 0.))
        gl_Position.z = -2. * abs(gl_Position.w);
    `);
  };
}

function ribbons(scene: THREE.Scene, boards: Panels) {
  const ctx = canvas(1024, 384), map = print(ctx);
  sightline(boards.add(scene, map).material);
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 70px sans-serif';
  for (const i of [1, 2]) {
    const y = i * 128;
    ctx.fillStyle = i === 1 ? '#061f38' : '#17203c';
    ctx.fillRect(0, y, 1024, 128);
    ctx.fillStyle = i === 1 ? '#65d7d7' : '#ecc996';
    ctx.fillText(i === 1 ? 'HARBOR  PAVILION' : 'SIDELINE   BOXING', 512, y + 90, 726);
    for (const x of [73, 951]) beacon(ctx, x, y + 66, 103, '#edf6ff');
  }
  const wash = ctx.createLinearGradient(0, 0, 1024, 0);
  wash.addColorStop(0, '#087373');
  wash.addColorStop(.29, '#08374a');
  wash.addColorStop(.29, '#060e20');
  wash.addColorStop(.71, '#060e20');
  wash.addColorStop(.71, '#69152f');
  wash.addColorStop(1, '#a82237');
  let last = '';
  return (s: Frame) => {
    const secs = Math.max(0, Math.ceil(s.clock / s.hz));
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const status = s.phase === 'count' ? `COUNT ${s.count}` : s.phase === 'final' ? s.result.toUpperCase() :
      s.phase === 'break' ? 'BREAK' : `R${s.round}  ${clock}`;
    const key = `${s.homeScore} ${status} ${s.awayScore}`;
    if (key === last) return;
    last = key;
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#fff7e4';
    ctx.font = 'italic 900 65px sans-serif';
    ctx.fillText('BROOKS', 147, 88, 254);
    ctx.fillText('REYES', 876, 88, 238);
    ctx.font = '900 77px monospace';
    ctx.fillText(String(s.homeScore), 348, 91, 86);
    ctx.fillText(String(s.awayScore), 676, 91, 86);
    ctx.fillStyle = '#ffcd63';
    ctx.font = 'bold 58px monospace';
    ctx.fillText(status, 512, 85, 212);
    ctx.fillStyle = '#04132b42';
    for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 1024, 1);
    map.needsUpdate = true;
  };
}

function lightingGrid(iron: Fixtures, faces: Panels, bulbs: Point[]) {
  for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const at = (u: number, y: number, d = 6.28): Point => [u * z - d * x, y, -d * z - u * x];
    for (const d of [6.09, 6.47]) {
      for (const h of [5.03, 5.46]) iron.rod(steel, at(-6.47, h, d), at(6.47, h, d), .043);
      for (let i = 0; i < 24; i++) {
        const u = (i - 12) * .52;
        iron.rod(steel, at(u, i % 2 ? 5.03 : 5.46, d), at(u + .52, i % 2 ? 5.46 : 5.03, d), .021);
        if (i % 3 === 0) iron.rod(steel, at(u, 5.46, 6.09), at(u, 5.46, 6.47), .026);
      }
    }
    for (const bank of [-5, -2, 2, 5]) {
      iron.rod(0x1b2942, at(bank, 5.46), at(bank, 13), .018);
      iron.rod(steel, at(bank, 5.4), at(bank, 4.82), .038);
      iron.rod(navy, at(bank - .53, 4.82), at(bank + .53, 4.82), .064);
      for (const offset of [-.36, 0, .36]) {
        const u = bank + offset;
        iron.rod(navy, at(u, 4.82), at(u, 4.5, 5.96), .174);
        faces.quad(at(u - .11, 4.403, 6.018), at(u + .11, 4.403, 6.018),
          at(u + .11, 4.566, 5.855), at(u - .11, 4.566, 5.855), bank > 0 ? 0xfff3d8 : 0xd6ecff);
        bulbs.push(at(u, 4.45, 5.89));
      }
    }
  }
}

function highlights(scene: THREE.Scene, bulbs: Point[], phones: Point[]) {
  const ctx = canvas(96, 96), halo = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [t, color] of [[0, '#ffffff'], [.07, '#eff9ffed'], [.16, '#addbff76'],
    [.48, '#77c5ff1c'], [1, '#6392ff00']] as const) halo.addColorStop(t, color);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 96, 96);
  const map = print(ctx);
  function glows(points: Point[], size: number, varied: boolean) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    const material = new THREE.PointsMaterial({
      map, size, vertexColors: varied, blending: THREE.AdditiveBlending, toneMapped: false,
      transparent: true, depthWrite: false,
    });
    sightline(material);
    scene.add(new THREE.Points(geometry, material));
    return geometry;
  }
  glows(bulbs, 2.7, false);
  const flashes = glows(phones, 1.06, true);
  const color = new THREE.Float32BufferAttribute(phones.length * 3, 3);
  flashes.setAttribute('color', color.setUsage(THREE.DynamicDrawUsage));
  return (seconds: number, intensity: number) => {
    for (let i = 0; i < phones.length; i++) {
      const pulse = Math.max(0, Math.sin(seconds * (1.5 + (i % 13) * .113) + 72.31 * i));
      const value = .166 + (.57 + 1.1 * intensity) * pulse ** 12;
      color.setXYZ(i, value, value * .98, value);
    }
    color.needsUpdate = true;
  };
}

export function pavilion(scene: THREE.Scene, low: boolean, reduced: boolean) {
  const seats = new Panels(), fascia = new Panels(), faces = new Panels(), iron = new Fixtures();
  const bulbs: Point[] = [], phones: Point[] = [], rand = randomStream(7821);
  const sectors = 24, step = Math.PI * 2 / sectors, front = 11.75, balcony = 19.25;
  lightingGrid(iron, faces, bulbs);
  for (let i = 0; i < sectors; i++) {
    const a = (i - .5) * step, b = (i + .5) * step, tunnel = i === 9 || i === 21;
    const at = (u: number, r: number, h: number): Point => [
      r * THREE.MathUtils.lerp(Math.sin(a), Math.sin(b), u), h,
      -r * THREE.MathUtils.lerp(Math.cos(a), Math.cos(b), u),
    ];
    function panel(r: number, y: number, h: number, ink: number, l = 0, t = 1) {
      faces.quad(at(l, r, y), at(t, r, y), at(t, r, y + h), at(l, r, y + h), ink, .66);
    }
    function display(r: number, y: number, h: number, row: number) {
      fascia.quad(at(.065, r, y), at(.935, r, y), at(.935, r, y + h), at(.065, r, y + h),
        white, .78, [0, 1 - (row + .986) / 3, 1, 1 - (row + .014) / 3], .31);
    }
    function tier(radius: number, bottom: number, rise: number, rows: number, first = 0) {
      const tread = .79;
      const rail = (j: number, y: number) => at(0, radius + j * tread, bottom + j * rise + y);
      iron.rod(steel, rail(first, .78), rail(rows, .78), .022);
      for (let j = first; j < rows; j++) {
        const r = radius + j * tread, y = bottom + j * rise;
        faces.quad(at(0, r, y), at(1, r, y), at(1, r + tread, y), at(0, r + tread, y), 0x202c42, .46);
        panel(r + tread, y, rise, navy);
        panel(r + tread - .015, y + .094, .032, 0xffbe65, .012, .055);
        if (j % 2 === 0) iron.rod(steel, rail(j, 0), rail(j, .78), .019);
        const width = 2 * (r + .3) * Math.sin(step / 2), gap = .31 / width;
        const n = Math.round((width - .62) / .47), u = Math.floor((64 - n) * rand());
        const away = rand() < (i < sectors / 2 && i > 0 ? .78 : .14);
        const row = away ? 6 + Math.floor(rand() * 2) : Math.floor(rand() * 6);
        const spot = Math.cos(i * 1.72 + j * .31) ** 6;
        const light = (bottom < 0 ? .098 : .075) * (.65 + .36 * rand() + 1.73 * spot);
        const top = y + 1.78 + .104 * rand();
        seats.quad(at(gap, r + .27, y), at(1 - gap, r + .27, y),
          at(1 - gap, r + .49, top), at(gap, r + .49, top), i % 4 ? 0xaacaff : 0xffdfc5,
          .21, [u / 64, 1 - (row + .95) / 16, (u + n) / 64, 1 - (row + .025) / 16], light);
        if (rand() < .39) phones.push(at(.16 + .68 * rand(), r + .12, y + .89 + .44 * rand()));
      }
    }
    if (tunnel) {
      const team = i === 9 ? 0xb43449 : 0x117b90, end = front + 5;
      panel(end, -1.05, 3.41, 0x010614);
      for (const u of [0, 1]) faces.quad(at(u, front, -1.05), at(u, end, -1.05),
        at(u, end, 2.36), at(u, front, 2.36), 0x101b31);
      for (const r of [front, front + 1.25, front + 2.5]) {
        panel(r, -1, 2.9, team, 0, .018);
        panel(r, -1, 2.9, team, .982, 1);
        panel(r, 1.88, .034, 0x869ab2);
      }
      panel(front, 1.91, .45, navy);
      display(front - .01, 1.96, .34, 2);
    } else {
      panel(front, -1.05, .72, 0x14233b);
      panel(front - .02, -.4, .066, 0x344761);
      iron.rod(steel, at(0, front, .17), at(1, front, .17), .023);
    }
    tier(front, -.42, .308, 10, tunnel ? 9 : 0);
    panel(19.65, 2.66, 2.21, navy);
    panel(balcony, 4.09, 1.08, navy);
    panel(balcony - .01, 4.17, .024, 0x5386a5);
    if (i % 3 === 0) display(balcony - .02, 4.26, .47, i % 6 ? (i % 12 === 3 ? 2 : 1) : 0);
    else panel(balcony - .02, 4.47, .037, 0x2a435f, .04, .96);
    panel(balcony - .01, 4.79, .027, 0xb7894b);
    iron.rod(steel, at(0, balcony, 5.31), at(1, balcony, 5.31), .022);
    for (const u of [0, .5]) iron.rod(steel, at(u, balcony, 5.12), at(u, balcony, 5.31), .018);
    for (const u of [.09, .91]) {
      panel(balcony - .02, 4.08, .04, 0xa5bfda, u - .045, u + .045);
      bulbs.push(at(u, balcony - .1, 4.1));
    }
    const upper = low ? 6 : 11, back = balcony + upper * .79, y = 4.87 + upper * .46;
    tier(balcony, 4.87, .46, upper);
    panel(back, y, 8, 0x0b1425);
    for (const u of [.15, .38, .62, .85]) {
      panel(back - .04, y + 1.4, 1.29, 0x233144, u - .098, u + .098);
      panel(back - .05, y + 2.53, .06, 0xffd29f, u - .067, u + .067);
    }
  }
  // The broadcast lens focuses on the ring, not the distant seats.
  const atlas = spectators(low), paint = canvas(atlas.image.width, atlas.image.height);
  paint.filter = `saturate(55%) blur(${low ? .7 : 1.4}px)`;
  paint.drawImage(atlas.image, 0, 0);
  atlas.image = paint.canvas;
  const fans = seats.add(scene, atlas, .31).material;
  fans.alphaToCoverage = !low;
  for (const mat of [fans, faces.add(scene, null, 0, true).material, iron.add(scene, low, false)]) sightline(mat);
  const score = ribbons(scene, fascia), react = animateCrowd(fans), glints = highlights(scene, bulbs, phones);
  if (reduced) glints(0, 0);
  return (seconds: number, frame: Frame) => {
    score(frame);
    if (reduced) return;
    const age = (frame.tick - frame.impactTick) / frame.hz;
    const clean = frame.impactTick >= 0 && (frame.impact === 'counter' || frame.impact === 'hit');
    const hit = clean ? (.24 + .66 * frame.power) * (1 - THREE.MathUtils.smoothstep(age, .14, 1.22)) : 0;
    let cheer = frame.attacker === 0 ? hit : -hit;
    if (frame.phase === 'count') cheer = frame.down === 0 ? -1 : 1;
    if (frame.phase === 'final') cheer = frame.winner < 0 ? 0 : frame.winner === 0 ? 1 : -1;
    react(seconds, { tick: frame.tick, homeScore: frame.players[1].knockdowns,
      awayScore: frame.players[0].knockdowns }, cheer);
    glints(seconds, Math.abs(cheer));
  };
}
