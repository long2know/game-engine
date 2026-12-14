import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { type HeritageRoom, type Opening } from './heritage-layout';
import type { HeritageMaterials } from './heritage-materials';

type Frame = { axis: 'x' | 'z'; at: number; inward: 1 | -1 };

function framePoint(frame: Frame, tangent: number, y: number, depth: number): Vec3 {
  const normal = frame.at + depth * frame.inward;
  return frame.axis === 'x' ? [normal, y, tangent] : [tangent, y, normal];
}

function cutout(points: Vec2[], thickness: number) {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).translate(0, 0, -thickness / 2);
}

function ellipse(half: number, spring: number, rise: number, angle: number): Vec2 {
  return [half * Math.cos(angle), spring + rise * Math.sin(angle)];
}

function wedge(half: number, spring: number, rise: number, band: number, start: number, end: number, detail = 3) {
  const interior = Array.from({ length: detail + 1 }, (_, i) =>
    ellipse(half, spring, rise, THREE.MathUtils.lerp(start, end, i / detail)));
  return interior.concat(Array.from({ length: detail + 1 }, (_, i) =>
    ellipse(half + band, spring, rise + band, THREE.MathUtils.lerp(end, start, i / detail))));
}

export function frameOpening(batch: DressingBatch, m: HeritageMaterials, room: HeritageRoom,
  frame: Frame, opening: Opening, window: boolean, fillSpandrel = true) {
  const { center, width, bottom, top, rise } = opening;
  const half = width / 2, spring = top - rise;
  const trim = m.make(room, 'limestone'), shoulder = m.make(room, room === 'wash' ? 'ivory' : 'plaster');
  const wood = m.make(room, 'enamel');
  const bronze = m.make(room, 'bronze');
  const thick = .185, band = room === 'baths' ? .19 : .144;
  // Keep the trim's interior reveal proud of the structural cutout, including at grazing angles.
  const inset = .031, revealHalf = half - inset, revealRise = rise - inset, trimWidth = band + inset;
  const point = (u: number, y: number, d = .19) => framePoint(frame, center + u, y, d);
  const box = (material: THREE.Material, u: number, y: number, w: number, h: number, depth: number, d = .19) =>
    batch.box(material, point(u, y, d), frame.axis === 'x' ? [depth, h, w] : [w, h, depth]);
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0),
    frame.axis === 'x' ? -Math.PI / 2 : 0);

  if (rise > 0) {
    const corners = [[0, Math.PI / 2, 1], [Math.PI / 2, Math.PI, -1]] as const;
    if (fillSpandrel) for (const [a, b, side] of corners) {
      const points = Array.from({ length: 17 }, (_, i) => ellipse(half, spring, rise, THREE.MathUtils.lerp(a, b, i / 16)));
      const cap: Vec2[] = side > 0 ? [[0, top + .014], [half + .008, top + .014], [half + .008, spring]] :
        [[-half - .008, spring], [-half - .008, top + .014], [0, top + .014]];
      batch.add(shoulder, cutout(points.concat(cap), .344), point(0, 0, 0), facing);
    }
    const count = room === 'baths' ? 15 : 11;
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI / count + .005, b = (i + 1) * Math.PI / count - .005;
      const key = i === (count - 1) / 2;
      const stone = m.make(room, 'limestone', key ? '#e5cda9' : i % 3 === 0 ? '#bcb397' : '#cbb89c');
      batch.add(stone, cutout(wedge(revealHalf, spring, revealRise, key ? trimWidth * 1.32 : trimWidth, a, b),
        key ? .22 : thick),
        point(0, 0, .158), facing);
    }
    batch.add(trim, cutout(wedge(revealHalf - .041, spring, revealRise - .039, .053, 0, Math.PI, 32), .085),
      point(0, 0, .243), facing);
  } else {
    box(trim, 0, top + band / 2, width + .31, band, thick, .177);
  }
  for (const side of [-1, 1]) {
    box(trim, side * (revealHalf + trimWidth / 2), (spring + bottom) / 2, trimWidth, spring - bottom, thick, .168);
    box(trim, side * (revealHalf - .015), (spring + bottom) / 2, .043, spring - bottom, .072, .243);
    box(trim, side * (half + band * .42), spring, band * 1.33, .11, .26, .17);
  }
  if (!window) return;
  box(trim, 0, bottom - .04, width + .38, .13, .52, .12);
  box(wood, 0, bottom + .033, width - .06, .048, .095, .03);
  box(wood, 0, spring - .05, width - .068, .046, .078, .013);
  box(bronze, 0, bottom + .89, width - .06, .027, .048, .013);
  for (const u of [-half * .61, 0, half * .61]) {
    box(wood, u, (spring + bottom) / 2, .045, spring - bottom, .079, .013);
    if (rise <= 0) continue;
    const theta = Math.acos(u / (half - .026));
    const [, head] = ellipse(half - .026, spring, rise - .027, theta);
    batch.pipe(bronze, [point(0, spring - .02, .013), point(u, head, .013)], .011, .04, 7);
  }
}

function vaultSkin(half: number, spring: number, rise: number, near: number, far: number) {
  const segments = 48;
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const [x, y] = ellipse(half, spring, rise, Math.PI * i / segments);
    positions.push(x, y, near, x, y, far);
    uv.push(i / segments, 0, i / segments, 1);
    if (i > 0) {
      const j = 2 * i;
      indices.push(j - 2, j - 1, j, j - 1, j + 1, j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function paintedVault() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1536;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not draw the Water Gallery vault.');
  g.fillStyle = '#d1bc98';
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (const [x, width, pigment] of [
    [35, 954, '#bda27c'], [60, 904, '#75664f'], [68, 888, '#d6bb88'],
    [85, 854, '#a08d6d'], [102, 820, '#5e7779'], [110, 804, '#9aaca4'],
    [129, 766, '#b7b6a1'], [155, 714, '#c6bca0'],
  ] as const) {
    g.fillStyle = pigment;
    g.fillRect(x, 0, width, canvas.height);
  }
  for (const center of [256, 768, 1280]) {
    g.fillStyle = '#788887';
    g.fillRect(170, center - 203, 684, 406);
    g.fillStyle = '#b7a481';
    g.fillRect(180, center - 193, 664, 386);
    g.fillStyle = '#9bada3';
    g.fillRect(194, center - 180, 636, 360);
    g.save();
    g.translate(512, center);
    g.fillStyle = '#8f9e96';
    g.beginPath();
    g.ellipse(0, 0, 260, 145, 0, 0, Math.PI * 2);
    g.fill();
    const painted = g.createLinearGradient(0, -128, 0, 124);
    painted.addColorStop(0, '#91a5a4');
    painted.addColorStop(.52, '#a9b5a2');
    painted.addColorStop(1, '#5f7c7b');
    g.fillStyle = painted;
    g.beginPath();
    g.ellipse(0, 0, 247, 132, 0, 0, Math.PI * 2);
    g.fill();
    g.clip();
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(-256, 12 + i * 19);
      g.bezierCurveTo(-106, 57 + i * 16, -24, -45 + i * 16, 94, 1 + i * 17);
      g.quadraticCurveTo(183, 41 + i * 17, 256, -8 + i * 17);
      g.strokeStyle = i % 2 ? '#c1c2a3' : '#778c86';
      g.lineWidth = i % 2 ? 3 : 7;
      g.stroke();
    }
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      g.translate(168, 22);
      g.strokeStyle = '#6e7864';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(20, 72);
      g.quadraticCurveTo(-10, 4, -43, -73);
      g.stroke();
      for (let j = 0; j < 12; j++) {
        g.beginPath();
        g.fillStyle = j % 3 ? '#788972' : '#9a9e77';
        g.ellipse(-31 + j * 4.2 + 11 * (j % 2), -49 + j * 9.5, 5.7, 17.4, j % 2 ? .98 : -.60,
          0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    g.fillStyle = '#d3b984';
    g.beginPath();
    g.ellipse(0, -44, 37, 37, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  for (let i = 0; i < 7800; i++) {
    g.fillStyle = i % 3 ? '#ece3c31c' : '#695b4829';
    g.fillRect((i * 331) % 1024, (i * 127 + (i % 71) * 37) % 1536, 1 + i % 3, 1 + i % 4);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function buildVault(batch: DressingBatch, m: HeritageMaterials, room: 'gallery' | 'baths',
  near: number, far: number, halfSpan: number, spring: number, rise: number, ribAt: number[]) {
  const painted = room === 'gallery';
  const stone = m.make(room, 'limestone', painted ? '#d9c6a9' : '#c8b49a');
  const molding = m.make(room, painted ? 'bronze' : 'enamel');
  const skin = painted ? m.bind(room, new THREE.MeshStandardMaterial({
    map: paintedVault(), roughness: .88, color: '#f5ead2',
  }), 'plaster') : m.make(room, 'plaster', '#d2c1a8');
  batch.add(skin, vaultSkin(halfSpan, spring, rise, near, far));
  for (const z of ribAt) {
    batch.add(stone, cutout(wedge(halfSpan - .12, spring, rise - .14, .18, 0, Math.PI, 48), painted ? .20 : .28), [0, 0, z]);
    batch.add(molding, cutout(wedge(halfSpan - .14, spring, rise - .158, .031, 0, Math.PI, 48), .058), [0, 0, z]);
  }
  for (const sign of [-1, 1]) {
    const z = (near + far) / 2, x = sign * (halfSpan - .095);
    batch.box(stone, [x, spring - .09, z], [.205, .29, far - near]);
    batch.box(molding, [x - sign * .118, spring - .11, z], [.073, .045, far - near]);
  }
}

export function heritagePlaque(m: HeritageMaterials, room: HeritageRoom, title: string, text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 244;
  const g = canvas.getContext('2d');
  if (!g) throw new Error(`Could not draw the ${title} plaque.`);
  g.fillStyle = '#344246';
  g.fillRect(0, 0, 768, 244);
  g.strokeStyle = '#bca47a';
  g.lineWidth = 4;
  g.strokeRect(11, 11, 746, 222);
  g.lineWidth = 1.5;
  g.strokeRect(22, 22, 724, 200);
  g.fillStyle = '#d8c6a1';
  g.textAlign = 'center';
  g.font = '54px Georgia, serif';
  g.fillText(title, 384, 111, 698);
  g.font = '23px sans-serif';
  g.fillText(text, 384, 170, 699);
  for (const x of [25, 743]) for (const y of [26, 218]) {
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return m.bind(room, new THREE.MeshStandardMaterial({
    map, emissive: '#6f6755', emissiveMap: map, emissiveIntensity: .34, roughness: .68,
  }), 'bronze');
}
