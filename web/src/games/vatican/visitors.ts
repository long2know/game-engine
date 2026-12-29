import * as THREE from 'three';
import { walked, walkProgress } from '../../engine/walking-path';
import type { Vec2 } from '../../scene';
import { poseFields } from '../../world-snapshot';
import { seed } from './museums-paint';
import { isOutbreak, type Ride } from './ride';
import { seatLikeness, type Crowd } from './rome/crowd';
import type { StreetEdges } from './rome/edges';
import { createFigures, pair, type FigurePose } from './rome/figures';
import { cameraPhone } from './rome/phone-view';
import { cityEdge, streetSeed } from './rome/sites';
import { level } from './route';

interface Visitor extends FigurePose {
  homeX: number; homeZ: number; heading: number;
  dx: number; dz: number; run: number; pace: number; delay: number; phase: number;
  range: number;
  alongside?: Vec2;
  lane?: { width: number; radius: number };
}

const { smoothstep, lerp } = THREE.MathUtils;
const castingRadius = 9;
const sidesteps = [0, .64, -.64, 1.24, -1.24, 1.9, -1.9, 2.52, -2.52, Math.PI]
  .map(a => ({ c: Math.cos(a), s: Math.sin(a) }));

function travel(p: Visitor, time: number) {
  const leg = p.run / p.pace + p.delay;
  const elapsed = time + p.phase * leg, index = Math.floor(elapsed / leg);
  const clock = elapsed - index * leg;
  const along = p.lane ? Math.min(p.run, clock * p.pace) : walkProgress(clock, p.run, p.pace);
  return index % 2 ? p.run - along : along;
}

function pathDistanceSquared(a: Visitor, b: Visitor) {
  const dx = b.homeX - a.homeX, dz = b.homeZ - a.homeZ;
  const reach = a.run + b.run + castingRadius;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return Infinity;
  function distance(p: Visitor, x: number, z: number) {
    const along = THREE.MathUtils.clamp(x * p.dx + z * p.dz, 0, p.run);
    return (x - along * p.dx) ** 2 + (z - along * p.dz) ** 2;
  }
  if (!b.run) return distance(a, dx, dz);
  const det = a.dx * b.dz - b.dx * a.dz;
  const u = dx * b.dz - dz * b.dx, v = dx * a.dz - dz * a.dx;
  const crossing = Math.abs(det) > 1e-7 && u / det >= 0 && u / det <= a.run && v / det >= 0 && v / det <= b.run;
  const nearest = crossing ? 0 : Math.min(distance(a, dx, dz), distance(a, dx + b.dx * b.run, dz + b.dz * b.run),
    distance(b, -dx, -dz), distance(b, a.dx * a.run - dx, a.dz * a.run - dz));
  if (nearest >= castingRadius ** 2) return nearest;
  // Many long paths cross the same point in a piazza. Prefer a distinct
  // face for people passing at the same time over one on a distant leg.
  let meeting = castingRadius ** 2;
  for (let t = 0; t < 90; t += 3) {
    const s = travel(a, t), r = travel(b, t);
    meeting = Math.min(meeting, (dx + r * b.dx - s * a.dx) ** 2 + (dz + r * b.dz - s * a.dz) ** 2);
  }
  return .67 * nearest + .33 * meeting;
}

// A path runs between two stopping places. Derive the pose from simulation
// time so that an unloaded street needs no ticks, and a replay can seek to it.
export class Footpaths {
  private readonly people: Visitor[] = [];
  private readonly random = seed(5489);
  private readonly ground?: FigurePose['ground'];

  constructor(private readonly streets?: StreetEdges) {
    if (streets) this.ground = (x, z) => level.street + streets.ground(x, z);
  }

  // Pass paths, not a render-frame snapshot: the same people take part even
  // if the outbreak starts between frames or the renderer culls distant faces.
  population() {
    return this.people.map(({ id, homeX: x, homeZ: z, dx, dz, run, pace, delay, phase, lane }) =>
      ({ id, x, z, dx, dz, run, pace, delay, phase, turnRadius: lane?.radius }));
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
      homeX: x, homeZ: z, heading: yaw, dx, dz, run, phase, gesture, ground: seat === undefined ? this.ground : undefined,
      pace: .87 + this.random() * .65, delay: .9 + this.random() * 2.8, range: 0,
    };
    if (!run) person.likeness = seatLikeness(person, this.people);
    this.people.push(person);
    return person;
  }

  watch([x, z]: Vec2, yaw: number, seat?: number, gesture?: FigurePose['gesture']) {
    return this.add(x, z, yaw, 0, 0, seat, gesture);
  }

  // The subject walks back to look at the picture, then returns to the
  // mark. Use an ordinary two-leg path, including for the arcade handoff.
  photograph([x, z]: Vec2, [u, v]: Vec2) {
    const yaw = Math.atan2(x - u, v - z);
    const camera = this.watch([x, z], yaw + Math.PI, undefined, 'photo');
    const model = this.add(u, v, yaw, Math.hypot(x - u, z - v) - 1.02, 0, undefined, 'wave');
    if (!model || !camera) return;
    model.pace = Math.min(1.32, model.pace);
    model.delay = 4.9;
    const leg = model.run / model.pace + model.delay;
    model.phase = 2 - (.24 + .56 * this.random()) * model.delay / leg;
    const clock = { leg, hold: model.delay, phase: model.phase };
    camera.portrait = model.portrait = clock;
    pair(camera, model);
  }

  // A moving neighbour can pass several stationary groups. Pick a face
  // once against the whole path, never at draw time or on a camera turn.
  castWalkers() {
    const assigned = this.people.filter(p => !p.run);
    for (const p of this.people) {
      if (!p.run) continue;
      p.likeness = seatLikeness(p, assigned, castingRadius, [], pathDistanceSquared);
      if (!p.gesture && !p.lane && p.run > 15) {
        const task = streetSeed(p.homeX, p.homeZ) % 13;
        if (task === 0) p.gesture = 'read';
        else if (task === 1) p.gesture = 'call';
      }
      assigned.push(p);
    }
  }

  walk([x, z]: Vec2, [u, v]: Vec2, count: number, spread = .48) {
    const yaw = Math.atan2(u - x, z - v), run = Math.hypot(u - x, v - z);
    for (let i = 0; i < count; i++) {
      const back = i % 2, side = (back ? -1 : 1) * spread * (.35 + .8 * this.random());
      const start = (i + .18 + .63 * this.random()) / count;
      this.add(x + side * Math.cos(yaw), z + side * Math.sin(yaw), yaw, run, back ? 2 - start : start);
    }
  }

  // Passing space between the coping and a step is too narrow for
  // overtaking. Keep the walkers in order and round the ends of the
  // path onto the opposite side instead of teleporting at a meeting.
  promenade([x, z]: Vec2, [u, v]: Vec2, count: number, width: number) {
    const yaw = Math.atan2(u - x, z - v), run = Math.hypot(u - x, v - z);
    const lane = { width, radius: Math.min(.54, width * .52) };
    const phase = streetSeed(x, z) / 0x80000000;
    let pace: number | undefined;
    for (let i = 0; i < count; i++) {
      const start = 2 * (i + .15 + .24 * this.random() + .21 * this.random()) / count;
      const walker = this.add(x, z, yaw, run, (start + phase) % 2);
      if (!walker) continue;
      pace ??= Math.min(1.07, walker.pace);
      walker.lane = lane;
      walker.pace = pace;
      walker.delay = Math.PI * lane.radius / pace;
    }
  }

  // The simulation samples the two paths separately, so give both walkers
  // the same clock. Keep the lateral stagger through a stop or replay seek.
  together([x, z]: Vec2, [u, v]: Vec2, width = .88, stagger = 0) {
    const yaw = Math.atan2(u - x, z - v), run = Math.hypot(u - x, v - z);
    const dx = width * Math.cos(yaw) + stagger * Math.sin(yaw);
    const dz = width * Math.sin(yaw) - stagger * Math.cos(yaw);
    const phase = .3 + this.random() * 1.4;
    const a = this.add(x, z, yaw, run, phase);
    const b = this.add(x + dx, z + dz, yaw, run, phase);
    if (!a || !b || Math.abs(a.run - b.run) > .01 ||
        Math.hypot(a.x + dx - b.x, a.z + dz - b.z) > .01) return;
    b.delay = a.delay;
    b.pace = a.pace;
    a.alongside = [dx, dz];
    b.alongside = [-dx, -dz];
    pair(a, b);
    a.gesture = 'chat';
    b.gesture = 'listen';
  }

  collect(out: Visitor[], x: number, z: number, time: number, reach: number, ride?: Ride) {
    for (const p of this.people) {
      if (Math.abs(p.homeX - x) > reach + p.run || Math.abs(p.homeZ - z) > reach + p.run) continue;
      const duration = p.run / p.pace, leg = duration + p.delay;
      const initial = p.phase * leg, elapsed = p.run ? time + initial : 0;
      const index = Math.floor(elapsed / leg);
      const back = index % 2 !== 0, clock = elapsed - index * leg;
      const along = p.lane ? Math.min(p.run, clock * p.pace) : p.run ? walkProgress(clock, p.run, p.pace, p) : 0;
      const advance = back ? p.run - along : along;
      let px = p.homeX + p.dx * advance, pz = p.homeZ + p.dz * advance;
      const turn = p.lane ? Math.max(0, (clock - duration) / p.delay)
        : p.portrait && p.run ? (back ? smoothstep(clock, duration, duration + .85) : smoothstep(clock, leg - 1.06, leg))
          : smoothstep(clock, duration, Math.min(leg, duration + 1.56));
      if (p.lane) {
        const r = back ? -p.lane.radius : p.lane.radius;
        const arc = r * Math.sin(Math.PI * turn), across = r * Math.cos(Math.PI * turn);
        px += p.dx * arc - p.dz * across;
        pz += p.dz * arc + p.dx * across;
      }
      if (p.alongside && p.companion) {
        p.companion.x = px + p.alongside[0];
        p.companion.z = pz + p.alongside[1];
      }
      p.x = px; p.z = pz;
      p.range = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (p.range > reach * reach) continue;
      const direction = p.lane || p.id % 2 === 0 ? -1 : 1;
      p.yaw = p.heading + direction * Math.PI * (Number(back) + turn);
      p.pivot = p.run && !p.lane && turn > 0 && turn < 1 ? direction * turn : undefined;
      // Count only metres since the start of play. Placement along the
      // path is independent of gait phase, including after a whole lap.
      p.distance = p.lane ? time * p.pace : walked(elapsed, initial, leg, p.run, p.pace, along);
      if (p.lane) {
        p.speed = p.pace;
        const bend = Math.max(-clock, Math.min(clock - duration, leg - clock));
        p.curvature = smoothstep(bend, -.24, .16) / p.lane.radius;
      }
      if (p.pose !== 'sit') {
        // Step to the side before meeting a walker or a scooter on the path.
        for (const q of out) if (!p.lane || p.lane !== q.lane)
          giveWay(p, q.x, q.z, p.lane ? .63 : .72);
        if (ride && !ride.riding) giveWay(p, ride.x, ride.z, 1.43);
        if (p.lane && !ride?.riding) passObserver(p, p.lane, x, z);
        else giveWay(p, x, z, ride?.riding ? 1.66 : 1.05);
        // On a narrow promenade the riser beside the path may be low
        // enough to step over, but it cannot support half a walking pose.
        if (p.lane) {
          const across = (p.z - p.homeZ) * p.dx - (p.x - p.homeX) * p.dz;
          const shift = THREE.MathUtils.clamp(across, -p.lane.width, p.lane.width) - across;
          p.x -= p.dz * shift;
          p.z += p.dx * shift;
        }
        let ground = this.streets?.ground(p.x, p.z) ?? 0;
        if (this.streets?.blocked(p.x, p.z, ground, p.lane ? .245 : .3, 1.73)) {
          p.x = px; p.z = pz;
          ground = this.streets.ground(px, pz);
        }
        ground = separate(p, out, ground, x, z, this.streets);
        if (Math.hypot(p.x - x, p.z - z) < (p.lane ? .45 : .58)) continue;
        p.y = ground + level.street;
      }
      out.push(p);
    }
  }
}

// Bend both tracks around the same spectator. Independently pushing
// each walker away would put them in the same place on the return leg.
function passObserver(p: Visitor, { width, radius }: NonNullable<Visitor['lane']>, x: number, z: number) {
  const along = (p.x - x) * p.dx + (p.z - z) * p.dz;
  if (Math.abs(along) >= 2) return;
  const offset = (z - p.homeZ) * p.dx - (x - p.homeX) * p.dz;
  const distance = Math.abs(offset), side = offset < 0 ? -1 : 1;
  if (distance >= radius + .68) return;
  const across = side * ((p.z - p.homeZ) * p.dx - (p.x - p.homeX) * p.dz);
  const track = THREE.MathUtils.clamp(.5 + .5 * across / radius, 0, 1);
  let near = Math.min(width, distance + .68), far = Math.max(-width, Math.min(-radius, distance - .68));
  let shorten = 0;
  if (distance > width - .45) {
    // Both people need the open side of the walkway.
    near = Math.max(-width + .54, distance - .68);
    far = Math.max(-width, near - 2 * radius);
  } else {
    // The spectator can also block the semicircle where the tracks
    // meet. Start the bend early rather than dropping the walker.
    const at = (x - p.homeX) * p.dx + (z - p.homeZ) * p.dz;
    const end = Math.min(at, p.run - at);
    const shift = Math.max(0, Math.min(.94, end + radius + .5)) * (1 - smoothstep(end, .01, .49));
    shorten = at <= p.run / 2 ? shift : -shift;
  }
  const move = side * (lerp(far, near, track) - across);
  const t = THREE.MathUtils.clamp((Math.abs(along) - .6) / 1.4, 0, 1);
  const bend = 1 - smoothstep(t, 0, 1);
  p.x += (p.dx * shorten - p.dz * move) * bend;
  p.z += (p.dz * shorten + p.dx * move) * bend;
  p.yaw -= Math.atan(Math.sign(along) * move * 6 * t * (1 - t) / 1.4);
}

// A wall or a second pedestrian can undo the first sidestep. Try the
// closest clear direction, never moving a seat or crossing a high step.
function separate(p: Visitor, placed: Visitor[], ground: number, x: number, z: number, streets?: StreetEdges) {
  for (const q of placed) {
    const dx = p.x - q.x, dz = p.z - q.z;
    const gap = p.lane && p.lane === q.lane ? .5 : .61;
    if (dx * dx + dz * dz >= gap ** 2 || Math.abs(q.y - ground - level.street) > .5) continue;
    const d = Math.hypot(dx, dz);
    const u = d ? dx / d : -p.dz, v = d ? dz / d : p.dx;
    for (const radius of [.634, .92, 1.18]) for (const { c, s } of sidesteps) {
      const a = q.x + radius * (u * c - v * s), b = q.z + radius * (u * s + v * c);
      if ((a - x) ** 2 + (b - z) ** 2 < .68 ** 2) continue;
      if (p.lane && Math.abs((b - p.homeZ) * p.dx - (a - p.homeX) * p.dz) > p.lane.width) continue;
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
  const side = p.lane ? THREE.MathUtils.clamp(across / .16, -1, 1)
    : Math.abs(across) < .08 ? (p.id % 2 ? 1 : -1) : Math.sign(across);
  const push = side * width * (1 - smoothstep(d, clearance * .6, clearance * (p.lane ? 1.6 : 2)));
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
  // Keep these walks with the shared apron: city paths aren't resident
  // when looking east from the square. Pass through the central rail gap
  // and turn back before the traffic loop, on either side of the swap.
  for (const side of [-1, 1]) {
    crowd.walk([side * 10.4, 249], [side * 15.83, cityEdge - 3.8], 4, .94);
    const x = side * 6.2, z = 277 + side * 1.82;
    const a = crowd.watch([x, z], side * 1.83, undefined, side > 0 ? 'photo' : 'chat');
    const b = crowd.watch([x + side * 1.05, z + .42], -side * 1.08, undefined, 'listen');
    pair(a, b);
  }
  crowd.walk([-18.34, 285.4], [18.4, 280.1], 4, .78);
  crowd.together([2.63, 255.1], [1.38, 285.05]);
  crowd.together([-2.93, 285.1], [-3.81, 258.6]);
  crowd.walk([15.7, 271.3], [-13.13, 262.8], 3, .61);
  crowd.together([-14.1, 268.4], [-8.16, 286.15]);
  crowd.watch([10.64, 284.55], -.48, undefined, 'photo');
  for (const side of [-1, 1]) {
    crowd.together([side * 8.7, 269.3], [side * 14.4, 285.6]);
    crowd.walk([side * 17.52, 284.3], [side * 1.49, 271.5], 4, 1.52);
    crowd.together([side * 11.4, 237.4], [side * 43.23, 211.58]);
    crowd.walk([side * 35.8, 220.83], [side * 15, 256.2], 4, 1.34);
    pair(crowd.watch([side * 19.41, 236.8], side * 1.36, undefined, 'chat'),
      crowd.watch([side * 20.37, 236.33], -side * 1.69, undefined, 'listen'));
  }
  crowd.watch([3.84, 280.46], .83, undefined, 'wave');
  crowd.watch([18.39, 235.64], -.51, undefined, 'photo');
  crowd.castWalkers();
  return crowd;
}

export function visitors(scene: THREE.Scene, high: boolean, crowd?: Crowd) {
  const capacity = crowd ? high ? 80 : 56 : 0;
  const phone = cameraPhone(scene, high);
  const sight = new THREE.Frustum(), view = new THREE.Matrix4(), body = new THREE.Sphere();
  const figures = createFigures(scene, high, capacity + 1, crowd, crowd ? 'street' : 'trail');
  const square = crowd && piazza();
  const nearby: Visitor[] = [];
  const player: FigurePose = { id: 0, x: 0, y: 0, z: 0, yaw: 0, player: true, distance: 0 };
  let travelled = 0, last = -1, facing = 0;
  function place(camera: THREE.Camera, frame: readonly number[], visible: boolean, ride?: Ride, city?: Footpaths,
    reduced?: boolean, rider?: FigurePose) {
    const { car, arcade } = ride ?? {};
    const alpha = frame[11], now = frame[0] + alpha;
    const x = lerp(frame[1], frame[6], alpha), z = lerp(frame[3], frame[8], alpha);
    const y = lerp(frame[2], frame[7], alpha), seconds = reduced ? 0 : now / 60;
    const speed = Math.hypot(frame[6] - frame[1], frame[8] - frame[3]) * 60;
    const look = lerp(frame[4], frame[9], alpha);
    const heading = speed > .05 && !ride?.riding ? Math.atan2(frame[6] - frame[1], frame[3] - frame[8]) : look;
    if (last < 0 || now <= 0 || now < last || rider || ride?.riding || car?.driving || car?.busy) {
      travelled = 0;
      facing = heading;
    } else if (frame[poseFields.grounded]) travelled += speed * (now - last) / 60;
    const delta = heading - facing;
    facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-.24 * Math.max(0, now - last)));
    last = now;
    figures.begin(seconds, camera.position);
    phone.begin(camera);
    const transfer = car?.phase === 'exiting' ? 1 - car.progress : car?.phase === 'entering' ? car.progress : 0;
    if (rider) {
      rider.firstPerson = !visible;
      figures.place(rider);
    } else if ((visible || ride?.riding) && !car?.driving && transfer < .7) {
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
      figures.place({ ...actor, id: actor.id < 0 ? 1999 - actor.id : actor.id, formerDriver: actor.id < 0 && !arcade.zombies,
        speed: chase ? 1.25 : 0, zombie: arcade.zombies && actor.stamina > 0 });
      count++;
    }
    if (!isOutbreak(ride)) {
      if (z < cityEdge + reach) square?.collect(nearby, x, z, seconds, reach, ride);
      city?.collect(nearby, x, z, seconds, reach, ride);
    }
    if (nearby.length > capacity - count) {
      // Keep neighbours close enough to cast shadows and fill mirrors.
      // Spend the remaining budget looking down the street, not behind
      // the camera. Leave a margin for a turn or a passing shoulder.
      sight.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const near = car?.driving || ride?.riding ? 10 : 4.25;
      for (const person of nearby) {
        if (person.range <= near ** 2) continue;
        body.center.set(person.x, person.y + .94, person.z);
        body.radius = 1.19 + .082 * Math.sqrt(person.range);
        if (!sight.intersectsSphere(body)) person.range += reach ** 2;
      }
      nearby.sort((a, b) => a.range - b.range);
    }
    for (const person of nearby) {
      if (count === capacity) break;
      if (car && (car.driving || car.busy) && Math.hypot(person.x - car.x, person.z - car.z) < 2.68) continue;
      figures.place(person, phone.offer);
      count++;
    }
    figures.end();
    return count;
  }
  return { place, phone };
}
