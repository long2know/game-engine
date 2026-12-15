import { position, type Studio } from './art';
import { arcade } from './piazza-arcade';
import { apostles, facade } from './piazza-facade';
import { obelisk } from './piazza-obelisk';
import { paving } from './piazza-paving';
import { rome } from './piazza-rome';
import { workshop } from './piazza-stone';
import { fountainsAndWater } from './piazza-water';
import { approach } from './portico';
import { avenue } from './rome/avenue';
import { elevation, frontHeight, frontScale, portico, squareScale } from './route';
import type { CommonSurfaces } from './surfaces';

export async function buildPiazza(s: Studio, art: CommonSurfaces) {
  s.solid('Piazza pavement', [0, -elevation - .25, portico + 140], [260, .5, 280]);
  const front = workshop(position(s, [0, 0, portico], frontScale, frontHeight));
  await facade(front);
  front.b.finish(front.s.root, 'Piazza / Maderno');

  const atrium = workshop(s);
  const stairFoot = approach(atrium);
  atrium.b.finish(s.root, 'San Pietro / Scalinata');
  const figures = workshop(position(s, [0, -elevation, stairFoot], 1.6));
  apostles(figures);
  figures.b.finish(figures.s.root, 'Piazza / Pietro e Paolo');

  const square = position(s, [0, -elevation, portico], squareScale, 16 / 6.824);
  const w = workshop(square);
  paving(w, art);
  arcade(w, art.saints);
  w.b.finish(square.root, 'Piazza / Bernini');
  const fountains = workshop(position(s, [0, -elevation, portico], squareScale, 1.76));
  const animate = fountainsAndWater(fountains);
  fountains.b.finish(fountains.s.root, 'Piazza / Fontane');
  const street = workshop(position(s, [0, -elevation, 0]));
  obelisk(street, art.bronze);
  street.b.finish(street.s.root, 'Piazza / Obelisco Vaticano');
  rome(street, art.windows, art.street);
  street.b.finish(street.s.root, 'Piazza / Borgo');
  avenue(street);
  return animate;
}
