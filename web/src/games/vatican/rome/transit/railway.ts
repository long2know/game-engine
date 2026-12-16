import * as THREE from 'three';
import { seed } from '../../museums-paint';
import { sides } from '../../piazza-stone';
import type { CommonSurfaces } from '../../surfaces';
import { platforms } from './layout';

// Rails, tunnel fittings and scenery use the same repeatable 96 m units.
// Only a window around the train is resident, not a second 32 km city.
const span = 96;
class Instances {
  private readonly matrices: THREE.Matrix4[] = [];
  private readonly colours: number[] = [];
  add(color: number, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0) {
    this.matrices.push(new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z));
    this.colours.push(color);
  }
  draw(root: THREE.Group, material: THREE.Material, shape: THREE.BufferGeometry = new THREE.BoxGeometry()) {
    const mesh = new THREE.InstancedMesh(shape, material, this.matrices.length);
    const color = new THREE.Color();
    this.matrices.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(this.colours[i]));
    });
    root.add(mesh);
  }
}

function track(high: boolean) {
  const root = new THREE.Group(), metal = new Instances(), stone = new Instances(), random = seed(39);
  const length = span * (high ? 7 : 5);
  stone.add(0x534e47, 0, -.353, 0, 3.07, .19, length);
  for (const side of sides) {
    metal.add(0x714e39, side * .73, -.109, 0, .052, .146, length);
    metal.add(0xb7b3ad, side * .73, -.019, 0, .081, .038, length);
    metal.add(0x6f5851, side * .73, -.167, 0, .16, .033, length);
  }
  for (let i = 0; i < length / .6; i++) {
    const z = i * .6 - length / 2;
    stone.add(random() < .5 ? 0x625850 : 0x6a6258, 0, -.222, z, 2.52, .096, .233);
    if (high) for (const side of sides) metal.add(0x604331, side * .845, -.163, z, .1, .083, .103);
  }
  metal.draw(root, new THREE.MeshStandardMaterial({ roughness: .38, metalness: .46 }));
  stone.draw(root, new THREE.MeshStandardMaterial({ roughness: .91 }));
  return root;
}

function tunnel() {
  const root = new THREE.Group(), lining = new Instances(), lights = new Instances();
  const stops = [4640, platforms['termini-metro'][2], platforms.cavour[2], platforms.colosseo[2], 6668];
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1], to = stops[i];
    const a = from + 68, b = to - 28, d = b - a, z = (a + b) / 2;
    for (const side of sides) {
      lining.add(0x57504c, side * 2.33, 2.32, z, .36, 5.77, d);
      for (let j = 0; j < 5; j++)
        lining.add(j === 2 ? 0x825332 : 0x25282a, side * 1.986, 1.04 + .141 * j, z, .082, .068, d);
      for (let t = a; t < b; t += 3.2) {
        lining.add(0x323438, side * 2.083, 2.36, t, .19, 5.63, .21);
        if (Math.round((t - a) / 3.2) % 5 === 3) {
          lining.add(0x656666, side * 1.99, 2.96, t, .145, .34, 1.8);
          lights.add(0xbba884, side * 1.91, 2.75, t, .045, .13, 2.26);
          lights.add(0x5a4836, side * 1.92, 1.85, t, .069, .12, .63);
        }
      }
    }
    lining.add(0x272423, 0, 5.27, z, 4.84, .22, d);
    lining.add(0x403832, 0, -.55, z, 4.84, .28, d);
    if (i === 1 || i === stops.length - 1)
      lining.add(0x101115, 0, 2.32, i === 1 ? a : b, 4.84, 5.77, .36);
  }
  lining.draw(root, new THREE.MeshStandardMaterial({ roughness: .86 }));
  lights.draw(root, new THREE.MeshBasicMaterial());
  root.position.set(platforms.colosseo[0], platforms.colosseo[1], 0);
  return root;
}

function countryside(art: CommonSurfaces, foliage: THREE.Texture, grass: THREE.Texture, high: boolean) {
  const root = new THREE.Group();
  root.position.x = platforms.termini[0];
  const count = high ? 9 : 7, length = count * span;
  const landscape = new THREE.Group(), earth = new Instances(), poles = new Instances();
  root.add(landscape);
  earth.add(0x7c7366, 0, -.97, 0, 9.4, 1.16, length);
  for (const side of sides) {
    poles.add(0x544945, side * .39, 5.26, 0, .018, .022, span);
    for (const z of [-24, 24]) {
      poles.add(0x585a54, side * 3.53, 3.11, z, .22, 7.3, .21);
      poles.add(0x696862, side * 1.746, 6.34, z, 3.7, .123, .145);
      poles.add(0x434038, side * .39, 5.87, z, .05, 1.23, .05);
      poles.add(0xaaa49a, side * 3.53, -.01, z, .58, .86, .59);
      for (let j = 0; j < 8; j++)
        poles.add(0x49423a, side * 5.35, -.18, z - 21 + j * 6, .098, 2.43, .121);
    }
    for (const y of [.2, .76]) poles.add(0x434239, side * 5.36, y, 0, .073, .051, span);
  }
  const plain = new THREE.MeshStandardMaterial({ roughness: .85 });
  earth.draw(landscape, plain);
  const wire = new THREE.MeshStandardMaterial({ roughness: .54, metalness: .28 });
  const foliageMaterial = new THREE.MeshStandardMaterial({ map: foliage, alphaTest: .41, side: THREE.DoubleSide,
    emissiveMap: foliage, emissive: 0x494a34 });
  const houses = new THREE.MeshStandardMaterial({ map: art.street, roughness: .9 });
  const pasture = new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 1 });
  const tiles = Array.from({ length: count }, (_, index) => {
    const tile = new THREE.Group(), verge = new THREE.Group(), town = new THREE.Group();
    const trees = new Instances(), leaves = new Instances(), blocks = new Instances(), roofs = new Instances();
    const random = seed(150 + index);
    const meadows = new THREE.PlaneGeometry(920, span, high ? 154 : 94, 16).rotateX(-Math.PI / 2);
    const { position, uv } = meadows.attributes;
    const colours = new Float32Array(position.count * 3);
    // The height and colour meet at tile seams, including the wrap of the ring.
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i) + index * span, r = Math.abs(x);
      const a = 2 * Math.PI * z / length;
      const hedge = Math.sin(.053 * x + 5 * a) * .16 + Math.cos(.25 * x + 14 * a) * .09;
      const hills = Math.max(0, 13 + 6.8 * Math.sin(4 * a + .029 * x) + 8.3 * Math.sin(.044 * x - 2 * a));
      const h = -1.22 + hedge + hills * THREE.MathUtils.smoothstep(r, 116, 307);
      position.setY(i, h);
      uv.setXY(i, x * .055, z / 16);
      const strip = Math.sin(x * .81 + .12 * Math.cos(a * 6)) * .061;
      const tint = .88 + strip - .22 * Math.cos(7 * a + x * .056) + hedge;
      colours.set([tint * .83, tint * .85, tint * .87], i * 3);
    }
    meadows.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    meadows.computeVertexNormals();
    tile.add(new THREE.Mesh(meadows, pasture));
    for (const side of sides) {
      for (let i = 0; i < 4; i++) {
        const offset = 24 * i - 36;
        const w = 15 + random() * 8, h = 11 + 9 * random(), x = side * (40 + 29 * random());
        blocks.add(i % 3 ? 0xd6ccc0 : 0xbda997, x, h / 2 - 2, offset, 19, h, w);
        roofs.add(0xa87658, x, h - 2, offset, 19.7, .57, w + .76);
        roofs.add(0xb19684, x + side * 3, h - .95, offset - 5, 1.2, 2.5, 1.68);
        roofs.add(0xa89680, x, -.26, offset, 19.35, 2.2, w + .19);
        for (const y of [.32, .65]) roofs.add(0xc4ac89, x, h * y - 2, offset, 19.45, .2, w + .34);
      }
      for (let j = 0; j < (high ? 102 : 54); j++) {
        const shrub = j % 3 === 0, distance = shrub ? 8 + random() * 12 : 13 + 109 * random();
        const x = side * distance, z = (random() - .5) * span;
        const h = shrub ? 1.59 + random() * 2.87 : 8 + 9 * random(), w = (.49 + .42 * random()) * h;
        const tint = [0xe2d391, 0xb6cd9c, 0xd9dfc2, 0x98b7a4][j % 4];
        trees.add(0x554134, x, h * .4 - 1.6, z, .027 * h, h * .89, .031 * h);
        for (let k = 0; k < 3; k++)
          leaves.add(tint, x, h * .78 - 1.35, z, w * 1.32, .71 * w, 1, k * Math.PI / 3 + x);
      }
    }
    const block = new THREE.BoxGeometry(), coords = block.attributes.uv;
    for (let i = 0; i < coords.count; i++) coords.setXY(i, (index % 3 + .018 + .963 * coords.getX(i)) / 3,
      .46 + .53 * coords.getY(i));
    blocks.draw(town, houses, block);
    roofs.draw(town, plain);
    trees.draw(verge, plain, new THREE.CylinderGeometry(.28, .5, 1, 7));
    leaves.draw(verge, foliageMaterial, new THREE.PlaneGeometry());
    poles.draw(verge, wire);
    verge.add(town);
    tile.add(verge);
    root.add(tile);
    return { tile, town, verge };
  });
  let last = Infinity;
  function update(z: number) {
    const center = Math.round(z / span);
    if (center === last) return;
    last = center;
    landscape.position.z = center * span;
    for (let i = 0; i < count; i++) {
      const key = center - Math.floor(count / 2) + i;
      const { tile, town, verge } = tiles[key % count];
      tile.position.z = key * span;
      const km = (platforms.termini[2] - tile.position.z) / 1000;
      verge.visible = [platforms.termini, platforms.fiumicino].every(([, , z]) =>
        tile.position.z + span / 2 < z - 48 || tile.position.z - span / 2 > z + 92);
      town.visible = km < 9 || (km < 30 && Math.cos(key * .44) > .87);
    }
  }
  return { root, update };
}

export function railway(art: CommonSurfaces, foliage: THREE.Texture, grass: THREE.Texture, high: boolean) {
  const root = new THREE.Group(), rails = track(high), subway = tunnel(), open = countryside(art, foliage, grass, high);
  root.name = 'Ferrovia / raccordo';
  root.userData.cameraIgnore = true;
  root.add(rails, subway, open.root);
  return {
    root,
    update(metro: boolean, z: number) {
      const [x, y] = metro ? platforms.colosseo : platforms.termini;
      rails.position.set(x, y, Math.round(z / span) * span);
      subway.visible = metro;
      open.root.visible = !metro;
      if (!metro) open.update(z);
    },
  };
}
