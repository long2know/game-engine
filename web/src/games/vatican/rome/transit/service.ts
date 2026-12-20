import * as THREE from 'three';
import { streetShadowLayer } from '../../daylight';
import type { PerspectiveMode } from '../../perspective';
import type { CommonSurfaces } from '../../surfaces';
import { contactShade } from '../furnishings-mesh';
import { coach } from './coaches';
import type { ExpressMap } from './express-land';
import { expressLine } from './express-line';
import type { Grove } from './express-plants';
import type { Coach, Journey } from './journey';
import { platforms, railArea, underground, type Platform } from './layout';
import { railway } from './railway';
import type { Mode, Network } from './schedule';
import { station } from './stations';

function passengerCamera(camera: THREE.PerspectiveCamera, mode: PerspectiveMode, v: Coach, reduced: boolean) {
  const yaw = v.yaw, pitch = v.pitch, window = mode === 'chase';
  const height = v.kind === 'bus' ? .34 : v.kind === 'metro' ? 1.05 : .8;
  const offset = (v.reverse ? -1 : 1) * (window ? .58 : mode === 'overhead' ? -.99 : 0);
  camera.position.set(window ? .75 : 0, height + 1.55, window ? .04 : 1.6);
  camera.position.applyEuler(new THREE.Euler(pitch, -yaw, 0, 'YXZ'));
  camera.position.x += v.x;
  camera.position.y += v.y;
  camera.position.z += v.z;
  camera.rotation.y -= offset;
  camera.rotation.x += pitch * Math.cos(camera.rotation.y + yaw);
  if (!reduced && v.speed > 0) {
    const motion = Math.min(1, v.speed / 4);
    camera.position.y += motion * .005 * Math.sin(v.metres * 1.68);
    camera.rotation.z = motion * .006 * Math.sin(v.metres * .35);
  }
}

export function buildService(root: THREE.Group, network: Network, art: CommonSurfaces,
  trees: Grove, grass: THREE.Texture, map: ExpressMap, high: boolean, boarding: readonly number[]) {
  const fleet: Record<Mode, ReturnType<typeof coach>[]> = { bus: [], metro: [], express: [] };
  const places = new Map<Platform, ReturnType<typeof station>>();
  const stops = Object.keys(platforms) as Platform[];
  let tracks: ReturnType<typeof railway> | undefined;
  let line: ReturnType<typeof expressLine> | undefined;
  const eye = new THREE.Vector3(), inverse = new THREE.Quaternion();
  function draw(data: Journey, x: number, z: number, time: number, observer: THREE.Vector3, light: (node: THREE.Object3D) => void) {
    const rail = railArea(x);
    if (rail && !tracks) {
      tracks = railway(high);
      tracks.root.traverse(light);
      root.add(tracks.root);
    }
    if (tracks) {
      tracks.root.visible = rail;
      if (rail) tracks.update(underground(x), z);
      const surface = rail && !underground(x);
      if (surface && !line) {
        line = expressLine(art, trees, grass, map, high);
        line.root.traverse(light);
        tracks.root.add(line.root);
      }
      if (line) {
        line.root.visible = surface;
        if (surface) line.update(z, data.seconds, time, observer);
      }
    }
    let platform: THREE.Group | undefined;
    for (const id of stops) {
      const at = platforms[id];
      const close = Math.abs(x - at[0]) < 50 && Math.abs(z - at[2]) < 350;
      let group = places.get(id);
      if (!group && close) {
        group = station(id, high, art.crowd);
        group.root.position.set(...at);
        group.root.traverse(light);
        root.add(group.root);
        places.set(id, group);
      }
      if (group) group.root.visible = close;
      if (group && close) {
        eye.subVectors(observer, group.root.position);
        group.people(time, eye);
      }
      if (close && data.stop === id) platform = group?.root;
    }
    const used = { bus: 0, metro: 0, express: 0 };
    for (const v of data.fleet) {
      const pool = fleet[v.kind], i = used[v.kind]++;
      if (!pool[i]) {
        const vehicle = coach(v.kind, high && i === 0, art.crowd, v.kind === 'bus' ? boarding : []);
        vehicle.root.userData.cameraIgnore = true;
        if (v.kind === 'bus') {
          const shade = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 19.2).rotateX(-Math.PI / 2), contactShade());
          shade.position.y = .039;
          vehicle.root.add(shade);
        }
        vehicle.root.traverse(node => {
          light(node);
          if (!(node instanceof THREE.Mesh)) return;
          if (node.castShadow) node.layers.enable(streetShadowLayer);
          node.castShadow = false;
        });
        root.add(vehicle.root);
        pool.push(vehicle);
      }
      const vehicle = pool[i];
      vehicle.root.visible = true;
      vehicle.root.position.set(v.x, v.y, v.z);
      vehicle.root.rotation.set(v.pitch, -v.yaw, 0, 'YXZ');
      eye.subVectors(observer, vehicle.root.position).applyQuaternion(inverse.copy(vehicle.root.quaternion).invert());
      vehicle.update(v.door, v.metres, v.headsign, time, eye);
    }
    for (const kind of Object.keys(fleet) as Mode[])
      for (let i = used[kind]; i < fleet[kind].length; i++) fleet[kind][i].root.visible = false;
    return platform;
  }
  return { network, draw, passengerCamera };
}
