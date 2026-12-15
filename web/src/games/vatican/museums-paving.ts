import * as THREE from 'three';
import type { DressingBatch } from '../../dressing-geometry';
import type { Studio } from './art';

// One quadrant of the marble bay, read from the central square to the
// window axis. The paired keys turn back on themselves at each corner.
const quadrant = [
  '...#.......#..',
  '...#.#######..',
  '...#.#.....#..',
  '####.#####.#..',
  '.........#.#..',
  '.###.###.#.#..',
  '.#.#.#.#.#.#..',
  '.#.#.###.#.#..',
  '.#.#######.#..',
  '.#.........#..',
  '.###########..',
  '..............',
  '######.#######',
  '.....#.#......',
  '.....#.#......',
  '.....#.#######',
  '.....#........',
  '.....#........',
];

export function pavement(s: Studio, b: DressingBatch, start: number, link = false) {
  const count = link ? 4 : 16, bay = link ? 6 : 7.5, span = link ? 8 : 6;
  const light = s.finish('marble', '#e7e2dc'), dark = s.finish('marble', '#625e60');
  const pitch = span / 27, step = bay / 34;
  const position = (x: number, z: number) => link ? [22 + z, 0, -24 - x] : [49 + x, 0, start - z];
  const stone: number[] = [], key: number[] = [];
  for (let i = 0; i < count; i++) for (let j = 0; j < 34; j++) {
    const row = quadrant[Math.abs(j - 17)];
    const z = (34 * i + j) * step;
    for (let x = -13; x <= 13;) {
      const color = row[Math.abs(x)];
      const left = (x - .5) * pitch;
      do x++; while (x <= 13 && row[Math.abs(x)] === color);
      const right = (x - .5) * pitch;
      const a = position(left, z), r = position(right, z), c = position(right, z + step), d = position(left, z + step);
      const points = color === '#' ? key : stone;
      if (link) points.push(...a, ...d, ...c, ...a, ...c, ...r);
      else points.push(...a, ...r, ...c, ...a, ...c, ...d);
    }
  }
  for (const [mat, vertices] of [[light, stone], [dark, key]] as const) {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2));
    shape.computeVertexNormals();
    b.add(mat, shape);
  }
}
