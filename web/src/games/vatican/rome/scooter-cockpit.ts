import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import type { Vec2, Vec3 } from '../../../scene';
import { sheet, strand, turn } from '../basilica-masonry';
import { plaque, sides, up } from '../piazza-stone';
import { handleGrip } from '../ride';
import type { ScooterFinishes } from './scooter';

const sweep = 2.34, limit = 120;
const back: Vec3 = [0, 0, 1], origin: Vec3 = [0, 0, 0];

function speedometer(bars: THREE.Group, m: ScooterFinishes, n: number) {
  const face = plaque('km/h', 512, 512, c => {
    c.fillStyle = '#fff2cb';
    c.fillRect(0, 0, 512, 512);
    c.translate(256, 256);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 34px sans-serif';
    for (let i = 0; i <= limit; i += 2) {
      const a = sweep * (2 * i / limit - 1), x = Math.sin(a), y = -Math.cos(a);
      const major = i % 10 === 0, r = major ? 191 : 213;
      c.strokeStyle = c.fillStyle = i >= 100 ? '#b22a17' : '#163635';
      c.lineWidth = major ? 10 : 5;
      c.beginPath();
      c.moveTo(r * x, r * y);
      c.lineTo(235 * x, 235 * y);
      c.stroke();
      if (major) c.fillText(String(i), 154 * x, 154 * y);
    }
    c.fillStyle = '#22413d';
    c.font = 'bold italic 38px sans-serif';
    c.fillText('km/h', 0, 85);
    for (const [i, color] of ['#158764', '#fffef5', '#c23722'].entries()) {
      c.fillStyle = color;
      c.fillRect(40 * i - 60, 134, 40, 17);
    }
    const shade = c.createRadialGradient(0, 24, 136, 0, 1, 253);
    shade.addColorStop(0, '#331f1200');
    shade.addColorStop(.78, '#251e1922');
    shade.addColorStop(1, '#221b18b8');
    c.fillStyle = shade; c.fillRect(-256, -256, 512, 512);
    c.fillStyle = '#312e28'; c.fillRect(-78, -98, 156, 45);
    c.font = 'bold 29px monospace';
    for (const [n, numeral] of [...'08315'].entries()) {
      c.fillStyle = n === 4 ? '#e8dfc8' : '#242528';
      c.fillRect(-73 + n * 30, -94, 26, 36);
      c.fillStyle = n === 4 ? '#a2331e' : '#ede5d7';
      c.fillText(numeral, -60 + n * 30, -76);
    }
  });
  face.emissiveMap = face.map;
  face.emissive.set('#a69971');
  const dial = new THREE.Group(), b = new DressingBatch();
  dial.name = 'Tachimetro';
  dial.position.set(0, .092, .054);
  dial.rotation.x = -.88;
  bars.add(dial);
  b.turned(m.enamel, origin, back, [[.079, -.063], [.08, -.041], [.074, -.019], [.067, -.004]], n);
  b.turned(m.chrome, origin, back, [[.068, -.012], [.068, .002], [.0678, .004], [.0669, .0056],
    [.0653, .0068], [.0633, .0073], [.0621, .0072], [.061, .0066]], n);
  b.turned(m.rubber, origin, back, [[.061, .0066], [.06, .0057], [.059, 0]], n);
  b.add(face, new THREE.CircleGeometry(.06, n), [0, 0, .001]);
  b.cylinder(m.rubber, [0, 0, .006], .0085, .006, back, 16);
  b.cylinder(m.chrome, [0, 0, .009], .006, .003, back, 16);
  b.finish(dial, 'Quadrante');
  const red = m.tail.clone();
  red.emissiveIntensity = .17;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(.001, .0037, .062, 6).scale(1, 1, .46)
    .translate(0, .018, .004), red);
  needle.name = 'Lancetta';
  dial.add(needle);
  return (speed: number, riding: boolean) => {
    needle.rotation.z = sweep * (1 - 2 * Math.min(1, Math.abs(speed) * 3.6 / limit));
    face.emissiveIntensity = riding ? .64 : 0;
  };
}

const glassDepth = .0175;

function mirrorGlass(n: number) {
  // Continue the silvering out to the rolled rim. UVs outside the unit
  // disc belong to the gasket and metal, not more of the rear image.
  const radius = .05;
  const profile = [[.057, .011], [.0566, .013], [.0554, .0147], [.0539, .0156], [.0528, .0158],
    [.052, .0156], [.0502, .0151], [.049, .0136], [.0488, .0124],
    [.041, .014], [.024, .016], [.009, .0173], [0, glassDepth]];
  const glass = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z - glassDepth)), n)
    .rotateX(Math.PI / 2);
  const { position, normal, uv } = glass.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    uv.setXY(i, .5 + x / (2 * radius), .5 + y / (2 * radius));
    if (x === 0 && y === 0) normal.setXYZ(i, 0, 0, 1);
  }
  return glass;
}

function mirror(b: DressingBatch, m: ScooterFinishes, side: number, n: number, glass: THREE.BufferGeometry) {
  const center: Vec3 = [side * .333, .213, -.008], axis: Vec3 = [-side * .092, .061, 1];
  b.cylinder(m.chrome, [side * .188, .039, .024], .015, .023, up, 6);
  b.turned(m.rubber, [side * .188, .05, .024], up, [[.015, 0], [.014, .006], [.013, .007],
    [.013, .011], [.01, .018], [.008, .019]], 20);
  b.add(m.chrome, strand([[side * .188, .05, .024], [side * .192, .12, .007],
    [side * .225, .184, -.01], [side * .283, .205, -.014], center], .0072, 36, 24));
  b.turned(m.alloy, [side * .275, .204, -.014], [side, .145, .059],
    [[.0071, -.013], [.009, -.011], [.009, -.006], [.012, -.003], [.013, .013]], 20);
  b.turned(m.alloy, center, axis, [[0, -.024], [.029, -.019], [.05, -.009], [.055, -.004],
    [.0567, -.001], [.057, .002], [.057, .011]], n);
  const face = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(glass, m.mirror);
  face.name = side < 0 ? 'Specchio sinistro' : 'Specchio destro';
  face.receiveShadow = true;
  face.userData.cameraIgnore = true;
  face.position.set(...center);
  face.lookAt(new THREE.Vector3(...axis).add(face.position));
  face.translateZ(glassDepth);
  return face;
}

function grip(b: DressingBatch, m: ScooterFinishes, side: number) {
  const { base, axis } = handleGrip(side);
  const profile: Vec2[] = [[.03, 0], [.03, .034], [.024, .038], [.026, .044], [.021, .047]];
  for (let i = 0; i < 10; i++) profile.push([.022, .05 + i * .01], [.02, .055 + i * .01]);
  profile.push([.024, .15], [.024, .155], [.017, .16]);
  b.turned(m.rubber, base, axis, profile, 16);
  b.turned(m.chrome, base, axis, [[.032, 0], [.032, .01], [.03, .012]], 18);
  b.turned(m.chrome, base, axis, [[.022, .157], [.021, .165], [.017, .169], [0, .17]], 18);
  b.box(m.rubber, [side * .235, .016, .078], [.032, .044, .023], .006);
  b.box(side > 0 ? m.tail : m.cream, [side * .235, .027, .091], [.02, .012, .007], .003);
  b.cylinder(m.amber, [side * .235, .006, .09], .007, .004, back, 10);
  b.add(m.chrome, strand([[side * .067, 0, .054], [side * .153, .003, .065], [side * .22, .007, .084]], .0025));
  b.cylinder(m.chrome, [side * .216, .012, .016], .014, .032, up, 10);
}

export function cockpit(bars: THREE.Group, m: ScooterFinishes, high: boolean) {
  const b = new DressingBatch(), n = high ? 48 : 32;
  b.add(m.enamel, sheet(high ? 40 : 20, high ? 32 : 16, (u, v) => {
    const x = 2 * v - 1, taper = (1 - Math.abs(x)) ** 2;
    return [.224 * x, .009 - (.028 + .031 * taper) * Math.cos(u * turn),
      .007 + .046 * x * x - (.032 + .058 * taper) * Math.sin(u * turn)];
  }));
  b.add(m.enamel, new THREE.SphereGeometry(1, n, n / 2).scale(.103, .092, .126), [0, .006, -.016]);
  b.turned(m.chrome, [0, .006, -.084], [0, 0, -1], [[.084, -.017], [.089, 0],
    [.089, .029], [.083, .041], [.075, .044], [.07, .032]], n);
  b.add(m.head, new THREE.SphereGeometry(1, n, 12).scale(.074, .074, .02), [0, .006, -.124]);
  for (let i = -4; i <= 4; i++) {
    const x = i * .015, r = Math.sqrt(.074 ** 2 - x * x);
    b.add(m.cream, strand(Array.from({ length: 9 }, (_, j): Vec3 => {
      const a = (j - 4) * .33;
      return [x, .006 + r * Math.sin(a), -.124 - .02 * r / .074 * Math.cos(a)];
    }), .0008, 10, 4));
  }
  const rim = high ? 80 : 64;
  const glass = mirrorGlass(rim);
  const mirrors = sides.map(side => {
    grip(b, m, side);
    const face = mirror(b, m, side, rim, glass);
    bars.add(face);
    return { side, face };
  });
  b.finish(bars, 'Faro e comandi');
  const levers: THREE.Group[] = [];
  for (const side of sides) {
    const lever = new THREE.Group();
    lever.position.set(side * .216, .009, .016);
    bars.add(lever);
    levers.push(lever);
    const end: Vec3 = [.149 * side, -.005, -.016];
    b.add(m.chrome, strand([origin, [side * .029, 0, -.039], [side * .088, -.004, -.037], end], .0055, 12));
    b.add(m.chrome, new THREE.SphereGeometry(.01, 10, 6), end);
    b.finish(lever, 'Leva');
  }
  const gauge = speedometer(bars, m, high ? 72 : 60);
  function update(speed: number, braking: boolean, riding: boolean) {
    gauge(speed, riding);
    levers[0].rotation.y = braking ? .23 : 0;
    levers[1].rotation.y = -levers[0].rotation.y;
  }
  return { update, mirrors };
}
