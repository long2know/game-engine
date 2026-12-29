import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';

type Ink = CanvasRenderingContext2D;
const tau = 2 * Math.PI;

// The Pavilion's beacon and two breakers are cut from one stencil.
export function beacon(ctx: Ink, x: number, y: number, width: number, ink: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 100, width / 100);
  ctx.fillStyle = ink;
  ctx.fill(new Path2D(`M0 -45L16 -31H-16Z M-10 -27H10V-14H-10ZM-4 -24V-17H4V-24Z
    M-16 -25L-48 -32V-13Z M16 -25L48 -32V-13Z M-16 -11H16V-6H12L17 12L-1 7L-15 9L-12 -6H-16Z
    M-49 19Q-25 5 0 15T49 15Q35 32 1 23T-49 25Z M-39 32Q-16 21 2 29T39 28Q20 43 0 37T-39 38Z`), 'evenodd');
  ctx.restore();
}

function seal(ctx: Ink) {
  ctx.save();
  ctx.globalAlpha = .46;
  const navy = '#1d3750', ivory = '#f5efcf';
  for (const [r, width, ink] of [[1.12, .019, navy], [1.07, .023, ivory], [.96, .009, ivory]] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    for (const a of [0, Math.PI]) {
      ctx.moveTo(r * Math.cos(a + .26), r * Math.sin(a + .26));
      ctx.arc(0, 0, r, a + .26, a + Math.PI - .26);
    }
    ctx.stroke();
  }
  beacon(ctx, 0, -.54, .58, ivory);
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 .55px sans-serif';
  ctx.fillStyle = navy;
  ctx.fillText('SIDELINE', 0, .22, 2.43);
  ctx.fillStyle = ivory;
  ctx.fillText('SIDELINE', 0, .185, 2.43);
  ctx.font = '900 .22px sans-serif';
  ctx.fillText('B O X I N G', 0, .51, 1.36);
  for (const side of [-1, 1]) {
    ctx.fillRect(.59 * side, -.35, .21 * side, .015);
    ctx.fillRect(.42 * side, -.44, .32 * side, .032);
  }
  for (let j = -2; j <= 2; j++) {
    ctx.save();
    ctx.rotate(j * .207);
    ctx.fill(new Path2D('M0 .63L.021 .696L.09 .7L.034 .743L.056 .81L0 .77L-.056 .81L-.034 .743L-.09 .7L-.021 .696Z'));
    ctx.restore();
  }
  ctx.restore();
}

function weave() {
  const ctx = canvas(128, 128), cloth = ctx.createImageData(128, 128), rand = randomStream(913);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = (128 * y + x) * 4;
    const thread = ((x + y) % 4 < 2 ? x : y) % 2 ? 18 : -18;
    cloth.data[i] = cloth.data[i + 1] = cloth.data[i + 2] = 97 + thread + 62 * rand();
    cloth.data[i + 3] = 255;
  }
  ctx.putImageData(cloth, 0, 0);
  return ctx.canvas;
}

export function canvasFloor(scene: THREE.Scene, edge: number, low: boolean) {
  const n = low ? 1024 : 2048, scale = n / (2 * edge), ctx = canvas(n, n);
  const rand = randomStream(1123), grain = weave();
  ctx.setTransform(scale, 0, 0, scale, n / 2, n / 2);
  const pool = ctx.createRadialGradient(-.3, .2, .16, 0, 0, 4.84);
  pool.addColorStop(0, '#7797a9');
  pool.addColorStop(.52, '#557995');
  pool.addColorStop(.8, '#334d69');
  pool.addColorStop(1, '#182a45');
  ctx.fillStyle = pool;
  ctx.fillRect(-edge, -edge, 2 * edge, 2 * edge);
  seal(ctx);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#14253d';
    ctx.fillRect(-edge, edge - .23, 2 * edge, .23);
    ctx.fillStyle = '#c69455';
    ctx.fillRect(-edge, edge - .19, 2 * edge, .014);
    ctx.fillStyle = '#e7f4ff8a';
    ctx.textAlign = 'center';
    ctx.font = 'bold .13px sans-serif';
    ctx.fillText('H A R B O R    P A V I L I O N', 0, edge - .046, 2.2);
    const color = '#e4f1ec84';
    beacon(ctx, -2.04, 2.55, .4, color);
    ctx.fillStyle = color;
    ctx.font = 'italic 900 .15px sans-serif';
    ctx.fillText('PIER  07', -2.04, 2.86);
    ctx.strokeStyle = '#12283e80';
    ctx.lineWidth = .009;
    ctx.beginPath();
    ctx.moveTo(-3.19, 3.19);
    ctx.lineTo(3.19, 3.19);
    ctx.stroke();
    ctx.strokeStyle = '#f3efda73';
    ctx.setLineDash([.014, .011]);
    ctx.stroke();
    ctx.setLineDash([]);
    const shadow = ctx.createRadialGradient(3.17, 3.17, .04, 3.17, 3.17, .46);
    shadow.addColorStop(0, '#041228ba');
    shadow.addColorStop(1, '#04122800');
    ctx.fillStyle = shadow;
    ctx.fillRect(2.7, 2.7, .8, .8);
    for (let j = 0; j < 65; j++) {
      const x = rand() * 6.24 - 3.12;
      ctx.lineWidth = .007 + .014 * rand();
      ctx.strokeStyle = j % 2 ? '#101f3221' : '#dfedff16';
      ctx.beginPath();
      ctx.moveTo(x, 3.24);
      ctx.quadraticCurveTo(x, 3.18, x - .13 * rand(), 3.18 - .57 * rand() ** 3);
      ctx.stroke();
    }
  }
  // Clusters of heel pivots, chalk and small dark damp patches wear through the ink.
  for (let i = 0; i < 275; i++) {
    const a = rand() * tau, r = rand() * 3.03, x = r * Math.cos(a), y = r * Math.sin(a);
    const turn = tau * rand(), size = .044 + .127 * rand();
    ctx.strokeStyle = i % 4 ? '#141d2e13' : '#d4e7f11e';
    for (let j = 0; j < 3; j++) {
      ctx.lineWidth = .004 + rand() * .014;
      ctx.beginPath();
      ctx.arc(x, y, size + j * .013, turn, turn + .24 + rand() * 1.3);
      ctx.stroke();
    }
    ctx.fillStyle = i % 3 ? '#162f4755' : '#dceff945';
    for (let j = 0; j < 11; j++) {
      ctx.beginPath();
      ctx.arc(x + rand() * .28, y + rand() * .17, .002 + .012 * rand() ** 4, 0, tau);
      ctx.fill();
    }
  }
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = .44;
  ctx.fillStyle = ctx.createPattern(grain, 'repeat')!;
  ctx.fillRect(0, 0, n, n);
  const map = print(ctx, low ? 4 : 8);
  const bump = new THREE.CanvasTexture(grain);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(16, 16);
  const mat = low ? new THREE.MeshLambertMaterial({ map }) :
    new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: .00084, roughness: .88 });
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(edge * 2, edge * 2).rotateX(-Math.PI / 2), mat);
  deck.receiveShadow = !low;
  scene.add(deck);
}

export function apron() {
  const ctx = canvas(1536, 192);
  ctx.fillStyle = '#091932';
  ctx.fillRect(0, 0, 1536, 192);
  for (const y of [15, 167]) {
    ctx.fillStyle = '#daaf62';
    ctx.fillRect(0, y, 1536, 4);
    ctx.fillStyle = '#fff4df77';
    ctx.fillRect(0, y + 8, 1536, 1);
  }
  for (const x of [182, 1354]) beacon(ctx, x, 96, 126, '#f0c775');
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 93px sans-serif';
  ctx.fillStyle = '#e5f0ee';
  ctx.fillText('SIDELINE', 540, 127, 430);
  ctx.fillStyle = '#f0c775';
  ctx.fillText('BOXING', 990, 127, 404);
  for (let x = 0; x < 1536; x++) {
    const fold = Math.sin(.13 * x + Math.cos(.011 * x) * 6) + .75 * Math.cos(.057 * x);
    ctx.fillStyle = `rgba(0, 4, 22, ${.2 + fold * .11})`;
    ctx.fillRect(x, 0, 1, 192);
  }
  return print(ctx);
}

export function padCover(label: string, ink: string, trim: string) {
  const ctx = canvas(128, 512);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 128, 512);
  ctx.fillStyle = trim;
  for (const y of [36, 466]) {
    ctx.fillRect(0, y, 128, 6);
    ctx.fillRect(0, y + 9, 128, 2);
  }
  beacon(ctx, 64, 98, 79, trim);
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#ffffff77';
  ctx.strokeRect(15, 16, 98, 480);
  ctx.translate(64, 290);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 64px sans-serif';
  ctx.fillText(label, 0, 22, 287);
  return print(ctx);
}
