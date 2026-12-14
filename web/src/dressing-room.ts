import * as THREE from 'three';
import { DressingBatch, legend } from './dressing-geometry';
import { dressWayfinding } from './dressing-room-lighting';
import { frameNorthLight, frameRoof } from './dressing-room-structure';
import { pressureDial, type ShopFinishes } from './dressing-machine';
import type { RenderContext, Vec3 } from './scene';

const xAxis: Vec3 = [1, 0, 0];
const yAxis: Vec3 = [0, 1, 0];
const zAxis: Vec3 = [0, 0, 1];

export function dressArchitecture(ctx: RenderContext, trim: THREE.Material, tile: THREE.Material,
  finishes: ShopFinishes) {
  const { steel, iron, brass, gasket } = finishes;
  const hall = new DressingBatch();
  frameRoof(hall, trim, finishes);
  frameNorthLight(hall, trim, finishes);
  for (const z of [-5.37, 2.03]) {
    for (const x of [-5.59, 5.61]) {
      hall.box(iron, [x, .125, z], [.76, .23, .72], .023);
      hall.box(trim, [x, .247, z], [.779, .035, .730], .007);
    }
  }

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
    const top = y + h / 2, lip = z + d / 2;
    hall.box(steel, [x, top - .003, lip - .017], [w - .035, .026, .047], .005);
    hall.box(gasket, [x, top + .011, lip - .028], [w - .095, .004, .021], .001);
    for (const dx of [-.61, .61]) hall.cylinder(brass, [x + dx, top + .011, lip - .006], .010, .006, yAxis, 10);
  }
  hall.pipe(steel, [[-5.77, 1.04, -.48], [-5.77, 2.24, -3.08], [-5.77, 2.24, -4.48]], .029, .12, 12);
  for (const [y, z] of [[1.19, -.81], [1.60, -1.69], [2.17, -2.92], [2.24, -4.27]]) {
    hall.cylinder(iron, [-5.876, y - .11, z], .061, .041, xAxis, 18);
    for (const dz of [-.038, .038]) {
      hall.cylinder(steel, [-5.853, y - .11, z + dz], .010, .011, xAxis, 6);
    }
    hall.pipe(iron, [[-5.87, y - .11, z], [-5.77, y - .11, z], [-5.77, y, z]], .017, .032, 10);
  }
  hall.box(iron, [-4.25, 1.93, -4.607], [.54, .215, .021], .009);
  const landingPlate = legend('Landing identification', ['LOWER GALLERY', 'SERVICE LANDING'], 'cream');
  landingPlate.emissive.set(0);
  hall.plane(landingPlate, [-4.25, 1.93, -4.595], [.49, .170]);
  for (const dx of [-.256, .256]) hall.cylinder(steel, [-4.25 + dx, 1.93, -4.595], .009, .011, zAxis, 6);

  hall.box(trim, [-3.685, 3.335, -2.599], [4.97, .089, .070], .011, 0, [3.2, .25]);
  hall.box(iron, [-3.685, 3.196, -2.613], [4.97, .171, .038], 0, 0, [3.2, .22]);
  hall.box(steel, [-3.685, 3.126, -2.599], [4.97, .039, .061], .007, 0, [3.2, .15]);
  for (const x of [-5.54, -3.36, -1.45]) {
    hall.box(iron, [x, 3.101, -3.81], [.083, .05, 2.21], 0, 0, [.11, 1.65]);
    hall.box(steel, [x, 3.078, -3.81], [.148, .025, 2.21], 0, 0, [.16, 1.65]);
    hall.box(steel, [x, 3.206, -2.581], [.126, .143, .024], .005);
    for (const y of [3.165, 3.237]) hall.cylinder(iron, [x, y, -2.563], .020, .014, zAxis, 6);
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
  hall.finish(ctx.world, 'W1 / structure, north light and drainage');

  const access = new DressingBatch();
  for (const x of [-1.445, 1.445]) {
    access.box(trim, [x, 1.256, 5.394], [.197, 2.49, .089], .013, 0, [.19, 1.8]);
    access.box(gasket, [x * .938, 1.164, 5.356], [.028, 2.308, .041], 0);
  }
  access.box(trim, [0, 2.555, 5.388], [3.145, .183, .122], .016, 0, [2.19, .23]);
  access.box(iron, [0, 2.468, 5.337], [2.788, .049, .061], .005, 0, [2.01, .17]);
  for (const [left, right] of [[-5.878, -3.782], [-3.766, -1.546], [1.546, 4.31], [4.323, 5.866]]) {
    const x = (left + right) / 2, span = right - left;
    access.box(trim, [x, .080, 5.382], [span, .155, .077], .009, 0, [span * .7, .14]);
    access.box(gasket, [x, .012, 5.344], [span - .013, .023, .017], 0);
  }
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
    for (const y of [2.24, 2.94, 3.59]) {
      access.box(iron, [x, y, 5.361], [.101, .034, .097], .007);
      access.cylinder(steel, [x, y, 5.303], .039, .035, yAxis, 16);
    }
  }
  for (const x of [2.825, 3.535]) access.cylinder(steel, [x, .982, 5.228], .018, .017, zAxis, 6);
  for (const y of [1.09, 1.84]) {
    access.box(iron, [2.817, y, 5.222], [.084, .125, .025], .008);
    access.cylinder(steel, [2.776, y, 5.225], .022, .146, yAxis, 10);
  }
  dressWashdown(access, tile, finishes);
  access.finish(ctx.world, 'W1 / threshold, service feed and washdown');
  dressWayfinding(ctx.world, finishes);
}

function dressWashdown(batch: DressingBatch, tile: THREE.Material, { steel, iron, brass, gasket }: ShopFinishes) {
  const x = -2.63;
  batch.box(tile, [x, .755, 5.393], [1.067, 1.206, .036], .008, 0, [.76, .91]);
  batch.box(steel, [x, 1.365, 5.369], [1.077, .033, .029], .005);
  batch.box(iron, [x - .018, 1.106, 5.345], [.297, .167, .067], .014);
  batch.box(steel, [x - .018, 1.087, 5.244], [.265, .053, .217], .012);
  batch.box(steel, [x - .018, 1.109, 5.143], [.265, .084, .035], .009);

  batch.cylinder(steel, [x + .394, 1.267, 5.354], .071, .039, zAxis, 14);
  batch.pipe(brass, [[x + .394, 1.267, 5.346], [x + .394, 1.267, 5.220], [x + .394, 1.159, 5.220]], .030, .041, 10);
  batch.cylinder(iron, [x + .394, 1.275, 5.232], .024, .100, yAxis, 10);
  batch.box(brass, [x + .422, 1.319, 5.232], [.120, .024, .039], .008);
  batch.cylinder(steel, [x + .394, 1.168, 5.220], .040, .045, yAxis, 10);

  const supply = x + .62;
  batch.pipe(steel, [[x + .394, 1.295, 5.334], [x + .394, 1.455, 5.334],
    [supply, 1.455, 5.334], [supply, 1.765, 5.334], [supply, 1.765, 5.408]], .024, .053, 12);
  batch.cylinder(iron, [supply, 1.765, 5.383], .061, .047, zAxis, 18);
  batch.cylinder(brass, [supply, 1.565, 5.301], .032, .077, zAxis, 12);
  batch.cylinder(iron, [supply, 1.565, 5.248], .100, .068, zAxis, 28);
  batch.turned(brass, [supply, 1.565, 5.214], [0, 0, -1],
    [[.080, -.004], [.099, -.003], [.099, .007], [.088, .017], [.080, .017]], 28);
  batch.add(pressureDial(0), new THREE.CircleGeometry(.081, 28).rotateY(Math.PI), [supply, 1.565, 5.208]);

  batch.box(iron, [x - .032, 1.478, 5.383], [.419, .155, .049], .011);
  const washdownPlate = legend('Washdown identification', ['WASHDOWN', 'SERVICE WATER'], 'cream');
  washdownPlate.emissive.set(0);
  batch.plane(washdownPlate, [x - .032, 1.478, 5.357], [.367, .123], Math.PI);

  const hose = new THREE.CatmullRomCurve3([
    [.394, 1.155, 5.220], [.382, .980, 5.211], [.213, 1.039, 5.211], [.065, 1.130, 5.202],
    [-.166, 1.093, 5.199], [-.288, .872, 5.192], [-.230, .587, 5.188], [-.030, .429, 5.186],
    [.177, .497, 5.180], [.275, .753, 5.177], [.207, 1.004, 5.166], [.031, 1.124, 5.162],
    [-.176, 1.062, 5.154], [-.229, .817, 5.153], [-.118, .578, 5.146], [.069, .529, 5.140],
    [.181, .673, 5.137], [.125, .838, 5.132], [.014, .696, 5.118], [-.078, .449, 5.122], [-.061, .343, 5.115],
  ].map(([dx, y, z]) => new THREE.Vector3(x + dx, y, z)));
  batch.add(gasket, new THREE.TubeGeometry(hose, 72, .024, 10, false));
  batch.cylinder(brass, [x - .059, .334, 5.115], .030, .074, yAxis, 10);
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
