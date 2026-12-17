export interface Breakable {
  id: string;
  resistance: number;
  supports?: string[];
}

export interface Fracture {
  damage: number;
  tick: number;
  dx: number;
  dz: number;
}

// The compact frame follows the scene's breakable manifest, not the mesh
// order or the list of colliders in the current spatial cell.
export function readFractures(parts: readonly Breakable[], frame: readonly number[]) {
  if (frame.length !== 4 * parts.length) throw new Error('Incomplete breakage frame.');
  const hits = new Map<string, Fracture>();
  for (let i = 0; i < parts.length; i++) {
    const damage = frame[i * 4], tick = frame[i * 4 + 1], dx = frame[i * 4 + 2], dz = frame[i * 4 + 3];
    if (!(damage >= 0 && damage <= 1) || !Number.isSafeInteger(tick) || tick < 0 ||
        (tick === 0) !== (damage === 0) || !Number.isFinite(dx) || !Number.isFinite(dz))
      throw new Error(`Invalid breakage state for ${parts[i].id}.`);
    if (damage > 0) hits.set(parts[i].id, { damage, tick, dx, dz });
  }
  return hits;
}
