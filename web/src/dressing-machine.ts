import * as THREE from 'three';
import { DressingBatch, legend } from './dressing-geometry';
import type { RenderContext, Vec3 } from './scene';

export interface ShopFinishes {
  enamel: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  gasket: THREE.MeshStandardMaterial;
}

const vertical: Vec3 = [0, 1, 0];
const front: Vec3 = [0, 0, 1];

function volute() {
  const profile = [[.008, -.25], [.79, -.25], [.94, -.232], [.996, -.177], [1.01, -.065], [1, .10],
    [.95, .211], [.84, .262], [.67, .277], [.008, .28]];
  const segments = 64;
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let ring = 0; ring < profile.length; ring++) {
    const [scale, z] = profile[ring];
    for (let i = 0; i <= segments; i++) {
      const theta = i / segments * 2 * Math.PI;
      const x = Math.cos(theta), y = Math.sin(theta);
      const discharge = .115 * Math.exp(-5.4 * (1 - Math.cos(theta - .73)));
      const radius = (.55 + .045 * x + discharge) * scale;
      positions.push(radius * x, radius * y * .94, z);
      uv.push(i / segments * 2.1, ring / (profile.length - 1));
      if (ring === 0 || i === 0) continue;
      const a = ring * (segments + 1) + i, b = a - segments - 1;
      indices.push(a - 1, b - 1, b, a - 1, b, a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let ring = 0; ring < profile.length; ring++) {
    const first = ring * (segments + 1), last = first + segments;
    a.fromBufferAttribute(normals, first).add(b.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, a.x, a.y, a.z);
    normals.setXYZ(last, a.x, a.y, a.z);
  }
  return geometry;
}

function bolts(batch: DressingBatch, metal: THREE.Material, at: Vec3, axis: Vec3,
  radius: number, count: number, size: number) {
  const normal = new THREE.Vector3(...axis).normalize();
  const u = new THREE.Vector3(1, 0, 0).cross(normal).normalize();
  const v = normal.clone().cross(u);
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count * 2 * Math.PI;
    const point = new THREE.Vector3(...at).addScaledVector(u, radius * Math.cos(t)).addScaledVector(v, radius * Math.sin(t));
    const center = point.toArray();
    batch.cylinder(metal, center, size * 1.21, .008, axis, 12);
    batch.cylinder(metal, point.addScaledVector(normal, .010).toArray(), size, .021, axis, 6);
  }
}

export function pressureDial(emissive = 0x3a3225, fixedPointer = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ink = canvas.getContext('2d')!;
  ink.scale(2, 2);
  ink.fillStyle = '#d7c99f';
  ink.fillRect(0, 0, 192, 192);
  ink.translate(96, 96);
  ink.beginPath();
  ink.arc(0, 0, 79, 1.86 * Math.PI, 2.22 * Math.PI);
  ink.strokeStyle = '#a44b30';
  ink.lineWidth = 6;
  ink.stroke();
  ink.strokeStyle = '#463b31';
  ink.fillStyle = '#362821';
  ink.font = 'bold 17px sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  for (let i = 0; i <= 20; i++) {
    const a = (.77 + i / 20 * 1.45) * Math.PI;
    const x = Math.cos(a), y = Math.sin(a);
    const length = i % 5 === 0 ? 59 : 67;
    ink.lineWidth = i % 5 === 0 ? 4 : 2;
    ink.beginPath();
    ink.moveTo(x * length, y * length);
    ink.lineTo(x * 77, y * 77);
    ink.stroke();
    if (i % 5 === 0) ink.fillText(String(i / 5), x * 48, y * 48);
  }
  ink.fillStyle = '#514335';
  ink.font = 'bold 17px monospace';
  ink.fillText('bar', 0, 38);
  ink.font = '9px monospace';
  ink.fillText('CANAL WORKS', 0, 60);
  if (fixedPointer) {
    ink.rotate(-.53);
    ink.fillStyle = '#793f2d';
    ink.beginPath();
    ink.moveTo(-7, 12);
    ink.lineTo(1, -60);
    ink.lineTo(5, 12);
    ink.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ name: 'Pressure dial', map, color: 0xf3ecd1, roughness: .48,
    emissiveMap: map, emissive });
}

function inspectionLamp(ctx: RenderContext, pump: DressingBatch, metal: ShopFinishes) {
  const x = -.44, y = 2.82, z = -3.09;
  pump.box(metal.iron, [-.717, y + .12, z], [.064, .23, .177], .014);
  pump.pipe(metal.steel, [[-.71, y + .12, z], [x, y + .12, z], [x, y, z]], .022, .058, 10);
  pump.turned(metal.iron, [x, y, z], vertical, [[.040, .086], [.065, .076], [.108, .043],
    [.132, .017], [.137, -.021], [.127, -.021]], 24);
  const lens = new THREE.MeshStandardMaterial({
    name: 'Intake / frosted meter light', color: 0xfff7dc, emissive: 0xffdeaf, emissiveIntensity: 1.3,
  });
  pump.cylinder(lens, [x, y - .022, z], .119, .019, vertical, 24);
  for (const dx of [-.068, 0, .068]) {
    pump.box(metal.steel, [x + dx, y - .036, z], [.008, .011, dx === 0 ? .251 : .217], .002);
  }
  const lamp = new THREE.SpotLight(0xffdfb1, 2.35, 2.16, .69, .66, 2);
  lamp.name = 'Intake / dial and casing task light';
  lamp.position.set(x, y - .048, z);
  lamp.target.position.set(-.137, 1.77, -3.84);
  ctx.world.add(lamp, lamp.target);
}

export function dressPump(ctx: RenderContext, finishes: ShopFinishes) {
  const { enamel, iron, steel, brass, gasket } = finishes;
  // Keep the baked blocker boxes in the exact sun shadow pass; only their visible shells change.
  for (const id of ['pump-body', 'pump-outlet']) {
    const material = ctx.objects.get(id)!.material;
    material.colorWrite = material.depthWrite = false;
  }
  const pump = new DressingBatch();
  const axis: Vec3 = [.025, 1.245, -3.985];
  pump.add(enamel, volute(), axis);
  pump.turned(iron, [.025, 1.245, -4.33], front,
    [[0, -.346], [.33, -.346], [.40, -.27], [.432, -.18], [.432, .05], [.405, .20], [.35, .29]]);
  for (let i = 0; i < 7; i++) {
    const z = -4.59 + i * .075;
    pump.turned(iron, [.025, 1.245, z], front, [[.391, -.011], [.443, -.009], [.449, .001], [.439, .013], [.405, .018]], 30);
  }
  for (const x of [-.42, .46]) {
    pump.box(iron, [x, .48, -3.97], [.32, .15, 1.47], .036);
    pump.box(enamel, [x, .60, -3.98], [.21, .17, 1.22], .043);
    for (const z of [-4.56, -3.30]) pump.cylinder(steel, [x, .569, z], .043, .032, vertical, 6);
  }
  pump.turned(gasket, [.025, 1.245, -3.704], front, [[.41, -.002], [.448, -.002], [.448, .013], [.41, .015]]);
  pump.turned(enamel, [.025, 1.245, -3.690], front,
    [[.236, -.012], [.394, -.007], [.428, 0], [.439, .022], [.436, .045], [.415, .062],
      [.295, .061], [.249, .082], [.202, .101], [0, .101]], 56);
  bolts(pump, steel, [.025, 1.245, -3.631], front, .392, 10, .025);
  pump.turned(iron, [.025, 1.245, -3.571], front,
    [[.12, -.04], [.198, -.035], [.203, -.02], [.19, .019], [.151, .048], [0, .048]]);
  pump.cylinder(brass, [.025, 1.245, -3.516], .084, .018, front, 12);

  const x = .622, z = -4.31;
  const flange = (at: Vec3, axis: Vec3, radius: number) => {
    pump.turned(enamel, at, axis, [[radius - .069, -.091], [radius - .011, -.053], [radius, -.044],
      [radius, -.013], [radius - .005, -.005], [radius - .047, -.003]]);
    pump.cylinder(gasket, at, radius - .006, .012, axis);
    pump.turned(enamel, at, axis, [[radius - .043, .005], [radius - .005, .006], [radius, .013],
      [radius, .045], [radius - .012, .054], [radius - .070, .091]]);
    const p = new THREE.Vector3(...at).addScaledVector(new THREE.Vector3(...axis), .05).toArray();
    bolts(pump, steel, p, axis, radius - .035, 8, .017);
  };
  pump.pipe(enamel, [[.36, 1.50, -4.08], [x, 1.61, z], [x, 1.96, z]], .202, .16, 24);
  flange([x, 1.795, z], vertical, .271);
  pump.turned(enamel, [x, 2.107, z], vertical,
    [[.195, -.299], [.208, -.258], [.268, -.169], [.302, -.095], [.307, .022],
      [.278, .131], [.216, .206], [.199, .262]], 48);
  pump.turned(iron, [x + .035, 2.104, z + .191], front,
    [[.15, -.045], [.185, .015], [.204, .045], [.204, .074], [.189, .087], [0, .089]]);
  bolts(pump, brass, [x + .035, 2.104, z + .282], front, .167, 6, .017);
  pump.cylinder(gasket, [x + .035, 2.104, z + .287], .093, .015, front, 12);
  pump.cylinder(brass, [x + .035, 2.104, z + .301], .057, .025, front, 6);
  flange([x, 2.390, z], vertical, .257);
  pump.pipe(enamel, [[x, 2.356, z], [x, 3.19, z], [x, 3.19, -6.39],
    [-.57, 3.19, -6.39], [-.57, 3.19, -7.92]], .193, .46, 26);
  flange([x, 3.19, -5.435], front, .257);
  flange([-.57, 3.19, -7.588], front, .257);
  pump.box(iron, [-.57, 3.19, -7.817], [.62, .62, .063], .027);
  pump.cylinder(iron, [-.57, 3.19, -7.770], .281, .11, front);
  pump.turned(steel, [.037, 3.19, -6.39], [1, 0, 0], [[.194, -.050], [.215, -.041], [.218, .04], [.195, .048]]);
  pump.box(iron, [.037, 3.438, -6.39], [.14, .137, .135], .015);
  pump.cylinder(steel, [.037, 4.94, -6.39], .029, 2.93, vertical, 12);
  pump.box(iron, [.037, 6.405, -6.37], [.24, .056, .22], .012);

  pump.pipe(steel, [[-.04, 1.70, -3.87], [-.31, 1.73, -3.87], [-.34, 1.96, -3.87]], .024, .061, 10);
  pump.cylinder(brass, [-.34, 1.958, -3.87], .039, .048, vertical, 6);
  pump.cylinder(iron, [-.34, 2.079, -3.868], .134, .096, front, 32);
  pump.turned(brass, [-.34, 2.079, -3.81], front, [[.103, -.014], [.132, -.013], [.135, .001],
    [.13, .015], [.111, .020], [.105, .011]]);
  pump.add(pressureDial(0x3a3225, false), new THREE.CircleGeometry(.107, 40), [-.34, 2.079, -3.796]);
  pump.cylinder(brass, [-.34, 2.079, -3.789], .009, .011, front, 18);
  const pointer = new THREE.Shape();
  pointer.moveTo(-.019, -.005).lineTo(.074, -.0015).lineTo(.079, 0).lineTo(.074, .0015).lineTo(-.019, .005);
  const needle = new THREE.Mesh(new THREE.ShapeGeometry(pointer),
    new THREE.MeshStandardMaterial({ color: '#8a2921', roughness: .47 }));
  needle.name = 'Intake / delivery pressure needle';
  needle.position.set(-.34, 2.079, -3.793);
  ctx.world.add(needle);
  inspectionLamp(ctx, pump, finishes);

  pump.box(steel, [.445, .680, -2.319], [.94, .36, .039], .013);
  pump.box(iron, [.445, .683, -2.287], [.72, .236, .036], .017);
  pump.plane(legend('Casting identification', ['LOCK NINE', 'P01  /  550 RPM'], 'dark'),
    [.445, .686, -2.268], [.554, .183]);
  for (const x of [.041, .849]) for (const y of [.56, .80]) pump.cylinder(brass, [x, y, -2.287], .021, .021, front, 6);
  for (const x of [.05, .34, .64, .93]) pump.box(iron, [x, .129, -2.974], [.184, .151, .039], .018);
  pump.finish(ctx.world, 'W1 / pump and delivery main');
  return (fill: number) => {
    const primed = THREE.MathUtils.smoothstep(fill, 0, .34);
    const reading = primed * (.68 - .13 * THREE.MathUtils.smoothstep(fill, .82, 1));
    needle.rotation.z = -Math.PI * (.77 + 1.45 * reading);
  };
}
