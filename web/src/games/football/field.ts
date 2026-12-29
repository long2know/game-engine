import * as THREE from 'three';
import { between, ink, ring } from '../sideline/field';
import { kicks, type FootballBridge, type Frame } from './match';
import { createPlayers, type PlayerPose } from './players';
import { canvas, halfWidth, print, randomStream, sunDirection } from './stadium-art';

const { lerp, clamp, smoothstep } = THREE.MathUtils;

function football(low: boolean) {
  const size = low ? 256 : 512, ctx = canvas(size, size), random = randomStream(421);
  const hide = ctx.createImageData(size, size / 2), panel = size / 4;
  for (let x = 0; x < panel; x++) {
    const edge = Math.abs((2 * x + 1) / panel - 1);
    const shade = .92 - .13 * edge ** 4 - .46 * edge ** 32;
    for (let i = x * 4; i < hide.data.length; i += panel * 4) {
      const grain = shade + .18 * random();
      hide.data[i] = 171 * grain;
      hide.data[i + 1] = 76 * grain;
      hide.data[i + 2] = 37 * grain;
      hide.data[i + 3] = 255;
    }
  }
  ctx.putImageData(hide, 0, 0);
  ctx.scale(size / 512, size / 512);
  ctx.lineCap = 'round';
  function lace(x: number, y: number, dx: number, dy: number) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.strokeStyle = '#4b1d11';
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = '#fff6d8';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  lace(256, 77, 0, 102);
  for (let i = 0; i < 8; i++) lace(235, 86 + i * 12, 42, 0);

  // Share the four-panel hide and laces; only College has half stripes.
  ctx.drawImage(ctx.canvas, 0, 0, size, size / 2, 0, 256, 512, 256);
  ctx.fillStyle = '#fff7e5ef';
  for (const y of [301, 447]) for (const x of [130, 258]) ctx.fillRect(x, y, 124, 20);
  const map = print(ctx, 2);
  map.repeat.y = .5;
  map.wrapS = THREE.RepeatWrapping;
  const shape: THREE.Vector2[] = [];
  for (let i = -10; i <= 10; i++) shape.push(new THREE.Vector2(.116 * (1 - (i / 10) ** 2) ** .72, i * .019));
  const ball = new THREE.Mesh(new THREE.LatheGeometry(shape, low ? 16 : 28, Math.PI / 2).rotateZ(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map, roughness: .56, bumpMap: low ? null : map, bumpScale: .002 }));
  ball.castShadow = ball.receiveShadow = !low;
  return { ball, map };
}

function ballShadow(scene: THREE.Scene) {
  const ctx = canvas(32, 32), falloff = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  falloff.addColorStop(0, '#fff');
  falloff.addColorStop(.58, '#ffffffd0');
  falloff.addColorStop(1, '#ffffff00');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 32, 32);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: print(ctx, 1), color: 0x091a20, transparent: true, depthWrite: false, toneMapped: false }));
  patch.renderOrder = -1;
  scene.add(patch);
  const nose = new THREE.Vector3();
  return (ball: THREE.Mesh) => {
    const { x, y, z } = ball.position, lift = clamp(y / 12, 0, 1);
    patch.position.set(x - y * sunDirection.x, .013, z - y * sunDirection.z);
    nose.set(1, 0, 0).applyQuaternion(ball.quaternion);
    nose.addScaledVector(sunDirection, -nose.y);
    patch.rotation.y = Math.atan2(-nose.z, nose.x);
    const radius = .166 + lift * .11;
    patch.scale.set(radius + .09 * nose.length(), 1, radius);
    patch.material.opacity = .43 - .29 * lift;
  };
}

function freeBall(ball: THREE.Mesh, a: Frame, b: Frame, tick: number, grip: number) {
  const facing = b.homeOffense ? 0 : Math.PI;
  const dx = b.ballX - a.ballX, dz = b.ballZ - a.ballZ, run = Math.hypot(dx, dz);
  const heading = run > .0001 ? Math.atan2(-dz, dx) : facing;
  if (b.phase !== 'live' && b.ballY <= .12) {
    ball.rotation.set(0, facing, 0, 'YZX');
  } else if (b.play >= kicks.punt) {
    // The snap precedes foot contact. Don't tumble a stationary kickoff.
    const strike = 8, punt = b.play === kicks.punt;
    const set = b.play === kicks.kickoff ? 1.43 : lerp(-.85, punt ? .18 : 1.43, smoothstep(tick, 0, strike));
    ball.rotation.set(0, tick <= strike ? facing : heading, set - .23 * Math.max(0, tick - strike), 'YZX');
  } else if (b.phase === 'live') {
    // Pitch the long axis into the sampled arc before rolling about that axis.
    const pitch = Math.atan2(b.ballY - a.ballY, run);
    ball.rotation.set(grip > .1 ? .48 : tick * .62, heading, lerp(pitch, .59, grip), 'YZX');
  } else {
    ball.rotation.set(0, facing, b.phase === 'ready' ? -.85 : 0, 'YZX');
  }
}

function overlays(scene: THREE.Scene, bridge: FootballBridge) {
  function stripe(color: number) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(.17, halfWidth * 2).rotateX(-Math.PI / 2), ink(color, .83));
    stripe.position.y = .024;
    return stripe;
  }
  const line = stripe(0x218aff), first = stripe(0xffde2d);
  const control = ring(.87, .12, 0xffd641), shadow = ring(.93, .24, 0x0e3940);
  const flight = ring(.47, .09, 0xffffff);
  const landing = ring(1.4, .085, 0xffde2d);
  const tracking = new THREE.Mesh(new THREE.RingGeometry(.27, .325, 32), ink(0xffffff, .82));
  const paths = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ink(0xeaffff, .66), 48);
  paths.frustumCulled = false;
  scene.add(line, first, control, shadow, flight, landing, tracking, paths);
  function segment(x: number, z: number, dx: number, dz: number) {
    const length = Math.hypot(dx, dz);
    paths.setMatrixAt(paths.count++, new THREE.Matrix4().makeRotationY(-Math.atan2(dz, dx))
      .scale(new THREE.Vector3(length + .025, 1, .125)).setPosition(x + dx / 2, .043, z + dz / 2));
  }
  function drawRoutes() {
    const points = bridge.FootballRoutes(), step = points.length / 4;
    paths.count = 0;
    for (let start = 0; start < points.length; start += step) {
      let heading = 0;
      for (let i = start; i < start + step - 2; i += 2) {
        const dx = points[i + 2] - points[i], dz = points[i + 3] - points[i + 1];
        if (Math.hypot(dx, dz) < .01) continue;
        heading = Math.atan2(dz, dx);
        segment(points[i], points[i + 1], dx, dz);
      }
      for (const angle of [heading - .5, heading + .5])
        segment(points[start + step - 2], points[start + step - 1], -Math.cos(angle), -Math.sin(angle));
    }
    paths.instanceMatrix.needsUpdate = true;
  }
  let formation: Frame | undefined;
  return (frame: Frame, actor: PlayerPose, ball: THREE.Vector3, eye: THREE.Camera) => {
    line.position.x = frame.lineX;
    first.position.x = frame.firstDownX;
    line.visible = !frame.returning && frame.play !== kicks.kickoff;
    first.visible = line.visible && frame.firstDownX > 0 && frame.firstDownX < 100;
    control.position.set(actor.x, .062, actor.z);
    shadow.position.set(actor.x, .055, actor.z);
    shadow.renderOrder = 1;
    control.renderOrder = 2;
    flight.visible = frame.phase === 'live' && frame.carrier < 0;
    flight.position.set(ball.x, .05, ball.z);
    landing.visible = flight.visible && (frame.play === kicks.kickoff || frame.play === kicks.punt ||
      !frame.homeOffense && frame.play < kicks.punt);
    landing.position.set(frame.targetX, .05, frame.targetZ);
    tracking.visible = flight.visible && ball.y > 2;
    tracking.position.copy(ball);
    tracking.quaternion.copy(eye.quaternion);
    paths.visible = frame.homeOffense && frame.phase === 'ready' && frame.play <= 2;
    if (paths.visible && frame !== formation) drawRoutes();
    formation = frame;
  };
}

export function fieldView(scene: THREE.Scene, bridge: FootballBridge, eye: THREE.Camera, low: boolean, clean: boolean) {
  const players = createPlayers(scene, low), { ball, map } = football(low);
  const cast = low ? ballShadow(scene) : undefined;
  scene.add(ball);
  const marks = clean ? undefined : overlays(scene, bridge);
  let landed = 0;
  return (a: Frame, b: Frame, alpha: number, dt: number, seconds: number) => {
    const blend = a.phase === 'live' && b.phase === 'live' ? alpha : 1;
    const tick = lerp(a.playTick, b.playTick, blend);
    landed = b.phase === 'whistle' || b.phase === 'final' ? Math.min(1, landed + dt * 4) : 0;
    let selected: PlayerPose = b.players[b.controlled], carrier: PlayerPose | undefined, grip = 0;
    for (const [i, p] of b.players.entries()) {
      const pose: PlayerPose = { ...p, ...between(a.players[i], p, blend), seconds };
      if (p.pose === 'down') {
        pose.pose = p.carrier ? 'down' : 'tackle';
        pose.progress = Math.max(landed, p.progress);
      } else if (p.pose === 'dive') {
        pose.progress = lerp(p.progress, 1, landed);
      } else if (p.pose === 'juke') {
        pose.variant = Math.sign(p.vz) * (p.home ? 1 : -1);
      } else if (p.pose === 'throw' && b.carrier < 0) {
        pose.carrier = true;
        grip = 1 - smoothstep(p.progress, .36, .79);
      }
      players.pose(i, pose, b);
      if (p.carrier) carrier = pose;
      if (i === b.controlled) selected = pose;
    }
    players.finish();
    map.offset.y = b.college ? 0 : .5;
    if (carrier) {
      const snap = clamp((b.playTick + blend) / 7, 0, 1);
      const pocket = carrier.role === 'QB' && carrier.pose !== 'down' ? 1 - smoothstep(carrier.speed, 4.1, 6.7) : 0;
      ball.position.set(b.lineX, .19, b.lineZ).lerp(players.ball, snap);
      ball.rotation.set(lerp(.98, .48, pocket) * snap, -carrier.yaw, lerp(-.85, .23 + .36 * pocket, snap), 'YZX');
    } else {
      ball.position.set(lerp(a.ballX, b.ballX, blend), lerp(a.ballY, b.ballY, blend), lerp(a.ballZ, b.ballZ, blend))
        .lerp(players.ball, grip);
      freeBall(ball, a, b, tick, grip);
    }
    cast?.(ball);
    marks?.(b, selected, ball.position, eye);
  };
}
