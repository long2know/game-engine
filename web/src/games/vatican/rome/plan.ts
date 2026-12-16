import type { Vec2 } from '../../../scene';
import type { SteppedCourt } from './grade';
import planUrl from './streets.json?url';

export { planUrl };

export interface Town {
  terrain: {
    minX: number;
    minZ: number;
    spacing: number;
    columns: number;
    heights: number[];
    court?: SteppedCourt;
    detail?: { tiles: number; steps: number; offsets: Record<number, number[]> };
  };
  blocks: [height: number, ...outline: number[]][];
  roads: [name: string, ...points: number[]][];
  busways: { id: string; path: Vec2[]; calls: number[] }[];
  border: Vec2[][];
  banks: Vec2[][];
  trees: Vec2[];
}

// The Guide can open the map without importing the 3D district.
let plan: Promise<Town> | undefined;
export function loadTown(): Promise<Town> {
  return plan ??= fetch(planUrl).then(response => {
    if (!response.ok) throw new Error(`Could not open the streets of Rome (HTTP ${response.status}).`);
    return response.json();
  }).catch(error => {
    plan = undefined;
    throw error;
  });
}
