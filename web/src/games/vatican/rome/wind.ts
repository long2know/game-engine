export type DebrisKind = 'leaf' | 'paper' | 'wrapper';
type XZ = { x: number; z: number };
type Player = XZ & { y?: number };
type WindField = (x: number, z: number, time: number, out: XZ) => void;

export interface StreetDebris {
  kind: DebrisKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  grounded: boolean;
  phase: number;
  load: number;
}

const hz = 60, dt = 1 / hz, gravity = 9.81, turn = Math.PI * 2;
const maxSteps = 8, curb = .04;
const materials = {
  leaf:    { drag: 1.46, fall: 3.1, friction: .114, lift: 2.46, flutter: 14, tumble: 3.6 },
  paper:   { drag: 1.04, fall: 2.2, friction: .128, lift: 1.62, flutter: 9, tumble: 2.2 },
  wrapper: { drag: 1.78, fall: 3.7, friction: .103, lift: 2.92, flutter: 18, tumble: 7.5 },
};

// Flat in XZ, with YXZ angles in radians. Y is the contact point before mesh clearance.
export function createDebris(kind: DebrisKind, x: number, y: number, z: number, seed: number): StreetDebris {
  const phase = seed * 17.47 % turn;
  return {
    kind, x, y, z, vx: 0, vy: 0, vz: 0, yaw: seed * 13.63 % turn, pitch: 0, roll: 0,
    grounded: false, phase, load: 1 + .18 * Math.sin(seed * 23.73),
  };
}

// Two travelling gust fronts, with a slower change of direction. Metres/second.
export function sampleStreetWind(x: number, z: number, time: number, out: XZ) {
  const eddy = Math.sin(2.03 * time - .51 * x + .23 * z);
  const gust = Math.max(0, .64 * Math.sin(.83 * time - .19 * x - .07 * z) + .36 * eddy);
  const speed = .62 + .32 * Math.sin(.57 * time + .12 * x + .21 * z) + 3.38 * gust * gust;
  const heading = .62 + .84 * Math.sin(.45 * time - .13 * x + .1 * z) + .36 * eddy;
  out.x = speed * Math.cos(heading);
  out.z = speed * Math.sin(heading);
  return out;
}

export function createStreetWind(
  heightAt: (x: number, z: number) => number,
  blocked: (x: number, z: number, y: number) => boolean,
  windAt: WindField = sampleStreetWind,
) {
  const air = { x: 0, z: 0 };
  const wake = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0 };
  let last = NaN, tracking = false, px = 0, py = 0, pz = 0;

  function reset() {
    last = NaN;
    tracking = false;
  }

  // Feet displace air outwards and entrain a little of it in the direction of travel.
  function stir(b: StreetDebris) {
    const dx = b.x - wake.x, dz = b.z - wake.z;
    const near = 1 - (dx * dx + dz * dz + 2 * (b.y - wake.y) ** 2) / 1.44;
    if (near <= 0) return 0;
    const strength = near * near * wake.speed;
    const outward = strength / Math.sqrt(.05 + dx * dx + dz * dz);
    air.x += dx * outward + .28 * near * wake.vx;
    air.z += dz * outward + .28 * near * wake.vz;
    return strength;
  }

  function tryMove(b: StreetDebris, x: number, z: number, y: number) {
    const surface = heightAt(x, z);
    if (surface > y + curb || blocked(x, z, Math.max(surface, y))) return;
    b.x = x; b.z = z;
    return surface;
  }

  function move(b: StreetDebris, floor: number) {
    const y = b.y + b.vy * dt;
    if (b.vx || b.vz) {
      const x = b.x + b.vx * dt, z = b.z + b.vz * dt;
      let surface = tryMove(b, x, z, y);
      if (surface === undefined && b.vx && b.vz) {
        // Try sliding along the wall instead of stopping both components.
        surface = tryMove(b, x, b.z, y);
        if (surface !== undefined) b.vz = 0;
        else {
          surface = tryMove(b, b.x, z, y);
          b.vx = 0;
        }
      }
      if (surface === undefined) b.vx = b.vz = 0;
      else floor = surface;
    }
    b.grounded = y <= floor + (b.grounded ? curb : 0);
    b.y = b.grounded ? floor : y;
    if (b.grounded) b.vy = 0;
  }

  function step(b: StreetDebris, time: number) {
    const m = materials[b.kind];
    const floor = heightAt(b.x, b.z);
    b.grounded = b.y <= floor && b.vy <= 0;
    if (b.grounded) { b.y = floor; b.vy = 0; }
    windAt(b.x, b.z, time, air);
    const updraft = wake.speed ? stir(b) : 0;
    const rx = air.x - b.vx, rz = air.z - b.vz;
    const pressure = rx * rx + rz * rz;
    const flutter = Math.sin(time * m.flutter / b.load + b.phase);
    const lift = (pressure * m.lift * (1 + .14 * flutter) + 4 * updraft) / b.load;
    if (b.grounded && lift > gravity) {
      // A curled edge catches the gust. Once clear, drag quickly cuts the relative wind.
      b.vy = Math.min(2.4, .65 + .12 * (lift - gravity));
      b.grounded = false;
    }
    const drag = Math.min(1, dt * m.drag * Math.sqrt(pressure) * (b.grounded ? .24 : 1) / b.load);
    const side = b.grounded ? 0 : .36 * flutter;
    b.vx += drag * (rx - side * rz);
    b.vz += drag * (rz + side * rx);
    const horizontal = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
    const friction = b.grounded ? gravity * m.friction * b.load * dt : 0;
    if (horizontal <= friction) {
      b.vx = b.vz = 0;
      if (b.grounded && !b.pitch && !b.roll) return;
    } else {
      const scale = Math.min(5, horizontal - friction) / horizontal;
      b.vx *= scale;
      b.vz *= scale;
    }
    if (!b.grounded) {
      const resistance = m.fall * b.vy * Math.abs(b.vy) / b.load;
      b.vy += (Math.min(.9 * gravity, .48 * lift) - gravity - resistance) * dt;
      b.vy = Math.max(-4, Math.min(2.4, b.vy));
    }

    move(b, floor);

    const spin = Math.cos(b.phase) < 0 ? -1 : 1;
    const slide = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
    b.yaw = (b.yaw + dt * spin * (b.grounded ? slide * 2 : m.tumble + flutter)) % turn;
    if (b.grounded) {
      b.pitch = Math.abs(b.pitch) < .002 ? 0 : b.pitch * .72;
      b.roll = Math.abs(b.roll) < .002 ? 0 : b.roll * .72;
    } else {
      b.pitch = (b.pitch + Math.PI + dt * (spin * m.tumble + 4 * flutter) + turn) % turn - Math.PI;
      b.roll += (.74 * flutter - b.roll) * .19;
    }
  }

  // Absolute simulation seconds; player.y is foot height, not the camera's eye.
  function update(time: number, bodies: readonly StreetDebris[], player?: Player) {
    if (!Number.isFinite(time)) throw new Error('Street motion needs finite simulation time.');
    if (time === last) return;
    const elapsed = time - last;
    const x = player?.x ?? 0, z = player?.z ?? 0, y = player?.y ?? (player ? heightAt(x, z) : 0);
    if (elapsed > 0) {
      wake.vx = (x - px) / elapsed;
      wake.vz = (z - pz) / elapsed;
      const speed = player && tracking && elapsed <= .25 ? Math.sqrt(wake.vx ** 2 + wake.vz ** 2) : 0;
      // Cap the stronger wake from a passing scooter; ignore teleports.
      wake.speed = speed > .2 && speed < 21 ? Math.min(speed, 6) : 0;
      const end = Math.floor(time * hz + 1e-7);
      const steps = Math.min(maxSteps, end - Math.floor(last * hz + 1e-7));
      for (let i = steps - 1; i >= 0; i--) {
        const now = (end - i) / hz, f = (now - last) / elapsed;
        wake.x = px + f * (x - px);
        wake.y = py + f * (y - py);
        wake.z = pz + f * (z - pz);
        for (let j = 0; j < bodies.length; j++) step(bodies[j], now);
      }
    }
    last = time;
    tracking = !!player;
    px = x; py = y; pz = z;
  }
  return { update, reset };
}
