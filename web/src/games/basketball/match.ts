import { timeline } from '../sideline/timeline.ts';

export interface BasketballBridge {
  StartBasketball(): number[];
  BasketballTick(x: number, z: number, buttons: number): number[];
}

export const buttons = { pass: 1, shoot: 2, cross: 4, hold: 8, sprint: 16, screen: 32, cancel: 64 };
const phases = ['ready', 'live', 'basket', 'whistle', 'final'] as const;
const ballModes = ['handle', 'pass', 'shot', 'loose', 'net'] as const;
const roles = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
const events = ['', 'Early', 'Late', 'Clean release', 'Contested', 'Layup', 'Dunk', 'Block',
  'Rebound', 'Steal', 'Out of bounds', 'Shot clock', 'Backcourt'] as const;
const poses = ['ready', 'move', 'dribble', 'gather', 'shoot', 'layup', 'dunk', 'chestPass',
  'guard', 'steal', 'contest', 'rebound', 'celebrate'] as const;

function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, shotClock, homePossession, homeScore, awayScore, controlled,
    owner, target, ball, ballX, ballY, ballZ, charge, release, points, event, eventTicks, screen] = data;
  const header = 22, stride = 11;
  if (data.length !== header + 10 * stride) throw new Error('Invalid basketball snapshot.');
  const players = Array.from({ length: 10 }, (_, id) => {
    const i = header + stride * id;
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], pose: poses[data[i + 3]],
      poseTick: data[i + 4], x: data[i + 5], z: data[i + 6], vx: data[i + 7], vz: data[i + 8],
      yaw: data[i + 9], stride: data[i + 10],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, shotClock, homePossession: !!homePossession,
    homeScore, awayScore, controlled, owner, target, ball: ballModes[ball], ballX, ballY, ballZ, charge,
    release, points, event: events[event], eventTicks, screen, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function basketballMatch(bridge: BasketballBridge) {
  // The score registers at the rim; keep the recorded drop through the net too.
  const time = timeline(readFrame(bridge.StartBasketball()), 7,
    frame => frame.phase === 'basket' && frame.phaseTick <= .7 * frame.hz);
  let edges = 0, held = false;
  function clear() {
    edges = time.state.homePossession && time.state.charge ? buttons.cancel : 0;
    held = false;
    time.clear();
  }
  return {
    get state() { return time.state; },
    get replaying() { return time.replaying; },
    get canReplay() { return time.canReplay; },
    clear,
    restart() {
      clear();
      time.reset(readFrame(bridge.StartBasketball()));
    },
    press(button: number) {
      if (time.replaying) {
        if (button === buttons.pass) time.toggleReplay();
        return;
      }
      if (button === buttons.shoot) held = true;
      edges |= button;
    },
    release() { held = false; },
    replay() {
      if (!time.canReplay) return;
      clear();
      time.toggleReplay();
    },
    advance(dt: number, x: number, z: number, sprint: boolean) {
      return time.advance(dt, frame => {
        if (frame.phase === 'final' && !edges) return frame;
        const input = edges | (sprint ? buttons.sprint : 0) | (held ? buttons.hold : 0);
        edges = 0;
        return readFrame(bridge.BasketballTick(x, z, input));
      });
    },
  };
}

export type Match = ReturnType<typeof basketballMatch>;
