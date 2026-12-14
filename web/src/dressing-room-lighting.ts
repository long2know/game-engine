import * as THREE from 'three';
import { DressingBatch } from './dressing-geometry';
import type { ShopFinishes } from './dressing-machine';
import type { Vec3 } from './scene';

function spill(world: THREE.Scene, name: string, lens: Vec3, aim: Vec3, intensity: number,
  reach: number, angle: number, penumbra: number) {
  const light = new THREE.SpotLight(0xffc48f, intensity, reach, angle, penumbra, 2);
  light.name = `W1 / ${name} spill`;
  light.position.set(lens[0], lens[1] - .027, lens[2]);
  light.target.position.set(...aim);
  // The downlights have no shadow casters and end before the basin or stair proof receiver.
  world.add(light, light.target);
}

export function dressWayfinding(world: THREE.Scene, { iron, steel }: ShopFinishes) {
  const glass = new THREE.MeshStandardMaterial({ name: 'Amber bulkhead lenses', color: 0xb38c67,
    emissive: 0xffc48f, emissiveIntensity: .65, roughness: .48 });
  const fixtures = new DressingBatch();
  const hood = ([x, y, z]: Vec3) => {
    fixtures.box(iron, [x, y + .074, z], [.391, .113, .242], .026);
    fixtures.box(glass, [x, y, z], [.308, .041, .174], .016);
    for (const dx of [-.105, 0, .105]) {
      fixtures.box(steel, [x + dx, y - .017, z], [.015, .020, .210], .004);
    }
  };

  const landing: Vec3 = [-4.25, 2.96, -3.70];
  hood(landing);
  fixtures.box(steel, [landing[0], 3.079, landing[2]], [.452, .051, .279], .009);
  spill(world, 'landing emergency', landing, [-4.25, 1.24, -3.66], 2.10, 3.35, .92, .51);

  const wallHood = (lens: Vec3) => {
    const [x, y, z] = lens;
    hood(lens);
    fixtures.box(iron, [x, y + .079, 5.383], [.254, .205, .054], .017);
    fixtures.box(steel, [x, y + .084, (z + 5.383) / 2], [.144, .077, 5.383 - z], .013);
  };
  const washdown: Vec3 = [-2.235, 2.355, 4.966];
  const isolator: Vec3 = [3.82, 2.225, 4.965];
  wallHood(washdown);
  wallHood(isolator);
  spill(world, 'washdown task', washdown, [-2.40, 1.31, 5.38], 1.65, 2.65, .61, .55);
  spill(world, 'isolator task', isolator, [3.21, 1.46, 5.269], 1.85, 2.40, .58, .55);
  fixtures.finish(world, 'W1 / shielded service lighting');
}
