import type { Pose, Vec2 } from '../../scene';
import { cityGuide, romanForum } from './rome/route.ts';
import { castel, castleLevel, colosseum, constantine, palatine, pantheon } from './rome/sites.ts';
import { platformNames, platforms, railArea, transitStarts, type Platform } from './rome/transit/layout.ts';

// Ground plan in metres. Looking at the basilica, +X is north and +Z points back to Rome.
export const portico = 14;
export const elevation = 3.15;
export const squareScale = 74.5 / 34.2;
export const frontScale = 116 / 60.2;
export const frontHeight = 45.5 / 24.3;
export const churchScale = 2;
export const centre = portico + 165;
export const fontana = 50.5;
export const focus = 98 - 74.5;
export const arc = { start: -1.19, end: 1.395, bays: 34, exit: 21 };
export function northWalk(radius: number): Vec2 {
  const angle = arc.start + (arc.exit + .5) * (arc.end - arc.start) / arc.bays;
  return [focus + radius * Math.cos(angle), centre + radius * Math.sin(angle)];
}
export const street: Vec2[] = [[130, 224], [354, 224], [407, 75], [521, 59], [474, -46]];
// The west wing of the Belvedere is a two-storey walk. Visitors go
// south on 2 and return north under the same galleries on 1.
export const level = { street: -elevation, first: 4.05, second: 11.25 };
export const wing = { axis: -46, gate: 465, exit: -56, candelabra: 396, tapestries: 326, maps: 241,
  south: 121, libraryEnd: 401 };
export const chapel = { axis: 73, door: -11, length: 40.2 };
export const spiral = { x: 441, z: wing.exit - 9, radius: 9, width: 4 };
export function exitStair(t: number): Vec2 {
  const a = 2 * Math.PI * t;
  return [spiral.x + spiral.radius * Math.sin(a), spiral.z + spiral.radius * Math.cos(a)];
}
const secondFloor = (y: number) => y > (level.first + level.second) / 2;
export const entrance = { x: 27.5, z: centre + 71 };
const squareEye = 1.65 - elevation;
const lowerEye = level.first + 1.65, upperEye = level.second + 1.65;
const south = -Math.PI / 2, north = Math.PI / 2;
// Keep keys 1–4 and the original URL fragments stable.
export const stops = [
  {
    id: 'square', name: "St. Peter's Square", italian: 'Piazza San Pietro', photo: 0,
    eye: [entrance.x, squareEye, entrance.z], yaw: -Math.atan2(entrance.x, entrance.z - portico / 2), pitch: .153,
    note: 'Face the basilica. Cross the oval for St. Peter’s or leave by the right colonnade for the museums. Turn around and walk between the bollards for Rome.',
  },
  {
    id: 'basilica', name: "St. Peter's Basilica", italian: 'Basilica di San Pietro', photo: 2,
    eye: [0, 1.65, -16], yaw: 0, pitch: .196,
    note: 'Follow the medallions to the bronze canopy. The museums have a separate public entrance. Return through the portico to the square.',
  },
  {
    id: 'museums', name: 'Gallery of Maps', italian: 'Galleria delle Carte Geografiche', photo: 4,
    eye: [wing.maps - 7.5, upperEye, wing.axis], yaw: south, pitch: .195,
    note: '2nd floor · 8. Walk south between the maps towards the palace. This walk follows the short itinerary down to the chapel, not the Raphael Rooms.',
  },
  {
    id: 'chapel', name: 'Sistine Chapel', italian: 'Cappella Sistina', photo: 5,
    eye: [chapel.axis, lowerEye, chapel.door - 5.7], yaw: 0, pitch: .265,
    note: '1st floor · 12. Facing the Last Judgment, the stories of Moses are on the left and those of Christ on the right. Return via the lower galleries.',
  },
  {
    id: 'entrance', name: 'Vatican Museums', italian: 'Ingresso · Viale Vaticano', photo: 4,
    eye: [474, squareEye, wing.axis], yaw: south, pitch: .26,
    note: 'Viale Vaticano. Enter through the bronze opening beside the older stone exit. The ascent and sculpture rooms are condensed in this walk.',
  },
  {
    id: 'candelabra', name: 'Gallery of the Candelabra', italian: 'Galleria dei Candelabri', photo: 4,
    eye: [wing.candelabra - 3, upperEye, wing.axis], yaw: south, pitch: .185,
    note: '2nd floor · 6. Colored columns and monumental candelabra divide the former loggia into six sections before the tapestries.',
  },
  {
    id: 'tapestries', name: 'Gallery of Tapestries', italian: 'Galleria degli Arazzi', photo: 4,
    eye: [wing.tapestries - 3.5, upperEye, wing.axis], yaw: south, pitch: .154,
    note: '2nd floor · 7. Woven scenes from the life of Christ face the Barberini series. Overhead, painted figures imitate carved relief.',
  },
  {
    id: 'library', name: 'Library Galleries', italian: 'Musei della Biblioteca Vaticana', photo: 4,
    eye: [wing.south + 4, lowerEye, wing.axis], yaw: north, pitch: .13,
    note: '1st floor · 13–16. The museum return runs north beneath the upper galleries. Follow the cabinets towards the exit on Viale Vaticano.',
  },
  {
    id: 'borgo', name: 'Along the Vatican Walls', italian: 'Via di Porta Angelica', photo: 0,
    eye: [143, squareEye, 224], yaw: north, pitch: .103,
    note: 'Walk north on Via di Porta Angelica. Keep the wall on your left past Piazza del Risorgimento and Via Leone IV to reach Viale Vaticano.',
  },
] satisfies (Pose & { name: string; italian: string; note: string; photo: number })[];

const [square, basilica, maps, sistine, entry, candelabra, tapestries, library, borgo] = stops;
export const routeOrder = [square, basilica, borgo, entry, candelabra, tapestries, maps, sistine, library];

export const city = cityGuide(level.street);
export const transitViews = transitStarts(level.street);
export const destinations = [...stops, ...city.stops, ...city.viewpoints, ...transitViews];
const stations = (Object.keys(platforms) as Platform[]).map(id => ({
  ...transitViews.find(v => v.id === (id === 'colosseo' ? 'metro' : id))!,
  name: platformNames[id], italian: platformNames[id], photo: 14,
  note: 'Wait at the platform, then board. At Termini, change between the Metro, bus 40 and the Leonardo Express.',
}));
const forum = city.stops.find(stop => stop.id === 'forum')!;
const hill = city.stops.find(stop => stop.id === 'palatine')!;
export const piazzaExit = centre + 44.15 * squareScale * Math.sin(arc.end);
export const inRome = (z: number) => z >= piazzaExit;
export const districtAt = (z: number) => inRome(z) ? 'rome' : 'vatican';

export const views: Pose[] = [
  ...destinations.map(({ id, eye, yaw, pitch }) => ({ id, eye, yaw, pitch })),
  ...city.views,
  { id: 'colonnade', eye: [focus, squareEye, centre], yaw: 1.94, pitch: .09 },
  { id: 'fountain', eye: [-fontana + 12.6, squareEye, centre + 9.35], yaw: -.87, pitch: .221 },
  { id: 'obelisk', eye: [.13, squareEye, centre - 37], yaw: Math.PI, pitch: .355 },
  { id: 'rome', eye: [0, squareEye, 269], yaw: Math.PI, pitch: .094 },
  { id: 'approach', eye: [0, squareEye, centre - 32], yaw: 0, pitch: .154 },
  { id: 'portal', eye: [0, squareEye, portico + 45], yaw: 0, pitch: .405 },
  { id: 'belfry', eye: [50.8, 1.65, 18.46], yaw: -.37, pitch: .308 },
  { id: 'landing', eye: [-50.8, 1.65, 18.46], yaw: Math.PI, pitch: -.296 },
  { id: 'balustrade', eye: [50.8, squareEye, 25], yaw: 0, pitch: .17 },
  { id: 'narthex', eye: [0, 1.65, 7], yaw: 1.536, pitch: .22 },
  { id: 'charlemagne', eye: [-24, 1.65, 7], yaw: -Math.PI / 2, pitch: .405 },
  { id: 'constantine', eye: [24, 1.65, 7], yaw: Math.PI / 2, pitch: .405 },
  { id: 'navicella', eye: [0, 1.65, 1.8], yaw: Math.PI, pitch: .7 },
  { id: 'crossing', eye: [0, 1.65, -76], yaw: 0, pitch: .385 },
  { id: 'cupola', eye: [0, 1.65, -103.8], yaw: 0, pitch: 1.33 },
  { id: 'pieta', eye: [31, 1.65, -9.7], yaw: north, pitch: .18 },
  { id: 'sacrament', eye: [25, 1.65, -48], yaw: north, pitch: .209 },
  { id: 'bronze-peter', eye: [11.5, 1.65, -77.74], yaw: north, pitch: .196 },
  { id: 'gregorian', eye: [28.4, 1.65, -78.8], yaw: .536, pitch: .242 },
  { id: 'jerome', eye: [29.18, 1.65, -81], yaw: 0, pitch: .252 },
  { id: 'succour', eye: [28, 1.65, -87.48], yaw: north, pitch: .31 },
  { id: 'north-passage', eye: [northWalk(67)[0], squareEye, northWalk(67)[1]], yaw: north + .445, pitch: .115 },
  { id: 'angelica', eye: [167, squareEye, 224], yaw: north, pitch: .12 },
  { id: 'risorgimento', eye: [354, squareEye, 224], yaw: .342, pitch: .09 },
  { id: 'viale', eye: [521, squareEye, 59], yaw: -.42, pitch: .08 },
  { id: 'entry-hall', eye: [461, squareEye, wing.axis], yaw: south, pitch: .28 },
  { id: 'corazze', eye: [433, lowerEye, wing.axis], yaw: Math.PI, pitch: .23 },
  { id: 'four-gates', eye: [433, lowerEye, -22.83], yaw: -Math.PI + .19, pitch: .29 },
  { id: 'vestibule', eye: [428, lowerEye, -18], yaw: south, pitch: .135 },
  { id: 'upper-stair', eye: [400, lowerEye, -18], yaw: 0, pitch: .29 },
  { id: 'weaving', eye: [wing.tapestries - 61, upperEye, wing.axis], yaw: Math.PI, pitch: .25 },
  { id: 'maps', eye: [wing.maps - 35, upperEye, wing.axis], yaw: south, pitch: .42 },
  { id: 'chart', eye: [wing.south + 41.25, upperEye, wing.axis], yaw: 0, pitch: .25 },
  { id: 'short-route', eye: [wing.south + 5.5, upperEye, wing.axis], yaw: south, pitch: .12 },
  { id: 'scala', eye: [93, lowerEye, wing.axis], yaw: north, pitch: .26 },
  { id: 'chapel-approach', eye: [73, lowerEye, -5.8], yaw: 0, pitch: .14 },
  { id: 'nozze', eye: [wing.south + 11.442, lowerEye, wing.axis + .65], yaw: 0, pitch: .15 },
  { id: 'library-return', eye: [283, lowerEye, wing.axis], yaw: north, pitch: .15 },
  { id: 'spiral', eye: [437, lowerEye, wing.exit], yaw: 1.05, pitch: -.45 },
  { id: 'momo-well', eye: [441, lowerEye, -57.51], yaw: -.16, pitch: -.38 },
  { id: 'momo-sky', eye: [441, lowerEye, -57.5], yaw: .04, pitch: .82 },
  { id: 'momo-foot', eye: [443, squareEye, wing.exit], yaw: north, pitch: .09 },
  { id: 'stair-right', eye: [43.2675, 1.2, 21.305], yaw: north, pitch: -.23 },
  { id: 'stair-left', eye: [-43.2675, 1.2, 21.305], yaw: south, pitch: -.23 },
  { id: 'exit', eye: [474, squareEye, wing.exit], yaw: south, pitch: .38 },
  { id: 'screen', eye: [chapel.axis, lowerEye, chapel.door - 12], yaw: 0, pitch: .02 },
  { id: 'cantoria', eye: [chapel.axis - 2, lowerEye, chapel.door - 19.45], yaw: 1.94, pitch: .21 },
  { id: 'creation', eye: [chapel.axis, lowerEye, chapel.door - 19.8], yaw: 0, pitch: 1.34 },
  { id: 'altar', eye: [chapel.axis, lowerEye, chapel.door - 26], yaw: 0, pitch: .42 },
];

export function place(x: number, y: number, z: number) {
  if (inRome(z)) {
    if (railArea(x)) return stations.reduce((a, b) =>
      (a.eye[0] - x) ** 2 + (a.eye[2] - z) ** 2 < (b.eye[0] - x) ** 2 + (b.eye[2] - z) ** 2 ? a : b);
    if (Math.hypot(x - castel.x, z - castel.z) < 78) return city.stops[1];
    if (x < palatine.x + 113 && x > palatine.x - 161 && z > palatine.z - 204 && z < palatine.z + 161) return hill;
    if (romanForum(x, z)) return forum;
    let nearest = city.stops[0], distance = Infinity;
    for (const stop of city.stops) {
      const d = (stop.eye[0] - x) ** 2 + (stop.eye[2] - z) ** 2;
      if (d < distance) { nearest = stop; distance = d; }
    }
    return nearest;
  }
  if (x >= wing.gate) return z < -31 ? entry : borgo;
  if (x > 122 && z >= portico) return borgo;
  if (x < 60 || z >= portico) return z >= portico ? square : basilica;
  if (x < 81 && z <= chapel.door) return sistine;
  if (z < -51 || (x >= 113 && x <= 409 && z < -42 && !secondFloor(y)) ||
      (x > 96 && x < wing.south && z > -42)) return library;
  if (x >= wing.candelabra) return entry;
  if (x >= wing.tapestries) return candelabra;
  if (x >= wing.maps) return tapestries;
  return maps;
}

export type Stop = typeof stops[number];

function streetLabel(x: number, z: number) {
  if (x > street[3][0] - 8 || z < street[3][1] - 2) return 'Viale Vaticano';
  if (x > street[2][0] - 2 && z < street[2][1] + 9) return 'Via Leone IV';
  if (x > street[1][0] - 7) return 'Piazza del Risorgimento';
  if (Math.abs(x - 214) < 16) return 'Porta Sant’Anna';
  return x > 150 ? 'Via di Porta Angelica' : borgo.name;
}

const atExit = (x: number, y: number) => x >= spiral.x && y < level.street + 1;

export function positionLabel(stop: Stop, x: number, y: number, z: number) {
  if (stop.id === 'borgo') return streetLabel(x, z);
  if (stop.id === 'entrance' && x < 437) {
    if (x > 429) return z >= -22 ? 'Atrium of the Four Gates' : 'Cortile delle Corazze';
    if (x >= 405) return 'Sculpture passage';
    return secondFloor(y) ? 'Upper landing' : 'Stair to the galleries';
  }
  if (stop.id === 'museums' && x < wing.south) return z < -12 ? 'Short itinerary' : 'Sistine antechamber';
  if (stop.id === 'library') {
    if (atExit(x, y)) return 'Exit to Viale Vaticano';
    if (x > 425) return 'Scala di Giuseppe Momo';
    if (x > wing.libraryEnd) return 'Exit passage';
    if (x > 359) return 'Clementine & Profane galleries';
    if (x > 219) return 'Vatican Library';
    if (x > 142) return 'Christian Museum';
  }
  return stop.name;
}

export function directions(area: Stop, x: number, y: number, z: number, yaw: number, backing: boolean) {
  const heading = backing ? yaw + Math.PI : yaw;
  const towardRome = Math.cos(heading) < -.52;
  const towardsNorth = Math.sin(heading) > .4;
  const towardsSouth = Math.sin(heading) < -.52;
  if (inRome(z)) {
    if (z < 345 && towardRome) return 'Follow the obelisk lamps to Rome. Turn on Sound in Guide for the street ambience.';
    if (z < 757 && Math.abs(x) < 45) return towardRome ? 'Follow the obelisk lamps to Piazza Pia and the Tiber.'
      : 'The avenue leads back to St. Peter’s Square.';
    if (z < 985 && x > -152 && x < 35) return towardsNorth
      ? 'Cross the bridge of angels and enter the open castle gate.'
      : 'North for Castel Sant’Angelo. South for Via di Panico and Via dei Coronari.';
    if (Math.hypot(x - constantine.x, z - constantine.z) < 53)
      return 'The Arch of Constantine stands between the Colosseum and the Palatine entrance.';
    if (Math.hypot(x - pantheon.x, z - pantheon.z) < 24)
      return 'Look up through the oculus. The bronze doorway leads north to Piazza della Rotonda.';
    if (Math.hypot(x - colosseum.x, z - colosseum.z) < 87)
      return 'The arena overlook faces the hypogeum. Retrace the steps to the western arch.';
    switch (castleLevel(x, y - level.street, z)) {
      case 'Dromos':
      case 'Atrium of Hadrian': return 'At the model, turn right onto the spiral ramp. Return through the open doorway for the bridge.';
      case 'Rampa elicoidale': return 'Follow the curve uphill to the Hall of Urns. The downward spiral leads to the entrance.';
      case 'Upper passage':
      case 'Sala delle Urne': return 'Continue through the burial chamber to the stairs. Follow Uscita to go back down the ramp.';
      case 'Courtyard stairs': return 'Follow the turns to the courtyard. The Hall of Urns is below.';
      case 'Cortile dell’Angelo': return 'The terrace stair is beside the angel. The paired arches lead back down to the mausoleum.';
      case 'Palace passage':
      case 'Terrace stairs': return 'Take the switchback stairs up to the terrace or return to the courtyard.';
      case 'Terrazza dell’Angelo': return 'Look west for St. Peter’s. Return through the fenced stair opening.';
    }
    if (area.id === 'palatine' && y > level.street + 19)
      return 'The palace terraces overlook the stadium. Follow the northern edge for views of the Forum.';
    switch (area.id) {
      case 'castel': return x > 34 ? 'Enter the open castle gate facing the bridge of angels.'
        : 'Follow Via di Panico to the antique shops of Via dei Coronari.';
      case 'via': return 'Via dei Coronari runs east from the bridge district to Piazza Navona.';
      case 'navona': return 'Take Corsia Agonale on the east side of the square towards the Pantheon.';
      case 'pantheon': return 'Enter the Pantheon from the north, or head east on Via dei Pastini towards Trevi.';
      case 'trevi': return 'Descend the steps to the pool. For Piazza Venezia, return west along Via delle Muratte to Via del Corso.';
      case 'venezia': return 'Climb the Vittoriano or follow Via dei Fori Imperiali southeast towards the Colosseum.';
      case 'forum': return 'Follow the Via Sacra east from the Forum through the Arch of Titus.';
      case 'colosseum': return 'Enter the Colosseum on the west side and climb to the arena overlook.';
      case 'palatine': return 'Climb from Via di San Gregorio. Take the high path north for the Forum overlook.';
    }
  }
  switch (area.id) {
    case 'square':
      if (x > 65 && z > 190) return towardsNorth ? 'Pass between the columns at the museum sign for Via di Porta Angelica.'
        : 'Return across the oval for the basilica. The museum route leaves through the north colonnade.';
      if (Math.hypot(x, z - centre) < 20) return 'Stand on a stone disc between the obelisk and a fountain to line up the columns.';
      if (Math.hypot(Math.abs(x) - focus, z - centre) < 1.5) return 'Centro del Colonnato. Look along the curved arm: four rows become one.';
      if (towardRome) return z > centre ? 'Pass through the opening between the bollards and follow the avenue to Rome.'
        : 'The obelisk stands between the two fountains in the center of the square.';
      return 'Cross the square for the basilica. Leave by the right colonnade for the museums.';
    case 'basilica':
      if (towardRome && z > 0) return 'The central gate below the Navicella opens onto the steps down to the square.';
      if (towardRome || x > 20) return 'Return through the central bronze doors to the square for the outdoor museum route.';
      if (z > 0) return 'The portico. Continue straight through the central door to enter the nave.';
      return z < -88 ? 'Look up into the cupola. The museums have a separate entrance on Viale Vaticano.'
        : 'Follow the nave to the canopy beneath the dome. The side chapels open off the aisles.';
    case 'borgo': {
      const road = streetLabel(x, z);
      if (road === 'Viale Vaticano') return towardRome ? 'Follow the wall back towards Via Leone IV.'
        : 'Viale Vaticano. Keep the wall on your left to reach the museum entrance.';
      if (road === 'Via Leone IV') return towardsSouth || towardRome ? 'Return along the wall towards Piazza del Risorgimento.'
        : 'Via Leone IV. Bend left with the wall into Viale Vaticano.';
      if (road === 'Piazza del Risorgimento') return towardRome || towardsSouth ? 'Follow the wall towards Via di Porta Angelica.'
        : 'Piazza del Risorgimento. Follow the wall around the bend to Viale Vaticano.';
      return towardsNorth ? 'Via di Porta Angelica. Keep the Vatican wall on your left for the museums.'
        : 'Follow Via di Porta Angelica back through the colonnade into the square.';
    }
    case 'entrance':
      if (x >= wing.gate && z < wing.exit + 4) return 'The marble arch is the exit. The bronze museum entrance is next door.';
      if (x >= wing.gate) return towardRome || towardsNorth ? 'Return outside along Viale Vaticano for St. Peter’s Square.'
        : 'Viale Vaticano. Enter the bronze portal beside the old marble exit.';
      if (x > 437) return towardsNorth ? 'Viale Vaticano is beyond the bronze portal.' : 'Climb to the glass-covered Cortile delle Corazze.';
      if (x > 429) {
        if (towardsNorth || Math.cos(heading) > .52) return 'The glass court leads back to the entrance on Viale Vaticano.';
        return z < -22 ? 'Follow the glass roof to the Atrium of the Four Gates.'
          : 'Follow the arrow through the gate marked Museo Pio Clementino towards the upper galleries.';
      }
      if (x > 405) return towardsNorth ? 'The glass court leads back to Viale Vaticano.'
        : 'Cross the sculpture passage for the stairs up to the Gallery of the Candelabra.';
      return z > -42 ? 'Climb the stairs at the end of the sculpture passage.'
        : 'Turn through the marble doorway into the Gallery of the Candelabra.';
    case 'candelabra': return towardsNorth ? 'The stairs at the end lead down towards the entrance.'
      : 'Pass through the six bays to the Gallery of Tapestries.';
    case 'tapestries': return towardsNorth ? 'Return to the Gallery of the Candelabra.'
      : 'The Gallery of Maps opens beyond the tapestries.';
    case 'museums':
      if (x >= wing.south) return towardsNorth ? 'Continue north towards the tapestries.'
        : 'Follow the painted vault south to the short itinerary stairs.';
      if (x > 96) return towardsNorth ? 'Climb back to the Gallery of Maps.' : 'Short itinerary · Descend to the first floor.';
      if (z < -42 && towardsSouth) return 'Turn left at the foot of the stairs for the Sistine Chapel.';
      if (z < -12) return towardRome ? 'Continue to the red sign, then turn right for the Sistine Chapel.'
        : 'Take the doorway marked Biblioteca for the museum exit, or climb back to the maps.';
      if (x < 81 && towardRome) return 'Turn left through the antechamber for the Library and exit.';
      if (towardsNorth) return 'Turn left at the end of the passage and follow the Library signs.';
      return x > 85 ? 'Follow the red sign through the antechamber for the Sistine Chapel.'
        : 'Enter the Sistine Chapel through the marble portal.';
    case 'library':
      if (x < wing.south) return towardsSouth || towardRome ? 'Follow the red signs back to the Sistine Chapel.'
        : 'Pass under the stairs and enter the Library Galleries beneath the Gallery of Maps.';
      if (atExit(x, y)) return 'The lower bridge leads out through the old marble arch onto Viale Vaticano.';
      if (x > 425) return 'Follow the bronze spiral down to the exit on Viale Vaticano.';
      if (z < -51) return towardsSouth || towardRome ? 'The lower gallery returns towards the Sistine Chapel.'
        : 'Follow the passage to the bronze spiral stair.';
      if (x >= wing.libraryEnd) return towardRome ? 'Turn into the lower galleries to return towards the chapel.'
        : 'Turn left at the end of the galleries for the bronze spiral stair.';
      return towardsNorth ? 'Follow the first-floor collections north to the exit on Viale Vaticano.'
        : 'The Sistine Chapel is at the palace end of the lower galleries.';
    default: return towardRome ? 'Return through the entrance wall and follow the Library signs to the museum exit.'
      : 'Look up past the marble screen for the Creation of Adam.';
  }
}
