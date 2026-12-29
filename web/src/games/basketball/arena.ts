import * as THREE from 'three';
import { breaker, canvas, print } from '../football/stadium-art';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { basketball } from './ball';
import { bowl, meteor, sightline } from './bowl';
import { hardwood } from './court';

function lights(scene: THREE.Scene, low: boolean) {
  const key = new THREE.DirectionalLight(0xfff6e9, 2.3);
  key.position.set(9, 18, 7);
  key.target.position.x = 14;
  key.castShadow = !low;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 19, bottom: -19, near: 1, far: 42 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.intensity = .69;
  key.shadow.radius = 3;
  key.shadow.bias = -.00016;
  key.shadow.normalBias = .013;
  const fill = new THREE.DirectionalLight(0xcce4ff, 1.07);
  fill.position.set(25, 12, -8);
  fill.target = key.target;
  scene.add(key, key.target, fill, new THREE.HemisphereLight(0xeaf4ff, 0xcbb39c, 1.65));
  scene.background = new THREE.Color(0x081423);
  scene.fog = new THREE.Fog(0x102239, 26, 78);
}

// One live texture feeds the scorer's table, both four-sided clocks and the pads.
function scoreboard(scene: THREE.Scene, displays: Panels) {
  const ctx = canvas(1024, 256), map = print(ctx);
  ctx.textAlign = 'center';
  const panel = ctx.createLinearGradient(0, 0, 1024, 0);
  panel.addColorStop(0, '#00777e');
  panel.addColorStop(.31, '#064253');
  panel.addColorStop(.31, '#061529');
  panel.addColorStop(.69, '#061529');
  panel.addColorStop(.69, '#8f162a');
  panel.addColorStop(1, '#e8301d');
  ctx.fillStyle = panel;
  ctx.fillRect(0, 0, 1024, 128);
  breaker(ctx, 65, 64, 116);
  meteor(ctx, 958, 64, 109);
  ctx.font = '900 24px sans-serif';
  ctx.fillStyle = '#70fae3';
  ctx.fillText('H A R B O R', 215, 44);
  ctx.fillStyle = '#ffc473';
  ctx.fillText('M E S A', 807, 44);
  ctx.fillStyle = '#fffef8';
  ctx.font = 'italic 900 46px sans-serif';
  ctx.fillText('BREAKERS', 213, 95, 180);
  ctx.fillText('METEORS', 805, 95, 178);
  ctx.fillStyle = '#092947';
  ctx.fillRect(128, 128, 512, 128);
  breaker(ctx, 192, 192, 114);
  ctx.fillStyle = '#e7fff9';
  ctx.font = 'italic 900 73px sans-serif';
  ctx.fillText('SIDELINE', 448, 218, 325);
  sightline(displays.add(scene, map).material);

  let last = '';
  return (home: number, away: number, gameSeconds: number, shotSeconds: number) => {
    const game = Math.max(0, Math.ceil(gameSeconds)), shot = Math.max(0, Math.ceil(shotSeconds));
    const key = `${home}:${away}:${game}:${shot}`;
    if (last === key) return;
    last = key;
    const clock = `${Math.floor(game / 60)}:${String(game % 60).padStart(2, '0')}`;
    ctx.fillStyle = '#061529';
    ctx.fillRect(318, 0, 388, 128);
    ctx.fillStyle = '#04090f';
    ctx.fillRect(0, 128, 128, 128);
    ctx.fillStyle = '#f6fcff';
    ctx.font = '900 91px sans-serif';
    ctx.fillText(String(home), 372, 97, 96);
    ctx.fillText(String(away), 652, 97, 96);
    ctx.fillStyle = '#ffce57';
    ctx.font = 'bold 66px monospace';
    ctx.fillText(clock, 512, 86, 149);
    ctx.font = 'bold 37px monospace';
    ctx.fillText(clock, 64, 161, 115);
    ctx.fillStyle = '#ff3e14';
    ctx.font = 'bold 94px monospace';
    ctx.shadowBlur = 7;
    ctx.shadowColor = '#ff362cba';
    ctx.fillText(String(shot), 64, 241, 115);
    ctx.shadowBlur = 0;
    map.needsUpdate = true;
  };
}

function backboard() {
  const ctx = canvas(504, 294);
  ctx.fillStyle = '#b9ecff35';
  ctx.fillRect(0, 0, 504, 294);
  ctx.fillStyle = '#ffffff29';
  ctx.fill(new Path2D('M70 0H154L30 294H-54ZM177 0H195L71 294H53ZM438 0H469L345 294H314Z'));
  ctx.strokeStyle = '#fffef9';
  ctx.lineWidth = 13;
  ctx.strokeRect(9, 9, 486, 276);
  ctx.strokeRect(176, 133, 152, 113);
  return print(ctx);
}

function nylon() {
  const ctx = canvas(128, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.stroke(new Path2D('M-6 -6L134 134M-6 134L134 -6'));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(64, 64, 8.5, 0, Math.PI * 2);
  ctx.fill();
  const map = print(ctx);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(12, 3);
  return map;
}

function baskets(scene: THREE.Scene, low: boolean, displays: Panels) {
  const frame = new Fixtures(), glass = new Panels(), nets: THREE.Mesh[] = [];
  const ring = new THREE.TorusGeometry(.237, .014, 8, 48).rotateX(-Math.PI / 2);
  const orange = new THREE.MeshStandardMaterial({
    color: 0xff4707, emissive: 0x7b1501, roughness: .43, toneMapped: false,
  });
  const net = new THREE.LatheGeometry([
    [.13, -.463], [.123, -.36], [.14, -.27], [.179, -.163], [.213, -.07], [.235, -.005],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const cord = new THREE.MeshBasicMaterial({
    map: nylon(), side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
  });
  cord.forceSinglePass = true;
  const steel = 0x8495a3, navy = 0x092947, black = 0x141e2e, teal = 0x00b8a5, white = 0xffffff;
  for (const s of [1, -1]) {
    const at = (x: number, y: number, z = 0): Point => [s > 0 ? x : 28 - x, y, s * z];
    const rim = new THREE.Mesh(ring, orange), mesh = new THREE.Mesh(net, cord);
    rim.position.set(...at(1.575, 3.05));
    rim.castShadow = !low;
    mesh.position.copy(rim.position);
    mesh.renderOrder = 1;
    nets.push(mesh);
    scene.add(rim, mesh);

    frame.box(black, at(-2.74, .23), 2.03, .33, 1.27);
    frame.box(navy, at(-2.69, .53), 2.04, .5, 1.19);
    frame.box(navy, at(-1.92, 1.25), .78, 2.4, .96);
    frame.box(teal, at(-1.92, 2.21), .795, .085, .971);
    frame.box(0xffba3b, at(-1.92, 2.12), .795, .043, .971);
    displays.quad(at(-1.526, 1.04, .425), at(-1.526, 1.04, -.425), at(-1.526, 1.89, -.425),
      at(-1.526, 1.89, .425), white, .85, [.126, .005, .249, .495]);
    frame.box(navy, at(.047, 3.443), 2.21, .283, .324);
    frame.box(teal, at(.047, 3.316), 2.21, .039, .326);
    for (const d of [-1, 1]) {
      frame.rod(steel, at(-2.28, 1.19, d * .254), at(-.979, 3.47, d * .129), .132);
      frame.rod(steel, at(-1.89, 2.23, d * .246), at(.12, 3.382, d * .135), .086);
      frame.rod(black, at(-.11, 3.511, d * .099), at(1.15, 3.833, d * .719), .037);
      frame.rod(steel, at(.12, 3.413, d * .095), at(1.15, 2.974, d * .719), .032);
      frame.box(steel, at(1.162, 3.424, d * .883), .068, 1.039, .032);
      frame.box(black, at(-2.74 + d * .8, .135, .56), .244, .27, .22);
      const logo = (x: number, h: number) => at(-1.92 + x * d, h, .483 * d);
      displays.quad(logo(-.375, 1.09), logo(.375, 1.09), logo(.375, 1.84), logo(-.375, 1.84),
        white, .84, [.126, .005, .249, .495]);
      const arm = (x: number, h: number) => at(.04 + x * d, h, .164 * d);
      displays.quad(arm(-.47, 3.35), arm(.47, 3.35), arm(.47, 3.57), arm(-.47, 3.57),
        white, .92, [.251, .005, .624, .495]);
    }
    glass.quad(at(1.2, 2.9, .9), at(1.2, 2.9, -.9), at(1.2, 3.95, -.9), at(1.2, 3.95, .9),
      white, 1, [0, 0, 1, 1]);
    frame.box(navy, at(1.174, 2.902), .12, .096, 1.84);
    frame.box(steel, at(1.16, 3.943), .072, .038, 1.8);
    frame.box(0xeb450a, at(1.272, 3.018), .158, .068, .127);
    frame.box(0xdc3904, at(1.223, 3.032), .042, .13, .177);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      frame.rod(white, at(1.575 + .236 * Math.cos(a), 3.05, .236 * Math.sin(a)),
        at(1.575 + .224 * Math.cos(a), 3.014, .224 * Math.sin(a)), .006);
    }
    frame.box(black, at(1.016, 4.005), .154, .224, .132);
    frame.box(black, at(1.016, 4.38), .502, .622, .621);
    for (const d of [-1, 1]) {
      const front = (a: number, y: number) => at(1.016 + d * .254, y, -d * a * .292);
      const edge = (a: number, y: number) => at(1.016 + d * a * .238, y, d * .313);
      for (const face of [front, edge]) displays.quad(face(-1, 4.094), face(1, 4.094),
        face(1, 4.666), face(-1, 4.666), white, 1, [.002, .008, .123, .492]);
    }
  }
  const pane = glass.add(scene, backboard(), 0, true).material;
  pane.transparent = pane.forceSinglePass = true;
  pane.depthWrite = false;
  // Looking through the near support should never hide the basket being defended.
  for (const material of [frame.add(scene, low, true), pane]) sightline(material);
  return (ball: THREE.Vector3) => {
    for (const mesh of nets) {
      const d = Math.hypot(ball.x - mesh.position.x, ball.z, ball.y - 2.7);
      mesh.scale.y = 1 + .23 * (1 - THREE.MathUtils.smoothstep(d, .06, .4));
    }
  };
}

export function createArena(scene: THREE.Scene, low: boolean): {
  ball: THREE.Object3D;
  update(seconds: number, homeScore: number, awayScore: number, gameSeconds: number, shotSeconds: number): void;
} {
  const time = { value: 0 }, displays = new Panels(), ball = basketball(low);
  lights(scene, low);
  hardwood(scene, low);
  bowl(scene, low, displays, time);
  const swish = baskets(scene, low, displays), scores = scoreboard(scene, displays);
  scene.add(ball);
  return {
    ball,
    update(seconds, homeScore, awayScore, gameSeconds, shotSeconds) {
      time.value = seconds;
      scores(homeScore, awayScore, gameSeconds, shotSeconds);
      swish(ball.position);
    },
  };
}
