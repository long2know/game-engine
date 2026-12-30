import { recordMotion } from '../sideline/field.ts';
import { timeline } from '../sideline/timeline.ts';

export interface FootballBridge {
  StartFootball(college: boolean): number[];
  FootballTick(x: number, z: number, selection: number, action: boolean, sprint: boolean,
    technique: number, power: number, aim: number): number[];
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
export const kicks = { punt: 5, fieldGoal: 6, kickoff: 7, extraPoint: 8 };
export const moves = { juke: 1, dive: 2, jump: 3 };
export type Position = typeof roles[number];
const poses = ['ready', 'move', 'block', 'throw', 'catch', 'down', 'move', 'juke', 'dive', 'jump', 'kick'] as const;
const results = ['', 'Tackled', 'Out of bounds', 'Incomplete', 'Sack', 'First down',
  'Turnover on downs', 'Interception', 'Touchdown', 'Safety', 'Touchback', 'Field goal', 'Missed kick',
  'Extra point', 'Two-point conversion', 'Try failed', 'Kick return', 'Punt return'] as const;

// The match and the last snap's replay share the same immutable tick samples.
export function readFrame(data: number[]) {
  const [tick, hz, college, phase, play, result, homeOffense, homeScore, awayScore, clock, playTick,
    down, toGo, gain, lineX, lineZ, firstDownX, controlled, carrier, target, canThrow, ballX, ballY, ballZ,
    returning, conversion, cooldown, kickDistance, kickRange, targetX, targetZ] = data;
  const header = 31, stride = 12;
  if (data.length !== header + 22 * stride) throw new Error('Invalid football snapshot.');
  const players = Array.from({ length: 22 }, (_, id) => {
    const i = header + stride * id, vx = data[i + 7], vz = data[i + 8];
    const pose = poses[data[i + 4]];
    const duration = pose === 'juke' ? 20 : pose === 'dive' ? 32 : pose === 'jump' ? 26 : pose === 'kick' ? 20 : 14;
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], target: data[i + 3],
      pose, x: data[i + 5], z: data[i + 6], vx, vz, speed: Math.hypot(vx, vz),
      yaw: Math.PI / 2 - data[i + 9], stride: data[i + 10], progress: Math.min(1, data[i + 11] / duration),
      carrier: id === carrier && phase !== 0,
    };
  });
  return {
    tick, hz, college: !!college, phase: phases[phase], play, result: results[result],
    homeOffense: !!homeOffense, homeScore, awayScore, clock, playTick, down, toGo, gain, lineX, lineZ,
    firstDownX, controlled, carrier, target, canThrow: !!canThrow, ballX, ballY, ballZ, players,
    homeBall: !!homeOffense !== !!returning, returning: !!returning, conversion: !!conversion, cooldown,
    kickDistance, kickRange, targetX, targetZ,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function createMatch(bridge: FootballBridge, college: boolean) {
  const time = timeline(readFrame(bridge.StartFootball(college)), 18);
  let selection = 0, action = false, technique = 0, power = 1, aim = 0;
  function clear() {
    action = false;
    technique = selection = 0;
    time.clear();
  }
  return {
    get state() { return time.state; },
    get replaying() { return time.replaying; },
    get call() { return selection || time.state.play; },
    select(choice: number) { selection = choice; },
    move(choice: number) { technique = choice; },
    action(strength = 1, direction = 0) {
      action = true;
      power = strength;
      aim = direction;
    },
    clear,
    roster(home: boolean): DepthRow[] { return JSON.parse(bridge.FootballRoster(home)); },
    substitute(slot: number, number: number) {
      time.reset(readFrame(bridge.FootballSubstitute(slot, number)));
      clear();
    },
    restart(college: boolean) {
      time.reset(readFrame(bridge.StartFootball(college)));
      clear();
    },
    toggleReplay() {
      if (!time.canReplay) return;
      time.toggleReplay();
      clear();
    },
    advance(dt: number, x: number, z: number, sprint: boolean) {
      return time.advance(dt, current => {
        if (current.phase !== 'live' && !action && !selection) return current;
        const frame = readFrame(bridge.FootballTick(x, z, selection, action, sprint, technique, power, aim));
        action = false;
        technique = selection = 0;
        return recordMotion(current, frame, 'football');
      });
    },
  };
}

export type Match = ReturnType<typeof createMatch>;
