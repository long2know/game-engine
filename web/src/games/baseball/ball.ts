import * as THREE from 'three';
import { canvas, print, sunDirection } from '../football/stadium-art';
import { ink, ring } from '../sideline/field';
import { bases, moundHeight } from './diamond';
import type { Frame } from './match';

function leather() {
  const ctx = canvas(512, 256);
  ctx.fillStyle = '#fffef6';
  ctx.fillRect(0, 0, 512, 256);
  for (const side of [-1, 1]) {
    const seam = (x: number) => 128 + side * (47 + Math.cos(x * Math.PI / 128) * 29);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#9b3f27';
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 2) ctx.lineTo(x, seam(x));
    ctx.stroke();
    ctx.strokeStyle = '#c12114';
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 11) {
      ctx.moveTo(x - 4, seam(x) - 7);
      ctx.lineTo(x, seam(x));
      ctx.lineTo(x - 4, seam(x) + 7);
    }
    ctx.stroke();
  }
  return print(ctx);
}

function strikeZone() {
  const ctx = canvas(216, 304);
  ctx.fillStyle = '#0e16371a';
  ctx.fillRect(0, 0, 216, 304);
  ctx.strokeStyle = '#061d29bc';
  ctx.lineWidth = 13;
  ctx.strokeRect(6, 6, 204, 292);
  ctx.strokeStyle = '#f5ffe7';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 204, 292);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#d9faee99';
  ctx.strokeRect(72, 0, 72, 304);
  ctx.strokeRect(0, 101, 216, 101);
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(.54, .76),
    new THREE.MeshBasicMaterial({ map: print(ctx), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  zone.rotation.y = Math.PI / 2;
  zone.position.set(.24, .96, 0);
  return zone;
}

// The shared low-quality contact pass projects onto y=0; lift this shadow over the mound.
function moundShadow(scene: THREE.Scene) {
  const shade = canvas(64, 64), falloff = shade.createRadialGradient(32, 32, 4, 32, 32, 32);
  falloff.addColorStop(0, '#04122a93');
  falloff.addColorStop(.6, '#04122a75');
  falloff.addColorStop(1, '#04122a00');
  shade.fillStyle = falloff;
  shade.fillRect(0, 0, 64, 64);
  const g = new THREE.PlaneGeometry(2.5, .84, 14, 8).rotateX(-Math.PI / 2)
    .rotateY(Math.atan2(sunDirection.z, -sunDirection.x)).translate(18.44 - .92 * sunDirection.x, 0, -.92 * sunDirection.z);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, moundHeight(position.getX(i), position.getZ(i)) + .006);
  const patch = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: print(shade), transparent: true, depthWrite: false }));
  scene.add(patch);
  return patch;
}

export function tracking(scene: THREE.Scene, eye: THREE.PerspectiveCamera, clean: boolean, reduced: boolean, low: boolean) {
  const pitcher = low ? moundShadow(scene) : null;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12),
    new THREE.MeshStandardMaterial({ map: leather(), emissive: 0x797060, roughness: .75 }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), ink(0x0e211c, .54));
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(.64, .08, 1, 8), ink(0xfff5c1, .48));
  const selected = ring(.62, .083, 0xffc544), outline = ring(.665, .18, 0x132630);
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(.09, .146, 4).rotateZ(Math.PI), ink(0xffc544, 1));
  const target = ring(1.2, .18, 0xf3ffdf), zone = strikeZone();
  const aim = new THREE.Mesh(new THREE.RingGeometry(.81, 1, 48), ink(0xffcd54, .95));
  aim.material.side = THREE.DoubleSide;
  aim.rotation.y = Math.PI / 2;
  selected.renderOrder = aim.renderOrder = 2;
  const previous = new THREE.Vector3(), delta = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  scene.add(ball, shadow, trail);
  if (!clean) scene.add(selected, outline, pointer, target, zone, aim);
  return {
    ball,
    mark(head: THREE.Vector3, x: number, z: number, high: boolean) {
      const scale = high ? 3.8 : Math.max(.87, head.distanceTo(eye.position) / 23);
      pointer.position.copy(head);
      pointer.position.y += .21 + .14 * scale;
      pointer.scale.setScalar(scale);
      selected.scale.setScalar(high ? 1.6 : 1);
      outline.scale.copy(selected.scale);
      selected.position.set(x, moundHeight(x, z) + .036, z);
      outline.position.copy(selected.position);
      outline.position.y -= .008;
    },
    update(s: Frame, cut: boolean) {
      if (pitcher) pitcher.visible = s.players[0].stride < .4;
      const { x, y, z } = ball.position;
      const flying = ['pitch', 'hit', 'foul', 'throw', 'homer'].includes(s.ball);
      const span = ball.position.distanceTo(eye.position) * Math.tan(eye.fov * Math.PI / 360);
      const size = flying ? Math.max(.053, span * .012) : .048;
      ball.scale.setScalar(size);
      ball.rotation.set(s.tick * .32, .69, s.tick * .25);
      ball.visible = (s.ball !== 'set' || s.phaseTick > 16) && (s.ball !== 'homer' || s.ballTick < 28);
      shadow.visible = flying && ball.visible;
      shadow.scale.setScalar(Math.max(.084, size * 1.13));
      shadow.position.set(x, .025 + moundHeight(x, z), z);
      delta.subVectors(ball.position, previous);
      const d = delta.length(), length = Math.min(d * 3.5, size * 11);
      trail.visible = !cut && !reduced && shadow.visible && d > .035 && d < 6;
      if (trail.visible) {
        delta.normalize();
        trail.quaternion.setFromUnitVectors(up, delta);
        trail.position.copy(ball.position).addScaledVector(delta, -.5 * length);
        trail.scale.set(size, length, size);
      }
      previous.set(x, y, z);
      pointer.visible = selected.visible = outline.visible = s.phase !== 'final';
      target.visible = s.throwBase > 0;
      const base = bases[s.throwBase];
      target.position.set(base[0], .042, base[1]);
      zone.visible = s.phase !== 'final' && (s.ball === 'set' || s.ball === 'pitch');
      aim.visible = zone.visible && (!s.batting || (s.ball === 'pitch' && s.swingTick < 0));
      aim.position.set(.248, s.aimY, s.aimZ);
      const left = s.swingAt - s.phaseTick;
      const radius = s.batting ? .097 + .37 * Math.max(0, left) / (s.swingAt - s.windup) : .106;
      aim.scale.setScalar(radius);
      aim.material.color.setHex(!s.inZone ? 0xff7054 : s.batting && left > s.contactWindow ? 0xe0fff5 : 0xffcd44);
    },
  };
}
