import type { Fracture } from '../../../engine/breakables';
import { seed } from '../museums-paint';
import { pieces } from './plan';

// Late timber and tile contacts follow the initial vehicle crunch. Keep one
// short buffer per material, not one audio source per cosmetic fragment.
function foley(ctx: AudioContext, tile: boolean) {
  const rate = 24000, sound = ctx.createBuffer(1, rate * (tile ? 2 : 1), rate);
  const data = sound.getChannelData(0), random = seed(tile ? 227 : 339);
  for (let i = 0; i < (tile ? 56 : 32); i++) {
    const delay = Math.floor(rate * (tile ? .73 + random() ** 2 * .91 : .42 * random() ** 2));
    const span = Math.floor(rate * (.023 + random() * .091));
    const frequency = Math.PI * 2 * (tile ? 437 + random() * 1325 : 95 + random() * 391) / rate;
    const gain = (.014 + .049 * random()) * (tile ? .52 : .71);
    for (let j = 0; j < span; j++) {
      const knock = Math.sin(j * frequency) + (random() - .5) * (tile ? .86 : 1.8);
      data[delay + j] += gain * knock * (1 - j / span) ** 4;
    }
  }
  return sound;
}

export function backlotSound(ctx: AudioContext) {
  const wood = foley(ctx, false), tiles = foley(ctx, true), active = new Set<AudioBufferSourceNode>();
  return {
    reset() {
      for (const source of active) source.stop();
      active.clear();
    },
    update(tick: number, previous: number, hits: ReadonlyMap<string, Fracture>) {
      if (previous < 0 || !hits.size) return;
      for (const piece of pieces) {
        const hit = hits.get(piece.id);
        if (!hit || hit.tick <= previous || hit.tick > tick || piece.kind === 'loft') continue;
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = piece.kind === 'roof' ? tiles : wood;
        source.playbackRate.value = piece.kind === 'crate' || piece.kind === 'fence' ? 1.27 : 1;
        gain.gain.value = hit.damage === 1 ? 1 : .32;
        source.connect(gain).connect(ctx.destination);
        active.add(source);
        source.onended = () => { gain.disconnect(); active.delete(source); };
        source.start();
      }
    },
  };
}
