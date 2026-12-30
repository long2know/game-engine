import { recordMotion } from '../sideline/field.ts';
import { timeline } from '../sideline/timeline.ts';
import { recordLanding } from './finish.ts';

export interface BasketballBridge {
  StartBasketball(): number[];
  BasketballTick(x: number, z: number, buttons: number): number[];
}

export const buttons = { pass: 1, shoot: 2, cross: 4, hold: 8, sprint: 16, screen: 32, cancel: 64 };
const phases = ['ready', 'live', 'basket', 'whistle', 'final'] as const;
const ballModes = ['handle', 'pass', 'shot', 'loose', 'net'] as const;
const roles = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
const finishes = ['none', 'runner', 'layup', 'dunk'] as const;
const events = ['', 'Early', 'Late', 'Clean release', 'Contested', 'Layup', 'Dunk', 'Block',
  'Rebound', 'Steal', 'Out of bounds', 'Shot clock', 'Backcourt', 'Runner'] as const;
const poses = ['ready', 'move', 'dribble', 'gather', 'shoot', 'layup', 'dunk', 'chestPass',
  'guard', 'steal', 'contest', 'rebound', 'celebrate', 'runner'] as const;

function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, shotClock, homePossession, homeScore, awayScore, controlled,
    owner, target, ball, ballX, ballY, ballZ, charge, release, points, event, eventTicks, screen,
    finish, finisher, finishTick, takeoff, finishRelease, finishDuration, finishHand, preview] = data;
  const header = 30, stride = 11;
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
    finish: finishes[finish], finisher, finishTick, takeoff, finishRelease, finishDuration, finishHand,
    preview: finishes[preview],
  };
}

export type Frame = ReturnType<typeof readFrame>;
type DriveInput = { x: number; z: number; sprint: boolean };

export function basketballMatch(bridge: BasketballBridge) {
  // The score registers at the rim; keep the recorded drop through the net too.
  const time = timeline(readFrame(bridge.StartBasketball()), 7,
    frame => frame.phase === 'basket' && frame.phaseTick <= .7 * frame.hz);
  let edges = 0, held = false;
  let drive: DriveInput | undefined;
  function clear() {
    edges = time.state.homePossession && time.state.charge ? buttons.cancel : 0;
    held = false;
    drive = undefined;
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
    press(button: number, movement?: DriveInput) {
      if (time.replaying) {
        if (button === buttons.pass) time.toggleReplay();
        return;
      }
      if (button === buttons.shoot) {
        held = true;
        // A finger can leave the stick after tapping Shoot but before the next 60 Hz step.
        if (time.state.owner === time.state.controlled) drive = movement;
      }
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
        const input = edges | ((drive?.sprint ?? sprint) ? buttons.sprint : 0) | (held ? buttons.hold : 0);
        const next = bridge.BasketballTick(drive?.x ?? x, drive?.z ?? z, input);
        drive = undefined;
        edges = 0;
        const after = recordMotion(frame, readFrame(next), 'basketball');
        recordLanding(frame, after);
        return after;
      });
    },
  };
}

export type Match = ReturnType<typeof basketballMatch>;
