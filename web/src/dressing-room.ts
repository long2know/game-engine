import * as THREE from 'three';
import { DressingBatch, legend } from './dressing-geometry';
import type { ShopFinishes } from './dressing-machine';
import type { RenderContext, Vec3 } from './scene';

const xAxis: Vec3 = [1, 0, 0];
const yAxis: Vec3 = [0, 1, 0];
const zAxis: Vec3 = [0, 0, 1];

export function dressArchitecture(ctx: RenderContext, trim: THREE.Material, tile: THREE.Material,
  { steel, iron, brass, gasket }: ShopFinishes) {
  const hall = new DressingBatch();
  for (const z of [-5.37, 2.03]) {
    hall.box(trim, [0, 6.28, z], [11.77, .31, .48], .025, 0, [8, .4]);
    hall.box(iron, [0, 6.092, z - .11], [11.67, .064, .05], .010, 0, [8, .2]);
    for (const x of [-5.59, 5.61]) {
      hall.box(trim, [x, 6.022, z], [.83, .20, .79], .027);
      hall.box(iron, [x, .125, z], [.76, .23, .72], .023);
    }
  }
  for (const x of [.095, 3.005]) {
    hall.box(iron, [x, 2.985, -7.798], [.09, 3.10, .088], .012);
    for (const y of [1.50, 2.58, 3.69, 4.47]) hall.cylinder(steel, [x, y, -7.75], .020, .014, zAxis, 6);
  }
  hall.box(trim, [1.55, 1.409, -7.744], [2.91, .095, .33], .018, 0, [2.4, .45]);
  hall.box(iron, [1.55, 4.56, -7.799], [2.94, .102, .093], .012, 0, [2.4, .2]);
  hall.box(steel, [1.55, 4.527, -7.742], [2.89, .027, .046], .006);

  hall.box(tile, [5.883, .453, -1.50], [.033, .676, 6.18], .008, 0, [4.25, .6]);
  hall.box(steel, [5.861, .797, -1.50], [.029, .028, 6.16], .005, 0, [4.25, .25]);
  hall.box(tile, [5.886, .456, -6.55], [.034, .67, 1.73], .007, 0, [1.22, .58]);
  hall.box(tile, [5.886, .456, 3.71], [.034, .67, 2.55], .007, 0, [1.8, .58]);
  hall.box(trim, [5.877, .063, -1.23], [.047, .129, 13.26], .010, 0, [9.5, .15]);
  for (const [x, z] of [[-5.878, 3.89], [-5.878, -6.78], [5.873, 3.88], [5.873, -6.78]]) {
    hall.box(trim, [x, .060, z], [.067, .12, 2.05], .014);
  }

  // Nosing lies on the original treads; the proof receiver and its sightline stay bare.
  for (const tread of ctx.scene.objects.filter(object => object.step)) {
    const [x, y, z] = tread.at;
    const [w, h, d] = tread.size;
    hall.box(steel, [x, y + h / 2 + .003, z + d / 2 - .027], [w - .035, .012, .043], .004);
    hall.box(gasket, [x, y + h / 2 + .010, z + d / 2 - .034], [w - .095, .004, .022], .001);
  }
  hall.pipe(steel, [[-5.77, 1.04, -.48], [-5.77, 2.24, -3.08], [-5.77, 2.24, -4.48]], .029, .12, 12);
  for (const [y, z] of [[1.19, -.81], [1.60, -1.69], [2.17, -2.92], [2.24, -4.27]]) {
    hall.cylinder(iron, [-5.876, y - .11, z], .061, .041, xAxis, 18);
    hall.pipe(iron, [[-5.87, y - .11, z], [-5.77, y - .11, z], [-5.77, y, z]], .017, .032, 10);
  }
  hall.box(trim, [-3.685, 3.255, -2.597], [4.97, .125, .055], .022, 0, [3.2, .5]);
  for (const x of [-5.54, -3.36, -1.45]) {
    hall.box(iron, [x, 3.102, -3.81], [.082, .049, 2.21], .009);
  }

  const drainX = 4.385, drainZ = -.83;
  hall.box(iron, [drainX, .006, drainZ], [.215, .012, 2.49], .012, 0, [.3, 1.7]);
  hall.box(gasket, [drainX, .014, drainZ], [.184, .007, 2.444], .003);
  for (let i = 0; i < 38; i++) {
    hall.box(steel, [drainX, .020, drainZ - 1.158 + i * .0625], [.166, .009, .031], .003);
  }
  for (const z of [drainZ - 1.202, drainZ + 1.202]) {
    hall.box(steel, [drainX, .020, z], [.192, .013, .041], .004);
  }
  hall.finish(ctx.world, 'W1 / structure, stair nosings and drainage');

  const access = new DressingBatch();
  for (const x of [-1.242, 1.242]) {
    for (const z of [5.333, 5.700]) {
      access.box(steel, [x, 1.17, z], [.208, 2.31, .039], .013, 0, [.20, 1.65]);
      for (const y of [.14, .75, 1.67, 2.235]) {
        access.cylinder(iron, [x, y, z + (z > 5.5 ? .021 : -.021)], .023, .017, zAxis, 6);
      }
    }
    access.box(iron, [x, .105, 5.48], [.244, .205, .357], .016);
  }
  for (const z of [5.312, 5.708]) {
    access.box(steel, [0, 2.358, z], [2.685, .168, .045], .012, 0, [1.9, .18]);
  }
  access.box(iron, [0, .003, 5.52], [2.22, .012, .33], .003, 0, [1.7, .45]);
  for (const z of [5.396, 5.626]) access.box(steel, [0, .011, z], [2.19, .008, .015], .002);
  access.box(iron, [0, 2.408, 5.742], [.71, .195, .027], .011);
  access.plane(legend('Passage direction plate', ['PUMP HALL'], 'dark'), [0, 2.409, 5.758], [.65, .135]);

  access.box(iron, [3.18, 1.48, 5.343], [.86, 1.13, .121], .027);
  access.box(steel, [3.18, 1.48, 5.266], [.796, 1.049, .064], .018);
  access.box(iron, [3.18, 1.60, 5.230], [.48, .26, .015], .012);
  for (let i = 0; i < 5; i++) access.box(steel, [3.18, 1.51 + .045 * i, 5.216], [.41, .020, .019], .006);
  access.plane(legend('Isolator plate', ['09 / FEED', 'ISOLATED'], 'cream'), [3.18, 1.244, 5.230], [.308, .114], Math.PI);
  access.cylinder(brass, [3.47, 1.59, 5.219], .033, .028, zAxis, 14);
  access.box(gasket, [3.47, 1.59, 5.201], [.008, .023, .009], .002);
  for (const x of [3.035, 3.327]) {
    access.pipe(steel, [[x, 2.02, 5.303], [x, 3.974, 5.303], [5.83, 3.974, 5.303]], .023, .19, 10);
    for (const y of [2.24, 2.94, 3.59]) access.cylinder(iron, [x, y, 5.303], .040, .039, yAxis, 16);
  }
  access.finish(ctx.world, 'W1 / threshold and isolated service feed');
}

export function dressService(ctx: RenderContext, inspection: THREE.Texture,
  { steel, iron, brass, gasket }: ShopFinishes) {
  const service = new DressingBatch();
  const x = ctx.scene.relay.at[0];
  const z = -.752;
  service.box(steel, [x, 1.45, z], [.382, .494, .041], .020);
  service.box(iron, [x, 1.444, z + .025], [.322, .429, .028], .014);
  service.cylinder(gasket, [x, 1.33, z + .033], .071, .018, zAxis);
  for (const dx of [-.149, .149]) {
    for (const y of [1.266, 1.634]) service.cylinder(steel, [x + dx, y, z + .046], .015, .016, zAxis, 6);
  }
  service.plane(legend('Relay instructions plate', ['PUMP 01', 'RESTORE  /  R09'], 'cream'),
    [x, 1.545, z + .043], [.242, .103]);
  service.box(iron, [x, 1.420, z + .044], [.113, .026, .016], .006);
  for (const dx of [-.034, 0, .034]) {
    service.cylinder(dx === 0 ? brass : gasket, [x + dx, 1.420, z + .057], .008, .011, zAxis, 12);
  }
  for (const dx of [-.087, .069]) {
    service.pipe(steel, [[x + dx, 1.205, -.82], [x + dx, 1.095, -.82], [x + dx, 1.047, -.856],
      [x + dx, .085, -.856], [x + dx, .051, -.916]], .023, .039, 12);
    service.cylinder(brass, [x + dx, 1.177, -.819], .033, .048, yAxis, 12);
    for (const y of [.25, .75]) service.box(iron, [x + dx, y, -.857], [.074, .034, .054], .006);
  }
  service.box(iron, [x, .10, -.862], [.249, .164, .095], .017);
  service.box(steel, [x, 1.958, -.877], [.338, .234, .023], .011);
  service.box(new THREE.MeshStandardMaterial({ name: 'Inspection tag enamel', color: 0xb9ae8c, roughness: .68 }),
    [x, 1.958, -.863], [.308, .205, .012], .006);
  const ink = new THREE.MeshStandardMaterial({ name: 'Handwritten inspection', map: inspection, roughness: .88,
    alphaTest: .14, polygonOffset: true, polygonOffsetFactor: -1 });
  service.plane(ink, [x, 1.958, -.855], [.266, .184]);

  const glass = new THREE.MeshStandardMaterial({ name: 'Fluted bulkhead glass', color: 0xdec594,
    emissive: 0xddb477, emissiveIntensity: .65, roughness: .40 });
  service.box(iron, [x, 2.263, -.856], [.285, .195, .117], .035);
  service.box(glass, [x, 2.261, -.786], [.240, .139, .069], .037);
  for (const dx of [-.074, 0, .074]) service.box(iron, [x + dx, 2.261, -.746], [.015, .152, .019], .006);
  const workLight = new THREE.PointLight(0xffd5a6, 1.23, 1.32, 2);
  workLight.position.set(x, 2.222, -.608);
  workLight.name = 'W1 / shielded relay work light';
  ctx.world.add(workLight);
  service.finish(ctx.world, 'W1 / relay enclosure and inspection tag');

  const passage = new DressingBatch();
  const source: Vec3 = [0, 2.383, 7.79];
  passage.box(iron, [0, 2.406, 7.79], [.32, .106, .53], .036);
  passage.box(glass, source, [.24, .12, .43], .044);
  for (const dz of [-.123, 0, .123]) passage.box(iron, [0, 2.318, 7.79 + dz], [.286, .018, .020], .006);
  passage.pipe(steel, [[0, 2.392, 8.00], [0, 2.392, 8.67], [1.19, 2.392, 8.67]], .022, .15, 10);
  const vestibule = new THREE.PointLight(0xc8d7dc, 2.35, 2.17, 2);
  vestibule.position.set(0, 2.286, 7.79);
  vestibule.name = 'W1 / passage bulkhead light';
  ctx.world.add(vestibule);
  passage.finish(ctx.world, 'W1 / passage bulkhead');
}
