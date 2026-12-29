import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';
import { Fixtures, Panels, type Point } from '../football/stadium-geometry';
import { fence } from './diamond';

export function waterfront(scene: THREE.Scene, iron: Fixtures, clock: { value: number }) {
  const teal = 0x1c555c, steel = 0x6d848e, cream = 0xf9edcf, gold = 0xffc219;
  const random = randomStream(631), flags = new Panels(), lit = new Panels();
  const water = canvas(1024, 1024);
  water.fillStyle = '#447986';
  water.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 6000; i++) {
    water.fillStyle = i % 3 ? '#123d591c' : '#fff5c542';
    water.fillRect(random() * 1024, random() * 1024, 1, 1 + 21 * random());
  }
  const surface = print(water);
  surface.wrapS = surface.wrapT = THREE.RepeatWrapping;
  surface.repeat.set(7, 7);
  const bay = new THREE.Mesh(new THREE.PlaneGeometry(780, 780).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: surface, toneMapped: false }));
  bay.position.y = -.06;
  scene.add(bay);
  iron.box(0x7d7261, [205, -1, 0], 102, 2, 402);
  iron.box(0x837365, [122, -.45, 27], 32, 1, 18);
  for (let i = 0; i < 24; i++) {
    const z = i * 16 - 184, h = random() * 4 + 4;
    iron.box(i % 2 ? 0xaa7857 : 0x817668, [174, h / 2, z], 18, h, 15);
    iron.box(0x566167, [174, h, z], 19, .65, 16);
    iron.box(0x716250, [148, -.42, z], 14, 1.2, 4.2);
  }
  function pennant(x: number, y: number, z: number, length: number) {
    iron.rod(steel, [x, y - 6, z], [x, y + .21, z], .075);
    const at = (u: number, v: number): Point => [x + .3 * length * u, y - length * (v + .07 * u), z + u * length];
    for (let j = 0; j < 10; j++) {
      const a = j / 10, b = (j + 1) / 10;
      for (let i = 0; i < 3; i++) {
        const bottom = (i + 1) * .19, top = i * .19;
        flags.quad(at(a, bottom), at(b, bottom), at(b, top), at(a, top), [0x0b656b, 0xffbd36, 0x103c4c][i], .85, [a, 0, b, 1]);
      }
    }
  }
  for (const side of [-1, 1]) {
    const [x, z] = fence[side < 0 ? 0 : 20];
    iron.rod(gold, [x, 0, z], [x, 19.8, z], .136);
    iron.rod(gold, [x + .96, 3, z - side * .96], [x + .96, 19.8, z - side * .96], .064);
    for (let i = 4; i < 20; i++) iron.rod(gold, [x, i, z], [x + .96, i, z - side * .96], .045);
    for (let i = 0; i < 3; i++) {
      const x = 98 - 8 * i, z = side * (41 + 10 * i);
      pennant(x, 16 - i, z, 3);
    }
    for (const [x, z] of [[39, side * 77], [101, side * 54]]) {
      for (const d of [-1, 1]) {
        iron.rod(steel, [x, 0, z + 1.65 * d], [x, 33, z + .72 * d], .17);
        for (let i = 0; i < 8; i++) {
          const w = 1.65 - i * .116;
          iron.rod(steel, [x, i * 4, z + w * d], [x, i * 4 + 4, z - (w - .116) * d], .071);
        }
      }
      iron.box(0x314d52, [x, 33, z], .86, 4.1, 10);
      for (let i = 0; i < 11; i++) for (let j = 0; j < 4; j++) {
        const a = z - 4.72 + i * .88, y = 31.2 + j * .96;
        lit.quad([x - .47, y, a], [x - .47, y, a + .65], [x - .47, y + .75, a + .65],
          [x - .47, y + .75, a], 0xfff8dc, .74);
      }
    }
    const crane = (x: number, y: number, z: number): Point => [162 + x, y, side * (49 + z)];
    for (const i of [-1, 1]) {
      iron.rod(0xb95839, crane(0, 0, i * 6), crane(0, 30, i * 1.2), .94);
      iron.rod(0x585552, crane(0, 30, i), crane(0, 21, i * 23), .15);
      iron.rod(0xb95839, crane(0, 21, i * 24), crane(0, 21, 0), .94);
    }
    iron.box(0xffbb73, crane(0, 21, 0), 5, 6, 7);
    iron.rod(steel, crane(0, 21, 15), crane(0, 8, 15), .12);
    iron.box(0x443e35, crane(0, 8, 15), 3, 2, 4);
  }
  // The striped harbor light serves as the right-center landmark from home plate.
  const x = 127, z = 27;
  for (let i = 0; i < 7; i++) {
    iron.rod(i % 2 ? 0xc8492f : cream, [x, 4 * i, z], [x, 4 * i + 4.04, z], 3.6 - i * .23);
  }
  iron.rod(teal, [x, 28, z], [x, 29, z], 3.5);
  iron.box(0xffc451, [x, 31, z], 3.7, 4.1, 3.7);
  iron.oval(teal, [x, 33.3, z], 3.4, 2.2, 3.4);
  for (let i = 0; i < 16; i++) {
    const ledge = (j: number, y: number): Point =>
      [x + 3.45 * Math.sin(j * Math.PI / 8), y, z + 3.45 * Math.cos(j * Math.PI / 8)];
    iron.rod(teal, ledge(i, 29), ledge(i, 30.36), .076);
    iron.rod(teal, ledge(i, 30.36), ledge(i + 1, 30.36), .076);
  }
  pennant(x, 40, z, 4);
  for (let i = 0; i < 39; i++) {
    const z = i * 9.7 - 184, x = 185 + random() * 46, h = 9 + random() ** 2 * 49;
    const color = [0x788a96, 0x96988f, 0xad9081, 0x557488][i % 4];
    iron.box(color, [x, h * .5, z], 15, h, 12);
    iron.box(steel, [x, h, z], 8, 4, 7);
    for (let y = 4; y < h; y += 4) iron.box(0x374e62, [x - 7.5, y, z], .15, 1.8, 10.7);
  }
  lit.add(scene, null, 0, true);
  const cloth = flags.add(scene, null, 0, true);
  cloth.material.onBeforeCompile = shader => {
    shader.uniforms.time = clock;
    shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float ripple = sin(uv.x * 9. + position.z - time * 3.6);
      transformed.x += uv.x * ripple * .34;
      transformed.y += uv.x * ripple * .1;
    `);
  };
}
