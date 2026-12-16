import type { Town } from './rome/plan';
import { level } from './route';

export interface Preparation {
  BeginPreparation(heights: Float64Array, tiles: Int32Array, relief: Uint8Array): number;
  PreparePart(id: number, chunk: string, last: boolean): Promise<void>;
  KeepNeighbour(): void;
  AddScenery(active: boolean): void;
  ReleaseNeighbour(): void;
  Activate(onFoot: boolean): void;
  Discard(): void;
}

export async function prepareCollision(bridge: Preparation, collision: string, yieldFrame: () => Promise<void>,
  terrain?: Town['terrain']): Promise<void> {
  // Transfer the numeric grids directly rather than parsing half a million
  // decimal samples. Uint8 preserves the two's-complement millimetre bytes.
  const heights = Float64Array.from(terrain?.heights ?? [], h => h + level.street);
  const detail = terrain?.detail;
  const tiles = Int32Array.from(Object.keys(detail?.offsets ?? {}), Number);
  const stride = detail ? (detail.steps - 1) ** 2 : 0;
  const relief = new Uint8Array(stride * tiles.length);
  if (detail) for (const [i, key] of tiles.entries()) {
    const samples = detail.offsets[key];
    if (samples.length !== stride) throw new Error(`Invalid street tile ${key}.`);
    relief.set(samples, stride * i);
  }
  const sliceMs = 4;
  let start = 0, deadline = performance.now() + sliceMs;
  const id = bridge.BeginPreparation(heights, tiles, relief);
  do {
    if (performance.now() >= deadline) {
      await yieldFrame();
      deadline = performance.now() + sliceMs;
    }
    let end = Math.min(start + 4096, collision.length);
    // Keep both halves of a surrogate pair in the same UTF-8 conversion.
    if (end < collision.length && /[\uD800-\uDBFF]/.test(collision[end - 1])) end--;
    await bridge.PreparePart(id, collision.slice(start, end), end === collision.length);
    start = end;
  } while (start < collision.length);
}
