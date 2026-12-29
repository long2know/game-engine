import { timeline } from '../sideline/timeline.ts';

export interface Bridge {
  StartBoxing(): number[];
  BoxingTick(x: number, z: number, buttons: number): number[];
}

export const buttons = { jab: 1, cross: 2, hook: 4, uppercut: 8, guard: 16, body: 32, power: 64, slip: 128 };
const phases = ['ready', 'live', 'count', 'break', 'final'] as const;
const results = ['none', 'decision', 'ko', 'tko', 'draw'] as const;
const impacts = ['none', 'miss', 'block', 'slip', 'hit', 'counter'] as const;
const punches = ['none', 'jab', 'cross', 'hook', 'uppercut'] as const;
const poses = ['ready', 'move', 'guard', 'slip', 'jab', 'cross', 'hook', 'uppercut', 'hurt', 'down', 'rise', 'win', 'lose'] as const;
export type Pose = typeof poses[number];
export type Punch = typeof punches[number];

export function readFrame(data: number[]) {
  const header = 20, stride = 20;
  if (data.length !== header + 2 * stride) throw new Error('Invalid boxing snapshot.');
  const [tick, hz, phase, phaseTick, clock, round, rounds, homeScore, awayScore, winner, result, down,
    count, recovery, impactTick, attacker, impact, punch, body, power] = data;
  const players = [0, 1].map(id => {
    const i = header + id * stride;
    return {
      home: id === 0, x: data[i], z: data[i + 1], vx: data[i + 2], vz: data[i + 3], yaw: data[i + 4],
      stride: data[i + 5], pose: poses[data[i + 6]], poseTick: data[i + 7], duration: data[i + 8],
      contact: data[i + 9], body: !!data[i + 10], side: data[i + 11], guard: data[i + 12],
      health: data[i + 13], stamina: data[i + 14], stun: data[i + 15], knockdowns: data[i + 16],
      thrown: data[i + 17], landed: data[i + 18], roundLanded: data[i + 19],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, round, rounds, homeScore, awayScore, winner,
    result: results[result], down, count, recovery, impactTick, attacker, impact: impacts[impact],
    punch: punches[punch], body: !!body, power, players, controlled: 0,
  };
}

export type Frame = ReturnType<typeof readFrame>;
export type Boxer = Frame['players'][number];

// A flick throws once, even when the stick rolls through another direction on release.
export function punchStick() {
  let armed = true;
  return (x: number, y: number) => {
    const length = Math.hypot(x, y);
    if (length < .28) armed = true;
    if (!armed || length < .62) return 0;
    armed = false;
    if (Math.abs(x) > Math.abs(y)) return x < 0 ? buttons.hook : buttons.cross;
    return y > 0 ? buttons.jab : buttons.uppercut;
  };
}

export function boxingMatch(bridge: Bridge) {
  const time = timeline(readFrame(bridge.StartBoxing()), 7,
    frame => frame.phase === 'count' && frame.phaseTick < frame.hz * 1.35);
  const rounds: { home: number; away: number }[] = [];
  let edge = 0;
  function clear() {
    edge = 0;
    time.clear();
  }
  return {
    get state() { return time.state; },
    get replaying() { return time.replaying; },
    get canReplay() { return time.canReplay; },
    rounds, clear,
    press(button: number) {
      if (time.replaying) {
        if (button & buttons.jab) this.replay();
      } else if (time.state.phase === 'live') edge = button;
      else if (button & buttons.jab) edge = buttons.jab;
    },
    replay() {
      if (!time.canReplay) return;
      clear();
      time.toggleReplay();
    },
    restart() {
      clear();
      rounds.length = 0;
      time.reset(readFrame(bridge.StartBoxing()));
    },
    advance(dt: number, x: number, z: number, held: number) {
      return time.advance(dt, current => {
        const input = edge;
        edge = 0;
        if (current.phase !== 'live' && current.phase !== 'count' && !input) return current;
        const frame = readFrame(bridge.BoxingTick(x, z, current.phase === 'live' ? input | held : input));
        if (frame.phase === 'ready') rounds.length = 0;
        else if (frame.phase === 'break' || frame.result === 'decision' || frame.result === 'draw')
          rounds[frame.round - 1] = { home: frame.homeScore - current.homeScore, away: frame.awayScore - current.awayScore };
        return frame;
      });
    },
  };
}

export type Match = ReturnType<typeof boxingMatch>;
