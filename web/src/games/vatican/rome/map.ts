import type { Vec2 } from '../../../scene';
import { brush } from '../art';
import { city, inRome, type Stop } from '../route';
import { bridgeLoop, corso, muratte, pilgrimage, romanForum, sacra } from './route';
import { castel, colosseum, constantine, crossings, navona, palatine, pantheon, trevi, venezia } from './sites';
import type { Town } from './plan';
import type { gps } from './gps';
import { entrances, railArea, underground } from './transit/layout';

const paths = [pilgrimage, muratte, corso, bridgeLoop, sacra];
const pinNames = ['Via', 'Castel', 'Navona', 'Pantheon', 'Trevi', 'Venezia', 'Forum', 'Colosseum', 'Palatine'];
const nameOffsets = [[-4, -35], [-5, -36], [-18, 49], [4, -35], [12, -36], [95, 7], [-85, 7], [42, -36], [-45, 50]];

export function cityMap(town: Town, plan: HTMLCanvasElement, compass: HTMLCanvasElement, guidance: ReturnType<typeof gps>) {
  const full = brush(plan), inset = brush(compass);
  const blocks = new Path2D(), roads = new Path2D(), river = new Path2D();
  const segments: { name: string; x: number; z: number; dx: number; dz: number; lengthSq: number }[] = [];
  for (const [, ...ring] of town.blocks) {
    blocks.moveTo(ring[1], -ring[0]);
    for (let i = 2; i < ring.length; i += 2) blocks.lineTo(ring[i + 1], -ring[i]);
    blocks.closePath();
  }
  for (const [name, ...p] of town.roads) {
    roads.moveTo(p[1], -p[0]);
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2], z = p[i - 1], dx = p[i] - x, dz = p[i + 1] - z;
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq > 0) segments.push({ name, x, z, dx, dz, lengthSq });
      roads.lineTo(p[i + 1], -p[i]);
    }
  }
  const [a, b] = town.banks;
  river.moveTo(a[0][1], -a[0][0]);
  for (const [x, z] of a.concat(b.slice().reverse())) river.lineTo(z, -x);
  river.closePath();
  // Cache the city plan, not the route: even at walking scale only a small
  // patch of this raster needs redrawing when the locator moves.
  const atlas = document.createElement('canvas');
  atlas.width = 4100;
  atlas.height = 2480;
  const base = brush(atlas);
  base.translate(0, 530);
  base.fillStyle = '#48524b'; base.fillRect(0, -530, atlas.width, atlas.height);
  base.fillStyle = '#202c2b'; base.fill(blocks);
  base.strokeStyle = '#999580'; base.lineWidth = 2; base.stroke(roads);
  base.fillStyle = '#23556b'; base.fill(river);
  for (const [x, z, rx, rz, yaw] of [[castel.x, castel.z, 52, 52, 0], [colosseum.x, colosseum.z, 76, 93, colosseum.turn],
    [pantheon.x, pantheon.z, 27, 27, 0], [navona.x, navona.z, 110, 18, navona.turn],
    [trevi.x, trevi.z, 13, 24, trevi.turn], [venezia.x, venezia.z, 58, 69, venezia.turn],
    [palatine.x, palatine.z, 120, 157, 0]]) {
    base.beginPath(); base.ellipse(z, -x, rz, rx, -yaw, 0, Math.PI * 2);
    base.fillStyle = '#85775d'; base.fill();
  }
  const route = (g: CanvasRenderingContext2D, path: Vec2[], start = 0) => {
    g.beginPath();
    for (let i = start; i < path.length; i++) g.lineTo(path[i][1], -path[i][0]);
    g.stroke();
  };
  let originX = 0, originY = 0, pixels = 0;
  base.strokeStyle = '#a59976'; base.lineWidth = 12;
  for (const { west, east } of crossings) route(base, [west, east]);
  base.beginPath(); base.ellipse(179, 0, 78, 98, 0, 0, Math.PI * 2);
  base.strokeStyle = '#998363'; base.stroke();
  base.fillStyle = '#958262'; base.fillRect(0, -57, 18, 114);
  base.fillStyle = '#142c26'; base.fillRect(14, -32, 97, 64);
  base.strokeStyle = '#d7c5a891'; base.lineWidth = 3;
  base.setLineDash([13, 9]);
  for (const line of town.border) route(base, line);

  function draw(g: CanvasRenderingContext2D, x: number, z: number, yaw: number, close: boolean) {
    const large = g === full, w = g.canvas.width, h = g.canvas.height;
    const rail = railArea(x);
    if (rail) {
      // Show the interchange on the geographic map, not the straightened
      // track coordinates used by the underground and airport scenes.
      const entry = z > 6075 ? entrances[0] : z > 5420 ? entrances[1] : undefined;
      x = underground(x) && entry ? entry.x : -71;
      z = entry && x !== -71 ? entry.z : 3662;
    }
    const scale = close ? w / (large ? 420 : 157) : w / 4120;
    const left = w / 2 - (close ? z : 1950) * scale, top = h / 2 + (close ? x : -686) * scale;
    if (large) { originX = left; originY = top; pixels = scale; }
    g.fillStyle = '#172525'; g.fillRect(0, 0, w, h);
    g.save();
    g.translate(left, top); g.scale(scale, scale);
    g.drawImage(atlas, 0, -530);
    g.lineWidth = (large ? 5 : 6) / scale;
    g.lineJoin = g.lineCap = 'round';
    for (const path of paths) {
      g.strokeStyle = path === sacra ? '#90dac8' : '#ecc27c';
      route(g, path);
    }
    g.lineWidth = (large ? 3 : 5) / scale;
    g.strokeStyle = '#ffa499';
    for (const lane of town.busways) route(g, lane.path);
    g.strokeStyle = '#92d3ff';
    const metro: Vec2[] = [[-1220, 3023], [-800, 3223], [-71, 3662]];
    route(g, metro);
    if (large) {
      for (const [i, [u, v]] of [...metro, [-173, 643]].entries()) {
        g.beginPath(); g.arc(v, -u, 14 / scale, 0, 2 * Math.PI);
        g.fillStyle = i === 3 ? '#ffa499' : '#92d3ff'; g.fill();
      }
    }
    const line = guidance.route;
    if (!rail && line && guidance.goal) {
      const width = (large ? 6 : 8) / scale;
      for (const [color, size] of [['#081b25', 1.7], ['#54ffdb', 1]] as const) {
        g.strokeStyle = color; g.lineWidth = width * size;
        route(g, line.points, guidance.segment);
      }
      const [gx, gz] = guidance.goal.point;
      g.beginPath(); g.arc(gz, -gx, 14 / scale, 0, 2 * Math.PI);
      g.fillStyle = '#54ffdb'; g.fill();
      g.lineWidth = 4 / scale; g.strokeStyle = '#0d2828'; g.stroke();
    }
    g.restore();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (large) {
      g.font = 'bold 21px system-ui';
      for (const [label, u, v] of [['M', -1220, 3023], ['M', -800, 3223], ['M', -71, 3662], ['40', -173, 643]] as const) {
        g.fillStyle = '#13201c'; g.fillText(label, left + v * scale, top - u * scale);
      }
      g.fillStyle = '#eef8ff';
      g.fillText('Termini', left + 3662 * scale, top + 71 * scale - 34);
      g.fillText('Cavour', left + 3223 * scale + 59, top + 800 * scale);
    }
    for (const [i, { eye }] of city.stops.entries()) {
      const u = left + eye[2] * scale, v = top - eye[0] * scale;
      g.fillStyle = '#f7ddb1';
      g.beginPath(); g.arc(u, v, large ? 14 : 10, 0, 2 * Math.PI); g.fill();
      g.fillStyle = '#19221e'; g.font = 'bold 20px system-ui';
      g.fillText(String(i + 1), u, v);
      if (!large) continue;
      const [dx, dy] = nameOffsets[i];
      g.font = 'bold 24px Georgia, serif';
      g.lineWidth = 5; g.strokeStyle = '#13201c'; g.strokeText(pinNames[i], u + dx, v + dy);
      g.fillStyle = '#fff4dc'; g.fillText(pinNames[i], u + dx, v + dy);
    }
    g.font = 'bold 27px system-ui';
    g.fillStyle = '#fff2cc'; g.fillText('N', large ? w - 30 : w / 2, 30);
    if (rail) {
      g.fillStyle = '#13201ce6'; g.fillRect(0, h - 49, w, 49);
      g.fillStyle = '#fff2cc'; g.font = 'bold 19px system-ui';
      g.fillText('Metro B  /  Bus 40    ·    Termini   →   Fiumicino Airport    32 min', w / 2, h - 25);
      return;
    }
    g.save();
    g.translate(left + z * scale, top - x * scale); g.rotate(yaw - Math.PI / 2);
    g.beginPath();
    g.moveTo(-15, 10); g.lineTo(0, -25); g.lineTo(15, 10); g.lineTo(0, 4); g.closePath();
    g.strokeStyle = '#102e27'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#85fff3'; g.fill();
    g.restore();
  }

  function nearestStreet(x: number, z: number, stop: Stop) {
    if (Math.hypot(stop.eye[0] - x, stop.eye[2] - z) < 12) return stop.name;
    if (Math.hypot(x - constantine.x, z - constantine.z) < 32) return 'Arch of Constantine';
    if (Math.hypot(x + 713, z - 2420) < 51) return 'Trajan’s Forum';
    if (Math.hypot(x + 1284, z - 2777) < 30) return 'Arch of Titus';
    if (Math.hypot(x + 1155, z - 2759) < 57) return 'Basilica of Maxentius';
    if (romanForum(x, z)) return 'Roman Forum';
    if (Math.hypot(x - colosseum.x, z - colosseum.z) < 105) return 'Colosseum';
    if (x < -1407 && x > -1681 && z > 2497 && z < 2862) return 'Palatine Hill';
    if (Math.hypot(x - pantheon.x, z - pantheon.z) < 29) return 'Pantheon';
    if (z < 775 && Math.abs(x - (z - 315) * .042) < 24) return 'Via della Conciliazione';
    if (z > 916 && z < 955 && x >= -113 && x < 39) return 'Ponte Sant’Angelo';
    let nearest = '', distance = 29 ** 2;
    for (const { name, x: u, z: v, dx, dz, lengthSq } of segments) {
      const t = Math.max(0, Math.min(1, ((x - u) * dx + (z - v) * dz) / lengthSq));
      const d = (x - u - t * dx) ** 2 + (z - v - t * dz) ** 2;
      if (d < distance) { nearest = name; distance = d; }
    }
    return nearest || `Near ${stop.name}`;
  }

  let lastX = Infinity, lastZ = Infinity, lastYaw = Infinity, label = '';
  let previous: typeof guidance.route;
  return {
    draw: (x: number, z: number, yaw: number, close: boolean) => draw(full, x, z, yaw, close),
    pin(clientX: number, clientY: number): Vec2 | undefined {
      const box = plan.getBoundingClientRect();
      if (!pixels || !box.width || !box.height) return;
      const u = (clientX - box.left) * plan.width / box.width, v = (clientY - box.top) * plan.height / box.height;
      return [(originY - v) / pixels, (u - originX) / pixels];
    },
    update(x: number, z: number, yaw: number, stop: Stop) {
      if (!inRome(z)) return stop.name;
      const moved = Math.hypot(x - lastX, z - lastZ);
      if (moved > .47 || Math.abs(yaw - lastYaw) > .023 || previous !== guidance.route) {
        previous = guidance.route;
        draw(inset, x, z, yaw, true);
        if (moved > .47) {
          label = nearestStreet(x, z, stop);
          lastX = x; lastZ = z;
        }
        lastYaw = yaw;
      }
      return label;
    },
  };
}
