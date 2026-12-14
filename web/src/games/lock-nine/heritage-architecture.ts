import * as THREE from 'three';
import { DressingBatch } from '../../dressing-geometry';
import type { Vec2, Vec3 } from '../../scene';
import { baths, fixtures, gallery, gardenDoors, type HeritageRoom, type Opening } from './heritage-layout';
import type { HeritageMaterials } from './heritage-materials';

type Frame = { axis: 'x' | 'z'; at: number; inward: 1 | -1 };

function framePoint(frame: Frame, tangent: number, y: number, depth: number): Vec3 {
  const normal = frame.at + depth * frame.inward;
  return frame.axis === 'x' ? [normal, y, tangent] : [tangent, y, normal];
}

export function cutout(points: Vec2[], thickness: number) {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).translate(0, 0, -thickness / 2);
}

function ellipse(half: number, spring: number, rise: number, angle: number): Vec2 {
  return [half * Math.cos(angle), spring + rise * Math.sin(angle)];
}

export function wedge(half: number, spring: number, rise: number, band: number, start: number, end: number, detail = 3) {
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
  // The floor-height bays have a fixed transom above a pair of pocket doors, not a casement.
  const sill = bottom || gardenDoors[frame.axis === 'x' ? 0 : 1].height;
  if (bottom > 0) {
    box(trim, 0, bottom - .04, width + .38, .13, .52, .12);
    box(trim, 0, bottom - .124, width + .29, .053, .166, .246);
    box(bronze, 0, bottom - .093, width + .397, .013, .033, .367);
    box(wood, 0, bottom + .033, width - .06, .048, .095, .03);
    box(bronze, 0, bottom + .89, width - .06, .027, .048, .013);
  }
  box(wood, 0, spring - .05, width - .068, .046, .078, .013);
  for (const u of [-half * .61, 0, half * .61]) {
    box(wood, u, (spring + sill) / 2, .045, spring - sill, .079, .013);
    if (rise <= 0) continue;
    const theta = Math.acos(u / (half - .026));
    const [, head] = ellipse(half - .026, spring, rise - .027, theta);
    const dy = head - spring + .02;
    batch.cylinder(bronze, point(u / 2, head - dy / 2, .013), .011, Math.hypot(u, dy),
      frame.axis === 'x' ? [0, dy, u] : [u, dy, 0], 7);
  }
  if (room === 'wash' || bottom === 0) return;

  // The casement bolt sits on the existing centre stile, clear of the view through the glass.
  const normal: Vec3 = frame.axis === 'x' ? [frame.inward, 0, 0] : [0, 0, frame.inward];
  const tangent: Vec3 = frame.axis === 'x' ? [0, 0, 1] : [1, 0, 0];
  const catchY = bottom + .425;
  for (const u of [-half * .61, 0, half * .61]) {
    box(bronze, u, bottom + .083, .061, .085, .025, .057);
    box(bronze, u, bottom + .89, .073, .058, .036, .061);
  }
  batch.cylinder(bronze, point(0, bottom + .222, .07), .011, .336, [0, 1, 0], 8);
  box(wood, 0, catchY, .078, .191, .023, .062);
  box(bronze, 0, catchY, .059, .173, .023, .079);
  for (const dy of [-.067, .067]) batch.cylinder(wood, point(0, catchY + dy, .092), .007, .008, normal, 6);
  batch.turned(bronze, point(0, catchY, .088), normal,
    [[.031, 0], [.033, .012], [.021, .017], [.019, .049], [.021, .058], [0, .067]], 12);
  batch.turned(bronze, point(0, catchY, .134), tangent,
    [[.014, 0], [.018, .024], [.010, .063], [.013, .099], [.022, .13], [.018, .146], [0, .152]], 10);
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

function paintedVault(near: number, far: number, ribs: number[]) {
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
  const bays = ribs.map(z => canvas.height * (far - z) / (far - near)).reverse();
  for (let i = 1; i < bays.length; i++) {
    const center = 256;
    g.save();
    g.translate(0, bays[i - 1]);
    g.scale(1, (bays[i] - bays[i - 1]) / 512);
    g.fillStyle = '#788887';
    g.fillRect(170, center - 203, 684, 406);
    g.fillStyle = '#b7a481';
    g.fillRect(180, center - 193, 664, 386);
    g.fillStyle = '#9bada3';
    g.fillRect(194, center - 180, 636, 360);
    g.save();
    g.translate(512, center);
    for (const x of [-264, 264]) for (const y of [-125, 125]) {
      g.save();
      g.translate(x, y);
      g.fillStyle = '#657c78';
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        g.beginPath();
        g.ellipse(0, 20, 6, 14, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    g.fillStyle = '#8f9e96';
    g.beginPath();
    g.ellipse(0, 0, 260, 145, 0, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#cbb17e';
    g.stroke();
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
    g.strokeStyle = '#c5b385';
    g.lineWidth = 2.8;
    for (let i = 0; i <= 18; i++) {
      const a = i * Math.PI / 18, r = i % 2 ? 61 : 78;
      g.beginPath();
      g.moveTo(45 * Math.cos(a), -44 - 45 * Math.sin(a));
      g.lineTo(r * Math.cos(a), -44 - r * Math.sin(a));
      g.stroke();
    }
    g.fillStyle = '#d3b984';
    g.beginPath();
    g.ellipse(0, -44, 37, 37, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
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
    map: paintedVault(near, far, ribAt), roughness: .88, color: '#f5ead2',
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
    batch.box(stone, [x, spring - .232, z], [.265, .059, far - near]);
    if (!painted) {
      const a = .305 * Math.PI;
      const [u, y] = ellipse(halfSpan, spring, rise, a);
      const slope = -sign * Math.atan2(rise * Math.cos(a), halfSpan * Math.sin(a));
      batch.add(stone, new THREE.BoxGeometry(.292, .075, far - near).rotateZ(slope), [sign * u, y - .028, z]);
      batch.add(molding, new THREE.BoxGeometry(.045, .019, far - near).rotateZ(slope), [sign * u, y - .069, z]);
    }
  }
}

// The paired survey elevations under the gallery lamps recur as painted tile in the baths.
function riverStudies(m: HeritageMaterials, room: 'gallery' | 'baths') {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 480;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not paint the River Works studies.');
  const tiled = room === 'baths';
  const ink = tiled ? '#305860' : '#39484a', stone = tiled ? '#daba88' : '#d4bea0';
  for (let plate = 0; plate < 2; plate++) {
    g.save();
    g.translate(768 * plate, 0);
    g.fillStyle = tiled ? '#a2c1b4' : '#ded0ad';
    g.fillRect(0, 0, 768, 480);
    for (const border of [9, 20, 31]) {
      g.lineWidth = border === 20 ? 9 : 2;
      g.strokeStyle = border === 20 ? ink : '#a1784e';
      g.strokeRect(border, border, 768 - 2 * border, 480 - 2 * border);
    }
    g.beginPath();
    g.rect(32, 32, 704, 416);
    g.clip();
    if (tiled) {
      const sun = plate ? 190 : 566;
      g.fillStyle = '#efce8d';
      g.beginPath();
      g.arc(sun, 118, 58, 0, 2 * Math.PI);
      g.fill();
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ['#93aa94', '#7e9786', '#547976'][i];
        g.beginPath();
        g.moveTo(0, 320);
        for (let x = 0; x <= 768; x += 12)
          g.lineTo(x, 141 + i * 46 + 34 * Math.sin(x * .011 + i + plate) + 7 * Math.cos(x * .057 - i));
        g.lineTo(768, 320);
        g.fill();
      }
    } else {
      g.fillStyle = '#37505830';
      for (let x = 0; x < 768; x += 24) g.fillRect(x, 0, 1, 480);
      for (let y = 0; y < 480; y += 24) g.fillRect(0, y, 768, 1);
    }
    const count = plate ? 5 : 3, pitch = 720 / count, r = .412 * pitch;
    const deck = 279 - r - 26;
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, deck);
    g.lineTo(0, 312);
    for (let i = 0; i < count; i++) {
      const x = 24 + pitch * (i + .5);
      g.lineTo(x - r, 312);
      g.arc(x, 279, r, Math.PI, 2 * Math.PI);
      g.lineTo(x + r, 312);
    }
    g.lineTo(768, 312);
    g.lineTo(768, deck);
    g.closePath();
    g.fillStyle = stone;
    g.fill();
    g.stroke();
    for (let i = 0; i < count; i++) {
      const x = 24 + pitch * (i + .5);
      g.beginPath();
      g.arc(x, 279, r + 14, Math.PI, 2 * Math.PI);
      for (let j = 0; j <= 16; j++) {
        const a = j * Math.PI / 16, c = Math.cos(a), s = Math.sin(a);
        g.moveTo(x + r * c, 279 - r * s);
        g.lineTo(x + (r + 14) * c, 279 - (r + 14) * s);
      }
      g.lineWidth = 1.7;
      g.stroke();
    }
    g.fillStyle = ink;
    g.fillRect(0, deck - 4, 768, 7);
    g.fillRect(0, deck - 20, 768, 3);
    for (let x = 36; x < 740; x += 16) g.fillRect(x, deck - 19, 4, 16);
    if (plate) {
      g.fillStyle = stone;
      g.fillRect(299, deck - 104, 170, 100);
      g.strokeRect(299, deck - 104, 170, 100);
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(284, deck - 101);
      g.lineTo(384, deck - 152);
      g.lineTo(484, deck - 101);
      g.fill();
      for (const x of [326, 384, 442]) {
        g.beginPath();
        g.arc(x, deck - 67, 16, Math.PI, 2 * Math.PI);
        g.lineTo(x + 16, deck - 5);
        g.lineTo(x - 16, deck - 5);
        g.fill();
        g.fillStyle = stone;
        g.fillRect(x - 1, deck - 86, 3, 82);
        g.fillStyle = ink;
      }
    }
    if (tiled) {
      g.fillStyle = '#5c8c8b';
      g.fillRect(0, 312, 768, 140);
      for (const x of [54, 92, 648, 683, 724]) {
        const h = 105 + (x * 23 + plate * 71) % 155;
        g.fillStyle = x % 3 ? '#345d54' : '#42695d';
        g.beginPath();
        g.moveTo(x, 317 - h);
        g.bezierCurveTo(x + 44, 275, x + 21, 308, x, 309);
        g.bezierCurveTo(x - 34, 308, x - 19, 269, x, 317 - h);
        g.fill();
        g.fillRect(x - 3, 303, 6, 19);
      }
      g.save();
      g.globalAlpha = .39;
      g.translate(0, 624);
      g.scale(1, -1);
      g.drawImage(canvas, 768 * plate, 172, 768, 140, 0, 172, 768, 140);
      g.restore();
      for (let i = 0; i < 125; i++) {
        g.fillStyle = i % 3 ? '#d4d3af93' : '#376661a0';
        g.fillRect((i * 149) % 768, 314 + (i * 73) % 134, 14 + (i * 29) % 49, 3);
      }
    } else {
      g.fillRect(46, 312, 676, 3);
      g.fillRect(132, 388, 504, 2);
      for (let i = 0; i <= 42; i++) g.fillRect(132 + 12 * i, 382, 1.5, i % 6 ? 10 : 19);
      g.globalAlpha = .29;
      for (const x of [24 + pitch, 744 - pitch]) g.fillRect(x, 51, 1, 318);
      for (let i = 0; i < 72; i++) g.fillRect(43 + (i * 97) % 680, 321 + (i * 31) % 28, 17, 1);
    }
    g.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return m.bind(room, new THREE.MeshStandardMaterial({ map, roughness: tiled ? .49 : .85 }), tiled ? 'porcelain' : 'plaster');
}

export function exhibitStudies(batch: DressingBatch, m: HeritageMaterials, room: 'gallery' | 'baths') {
  const galleryWall = room === 'gallery', art = riverStudies(m, room);
  const metal = m.make(room, 'bronze'), enamel = m.make(room, 'enamel'), trim = m.make(room, 'limestone');
  const w = galleryWall ? 1.86 : 3.85, h = galleryWall ? 1.16 : 2.4;
  const yaw = galleryWall ? Math.PI / 2 : 0;
  if (galleryWall) batch.box(metal, [-3.684, 3.11, 16.52], [.105, .046, 9.15]);
  for (const i of [0, 1]) {
    const x = galleryWall ? -3.693 : (i ? 4.28 : -4.28), y = galleryWall ? 1.69 : 2.64;
    const z = galleryWall ? fixtures.gallery.z[i] : baths.near + .206;
    const point = (u: number, v: number, d: number): Vec3 =>
      galleryWall ? [x + d, y + v, z - u] : [x + u, y + v, z + d];
    batch.box(galleryWall ? enamel : trim, [x, y, z], [w + .176, h + .176, .084], 0, yaw);
    batch.box(galleryWall ? metal : enamel, point(0, 0, .045), [w + .066, h + .066, .029], 0, yaw);
    const plate = new THREE.PlaneGeometry(w, h);
    const uv = plate.getAttribute('uv');
    for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) + i) / 2);
    batch.add(art, plate.rotateY(yaw), point(0, 0, .064));
    if (galleryWall) for (const u of [-.74, .74]) {
      batch.box(metal, point(u, 1.03, .003), [.015, .801, .013]);
      batch.box(metal, point(u, 1.39, .036), [.041, .104, .041]);
    }
    else for (const side of [-1, 1])
      batch.box(trim, point(0, side * (h / 2 + .099), .024), [w + .32, .098, .154]);
  }
}

export function galleryEnds(batch: DressingBatch, m: HeritageMaterials) {
  const trim = m.make('gallery', 'limestone'), metal = m.make('gallery', 'bronze');
  const enamel = m.make('gallery', 'enamel'), tile = m.make('gallery', 'teal', '#66807c');
  for (const side of [-1, 1]) {
    const wall = side === 1 ? gallery.near : gallery.far;
    for (const s of [-1, 1]) {
      const span = side === 1 ? 2.13 : 2.00;
      const x = s * (3.56 - span / 2);
      batch.box(tile, [x, .425, wall + side * .195], [span, .85, .068]);
      batch.box(trim, [x, .889, wall + side * .224], [span, .078, .126]);
    }
    // Recessed-looking bronze return grilles, on solid wall rather than new apertures.
    const r = side === 1 ? .86 : .49, y = side === 1 ? 4.46 : 2.33;
    for (const x of side === 1 ? [0] : [-2.52, 2.52]) {
      const z = wall + side * .181;
      batch.cylinder(enamel, [x, y, z], r + .02, .047, [0, 0, side], 36);
      batch.turned(trim, [x, y, z], [0, 0, side], [[r + .114, -.02], [r + .115, .047], [r + .07, .087],
        [r + .02, .094], [r - .011, .072], [r - .014, .018]], 40);
      for (let j = -5; j <= 5; j++) {
        const v = j * r / 5.8;
        const slat = new THREE.BoxGeometry(2 * Math.sqrt(r * r - v * v), r * .065, .034).rotateX(.47 * side);
        batch.add(metal, slat, [x, y + v, z + side * .039]);
      }
      batch.box(enamel, [x, y, z + side * .066], [.062, 2 * r, .045]);
      batch.cylinder(metal, [x, y, z + side * .085], .137 * r, .062, [0, 0, side], 20);
    }
  }
}

export function poolClock(batch: DressingBatch, m: HeritageMaterials) {
  const rim = m.make('baths', 'bronze'), ink = m.make('baths', 'enamel');
  const z = baths.near + .216, y = 5.56;
  batch.turned(rim, [0, y, z], [0, 0, 1], [[.748, -.06], [.75, .055], [.7, .085], [.696, .132],
    [.664, .159], [.62, .154], [.594, .106], [.594, .024]], 52);
  batch.cylinder(m.make('baths', 'plaster'), [0, y, z], .634, .097, [0, 0, 1], 52);
  for (let i = 0; i < 60; i++) {
    const hour = i % 5 === 0;
    const mark = new THREE.BoxGeometry(hour ? .037 : .012, hour ? .13 : .042, .016);
    batch.add(ink, mark.translate(0, hour ? .487 : .536, 0).rotateZ(i * Math.PI / 30), [0, y, z + .054]);
  }
  for (const [length, angle, d] of [[.36, .97, .077], [.498, -.84, .103]]) {
    const hand = new THREE.BoxGeometry(.044, length + .105, .019);
    batch.add(ink, hand.translate(0, (length - .105) / 2, 0).rotateZ(angle), [0, y, z + d]);
  }
  batch.cylinder(rim, [0, y, z + .094], .069, .105, [0, 0, 1], 20);
}

export function enamelSign(title: string, width: number, height: number) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.round(144 * width / height), h = canvas.height = 144;
  const g = canvas.getContext('2d');
  if (!g) throw new Error(`Could not letter ${title}.`);
  const glaze = g.createLinearGradient(0, 0, 0, h);
  glaze.addColorStop(0, '#486566');
  glaze.addColorStop(.36, '#24494b');
  glaze.addColorStop(1, '#153635');
  g.fillStyle = glaze;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9b678';
  for (const inset of [5, 13]) {
    g.lineWidth = inset === 5 ? 4 : 1.5;
    g.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
  }
  for (const x of [82, w - 82]) {
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, 91, 42, Math.PI, 2 * Math.PI);
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * i / 8;
      g.moveTo(x + 13 * Math.cos(a), 91 - 13 * Math.sin(a));
      g.lineTo(x + 42 * Math.cos(a), 91 - 42 * Math.sin(a));
    }
    g.stroke();
    g.fillStyle = '#edc57d';
    g.beginPath();
    g.arc(x, 91, 12, Math.PI, 2 * Math.PI);
    g.fill();
  }
  g.font = 'bold 83px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const letters = [...title.toUpperCase()].join('\u2009');
  g.fillStyle = '#122723';
  g.fillText(letters, w / 2 + 2, 82, w - 310);
  g.fillStyle = '#f5d8a0';
  g.fillText(letters, w / 2, 79, w - 310);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: '#adc1be', roughness: .42,
  }));
  sign.name = `Heritage / enamel / ${title}`;
  return sign;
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
