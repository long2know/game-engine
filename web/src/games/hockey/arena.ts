import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';
import { spectators } from '../football/stadium-bowl';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { animateCrowd } from '../sideline/crowd';
import { curve, half, ice, line, net, post, width } from './ice';
import type { Frame } from './match';

function lighting(scene: THREE.Scene, low: boolean) {
  const key = new THREE.DirectionalLight(0xfffbf4, 1.85);
  key.position.set(-8, 30, 9);
  key.castShadow = !low;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 53 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.intensity = .53;
  key.shadow.bias = -.00017;
  key.shadow.normalBias = .019;
  key.shadow.radius = 2.6;
  const fill = new THREE.DirectionalLight(0xc3e4ff, .78);
  fill.position.set(14, 12, -12);
  scene.add(key, fill, new THREE.HemisphereLight(0xe1f0ff, 0xb7cbda, 1.27));
  scene.background = new THREE.Color(0x08192c);
  scene.fog = new THREE.Fog(0x0c2339, 82, 149);
}

function dasherArt() {
  const ctx = canvas(1024, 1024);
  const labels = ['HARBOR', 'SIDELINE', 'ICEBREAKERS', 'FIREBIRDS', 'PORT  ICE', 'SIDELINE  HOCKEY',
    'H A R B O R', 'M E S A'];
  const colors = ['#083855', '#0e7295', '#0a6979', '#cb2131', '#2b5892', '#09213a', '#036572', '#b62238'];
  ctx.textAlign = 'center';
  for (const [i, name] of labels.entries()) {
    const y = i * 128;
    ctx.fillStyle = i < 5 ? '#f6fbff' : colors[i];
    ctx.fillRect(0, y, 1024, 128);
    ctx.fillStyle = i < 5 ? colors[i] : '#eefffb';
    ctx.font = i < 5 ? 'italic 900 93px sans-serif' : 'italic 900 78px sans-serif';
    ctx.fillText(name, 512, y + 95, 760);
    if (i === 0 || i === 2 || i === 6) {
      for (const x of [94, 930]) breaker(ctx, x, y + 64, 134);
    } else {
      for (const x of [24, 62, 927, 965]) ctx.fill(new Path2D(`M${x} ${y + 98}l29 -71h22l-29 71Z`));
    }
    if (i > 4) {
      ctx.fillStyle = '#00082137';
      for (let j = 0; j < 128; j += 4) ctx.fillRect(0, y + j, 1024, 1.4);
    }
  }
  return print(ctx);
}

function glass() {
  const ctx = canvas(256, 256);
  const glaze = ctx.createLinearGradient(0, 0, 0, 256);
  glaze.addColorStop(0, '#b6f1ff3d');
  glaze.addColorStop(.47, '#94d4ec12');
  glaze.addColorStop(1, '#effbff39');
  ctx.fillStyle = glaze;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#d6f3ff16';
  ctx.fill(new Path2D('M95 0H119L39 256H15ZM170 0H177L97 256H90Z'));
  ctx.fillStyle = '#d6f3ffd3';
  ctx.fillRect(0, 0, 256, 3);
  ctx.fillRect(0, 0, 2, 256);
  ctx.fillStyle = '#132b45a2';
  ctx.fillRect(252, 0, 4, 256);
  return print(ctx);
}

function seatTops() {
  const ctx = canvas(1024, 128), random = randomStream(113);
  ctx.fillStyle = '#16273b';
  ctx.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 16; i++) {
    const x = i * 64 + 32;
    ctx.fillStyle = '#0b1828';
    ctx.fillRect(x - 27, 20, 54, 78);
    ctx.fillStyle = '#274560';
    ctx.fillRect(x - 26, 12, 52, 17);
    ctx.fillStyle = ['#305770', '#1d3b60', '#006468', '#50728b', '#8e3345'][Math.floor(random() * 5)];
    const y = 49 + random() * 17;
    ctx.beginPath();
    ctx.roundRect(x - 27, y - 22, 54, 49, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff32';
    ctx.fillRect(x - 21, y - 18, 42, 3);
    ctx.fillStyle = ['#2f292b', '#121019', '#644639', '#093350'][Math.floor(4 * random())];
    ctx.beginPath();
    ctx.ellipse(x - 5 + random() * 10, y + 12, 14, 20, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  return print(ctx);
}

function section(side: number, index: number) {
  const x = half - curve, z = width - curve;
  return (fraction: number, depth: number, y: number): Point => {
    const u = index + fraction;
    if (index < 6) return [side * x * (u / 3 - 1), y, -side * (width + depth)];
    if (index === 8 || index === 9) return [side * (half + depth), y, side * z * (u - 9)];
    const angle = (u - (index < 8 ? 8 : 10)) * Math.PI / 4;
    return [side * (x + (curve + depth) * Math.cos(angle)), y,
      side * ((index < 8 ? -z : z) + (curve + depth) * Math.sin(angle))];
  };
}

function bowl(scene: THREE.Scene, low: boolean) {
  const trim = new Panels(), signs = new Panels(), panes = new Panels(), fans = new Panels(), decks = new Panels();
  const random = randomStream(850);
  // Inward-facing surfaces leave the near-side boards and stand out of the
  // broadcast sightline, even when the camera crosses into the seating tier.
  for (const side of [1, -1]) for (let i = 0; i < 12; i++) {
    const at = section(side, i), visitors = side > 0 && i >= 7;
    for (let j = 0; j < 4; j++) {
      const u = j / 4, v = (j + 1) / 4;
      function strip(y: number, h: number, depth: number, color: number) {
        trim.quad(at(u, depth, y), at(v, depth, y), at(v, depth, y + h), at(u, depth, y + h), color, .73);
      }
      function ad(y: number, h: number, depth: number, row: number) {
        signs.quad(at(u, depth, y), at(v, depth, y), at(v, depth, y + h), at(u, depth, y + h),
          0xffffff, .85, [u, 1 - (row + .992) / 8, v, 1 - (row + .008) / 8]);
      }
      function coping(from: number, to: number, color: number) {
        trim.quad(at(u, from, .032), at(v, from, .032), at(v, to, .032), at(u, to, .032), color, .89);
      }
      coping(-.03, .1, 0xffc528);
      coping(.1, .31, 0xc0d9e5);
      coping(.31, .44, 0xe72d42);
      coping(.44, 1.02, 0x162a43);
      strip(-.1, .305, 0, 0xffc528);
      ad(.2, .86, 0, (i + (side > 0 ? 0 : 2)) % 5);
      strip(1.06, .098, 0, 0xe72d42);
      const top = i < 6 ? 2.96 : 3.54;
      panes.quad(at(u, 0, 1.15), at(v, 0, 1.15), at(v, 0, top), at(u, 0, top),
        0xffffff, 1, [0, 0, 1, 1]);
      strip(0, .84, .77, 0x25394e);
      strip(.81, 5, 8.65, 0x122e46);
      ad(5.4, .91, 8.17, visitors ? 7 : i % 3 ? 6 : 5);
      strip(6.31, .07, 8.17, 0x78e5f5);
    }
    for (let row = 0; row < (low ? 14 : 19); row++) {
      const d = 1.08 + .74 * row, y = .8 + .411 * row + (row > 9 ? 1.51 : 0);
      const a = at(0, d, y), b = at(1, d, y);
      const count = Math.round((Math.hypot(b[0] - a[0], b[2] - a[2]) - .55) / .56);
      const atlas = visitors && random() > .1 ? 6 + Math.floor(random() * 2) : Math.floor(random() * 6);
      const u = Math.floor(random() * (64 - count));
      // A separate, low seating rake is visible from above on the near side.
      const parts = i < 6 || i === 8 || i === 9 ? 1 : 4;
      for (let j = 0; j < parts; j++) {
        const l = j / parts, r = (j + 1) / parts, top = y - .38;
        decks.quad(at(l, d - .17, top), at(r, d - .17, top), at(r, d + .57, top), at(l, d + .57, top),
          0xbbcee0, .78, [l, 0, r, 1], .72);
        trim.quad(at(l, d - .17, top - .42), at(r, d - .17, top - .42), at(r, d - .17, top),
          at(l, d - .17, top), 0x143454, .53);
      }
      fans.quad(at(.035, d, y), at(.965, d, y), at(.965, d + .12, y + 2.17), at(.035, d + .12, y + 2.17),
        0xffffff, .49, [u / 64, 1 - (atlas + .95) / 16, (u + count) / 64, 1 - (atlas + .02) / 16],
        .83 - row * .034);
    }
  }
  trim.add(scene);
  decks.add(scene, seatTops());
  signs.add(scene, dasherArt());
  const windows = panes.add(scene, glass()).material;
  windows.depthWrite = false;
  windows.transparent = true;
  return animateCrowd(fans.add(scene, spectators(low), .29).material);
}

function cages(scene: THREE.Scene, low: boolean, reduced: boolean) {
  const frame = new Fixtures(), nylon = new Panels();
  const lamps: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  const red = 0xea1428, white = 0xf5fcff, bar = 1.27;
  for (const end of [-1, 1]) {
    const at = (x: number, y: number, z: number): Point => [end * (line + x), y, z];
    const base = (side: number) => at(net, .065, side * (post - .16));
    const rear = (side: number) => at(net * .67, bar, side * (post - .12));
    for (const side of [-1, 1]) {
      const foot = at(0, .05, side * post), top = at(0, bar, side * post);
      frame.rod(red, foot, top, .057);
      frame.rod(red, foot, base(side), .046);
      frame.rod(red, top, rear(side), .036);
      frame.rod(white, rear(side), base(side), .031);
      frame.oval(red, top, .056, .056, .056);
      nylon.quad(foot, base(side), rear(side), top, white, .83, [0, 0, 6, 8]);
    }
    frame.rod(red, at(0, bar, -post), at(0, bar, post), .056);
    frame.rod(red, base(-1), base(1), .057);
    frame.rod(red, rear(-1), rear(1), .039);
    frame.rod(white, base(0), rear(0), .046);
    nylon.quad(base(-1), base(1), rear(1), rear(-1), white, .73, [0, 0, 14, 8]);
    nylon.quad(rear(-1), rear(1), at(0, bar, post), at(0, bar, -post), white, 1, [0, 0, 14, 5]);
    frame.box(0x232c3b, at(.77, bar + .04, 0), .26, .09, .26);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), new THREE.MeshBasicMaterial());
    lamp.position.set(...at(.77, bar + .14, 0));
    scene.add(lamp);
    lamps.push(lamp);
  }
  frame.add(scene, low, true);
  const ctx = canvas(64, 64);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 7;
  ctx.stroke(new Path2D('M-2 -2L66 66M-2 66L66 -2'));
  const map = print(ctx);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const cord = nylon.add(scene, map, 0, true).material;
  cord.transparent = cord.forceSinglePass = true;
  cord.depthWrite = false;
  const redLight = new THREE.Color(0xff351d), unlit = new THREE.Color(0x7a1627);
  return (s: Frame) => {
    for (const [i, lamp] of lamps.entries()) {
      const on = s.phase === 'goal' && (i === 1) === s.homePossession;
      const glow = reduced ? 1 : .84 + .16 * Math.cos(s.phaseTick * .17);
      lamp.material.color.copy(unlit).lerp(redLight, on ? glow : 0);
    }
  };
}

export function arena(scene: THREE.Scene, low: boolean, reduced: boolean) {
  lighting(scene, low);
  ice(scene, low);
  return { react: bowl(scene, low), update: cages(scene, low, reduced) };
}
