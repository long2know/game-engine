import type * as THREE from 'three';
import type { CommonSurfaces } from '../../surfaces';
import { buildingMeshes } from './express-mesh';
import { buildingPrint, print } from './express-buildings-paint';

export type BuildingKind = 'palazzo' | 'residence' | 'casale' | 'shed' | 'fair' | 'terminal';

const stucco = [0xfff9eb, 0xead2be, 0xf8dcb4, 0xf6bea5, 0xeae2cf, 0xf1d5c3];
const siding = [0xd4d8d3, 0xd7bfaa, 0xc4ced3, 0xe4dbc5, 0xbbbfa8];
const sides = [-1, 1];
const travertine = 0xe6cdb0, tile = 0xbb5c3d, iron = 0x4f4b42, oak = 0x664131;
const aluminium = 0xcfd4d2, steel = 0x657479, white = 0xffffff;

// Share one factory across the railway. Refill each tile with reset → up to 28 lots → finish.
// Centre the X/Z footprint at ground level, with +Z towards the train. Allow 1.8 m for
// canopies, 1.32 m below grade for the footing and 4.3 m above the main roof for plant.
export function expressBuildings(art: CommonSurfaces, high: boolean) {
  const batch = buildingMeshes(buildingPrint(art, high));
  return (root: THREE.Group) => {
    const { reset, finish, place, turn, box, panel, quad, a, b, c, d } = batch(root);

    function pitched(w: number, depth: number, eave: number, top: number, tint: number,
      hip: boolean, metal = false, shift = 0) {
      turn(0, shift);
      const span = w + .58, run = depth + .64, ridge = hip ? Math.max(w * .32, span - run * .83) : span;
      box(metal ? steel : oak, 0, eave - .09, 0, span, .18, run);
      box(metal ? aluminium : tile, 0, top, 0, ridge + .08, .18, .23);
      for (let side = 0; side < 4; side++) {
        turn(side, shift);
        const end = side % 2, gable = end && !hip;
        const x = (end ? run : span) / 2, z = (end ? span : run) / 2;
        const u = end ? 0 : ridge / 2, v = end ? ridge / 2 : 0;
        a.set(-x, eave, z); b.set(x, eave, z); c.set(u, top, v); d.set(-u, top, v);
        quad(metal ? print.zinc : gable ? print.gable : print.coppi, gable ? tint : white, 0, 1, 1, .5 - u / (2 * x));
      }
    }

    function balcony(x: number, y: number, z: number, w: number) {
      box(travertine, x, y - .09, z + .46, w + .16, .18, 1.04);
      panel(print.rail, white, x, y, z + .92, w, .99);
      for (const sign of sides) {
        const u = x + sign * w / 2, left = sign > 0 ? z + .92 : z, right = sign > 0 ? z : z + .92;
        a.set(u, y, left); b.set(u, y, right); c.set(u, y + .99, right); d.set(u, y + .99, left);
        quad(print.rail, white, 0, .375);
      }
    }

    function palazzo(w: number, h: number, depth: number, seed: number) {
      const tint = stucco[(seed >>> 8) % stucco.length], rose = seed % 3 === 1, flat = seed % 5 < 2;
      const eave = flat ? h : h - Math.min(.13 * depth, h * .14, 2.42);
      const levels = Math.max(1, Math.min(6, Math.round(eave / 3.25) - 1));
      const storey = eave / (levels + 1.18), lobby = storey * 1.18;
      box(travertine, 0, lobby, 0, w + .31, .21, depth + .31);
      box(0xbfa183, 0, eave - .43, 0, w + .27, .13, depth + .27);
      box(travertine, 0, eave - .21, 0, w + .54, .28, depth + .54);
      for (let side = 0; side < 4; side++) {
        turn(side);
        const run = side % 2 ? depth : w, z = (side % 2 ? w : depth) / 2;
        const sections = run > 29 ? 2 : 1, length = run / sections;
        const bays = Math.min(8, Math.max(2, Math.round(length / 3.35)));
        for (let i = 0; i < sections; i++) {
          const start = ((seed >>> 12) + side * 3 + i) % (9 - bays) / 8;
          const x = (i + .5) * length - run / 2;
          panel(rose ? print.rose : print.ochre, tint, x, lobby, z, length, eave - lobby, start, bays / 8, levels / 6);
          panel((seed + side) % 3 ? print.portoni : print.shops, white, x, 0, z, length, lobby, start, bays / 8);
        }
        if (side % 2) continue;
        if (high) box(iron, run * .48, eave / 2, z + .06, .095, eave, .115);
        const span = bays > 3 && seed % 2 ? 2 : 1, unit = length / bays;
        const bay = ((seed >>> 5) + side) % (bays * sections - span + 1);
        for (let j = 0; j < levels; j += high ? 2 : 3)
          balcony((bay + span / 2) * unit - run / 2, lobby + storey * (j + .07), z, unit * (span - .25));
      }
      if (!flat) pitched(w, depth, eave, h, tint, true);
      turn(0);
      if (flat) {
        box(0xb8a28b, 0, h - .05, 0, w + .32, .34, depth + .32);
        box(0xc6926d, -.14 * w, h + .87, -.13 * depth, .36 * w, 1.93, .41 * depth);
        box(tile, -.14 * w, h + 1.84, -.13 * depth, .36 * w + .36, .18, .41 * depth + .36);
      }
      const chimney = w * .29;
      box(0xc79674, chimney, (eave + h) / 2, .19 * depth, .89, h - eave + 1.74, 1.05);
      box(tile, chimney, h + .92, .19 * depth, 1.1, .19, 1.22);
      if (high && seed % 3 !== 0) {
        box(iron, -.24 * w, h + 1.06, 0, .055, 4.63, .055);
        box(iron, -.24 * w, h + 3.12, 0, 1.88, .057, .057);
        box(iron, -.24 * w, h + 2.82, 0, 1.24, .043, .043);
      }
    }

    function residence(w: number, h: number, depth: number, seed: number) {
      const storeys = Math.max(2, Math.min(8, Math.round(h / 3.18)));
      const render = [0xf1e4c6, 0xe6cc9e, 0xd18461, 0xe8e3d6][seed % 4];
      const core = w * (.17 + .08 * (seed % 3)), end = seed % 2 ? 1 : -1;
      box(render, 0, h / 2, 0, w, h, depth);
      box(0xe6e4d9, 0, h + .08, 0, w + .47, .25, depth + .39);
      box(render, end * (w - core) / 2, (h + 1.7) / 2, 0, core, h + 1.7, depth + .95);
      box(steel, -.24 * w * end, h + .71, 0, .26 * w, 1.42, .32 * depth);
      for (const side of sides) {
        turn(side > 0 ? 0 : 2);
        const v = depth / 2, u = -.5 * side * end * core, run = w - core;
        panel(print.glass, 0x9da8ad, u, 0, v + .027, run, h, 0, Math.min(1, run / 32));
        for (let i = 1; i < storeys; i++) {
          const y = h * i / storeys;
          box(white, u, y, v + .58, run, .24, 1.36);
          panel(print.rail, 0xd6e0dc, u, y + .1, v + 1.22, run, .97);
          box(render, u, y + .34, v + 1.23, run, .49, .14);
        }
        for (const r of [-.48, -.16, .16, .48]) box(render, u + r * run, h / 2, v + .23, .46, h, .52);
        turn(side);
        panel(print.glass, 0xb3bcc4, 0, .08, w / 2 + .039, depth * .47, h - .25, 0, .32);
      }
    }

    function casale(w: number, h: number, depth: number, seed: number) {
      const tint = stucco[(seed >>> 4) % stucco.length], side = seed % 2 ? -1 : 1;
      const wing = w > 12 && (seed % 3 || w > 17) ? .33 * w : 0;
      const width = w - wing, offset = -side * wing / 2, eave = h - Math.min(depth * .18, h * .28);
      let door = 0;
      for (let i = 0; i < 4; i++) {
        turn(i, offset);
        const run = i % 2 ? depth : width, z = (i % 2 ? width : depth) / 2;
        const bays = Math.min(4, Math.max(2, Math.round(run / 3.2)));
        if (!i) door = run * (1.5 / bays - .5);
        panel(print.house, tint, 0, 0, z, run, eave, 0, bays / 4, eave < 4.55 ? .5 : 1);
      }
      pitched(width, depth, eave, h, tint, false, false, offset);
      turn(0, offset);
      box(0xb88465, width * .27, h - .32, -.13 * depth, .68, 2.4, .76);
      box(tile, width * .27, h + .91, -.13 * depth, .87, .17, .94);
      const porch = Math.min(width * .5, 5.6), y = Math.min(2.86, eave - .31), z = depth / 2;
      for (const end of sides) box(oak, door + porch * .46 * end, (y - .37) / 2, z + 1.1, .17, y - .37, .17);
      box(oak, door, y - .4, z + 1.12, porch, .19, .17);
      a.set(door - porch / 2, y - .32, z + 1.3); b.set(door + porch / 2, y - .32, z + 1.3);
      c.set(door + porch / 2, y, z); d.set(door - porch / 2, y, z);
      quad(print.coppi, white, 0, .42, .33);
      if (!wing) return;
      const barn = width * side / 2, height = eave * .68;
      for (let i = 0; i < 4; i++) {
        if (i === (side > 0 ? 3 : 1)) continue;
        turn(i, barn);
        const run = i % 2 ? depth * .8 : wing, z = (i % 2 ? wing : depth * .8) / 2;
        panel(print.stable, tint, 0, 0, z, run, height, 0, run < 6 ? .25 : .5);
      }
      pitched(wing, depth * .8, height, eave, tint, false, false, barn);
    }

    function vault(w: number, depth: number, eave: number, h: number) {
      const n = high ? 6 : 4, z = depth / 2;
      for (let i = 0; i < n; i++) {
        const x = w * (i / n - .5), end = x + w / n;
        const y = eave + .26 + (h - eave - .26) * Math.sin(Math.PI * i / n);
        const top = eave + .26 + (h - eave - .26) * Math.sin(Math.PI * (i + 1) / n);
        turn(0);
        a.set(x, y, z); b.set(end, top, z); c.set(end, top, -z); d.set(x, y, -z);
        quad(print.zinc, white);
        for (let side = 0; side <= 2; side += 2) {
          turn(side);
          a.set(x, eave, z); b.set(end, eave, z); c.set(end, top, z); d.set(x, y, z);
          quad(print.zinc, white);
        }
      }
    }

    function works(kind: 'shed' | 'fair' | 'terminal', w: number, h: number, depth: number, seed: number) {
      const fair = kind === 'fair', air = kind === 'terminal', end = seed % 2 ? 1 : -1;
      const tint = fair || air ? white : siding[(seed >>> 4) % siding.length];
      const eave = air ? h : h - Math.min(h * .18, fair ? .09 * w : .11 * depth);
      const accent = fair ? seed % 3 ? 0xb74327 : 0xd09337 : air ? 0x234f70 : 0x856146;
      box(aluminium, 0, eave - .12, 0, w + .51, .26, depth + .51);
      box(accent, 0, eave - .44, 0, w + .26, .31, depth + .26);
      for (let side = 0; side < 4; side++) {
        turn(side);
        const run = side % 2 ? depth : w, z = (side % 2 ? w : depth) / 2;
        const glass = fair || air && side === (end > 0 ? 1 : 3);
        const office = air && side % 2 === 0 ? Math.min(12, run * .28) : 0;
        const centre = (side ? end : -end) * office / 2;
        const count = Math.min(3, Math.max(1, Math.round((run - office) / (glass ? 38 : 27))));
        const length = (run - office) / count, span = glass ? Math.min(6, Math.ceil(length / 6)) / 6 :
          Math.min(4, Math.ceil(length / 7)) / 4;
        for (let i = 0; i < count; i++) {
          const x = centre + length * (i + .5 - count / 2);
          panel(glass ? print.glass : air ? print.cargo : print.shed, tint, x, 0, z, length, eave, 0, span);
        }
        if (side % 2) continue;
        const canopy = Math.min(4.8, eave * (fair ? .4 : .445));
        box(steel, 0, canopy, z + .81, w * .91, .23, 1.76);
        box(aluminium, 0, canopy + .13, z + 1.67, w * .91, .18, .16);
        if (office) {
          const x = (side ? -end : end) * (run - office) / 2;
          panel(print.glass, 0xbfe3ed, x, 0, z, office, eave, 0, 1 / 3);
          box(aluminium, x + centre, eave / 2, z + .08, .42, eave, .39);
          box(accent, x, eave * .52, z + .11, office, .66, .28);
        }
        if (fair) {
          const bays = Math.min(6, Math.max(3, Math.round(w / 7)));
          for (let i = 0; i <= bays; i++)
            box(aluminium, (i / bays - .5) * w * .97, eave / 2, z + .34, .38, eave, .69);
          box(accent, end * .39 * w, eave / 2, z + .83, 1.32, eave + 1.18, .42);
        }
        if (air || fair) {
          const label = air ? seed % 3 ? print.fco : print.service : side ? print.hall : print.fair;
          const ratio = label[2] / label[3], width = Math.min((w - office) * .59, 15.4, eave * ratio * .24);
          box(steel, centre, eave * .64 + width / (2 * ratio), z + .36, width + .11, width / ratio + .11, .74);
          panel(label, white, centre, eave * .64, z + .8, width, width / ratio);
        }
      }
      if (fair) {
        vault(w, depth, eave, h);
        return;
      }
      if (!air) pitched(w, depth, eave, h, tint, false, true);
      turn(0);
      const units = air ? 2 : 1, length = Math.min(w * (air ? .27 : .53), 13);
      for (let i = 0; i < units; i++) {
        const x = air ? (i - .5) * w * .42 : 0, v = air ? 1.97 : .78 + (seed % 3) * .21;
        box(0x98a09e, x, (h + eave + v) / 2, 0, length, h - eave + v, depth * .31);
        box(aluminium, x, h + v, 0, length + .24, .19, depth * .31 + .28);
        for (const sign of sides) {
          turn(sign > 0 ? 0 : 2);
          panel(print.vents, white, x * sign, h + .08, depth * .155 + .04, length * .9, v - .24);
        }
        turn(0);
      }
      if (air) for (const sign of sides) {
        const x = -end * (.26 + sign * .059) * w, z = .32 * depth, rise = 3.88 + sign * .26;
        box(aluminium, x, h + rise / 2, z, .86, rise, .86);
        box(0xba4834, x, h + rise - .42, z, .91, .64, .91);
        box(steel, x, h + rise, z, 1.01, .17, 1.01);
      }
    }

    function add(kind: BuildingKind, x: number, y: number, z: number, width: number, height: number, depth: number,
      yaw: number, variation: number) {
      place(x, y, z, yaw);
      const seed = Math.imul(variation, 2654435761) >>> 0;
      box(0x8b7b6b, 0, -.58, 0, width + .15, 1.48, depth + .15);
      if (kind === 'palazzo') palazzo(width, height, depth, seed);
      else if (kind === 'residence') residence(width, height, depth, seed);
      else if (kind === 'casale') casale(width, height, depth, seed);
      else works(kind, width, height, depth, seed);
    }
    return { reset, add, finish };
  };
}
