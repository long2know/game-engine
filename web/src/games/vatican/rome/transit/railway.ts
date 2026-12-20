import * as THREE from 'three';
import { seed } from '../../museums-paint';
import { sides } from '../../piazza-stone';
import { span } from './express-plan';
import { platforms } from './layout';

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

export function railway(high: boolean) {
  const root = new THREE.Group(), rails = track(high), subway = tunnel(), adjacent = rails.clone();
  root.name = 'Ferrovia / raccordo';
  root.userData.cameraIgnore = true;
  root.add(rails, subway, adjacent);
  return {
    root,
    update(metro: boolean, z: number) {
      const [x, y] = metro ? platforms.colosseo : platforms.termini;
      rails.position.set(x, y, Math.round(z / span) * span);
      subway.visible = metro;
      adjacent.visible = !metro;
      adjacent.position.set(x - 4.6, y, rails.position.z);
    },
  };
}
