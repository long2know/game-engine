import * as THREE from 'three';
import { between, ink, ring } from '../sideline/field';
import { kicks, type FootballBridge, type Frame } from './match';
import { createPlayers, type PlayerPose } from './players';
import { halfWidth } from './stadium-art';

const { lerp, clamp } = THREE.MathUtils;

function football() {
  const group = new THREE.Group(), shape: THREE.Vector2[] = [];
  for (let i = -10; i <= 10; i++) shape.push(new THREE.Vector2(.116 * (1 - (i / 10) ** 2) ** .72, i * .019));
  const leather = new THREE.Mesh(new THREE.LatheGeometry(shape, 16).rotateZ(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x83391d, roughness: .58 }));
  leather.castShadow = true;
  const stitches = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color: 0xfff6d8 }), 7);
  stitches.setMatrixAt(0, new THREE.Matrix4().makeScale(.15, .012, .012).setPosition(0, .117, 0));
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * .023;
    stitches.setMatrixAt(i + 1, new THREE.Matrix4().makeScale(.011, .012, .065).setPosition(x, .116 - x * x * 2, 0));
  }
  group.add(leather, stitches);
  return group;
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
  const players = createPlayers(scene, low), ball = football();
  scene.add(ball);
  const marks = clean ? undefined : overlays(scene, bridge);
  let landed = 0;
  return (a: Frame, b: Frame, alpha: number, dt: number, seconds: number) => {
    const blend = a.phase === 'live' && b.phase === 'live' ? alpha : 1;
    landed = b.phase === 'whistle' || b.phase === 'final' ? Math.min(1, landed + dt * 4) : 0;
    let selected: PlayerPose = b.players[b.controlled], grip = 0;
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
        grip = 1 - THREE.MathUtils.smoothstep(p.progress, .36, .79);
      }
      players.pose(i, pose);
      if (i === b.controlled) selected = pose;
    }
    players.finish();
    const carrier = b.players[b.carrier];
    if (carrier?.carrier) {
      const snap = clamp((b.playTick + blend) / 7, 0, 1);
      ball.position.set(b.lineX, .19, b.lineZ).lerp(players.ball, snap);
      ball.rotation.set(0, -carrier.yaw, .15);
    } else {
      ball.position.set(lerp(a.ballX, b.ballX, blend), lerp(a.ballY, b.ballY, blend), lerp(a.ballZ, b.ballZ, blend))
        .lerp(players.ball, grip);
      const air = b.phase === 'live' && b.carrier < 0;
      const kick = b.play >= kicks.punt;
      ball.rotation.set(air && !kick ? (b.playTick + alpha) * .47 : 0,
        air ? Math.atan2(a.ballZ - b.ballZ, b.ballX - a.ballX) : 0,
        air && kick ? -(b.playTick + alpha) * .23 : 0, 'YXZ');
    }
    marks?.(b, selected, ball.position, eye);
  };
}
