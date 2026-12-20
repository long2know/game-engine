import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2, Vec3 } from '../../../../scene';
import { half, sheet } from '../../basilica-masonry';
import type { Rect } from '../../museums-paint';
import { Pattern, strut } from '../furnishings-mesh';
import { tile } from './coach-paint';

export const iron = 0x37414a, seal = 0x192029, steel = 0x9ba8ac, silver = 0xd6deda;
export const ivory = 0xece8d9, amber = 0xf8ac27, red = 0xc82934;

const models = {
  bus: { title: 'Roma / autobus 40', width: 2.5, length: 12, floor: .34, nose: .31, waist: .80,
    doors: [-4.32, 0, 4.32], leaf: .65, axles: [-3, 3], radius: .48,
    enamel: 0xa32a32, stripe: 0xdba652, door: 0x28323a, pole: 0xe7b64b, cloth: 0x577b9e },
  metro: { title: 'Roma / Metro B', width: 2.8, length: 19, floor: 1.05, nose: .67, waist: .84,
    doors: [-5.34, 0, 5.34], leaf: .74, axles: [-7.28, -5.24, 5.24, 7.28], radius: .405,
    enamel: 0xc7cbc7, stripe: 0xb63736, door: 0xba3436, pole: 0xe3a848, cloth: 0x3f7597 },
  express: { title: 'Roma / Leonardo Express', width: 2.8, length: 19, floor: .8, nose: 1.48, waist: .91,
    doors: [0], leaf: .70, axles: [-7.28, -5.24, 5.24, 7.28], radius: .36,
    enamel: 0xf1f1e9, stripe: 0x087769, door: 0xe33e35, pole: 0xbfcfd0, cloth: 0x1d5867 },
};
export type Kind = keyof typeof models;

export class Batch extends Pattern {
  constructor() { super([1024, 768]); }

  box(colour: number, at: Vec3, size: Vec3) {
    this.add(tile.white, new THREE.BoxGeometry(...size), at, colour);
  }

  rounded(colour: number, at: Vec3, size: Vec3, radius: number, yaw = 0) {
    const shape = mergeVertices(new RoundedBoxGeometry(...size, 1, radius));
    if (yaw) shape.rotateY(yaw);
    this.add(tile.white, shape, at, colour);
  }

  rod(colour: number, from: Vec3, to: Vec3, r: number, n = 6) {
    this.add(tile.white, strut(from, to, r, r, n), [0, 0, 0], colour);
  }

  plate(rect: Rect, at: Vec3, size: Vec2, yaw = 0, colour = 0xffffff) {
    this.add(rect, new THREE.PlaneGeometry(...size).rotateY(yaw), at, colour);
  }
}

export function carriage(kind: Kind, high: boolean) {
  const m = models[kind], bus = kind === 'bus', express = kind === 'express';
  const start = m.nose - m.length / 2, end = bus ? -start : m.length / 2;
  // Reserve the outermost millimetres for buttons, trim and raised lamp lenses.
  const w = m.width / 2 - .011, nose = m.nose - (bus ? .046 : .018);
  return { ...m, kind, high, bus, express, w, nose, start, end, sill: m.floor - (bus ? .13 : .15),
    belt: m.floor + m.waist, eave: m.floor + 2.31, crown: bus ? .24 : .37,
    partition: bus ? -4.15 : -7.35, next: m.length + .4,
    body: new Batch(), panes: new Batch(), lights: new Batch() };
}
export type Car = ReturnType<typeof carriage>;

// Sweep the window band down through the gasket to the recessed pane. The same
// section also fits the thinner moving door leaves, in their own local space.
export function windowFrame(body: Batch, panes: Batch, side: number, [x, y, z]: Vec3,
  width: number, height: number, margin: number, high: boolean, colour = seal) {
  const w = width / 2, h = height / 2, r = Math.min(.11, w * .24);
  const steps = high ? 4 : 2, count = (steps + 1) * 4;
  const rim = sheet(count, 3, (u, v) => {
    const i = Math.round(u * count) % count, quadrant = Math.floor(i / (steps + 1));
    const a = (quadrant + i % (steps + 1) / steps) * half;
    const dx = quadrant === 0 || quadrant === 3 ? 1 : -1, dy = quadrant < 2 ? 1 : -1;
    if (!v) return [x, y + dy * h, z - side * dx * w];
    const row = Math.round(v * 3), inset = row === 2 ? .012 : 0;
    return [x - side * [0, 0, .014, .048][row],
      y + dy * (h - margin - r) + (r - inset) * Math.sin(a),
      z - side * (dx * (w - margin - r) + (r - inset) * Math.cos(a))];
  });
  body.add(tile.white, rim, [0, 0, 0], colour);
  panes.plate(tile.glass, [x - side * .024, y, z], [width - 2 * margin, height - 2 * margin], side * half);
}
