import * as THREE from 'three';
import { daylight, occlusion, type Shade } from '../football/stadium';
import { canvas, grassGrain, grassSurface, print, randomStream } from '../football/stadium-art';
import { grandstands } from '../football/stadium-bowl';
import { clearSightline, Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { crease, line, mid, width, yard, type Frame } from './match';

const length = 2 * mid;
const tau = 2 * Math.PI;

function osprey(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 120, size / 120);
  const wings = new Path2D('M-59 -36 L-29 -28 L0 -13 L29 -28 L59 -36 L48 -15 L28 -9 L42 -8 L31 4 L15 8 L22 12 L0 36 L-22 12 L-15 8 L-31 4 L-42 -8 L-28 -9 L-48 -15 Z');
  ctx.fillStyle = '#072940';
  ctx.strokeStyle = '#fff7d3';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.stroke(wings);
  ctx.fill(wings);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.fillStyle = '#17d7c1';
    ctx.fill(new Path2D('M8 -12 L53 -30 L46 -19 L22 -11 L13 -4 Z M15 2 L35 -5 L28 1 L13 6 Z'));
    ctx.restore();
  }
  ctx.fillStyle = '#fffdf2';
  ctx.fill(new Path2D('M-18 1 Q-14 -21 1 -24 L-3 -18 L17 -10 L22 -4 L11 1 L-1 18 L-4 10 L-13 14 L-10 5 Z'));
  ctx.fillStyle = '#072940';
  ctx.fill(new Path2D('M-9 -11 L14 -6 L5 -2 L2 -6 Z'));
  ctx.fillStyle = '#ffbf40';
  ctx.fill(new Path2D('M12 -2 L23 -5 Q29 -1 20 6 L21 1 L12 3 Z M-10 13 L0 22 L11 11 L0 29 Z'));
  ctx.restore();
}

function pitch(scene: THREE.Scene, low: boolean, shade: Shade) {
  const { ctx } = grassSurface(scene, low, mid, 84);
  const rand = randomStream(108);
  ctx.fillStyle = '#143543';
  ctx.fillRect(-24, -42, 150, 84);
  ctx.fillStyle = '#146061';
  ctx.fillRect(-3.2, -width - 3.2, length + 6.4, 2 * width + 6.4);
  ctx.fillStyle = '#387e46';
  ctx.fillRect(-.7, -width - .7, length + 1.4, 2 * width + 1.4);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, -width, length, width * 2);
  ctx.clip();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(mid, 0);
    ctx.rotate(side * Math.PI / 4);
    for (let i = -10; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#9cd87522' : '#0f482f26';
      ctx.fillRect(i * 6.3, -60, 6.3, 120);
    }
    ctx.restore();
  }
  for (let i = 0; i < 2400; i++) {
    const end = rand() < .5 ? line : length - line;
    const a = rand() * tau, r = 2.4 + 2.6 * rand();
    const x = i % 4 ? end + Math.cos(a) * r : mid + 2 * rand() - 1;
    const z = i % 4 ? Math.sin(a) * r : 1.3 * (2 * rand() - 1);
    ctx.fillStyle = ['#59462c3b', '#c3c35955', '#18372e47'][i % 3];
    ctx.fillRect(x, z, .04 + .18 * rand(), .055);
  }
  ctx.restore();
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(mid, s * (width + 1.9));
    ctx.scale(s, s);
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 1.73px sans-serif';
    ctx.fillStyle = '#c2ede4';
    ctx.fillText('H A R B O R    O S P R E Y S', 0, .64, 32);
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(sign, 1);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 5 ? '#3f9a8e' : '#ffce48';
        ctx.fill(new Path2D(`M${16 + 2 * i} -.6h.6l-.75 1.2h-.6z`));
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const stroke = (x: number, z: number, u: number, v: number) => {
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(u, v);
    ctx.stroke();
  };
  ctx.strokeStyle = '#fcfdf3';
  ctx.lineWidth = .118;
  ctx.strokeRect(.059, -width + .059, length - .118, width * 2 - .118);
  for (const side of [-1, 1]) {
    const cage = mid + side * (mid - line), restrain = mid + side * 20 * yard;
    stroke(restrain, -width, restrain, width);
    for (const k of [-1, 1]) {
      const z = k * 20 * yard;
      stroke(restrain, z, mid + side * mid, z);
      stroke(cage, k * (width + .32), cage, k * width);
      stroke(cage, k * 1.25, cage, 0);
    }
    ctx.beginPath();
    ctx.arc(cage, 0, crease, 0, tau);
    ctx.fillStyle = '#123d3d55';
    ctx.fill();
    ctx.stroke();
    stroke(mid - 10 * yard, side * 20 * yard, mid + 10 * yard, side * 20 * yard);
    ctx.save();
    ctx.lineWidth = .07;
    ctx.strokeStyle = '#f9cf55';
    ctx.setLineDash([.42, .27]);
    ctx.strokeRect(mid + side * 9.5, -width - .5, side * 17, -4.1);
    ctx.restore();
    stroke(side * 9.1 + mid, -width, side * 9.1 + mid, -width - 3.4);
  }
  osprey(ctx, mid, 0, 10.5);
  stroke(mid, -width, mid, width);
  for (const s of [-1, 1]) stroke(mid - .36, -.36 * s, mid + .36, .36 * s);
  grassGrain(ctx, rand);
  shade.paint(ctx);
}

function diamondMesh(scene: THREE.Scene, panels: Panels, safety = false) {
  const c = canvas(128, 128);
  c.fillStyle = '#000';
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#fff';
  c.lineWidth = safety ? 3 : 6;
  c.stroke(new Path2D('M64 0L128 64L64 128L0 64Z'));
  const twine = print(c, 4);
  twine.colorSpace = THREE.NoColorSpace;
  twine.wrapS = twine.wrapT = THREE.RepeatWrapping;
  const net = panels.add(scene, twine, 0, true);
  Object.assign(net.material, { map: null, alphaMap: twine, transparent: true, depthWrite: false, forceSinglePass: true });
  return net;
}

function cages(scene: THREE.Scene, low: boolean, shade: Shade) {
  const frame = new Fixtures(), bag = new Panels();
  const orange = 0xff530c, r = .044, w = yard + r, h = 2 * yard + r;
  function post(a: Point, b: Point, radius = r) {
    frame.rod(orange, a, b, radius);
    shade.project(a, b, radius);
  }
  for (const side of [-1, 1]) {
    const x = mid + side * (mid - line);
    const at = (d: number, y: number, z: number): Point => [x + side * d, y, z];
    const peak = at(2.1, .034, 0);
    post(at(0, h, -w), at(0, h, w));
    shade.contact(peak[0], 0, .2, .15);
    for (const s of [-1, 1]) {
      post(at(0, .03, w * s), at(0, h, w * s));
      post(at(0, .03, w * s), peak, .033);
      frame.oval(orange, at(0, h, w * s), r, r, r);
      shade.contact(x, w * s, .17, .14);
    }
    // A six-foot square opening tapers to a single ground anchor. Match
    // the seams so the three panels pulse together on impact.
    for (const s of [-1, 0, 1]) {
      function point(t: number, v: number): Point {
        const taper = 1 - t, bow = .11 * Math.sin(t * Math.PI);
        const y = .035 + taper * (h - .035) + bow;
        return at(t * 2.1, s === 0 ? y : .035 + (y - .035) * v,
          (w * taper + bow * (s ? v : 1)) * (s || 2 * v - 1));
      }
      for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) {
        const u = i / 12, a = (i + 1) / 12, v = j / 9, b = (j + 1) / 9;
        bag.quad(point(u, v), point(a, v), point(a, b), point(u, b), 0xfffdf1, .98,
          [u * 13, v * 9, a * 13, b * 9]);
      }
    }
  }
  frame.add(scene, low, true);
  const mesh = diamondMesh(scene, bag);
  const position = mesh.geometry.getAttribute('position');
  const rest = position.array.slice();
  let last = 0;
  return (s: Frame) => {
    const t = s.phaseTick / s.hz;
    const hit = s.phase === 'goal' && t < .8 ? Math.sin(24 * t) * Math.exp(-5 * t) * .55 : 0;
    if (!hit && !last) return;
    for (let i = 0; i < position.count; i++) {
      const x = rest[i * 3], side = x > mid ? 1 : -1;
      const d = (Math.abs(x - mid) - (mid - line)) / 2.1;
      position.setX(i, x + (s.homePossession === (side > 0) ? side * hit * Math.sin(Math.PI * d) : 0));
    }
    position.needsUpdate = true;
    last = hit;
  };
}

function signs(video: boolean) {
  const c = canvas(1024, video ? 576 : 384);
  c.textAlign = 'center';
  if (video) {
    const gradient = c.createLinearGradient(0, 0, 1024, 576);
    gradient.addColorStop(0, '#0d9c98');
    gradient.addColorStop(.7, '#06283c');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1024, 576);
    osprey(c, 512, 215, 520);
    c.fillStyle = 'white';
    c.font = 'italic 900 94px sans-serif';
    c.fillText('HARBOR OSPREYS', 512, 454, 920);
    c.fillStyle = '#ffce48';
    c.font = '900 45px sans-serif';
    c.fillText('C O V E   P A R K', 512, 536);
  } else {
    const labels = ['HARBOR OSPREYS', 'FIELD LACROSSE', 'MESA KESTRELS'];
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#0b3d54', '#057e76', '#a42328'][i];
      c.fillRect(0, i * 128, 1024, 128);
      c.fillStyle = '#fffef0';
      c.font = 'italic 900 78px sans-serif';
      c.fillText(labels[i], 512, 94 + 128 * i, 770);
      if (i === 0) for (const x of [74, 950]) osprey(c, x, 67, 122);
      else for (const x of [30, 63, 923, 956]) {
        c.fillStyle = '#ffce48';
        c.fill(new Path2D(`M${x} ${i * 128 + 100}l23 -72h21l-23 72z`));
      }
    }
  }
  return print(c);
}

function sidelines(scene: THREE.Scene, shade: Shade, low: boolean, tips: Point[]) {
  const props = new Fixtures(), rail = new Panels(), screen = new Panels(), flags = new Panels();
  for (const [x, y, z] of tips) {
    const size = y > 30 ? 2.9 : 1.54;
    for (let k = 0; k < 3; k++) {
      const end = (t: number, v: number): Point => [x + size * t, y - size * (t * .15 + v * .21), z - size * t * .45];
      flags.quad(end(0, k + 1), end(1, k + 1), end(1, k), end(0, k),
        [0x028e86, 0xffbc43, 0x124361][k]);
    }
  }
  for (const s of [-1, 1]) {
    const end = s < 0 ? -4.2 : length + 4.2;
    for (let i = -2; i <= 2; i++) {
      props.rod(0x4b6576, [end, 0, i * 7], [end, 8, i * 7], .048);
      if (i !== 2) screen.quad([end, 0, i * 7], [end, 0, i * 7 + 7],
        [end, 8, i * 7 + 7], [end, 8, i * 7], 0x123041, 1, [0, 0, 28, 32]);
    }
    props.rod(0x506174, [end, 8, -14], [end, 8, 14], .025);
    for (const d of [-1, 1]) {
      for (const a of [0, 20 * yard, mid]) {
        const x = mid + a * d, z = s * (width + .45);
        props.box(0xf45b16, [x, .038, z], .34, .075, .34);
        props.rod(0xff681e, [x, 0, z], [x, .35, z], .088);
        props.rod(0xfffce8, [x, .19, z], [x, .27, z], .093);
        shade.contact(x, z, .23, .2);
      }
    }
    const z = s * 34.8;
    for (let i = 0; i < 8; i++) {
      const x = mid - s * (i - 4) * 10.5, u = x - 10.5 * s;
      const row = [0, 1, 0, 1, 0, 1, 2, 2][i];
      props.box(0x243543, [(x + u) / 2, .57, z + s * .15], 10.5, 1.14, .26);
      rail.quad([x, .09, z], [u, .09, z], [u, 1.08, z], [x, 1.08, z], 0xffffff, 1,
        [0, 1 - (row + .99) / 3, 1, 1 - (row + .01) / 3]);
    }
    const x = mid + s * 17;
    props.box(0xb5bdc3, [x, .5, -32], 11.6, .1, .57);
    props.box(0xb5bdc3, [x, .8, -32.3], 11.6, .7, .09);
    for (let i = -5; i <= 5; i++) {
      props.box(0x505d61, [x + i, .25, -32], .1, .5, .5);
      props.box(s < 0 ? 0x0f5474 : 0xb7192a, [x + i, .57, -32], .87, .08, .54);
    }
    for (const k of [6.55, 7.3]) {
      props.rod(0xec501e, [x + s * k, 0, -32], [x + s * k, .73, -32], .3);
      props.rod(0xfffcdd, [x + s * k, .73, -32], [x + s * k, .8, -32], .32);
    }
  }
  clearSightline(flags.add(scene, null, 0, true).material);
  clearSightline(props.add(scene, low, true));
  clearSightline(rail.add(scene, signs(false)).material);
  const backstop = diamondMesh(scene, screen, true);
  backstop.material.opacity = .52;
}

export function covePark(scene: THREE.Scene, low: boolean) {
  const clock = { value: 0 }, shade = occlusion(low);
  daylight(scene, low, clock, mid);
  const { flags, react } = grandstands(scene, low, {
    center: mid, halfLength: 43, halfWidth: 18.6, screen: signs(true), cutaway: clearSightline,
    club: 'H A R B O R   O S P R E Y S', venue: 'C O V E   P A R K',
  });
  sidelines(scene, shade, low, flags);
  const net = cages(scene, low, shade);
  pitch(scene, low, shade);
  return { react, update(s: Frame, seconds: number) { clock.value = seconds; net(s); } };
}
