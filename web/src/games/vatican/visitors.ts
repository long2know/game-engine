import * as THREE from 'three';
import type { Vec2 } from '../../scene';
import { poseFields } from '../../world-snapshot';
import { seed } from './museums-paint';
import { isOutbreak, type Ride } from './ride';
import { seatLikeness, type Crowd } from './rome/crowd';
import type { StreetEdges } from './rome/edges';
import { createFigures, type FigurePose } from './rome/figures';
import { level } from './route';

interface Visitor extends FigurePose {
  homeX: number; homeZ: number; heading: number;
  dx: number; dz: number; run: number; pace: number; delay: number; phase: number;
  range: number;
}

const { smoothstep, lerp } = THREE.MathUtils;
const sidesteps = [0, .64, -.64, 1.24, -1.24, 1.9, -1.9, 2.52, -2.52, Math.PI]
  .map(a => ({ c: Math.cos(a), s: Math.sin(a) }));

// A path runs between two stopping places. Derive the pose from simulation
// time so that an unloaded street needs no ticks, and a replay can seek to it.
export class Footpaths {
  private readonly people: Visitor[] = [];
  private readonly random = seed(5489);

  constructor(private readonly streets?: StreetEdges) {}

  // Pass paths, not a render-frame snapshot: the same people take part even
  // if the outbreak starts between frames or the renderer culls distant faces.
  population() {
    return this.people.map(({ id, homeX: x, homeZ: z, dx, dz, run, pace, delay, phase }) =>
      ({ id, x, z, dx, dz, run, pace, delay, phase }));
  }

  private add(x: number, z: number, yaw: number, run: number, phase: number, seat?: number, gesture?: FigurePose['gesture']) {
    const dx = Math.sin(yaw), dz = -Math.cos(yaw);
    if (this.streets && seat === undefined) {
      // A shop sign, flower tub or angled facade can split a sidewalk.
      // Turn back before it instead of vanishing into the obstruction.
      let start = 0, longest = -1, from = 0;
      const n = Math.ceil(run / .39);
      for (let i = 0; i <= n; i++) {
        const d = n ? i * run / n : 0, a = x + dx * d, b = z + dz * d;
        if (this.streets.blocked(a, b, this.streets.ground(a, b), .42, 1.79)) start = d + .41;
        else if (d - start > longest) {
          longest = d - start;
          from = start;
        }
      }
      if (longest < (run ? 3 : 0)) return;
      x += from * dx; z += from * dz; run = longest;
    }
    const id = this.people.length + (this.streets ? 1000 : 1);
    const person: Visitor = {
      id, x, y: (seat ?? 0) + level.street, z, yaw, pose: seat === undefined ? 'stand' : 'sit',
      homeX: x, homeZ: z, heading: yaw, dx, dz, run, phase, gesture,
      pace: .87 + this.random() * .65, delay: .9 + this.random() * 2.8, range: 0,
    };
    if (seat !== undefined) person.likeness = seatLikeness(person, this.people);
    this.people.push(person);
  }

  watch([x, z]: Vec2, yaw: number, seat?: number, gesture?: FigurePose['gesture']) {
    this.add(x, z, yaw, 0, 0, seat, gesture);
  }

  walk([x, z]: Vec2, [u, v]: Vec2, count: number, spread = .48) {
    const yaw = Math.atan2(u - x, z - v), run = Math.hypot(u - x, v - z);
    for (let i = 0; i < count; i++) {
      const back = i % 2, side = (back ? -1 : 1) * spread * (.35 + .8 * this.random());
      const start = (i + .18 + .63 * this.random()) / count;
      this.add(x + side * Math.cos(yaw), z + side * Math.sin(yaw), yaw, run, back ? 2 - start : start);
    }
  }

  collect(out: Visitor[], x: number, z: number, time: number, reach: number, ride?: Ride) {
    for (const p of this.people) {
      if (Math.abs(p.homeX - x) > reach + p.run || Math.abs(p.homeZ - z) > reach + p.run) continue;
      const duration = p.run / p.pace, leg = duration + p.delay;
      const t = p.run ? (time + p.phase * leg) % (2 * leg) : 0;
      const back = t >= leg, clock = back ? t - leg : t;
      const along = Math.min(p.run, clock * p.pace);
      const advance = back ? p.run - along : along;
      const px = p.homeX + p.dx * advance, pz = p.homeZ + p.dz * advance;
      p.x = px; p.z = pz;
      p.range = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (p.range > reach * reach) continue;
      p.yaw = p.heading + Math.PI * (Number(back) + (p.run ? smoothstep(clock, duration, leg) : 0));
      p.distance = (back ? p.run : 0) + along;
      p.speed = p.pace * smoothstep(Math.min(clock, duration - clock), 0, .31);
      if (p.pose !== 'sit') {
        // Step to the side before meeting a walker or a scooter on the path.
        for (const q of out) if (Math.abs(q.x - p.x) < .78) giveWay(p, q.x, q.z, .72);
        if (ride && !ride.riding) giveWay(p, ride.x, ride.z, 1.43);
        giveWay(p, x, z, ride?.riding ? 1.66 : 1.05);
        let ground = this.streets?.ground(p.x, p.z) ?? 0;
        if (this.streets?.blocked(p.x, p.z, ground, .3, 1.73)) {
          p.x = px; p.z = pz;
          ground = this.streets.ground(px, pz);
        }
        ground = separate(p, out, ground, x, z, this.streets);
        if (Math.hypot(p.x - x, p.z - z) < .58) continue;
        p.y = ground + level.street;
      }
      out.push(p);
    }
  }
}

// A wall or a second pedestrian can undo the first sidestep. Try the
// closest clear direction, never moving a seat or crossing a high step.
function separate(p: Visitor, placed: Visitor[], ground: number, x: number, z: number, streets?: StreetEdges) {
  for (const q of placed) {
    const dx = p.x - q.x, dz = p.z - q.z;
    if (dx * dx + dz * dz >= .61 ** 2 || Math.abs(q.y - ground - level.street) > .5) continue;
    const d = Math.hypot(dx, dz);
    const u = d ? dx / d : -p.dz, v = d ? dz / d : p.dx;
    for (const radius of [.634, .92, 1.18]) for (const { c, s } of sidesteps) {
      const a = q.x + radius * (u * c - v * s), b = q.z + radius * (u * s + v * c);
      if ((a - x) ** 2 + (b - z) ** 2 < .68 ** 2) continue;
      const h = streets?.ground(a, b) ?? 0;
      if (Math.abs(h - ground) > .18 || streets?.blocked(a, b, h, .3, 1.73)) continue;
      if (placed.some(n => (n.x - a) ** 2 + (n.z - b) ** 2 < .588 ** 2 &&
          Math.abs(n.y - h - level.street) < .5)) continue;
      p.x = a; p.z = b;
      return h;
    }
  }
  return ground;
}

function giveWay(p: Visitor, x: number, z: number, clearance: number) {
  const dx = p.x - x, dz = p.z - z;
  if (Math.abs(dx) > clearance * 2 || Math.abs(dz) > clearance * 2) return;
  if (!p.run) {
    const distance = Math.hypot(dx, dz);
    if (distance < clearance) {
      const pad = clearance - distance;
      p.x += pad * (distance ? dx / distance : -p.dz);
      p.z += pad * (distance ? dz / distance : p.dx);
    }
    return;
  }
  const across = dz * p.dx - dx * p.dz;
  const width = clearance - Math.abs(across);
  if (width <= 0) return;
  const d = Math.abs(dx * p.dx + dz * p.dz);
  const side = Math.abs(across) < .08 ? (p.id % 2 ? 1 : -1) : Math.sign(across);
  const push = side * width * (1 - smoothstep(d, clearance * .6, clearance * 2));
  p.x -= p.dz * push;
  p.z += p.dx * push;
}

function piazza() {
  const crowd = new Footpaths();
  for (const side of [-1, 1]) {
    crowd.walk([side * 5, 50], [side * 7, 258], 17, 1.4);
    crowd.walk([side * 12, 254], [side * 61, 210], 8, 1.2);
    crowd.walk([side * 15, 128], [side * 54, 155], 8, 1.1);
    crowd.walk([side * 68, 142], [side * 68, 202], 7);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      crowd.watch([side * 50.5 + 11 * Math.cos(a), 179 + 11 * Math.sin(a)], a - Math.PI / 2);
    }
    crowd.watch([side * 8, 187], -.7 * side);
    crowd.watch([side * 8.84, 187.46], -1.04 * side);
    crowd.watch([side * 15, 67], -.24 * side);
    crowd.walk([side * 12, 45], [side * 51, 45], 6);
  }
  return crowd;
}

export function visitors(scene: THREE.Scene, high: boolean, crowd: Crowd) {
  const capacity = high ? 80 : 38;
  const figures = createFigures(scene, high, capacity + 1, crowd), square = piazza();
  const nearby: Visitor[] = [];
  const player: FigurePose = { id: 0, x: 0, y: 0, z: 0, yaw: 0, player: true, distance: 0 };
  let travelled = 0, last = -1, facing = 0;
  return (camera: THREE.Camera, frame: readonly number[], visible: boolean, ride?: Ride, city?: Footpaths, reduced?: boolean) => {
    const { car, arcade } = ride ?? {};
    const alpha = frame[11], now = frame[0] + alpha;
    const x = lerp(frame[1], frame[6], alpha), z = lerp(frame[3], frame[8], alpha);
    const y = lerp(frame[2], frame[7], alpha), seconds = reduced ? 0 : now / 60;
    const speed = Math.hypot(frame[6] - frame[1], frame[8] - frame[3]) * 60;
    const look = lerp(frame[4], frame[9], alpha);
    const heading = speed > .05 && !ride?.riding ? Math.atan2(frame[6] - frame[1], frame[3] - frame[8]) : look;
    if (last < 0 || now <= 0 || now < last || ride?.riding || car?.driving || car?.busy) {
      travelled = 0;
      facing = heading;
    } else if (frame[poseFields.grounded]) travelled += speed * (now - last) / 60;
    const delta = heading - facing;
    facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-.24 * Math.max(0, now - last)));
    last = now;
    figures.begin(seconds, camera.position);
    const transfer = car?.phase === 'exiting' ? 1 - car.progress : car?.phase === 'entering' ? car.progress : 0;
    if ((visible || ride?.riding) && !car?.driving && transfer < .7) {
      player.firstPerson = !visible;
      player.x = ride?.riding ? ride.x : x;
      player.y = ride?.riding ? ride.chassisY : y;
      player.z = ride?.riding ? ride.z : z;
      player.pose = ride?.riding ? 'ride' : 'stand';
      player.yaw = ride?.riding ? ride.yaw : arcade ? look : facing;
      player.pitch = ride?.pitch; player.lean = ride?.lean; player.steer = ride?.steer;
      player.braking = ride?.braking;
      player.crouch = frame[poseFields.crouched]; player.distance = travelled; player.speed = speed;
      player.pull = undefined;
      player.punch = arcade?.punch;
      player.stun = arcade?.stun;
      if (car?.busy) {
        const s = Math.sin(car.yaw), c = Math.cos(car.yaw);
        const moving = car.phase === 'pulling' ? 0 : smoothstep(transfer, .2, .76);
        const across = lerp(-car.width / 2 - .755, car.seat.x, moving);
        const along = lerp(-car.doorZ, -car.seat.z - .11, moving);
        player.x = car.x + c * across + s * along;
        player.z = car.z + s * across - c * along;
        player.y = lerp(car.y, car.y + car.seat.y - 1.24, moving);
        player.crouch = moving;
        player.yaw = car.yaw + (1 - moving) * Math.PI / 2;
        player.speed = 0;
        if (car.phase === 'pulling' && car.progress >= .25) {
          const t = smoothstep(car.progress, .25, .84);
          const u = lerp(car.seat.x, across, t), v = lerp(-car.seat.z - .11, 1.17 - car.doorZ, t);
          const dx = c * (u - across) + s * (v - along), dz = s * (u - across) - c * (v - along);
          player.yaw = Math.atan2(dx, -dz);
          player.pull = (car.progress - .25) / .75;
          figures.place({ id: 2000 + car.id, x: player.x + dx, y: player.y, z: player.z + dz,
            yaw: player.yaw + Math.PI, pulled: player.pull, zombie: arcade?.zombies });
        }
      }
      figures.place(player);
    }
    nearby.length = 0;
    const reach = high ? 110 : 68;
    let count = car?.phase === 'pulling' && car.progress >= .25 ? 1 : 0;
    if (arcade) for (const actor of arcade.actors) {
      const distance = Math.hypot(actor.x - x, actor.z - z);
      if (distance > reach || distance < .54 || !actor.stamina && !actor.stun && !arcade.zombies ||
          car?.driving && distance < 2.46 && !actor.stamina) continue;
      const chase = actor.stamina && distance > (car?.driving || ride?.riding ? 1.56 : 1.12);
      figures.place({ ...actor, id: actor.id < 0 ? 1999 - actor.id : actor.id,
        speed: chase ? 1.25 : 0, zombie: arcade.zombies && actor.stamina > 0 });
      count++;
    }
    if (!isOutbreak(ride)) {
      if (z < 258 + reach) square.collect(nearby, x, z, seconds, reach, ride);
      city?.collect(nearby, x, z, seconds, reach, ride);
    }
    if (nearby.length > capacity - count) nearby.sort((a, b) => a.range - b.range);
    for (const person of nearby) {
      if (count === capacity) break;
      if (car && (car.driving || car.busy) && Math.hypot(person.x - car.x, person.z - car.z) < 2.68) continue;
      figures.place(person);
      count++;
    }
    figures.end();
    return count;
  };
}
