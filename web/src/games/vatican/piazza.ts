import type { Studio } from './art';
import { arcade } from './piazza-arcade';
import { facade } from './piazza-facade';
import { obelisk } from './piazza-obelisk';
import { paving } from './piazza-paving';
import { rome } from './piazza-rome';
import { workshop } from './piazza-stone';
import { fountainsAndWater } from './piazza-water';

export function buildPiazza(s: Studio): (seconds: number) => void {
  const w = workshop(s);
  facade(w);
  w.b.finish(s.root, 'Piazza / Maderno');
  paving(w);
  arcade(w);
  obelisk(w);
  const animate = fountainsAndWater(w);
  w.b.finish(s.root, 'Piazza / Bernini and the fountains');
  rome(w);
  w.b.finish(s.root, 'Piazza / Borgo');
  return animate;
}
