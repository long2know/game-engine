import * as THREE from 'three';
import { brush, type Studio } from '../art';
import { scooter, type Ride } from '../ride';
import { level } from '../route';
import { buildMotorbike, motorbikeWheelRadius } from './motorbike';
import { rearViews } from './rear-views';
import { buildScooter } from './scooter';

export async function motorino(s: Studio, ground: (x: number, z: number) => number, hdr: boolean,
  atlas: THREE.Texture, pause?: () => Promise<void>) {
  const vespa = buildScooter(s, atlas);
  const mirrors = rearViews(vespa, s.high, hdr);
  await pause?.();
  const sport = buildMotorbike(s, atlas);
  sport.root.visible = false;
  for (const { root } of [vespa, sport]) {
    root.position.set(scooter.at[0], scooter.at[1] - level.street, scooter.at[2]);
    root.rotation.order = 'YXZ';
    root.rotation.y = -scooter.yaw;
  }
  // The street shadow atlas is static. Drape the vehicle's contact patch
  // on the live road instead of leaving a baked shadow where it was parked.
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 256;
  const g = brush(canvas);
  g.scale(64, 128);
  const shade = g.createRadialGradient(1, 1, .05, 1, 1, 1);
  shade.addColorStop(0, '#14100cdc'); shade.addColorStop(.59, '#14100c70'); shade.addColorStop(1, '#14100c00');
  g.fillStyle = shade; g.fillRect(0, 0, 2, 2);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.07, 2.34, 6, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, map: new THREE.CanvasTexture(canvas), transparent: true,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  shadow.raycast = () => {};
  s.root.add(shadow);
  const vertices = shadow.geometry.attributes.position;
  let time = 0, spin = 0;
  function update(frame?: readonly number[], pose?: Ride) {
    if (!pose || !frame) { shadow.visible = false; return; }
    const racing = pose.kind === 'sport';
    sport.root.visible = racing;
    vespa.root.visible = !racing;
    const { root, update } = racing ? sport : vespa;
    const { x, y, z, yaw, pitch, lean, steer, speed, braking, riding } = pose;
    const now = (frame[0] + frame[11]) / 60;
    spin = riding && now >= time ? spin + speed * Math.min(.2, now - time) / (racing ? motorbikeWheelRadius : .23) : 0;
    time = now;
    const c = Math.cos(yaw), sin = Math.sin(yaw);
    const front = ground(x + .63 * sin, z - .63 * c), rear = ground(x - .63 * sin, z + .63 * c);
    root.position.set(x, (front + rear) / 2, z);
    // The axle midpoint can differ from the ground at the centre on a curb.
    pose.chassisY = level.street + root.position.y;
    root.rotation.set(pitch, -yaw, lean);
    update({ steer, spin, speed, braking, riding });
    if (shadow.visible && shadow.position.x === x && shadow.position.z === z && shadow.rotation.y === -yaw) return;
    shadow.visible = true;
    shadow.position.set(x, y - level.street, z);
    shadow.rotation.y = -yaw;
    for (let i = 0; i < vertices.count; i++) {
      const a = vertices.getX(i), b = vertices.getZ(i);
      const h = ground(x + c * a - sin * b, z + sin * a + c * b);
      vertices.setY(i, h - shadow.position.y + .006);
    }
    vertices.needsUpdate = true;
  }
  return { update, mirrors };
}
