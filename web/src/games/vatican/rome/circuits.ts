import type { Vec2 } from '../../../scene';

// Each survey point is the intersection of two right-hand lane tangents.
// Replace the corner with a circular arc, leaving the straights implicit.
function lane(corners: [x: number, z: number, radius: number][]): Vec2[] {
  const angles = corners.map(([x, z], i) => {
    const [u, v] = corners[(i + 1) % corners.length];
    return Math.atan2(v - z, u - x);
  });
  return corners.flatMap(([x, z, radius], i) => {
    const start = angles[(i + angles.length - 1) % angles.length];
    const delta = angles[i] - start, turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const r = Math.sign(turn) * radius, trim = r * Math.tan(turn / 2);
    const cx = x - trim * Math.cos(start) - r * Math.sin(start);
    const cz = z - trim * Math.sin(start) + r * Math.cos(start);
    const steps = Math.ceil(Math.abs(turn) * radius / 1.5);
    return Array.from({ length: steps + 1 }, (_, j): Vec2 => {
      const a = start + turn * j / steps;
      return [cx + r * Math.sin(a), cz - r * Math.cos(a)];
    });
  });
}

// Lungotevere Tor di Nona → Zanardelli → Maschera d'Oro → Via del Mastro.
const tevere = lane([
  [-106.4, 1042.2, 10], [-96.2, 1105, 180], [-81.7, 1169.9, 300], [-72.7, 1206, 300],
  [-54.4, 1268.5, 300], [-14.6, 1370, 10.5], [-73.6, 1395.8, 120],
  [-147.7, 1433.8, 6.3], [-147.9, 1417, 70], [-155.8, 1307.3, 23], [-151.4, 1292.8, 12],
  [-142.8, 1285.1, 9], [-74.4, 1276.7, 6.6], [-80.3, 1240, 90], [-92, 1171.7, 170],
  [-99.1, 1105.6, 7], [-139, 1121.6, 50], [-157.8, 1126.1, 8], [-163.35, 1046.85, 7.2],
]);

// Largo Argentina → Via del Plebiscito → Piazza Venezia → Botteghe Oscure.
const venezia = lane([
  [-704.1, 1839.5, 24], [-700.1, 1851.5, 21], [-698.45, 1940, 180],
  // Run parallel to the tight façade at Gesù before the lane opens out beside the walk.
  [-695.29, 1993, 70], [-690.9, 2008, 120], [-683.8, 2031.5, 140], [-665.25, 2085.6, 170],
  [-626.6, 2223.5, 12], [-711.3, 2247.9, 240],
  [-750.7, 2258.2, 12], [-766, 2224, 24], [-772.9, 2193, 40], [-785.8, 2169.35, 38],
  [-815.5, 2152.3, 7.8], [-798.3, 2140.5, 14], [-796.35, 2126, 24], [-805.8, 2076.4, 54],
  [-812.4, 1925.9, 290], [-817.3, 1852.2, 240], [-817.8, 1770.9, 12.5], [-699.5, 1773.6, 10.8],
  [-703.8, 1797.1, 26],
]);

// Via di San Gregorio and Via Celio Vibenna have separate carriageways.
const celio = lane([
  [-1735.8, 2886.7, 6], [-1598.6, 2915.3, 210], [-1520.8, 2932.1, 42], [-1450.6, 3002.5, 108],
  [-1453, 3148, 98], [-1435, 3198.35, 42], [-1398.3, 3219, 46], [-1337.6, 3237.2, 105],
  [-1298.6, 3257.8, 6], [-1292.5, 3246.1, 6], [-1340, 3224.4, 119], [-1441.5, 3192.1, 76],
  [-1438.1, 3001.9, 115], [-1516, 2923.5, 55], [-1597, 2904.7, 210], [-1733.1, 2874.2, 6],
]);

export const circuits: Vec2[][] = [tevere, venezia, celio];
