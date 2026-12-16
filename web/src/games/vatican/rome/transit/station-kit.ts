import * as THREE from 'three';
import { DressingBatch } from '../../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../../scene';
import { half, inset } from '../../basilica-masonry';
import { contactShade, tint } from '../furnishings-mesh';
import { artwork, cladding, sheetSize, stationPrint, stops, type Print, type StationId } from './station-paint';

export const edge = 1.56, wall = 8.4, start = -28, end = 68, length = end - start, mid = (start + end) / 2;
export const steel = 0x71838a, dark = 0x25313a, ivory = 0xe6e2d7;
const up = new THREE.Vector3(0, 1, 0);
type Instance = [color: number, matrix: THREE.Matrix4];

export function finish(map: THREE.Texture, roughness: number, bounce: number) {
  return new THREE.MeshStandardMaterial({ name: map.name, map, roughness, emissiveMap: map,
    emissive: new THREE.Color(bounce, bounce, bounce) });
}

// Keep the hundreds of differently sized mullions, fittings and lamps in
// three draws. Irregular profiles and the sign faces are batched by finish.
export class Station {
  readonly root = new THREE.Group();
  readonly b = new DressingBatch();
  readonly stop;
  readonly metro;
  readonly air;
  readonly deck;
  readonly tiles;
  private readonly atlas;
  private readonly shade = contactShade();
  private readonly sculpted = new THREE.MeshStandardMaterial({ name: 'Profili', vertexColors: true, roughness: .5 });
  private readonly boxes: Instance[] = [];
  private readonly pipes: Instance[] = [];
  private readonly lamps: Instance[] = [];

  constructor(readonly id: StationId, readonly high: boolean) {
    this.stop = stops[id];
    this.metro = this.stop.track === 'B';
    this.air = id === 'fiumicino';
    this.deck = this.metro ? 1.05 : .8;
    this.root.name = `${this.metro ? 'Metro B' : 'Ferrovie'} / ${this.stop.name}`;
    this.atlas = new THREE.MeshBasicMaterial({ name: 'Indicazioni', map: stationPrint(id, high), toneMapped: false });
    this.tiles = finish(cladding(id, high), .56, .15);
  }

  box(color: number, at: Vec3, size: Vec3, yaw = 0) {
    this.boxes.push([color, new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(...size)).setPosition(...at)]);
  }

  lamp(color: number, at: Vec3, size: Vec3) {
    this.lamps.push([color, new THREE.Matrix4().makeScale(...size).setPosition(...at)]);
  }

  beam(color: number, a: Vec3, b: Vec3, width: number, depth = width, round = false) {
    const center = new THREE.Vector3(...a), axis = new THREE.Vector3(...b).sub(center);
    center.addScaledVector(axis, .5);
    const size = new THREE.Vector3(width, axis.length(), depth);
    const q = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
    (round ? this.pipes : this.boxes).push([color, new THREE.Matrix4().compose(center, q, size)]);
  }

  pipe(color: number, a: Vec3, b: Vec3, radius: number) {
    this.beam(color, a, b, 2 * radius, 2 * radius, true);
  }

  piece(color: number, g: THREE.BufferGeometry, at: Vec3) {
    tint(g, color);
    this.b.add(this.sculpted, g, at);
  }

  shadow(x: number, z: number, w: number, d: number, y = this.deck) {
    this.b.add(this.shade, new THREE.PlaneGeometry(w, d).rotateX(-half), [x, y + .005, z]);
  }

  print(key: Print, at: Vec3, size: Vec2, yaw = -half) {
    const g = key === 'roundel' ? new THREE.CircleGeometry(size[0] / 2, this.high ? 40 : 20) : new THREE.PlaneGeometry(...size);
    this.b.add(this.atlas, inset(g, ...artwork[key], sheetSize).rotateY(yaw), at);
  }

  sign(key: Print, [x, y, z]: Vec3, [w, h]: Vec2, yaw = -half, twoSided = false) {
    this.box(dark, [x, y, z], [w + .075, h + .075, .12], yaw);
    const dx = Math.sin(yaw) * .063, dz = Math.cos(yaw) * .063;
    this.print(key, [x + dx, y, z + dz], [w, h], yaw);
    if (twoSided) this.print(key, [x - dx, y, z - dz], [w, h], yaw + Math.PI);
  }

  build() {
    const metal = new THREE.MeshStandardMaterial({ name: 'Smalto', metalness: .12, roughness: .53 });
    const light = new THREE.MeshBasicMaterial({ name: 'Luce', toneMapped: false });
    const instances = (g: THREE.BufferGeometry, m: THREE.Material, list: Instance[]) => {
      const mesh = new THREE.InstancedMesh(g, m, list.length), color = new THREE.Color();
      mesh.name = `${this.stop.name} / ${m.name}`;
      list.forEach(([hex, matrix], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setHex(hex));
      });
      this.root.add(mesh);
    };
    instances(new THREE.BoxGeometry(), metal, this.boxes);
    instances(new THREE.CylinderGeometry(.5, .5, 1, this.high ? 12 : 7), metal, this.pipes);
    instances(new THREE.BoxGeometry(), light, this.lamps);
    this.b.finish(this.root, this.stop.name);
    if (this.high) for (const z of [-8, 0]) {
      const glow = new THREE.PointLight(z ? 0xd2efff : 0xffecd1, this.metro ? 11 : 17, 9);
      glow.position.set(5.65, this.metro ? 4.3 : 5.05, z);
      this.root.add(glow);
    }
    return this.root;
  }
}
