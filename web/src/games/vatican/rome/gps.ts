import type { Vec2 } from '../../../scene';
import type { Ride } from '../ride';
import type { createNavigation, NavigationRoute } from './navigation';

export interface PilotBridge {
  DriveRoute(points: number[]): boolean;
  StopPilot(): void;
  Pilot(): number;
}

export interface Destination {
  name: string;
  point: Vec2;
}

// Same order as PilotStatus in Simulation. Route guidance stays on when
// the driver takes over: cancelling the route is a separate action.
const statuses = ['manual', 'driving', 'yielding', 'arrived', 'blocked', 'impact'] as const;
const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const bearing = (a: Vec2, b: Vec2) => Math.atan2(b[0] - a[0], a[1] - b[1]);
const format = (metres: number) => metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.ceil(metres)} m`;

export function directions(route: NavigationRoute, goal: Destination) {
  const { points } = route;
  const turns: { at: number; delta: number }[] = [];
  const lengths = [0];
  let reference = 0;
  for (let i = 1; i < points.length; i++) {
    const yaw = bearing(points[i - 1], points[i]);
    const delta = angle(yaw - reference);
    if (i > 1 && Math.abs(delta) >= .58) turns.push({ at: lengths[i - 1], delta });
    reference = yaw;
    lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  }
  const finish = points[points.length - 1];
  const walk = distance(finish, goal.point);
  let segment = 0;
  return (here: Vec2, yaw: number) => {
    let nearest = distance(here, finish), along = route.length, road = yaw;
    for (let i = Math.max(segment - 2, 0); i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
      const length = lengths[i + 1] - lengths[i];
      if (!length) continue;
      const t = Math.max(0, Math.min(1, ((here[0] - a[0]) * dx + (here[1] - a[1]) * dz) / (length * length)));
      const gap = Math.hypot(here[0] - a[0] - t * dx, here[1] - a[1] - t * dz);
      if (gap > nearest) continue;
      nearest = gap;
      along = lengths[i] + length * t;
      segment = i;
      road = bearing(a, b);
    }
    const left = Math.max(route.length - along, distance(here, finish));
    const turn = turns.find(t => t.at > along + .7);
    let cue = 'Continue ahead';
    if (left < 3) cue = walk > 3 ? `End of road · ${format(walk)} to the pin` : 'Arrived';
    else if (Math.abs(angle(road - yaw)) > 2.18) cue = 'Turn around';
    else if (turn && turn.at - along < 170) {
      const direction = turn.delta > 0 ? 'right' : 'left';
      cue = `Turn ${direction} in ${format(turn.at - along)}`;
    } else if (left < 60) cue = 'Destination ahead';
    return { cue, left, nearest, segment };
  };
}

export function gps(bridge: PilotBridge) {
  let goal: Destination | undefined, route: NavigationRoute | undefined, guide: ReturnType<typeof directions> | undefined;
  let find: ReturnType<typeof createNavigation> | undefined;
  let here: Vec2 = [0, 0], heading = 0, tick = 0, lastPlan = 0, width = 0, plannedWidth = 0;
  let message = '', next = '', auto = false, canDrive = false, warningUntil = 0, segment = 0;
  function stop() {
    if (auto) bridge.StopPilot();
    auto = false;
  }
  function clear() {
    stop();
    route = goal = guide = undefined;
    message = next = '';
    warningUntil = segment = 0;
  }
  function plan(target: Destination, drive = false) {
    clear();
    if (!find) { message = 'GPS is available on the streets of Rome.'; return false; }
    if (drive && !canDrive) { message = 'Get into a working vehicle in Explore first.'; return false; }
    lastPlan = tick;
    plannedWidth = width;
    const path = find(here, target.point, width);
    if (!path) { message = 'No clear route. Move to an open street or choose another destination.'; return false; }
    goal = target;
    route = path;
    guide = directions(path, goal);
    if (path.length < 3) {
      message = guide(here, heading).cue;
      return true;
    }
    if (drive) {
      auto = bridge.DriveRoute(path.points.flat());
      if (!auto) { message = 'Self-drive unavailable. Follow the route manually.'; return false; }
    }
    message = `${goal.name} · ${format(path.length)}`;
    return true;
  }
  function update(x: number, z: number, yaw: number, at: number, ride?: Ride, search?: typeof find) {
    const car = ride?.car?.driving ? ride.car : undefined;
    const mount = car ?? (ride?.riding ? ride : undefined);
    here = [x, z];
    heading = mount?.yaw ?? yaw;
    tick = at;
    width = car ? car.width / 2 + .16 : mount ? .53 : .29;
    find = search;
    canDrive = !!mount && !mount.damage?.wreckTick && !ride?.arcade;
    if (!find || !ride) {
      if (goal) clear();
      return;
    }
    if (!guide || !goal) return;
    if (auto) {
      const status = statuses[bridge.Pilot()];
      if (!status) throw new Error('Unknown self-drive status.');
      if (status !== 'driving' && status !== 'yielding') {
        auto = false;
        if (status === 'impact' || status === 'blocked') {
          // Refresh the directions from the stopped pose, but never restart
          // the driver after a collision or a blocked road without consent.
          const warning = status === 'impact' ? 'Impact · take over' : 'Route blocked · take over';
          if (!plan(goal)) { next = `${warning} · ${message}`; return; }
          message = warning;
          warningUntil = tick + 300;
        } else message = status === 'manual' ? 'Manual control' : 'Arrived';
      } else message = status === 'yielding' ? 'Waiting for room' : 'Self-drive';
    }
    if (ride.car?.busy) return;
    const cue = guide(here, heading);
    if (!auto && (plannedWidth !== width || (cue.nearest > 11 && tick - lastPlan > 90))) {
      const target = goal;
      if (!plan(target)) next = message;
      return;
    }
    segment = cue.segment;
    const prefix = auto || tick < warningUntil ? `${message} · ` : '';
    next = prefix + cue.cue + ` · ${goal.name}` + (cue.left < 3 ? '' : ` · ${format(cue.left)}`);
  }
  return {
    update, plan, clear, stop,
    get available() { return !!find; },
    get canDrive() { return canDrive; },
    get auto() { return auto; },
    get route() { return route; },
    get segment() { return segment; },
    get goal() { return goal; },
    get hint() { return next; },
    get message() { return message; },
  };
}
