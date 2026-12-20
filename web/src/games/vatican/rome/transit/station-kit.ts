import * as THREE from 'three';
import { DressingBatch } from '../../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../../scene';
import { half, inset } from '../../basilica-masonry';
import { movingReceiver } from '../../daylight';
import { wash } from '../../museums-paint';
import { contactShade, tint } from '../furnishings-mesh';
import { artwork, grain, paint, sheetSize, stationPrint, stops, type Print, type StationId } from './station-paint';
import { finishes, patterns, type Pattern } from './station-patterns';
import { cladding } from './station-surfaces';

export const edge = 1.56, wall = 8.4, start = -28, end = 68, length = end - start, mid = (start + end) / 2;
export const steel = 0x93a2a6, dark = 0x293238, ivory = 0xe6e2d7;
const up = new THREE.Vector3(0, 1, 0);
type Instance = [color: number, matrix: THREE.Matrix4];

// Work in metres on each scaled face. A millimetre roll on a rail must not
// become a metre-wide highlight when the same box spans an entire platform.
function fittings(high: boolean) {
  const m = new THREE.MeshStandardMaterial({ name: 'Smalto', metalness: .17, roughness: .43 });
  m.map = paint('Smalto / satinatura', high, 256, 256, c => {
    c.fillStyle = '#fcfcfa';
    c.fillRect(0, 0, 256, 256);
    grain(c, 256, 256, 22);
    grain(c, 256, 256, 26, 9, 1);
  });
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  m.onBeforeCompile = shader => {
    const varyings = 'varying vec4 vPanel; varying vec4 vCoating;\n';
    shader.vertexShader = 'attribute vec3 coating;\n' + varyings + shader.vertexShader
      .replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        vec3 span = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vPanel = vec4(uv, abs(normal.x) > .5 ? span.zy : abs(normal.y) > .5 ? span.xz : span.xy);
        vMapUv = vPanel.xy * vPanel.zw * 1.7;
        bool post = abs(instanceMatrix[1].y) > 1. && min(span.x, span.z) > .18 && abs(normal.y) < .5;
        vCoating = vec4(coating, post ? uv.y * span.y : 1.);
      `);
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <normal_fragment_begin>', /* glsl */`
        #include <normal_fragment_begin>
        vec2 cut = min(vPanel.xy, 1. - vPanel.xy) * vPanel.zw;
        float bevel = vCoating.z < 0. ? cut.y : min(cut.x, cut.y);
        vec2 slope = vec2(dFdx(bevel), dFdy(bevel));
        float pixel = max(.0001, length(slope)), radius = abs(vCoating.z);
        float resolved = smoothstep(.0, 3.6 * pixel, min(vPanel.z, vPanel.w));
        float roll = (1. - smoothstep(0., radius + pixel * .55, bevel)) * min(1., radius / pixel) * resolved;
        vec3 fillet = normalize(dFdx(-vViewPosition)) * slope.x + normalize(dFdy(-vViewPosition)) * slope.y;
        normal = normalize(normal - .82 * roll * fillet / pixel);
        float kick = 1. - smoothstep(.0, .41, vCoating.w);
        diffuseColor.rgb *= 1. - .24 * kick;
        roughnessFactor = vCoating.x - .08 * roll + .09 * kick + .29 * (1. - resolved);
        metalnessFactor = vCoating.y;
      `);
  };
  return m;
}

function diffusers(high: boolean) {
  const map = paint('Luce / diffusore', high, 128, 128, c => {
    wash(c, 0, 0, 128, 128, ['#b4b6b7', '#f8fcff', '#ffffff', '#fbf8ea', '#d6d4ca']);
    for (let x = 0; x < 128; x += 4) {
      c.fillStyle = '#9a9eac46';
      c.fillRect(x, 0, 1.2, 128);
    }
    c.strokeStyle = '#35383b8a';
    c.lineWidth = 3;
    c.strokeRect(0, 0, 128, 128);
  });
  return new THREE.MeshBasicMaterial({ name: 'Luce', map, toneMapped: false });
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
  private readonly sculpted;
  private readonly size;
  private readonly boxes: Instance[] = [];
  private readonly pipes: Instance[] = [];
  private readonly lamps: Instance[] = [];

  constructor(readonly id: StationId, readonly high: boolean) {
    this.stop = stops[id];
    this.metro = this.stop.track === 'B';
    this.air = id === 'fiumicino';
    this.deck = this.metro ? 1.05 : .8;
    this.root.name = `${this.metro ? 'Metro B' : 'Ferrovie'} / ${this.stop.name}`;
    const signs = stationPrint(id, high);
    this.atlas = new THREE.MeshStandardMaterial({ name: 'Indicazioni', map: signs, color: 0xd6d9db,
      emissiveMap: signs, emissive: this.metro ? 0xb3aea5 : 0xafb3b7, roughness: .32, metalness: .04 });
    this.atlas.userData.noShadow = true;
    this.tiles = cladding(id, high);
    const { map, size } = finishes(high, this.air);
    this.size = size;
    this.sculpted = new THREE.MeshStandardMaterial({ name: 'Profili', map, vertexColors: true,
      roughness: .38, metalness: .11, side: THREE.DoubleSide });
    // The pressed seat bends through almost 90 degrees in a few rows.
    // Use its smooth lighting normal for passing shadows, not a separate
    // face normal reconstructed from every triangle in the depth buffer.
    this.sculpted.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
        #include <opaque_fragment>
        bool diffuseSkin = false;
        ${movingReceiver}
      `);
    };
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

  piece(color: number, g: THREE.BufferGeometry, at: Vec3, pattern: Pattern = 'plain') {
    tint(g, color);
    this.b.add(this.sculpted, inset(g, ...patterns[pattern], this.size), at);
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
    if (w > 1 && (this.high || Math.abs(z) < 16)) {
      this.box(steel, [x, y - h / 2 - .039, z], [w + .062, .012, .126], yaw);
      if (this.metro && x > wall - .2 && x < wall)
        this.b.plane(this.shade, [wall - .005, y - .083, z], [w * 1.48, h * 1.97], yaw);
    }
    const dx = Math.sin(yaw) * .063, dz = Math.cos(yaw) * .063;
    this.print(key, [x + dx, y, z + dz], [w, h], yaw);
    if (twoSided) this.print(key, [x - dx, y, z - dz], [w, h], yaw + Math.PI);
  }

  build() {
    const metal = fittings(this.high);
    const instances = (g: THREE.BufferGeometry, m: THREE.Material, list: Instance[]) => {
      const mesh = new THREE.InstancedMesh(g, m, list.length), color = new THREE.Color();
      const coating = m === metal ? new THREE.InstancedBufferAttribute(new Float32Array(3 * list.length), 3) : null;
      if (coating) g.setAttribute('coating', coating);
      mesh.name = `${this.stop.name} / ${m.name}`;
      list.forEach(([hex, matrix], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color.setHex(hex));
        if (coating) {
          const bare = hex === steel, coated = hex === dark || hex === this.stop.accent;
          coating.setXYZ(i, bare ? .31 : coated ? .42 : .59, bare ? .54 : coated ? .14 : .035,
            list === this.pipes ? -.004 : bare ? .005 : .008);
        }
      });
      this.root.add(mesh);
    };
    instances(new THREE.BoxGeometry(), metal, this.boxes);
    instances(new THREE.CylinderGeometry(.5, .5, 1, this.high ? 16 : 10), metal, this.pipes);
    instances(new THREE.BoxGeometry(), diffusers(this.high), this.lamps);
    this.b.finish(this.root, this.stop.name);
    if (this.high) for (const z of [-8, 0]) {
      const glow = new THREE.PointLight(this.air ? 0xe0f4ff : 0xffecd1, this.metro ? 11 : 14, 9);
      glow.position.set(this.metro ? 5.91 : 5.79, this.metro ? 4.3 : 5.05, z);
      this.root.add(glow);
    }
    return this.root;
  }
}
