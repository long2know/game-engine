import { recordMotion } from '../sideline/field.ts';
import { timeline } from '../sideline/timeline.ts';

export interface SoccerBridge {
  StartSoccer(): number[];
  SoccerTick(x: number, z: number, buttons: number): number[];
}

export const buttons = { pass: 1, shoot: 2, through: 4, cross: 8, sprint: 16 };
const phases = ['ready', 'live', 'goal', 'final'] as const;
const restarts = ['', 'Kickoff', 'Throw-in', 'Goal kick', 'Corner', 'Free kick', 'Offside', 'Penalty'] as const;
const roles = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'WG', 'ST'] as const;
const poses = ['idle', 'move', 'dribble', 'kick', 'challenge', 'slide', 'dive', 'save',
  'fall', 'throwIn', 'header', 'celebrate'] as const;

function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, restart, restartHome, homePossession, homeScore, awayScore,
    controlled, owner, lastTouch, target, shot, ballX, ballY, ballZ, ballVx, ballVy, ballVz] = data;
  const header = 21, stride = 11;
  if (data.length !== header + 22 * stride) throw new Error('Invalid soccer snapshot.');
  const players = Array.from({ length: 22 }, (_, id) => {
    const i = header + stride * id;
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], pose: poses[data[i + 3]],
      poseTick: data[i + 4], x: data[i + 5], z: data[i + 6], vx: data[i + 7], vz: data[i + 8],
      yaw: Math.PI / 2 - data[i + 9], stride: data[i + 10],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, restart: restarts[restart], restartHome: !!restartHome,
    homePossession: !!homePossession, homeScore, awayScore, controlled, owner, lastTouch, target,
    shot: !!shot, ballX, ballY, ballZ, ballVx, ballVy, ballVz, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function soccerMatch(bridge: SoccerBridge) {
  const time = timeline(readFrame(bridge.StartSoccer()), 8);
  let edges = 0;
  return {
    get state() { return time.state; },
    get replaying() { return time.replaying; },
    get canReplay() { return time.canReplay; },
    clear() { edges = 0; time.clear(); },
    restart() { edges = 0; time.reset(readFrame(bridge.StartSoccer())); },
    press(button: number) {
      if (time.replaying) {
        if (button === buttons.pass) time.toggleReplay();
      } else edges |= button;
    },
    replay() {
      if (this.canReplay) {
        edges = 0;
        time.toggleReplay();
      }
    },
    advance(dt: number, x: number, z: number, sprint: boolean) {
      return time.advance(dt, frame => {
        if (frame.phase === 'final' && !edges) return frame;
        const action = edges | (sprint ? buttons.sprint : 0);
        edges = 0;
        return recordMotion(frame, readFrame(bridge.SoccerTick(x, z, action)), 'soccer');
      });
    },
  };
}

export type Match = ReturnType<typeof soccerMatch>;
