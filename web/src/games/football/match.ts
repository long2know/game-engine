export interface FootballBridge {
  StartFootball(college: boolean): number[];
  FootballTick(x: number, z: number, selection: number, action: boolean, sprint: boolean): number[];
  FootballRoutes(): number[];
  FootballRoster(home: boolean): string;
  FootballSubstitute(slot: number, number: number): number[];
}

interface DepthRow {
  slot: number;
  number: number;
  name: string;
  pace: number;
  starter: boolean;
}

const phases = ['ready', 'live', 'whistle', 'final'] as const;
const roles = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S'] as const;
export type Position = typeof roles[number];
const poses = ['ready', 'move', 'block', 'throw', 'catch', 'down', 'move'] as const;
const results = ['', 'Tackled', 'Out of bounds', 'Incomplete', 'Sack', 'First down',
  'Turnover on downs', 'Interception', 'Touchdown', 'Safety'] as const;

// The match and the last snap's replay share the same immutable tick samples.
export function readFrame(data: number[]) {
  const [tick, hz, college, phase, play, result, homeOffense, homeScore, awayScore, clock, playTick,
    down, toGo, gain, lineX, lineZ, firstDownX, controlled, carrier, target, canThrow, ballX, ballY, ballZ] = data;
  const header = 24, stride = 12;
  if (data.length !== header + 22 * stride) throw new Error('Invalid football snapshot.');
  const players = Array.from({ length: 22 }, (_, id) => {
    const i = header + stride * id, vx = data[i + 7], vz = data[i + 8];
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], target: data[i + 3],
      pose: poses[data[i + 4]], x: data[i + 5], z: data[i + 6], vx, vz, speed: Math.hypot(vx, vz),
      yaw: Math.PI / 2 - data[i + 9], stride: data[i + 10], progress: Math.min(1, data[i + 11] / 14),
      carrier: id === carrier && phase !== 0,
    };
  });
  return {
    tick, hz, college: !!college, phase: phases[phase], play, result: results[result],
    homeOffense: !!homeOffense, homeScore, awayScore, clock, playTick, down, toGo, gain, lineX, lineZ,
    firstDownX, controlled, carrier, target, canThrow: !!canThrow, ballX, ballY, ballZ, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function createMatch(bridge: FootballBridge, college: boolean) {
  let current = readFrame(bridge.StartFootball(college));
  let previous = current, accumulator = 0, selection = 0, action = false;
  const film: Frame[] = [];
  let cursor = -1;
  function clear() {
    action = false;
    accumulator = selection = 0;
    previous = current;
  }
  return {
    get state() { return current; },
    get replaying() { return cursor >= 0; },
    select(choice: number) { selection = choice; },
    action() { action = true; },
    clear,
    roster(home: boolean): DepthRow[] { return JSON.parse(bridge.FootballRoster(home)); },
    substitute(slot: number, number: number) {
      current = readFrame(bridge.FootballSubstitute(slot, number));
      clear();
    },
    restart(college: boolean) {
      current = readFrame(bridge.StartFootball(college));
      film.length = 0;
      cursor = -1;
      clear();
    },
    toggleReplay() {
      if (current.phase !== 'whistle' && current.phase !== 'final') return;
      cursor = cursor < 0 ? 0 : -1;
      clear();
    },
    advance(dt: number, x: number, z: number, sprint: boolean) {
      if (cursor >= 0) {
        cursor += dt * current.hz * .65;
        if (cursor < film.length + current.hz * .6) {
          const end = Math.min(film.length - 1, Math.floor(cursor));
          return { before: film[Math.max(0, end - 1)], after: film[end], alpha: Math.min(1, cursor - end) };
        }
        cursor = -1;
      }
      accumulator += dt * current.hz;
      while (accumulator >= 1) {
        accumulator--;
        previous = current;
        if (current.phase !== 'live' && !action && !selection) continue;
        current = readFrame(bridge.FootballTick(x, z, selection, action, sprint));
        action = false;
        selection = 0;
        if (previous.phase === 'ready' && current.phase === 'live') film.length = 0;
        if (current.phase === 'live' || previous.phase === 'live') {
          film.push(current);
          if (film.length > 12 * current.hz) film.shift();
        }
      }
      return { before: previous, after: current, alpha: accumulator };
    },
  };
}

export type Match = ReturnType<typeof createMatch>;
