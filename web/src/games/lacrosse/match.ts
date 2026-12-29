import type { MatchHud } from '../sideline/exhibition';

export interface Bridge {
  StartLacrosse(): number[];
  LacrosseTick(x: number, z: number, buttons: number): number[];
}

export const yard = .9144, mid = 55 * yard, width = 30 * yard, line = 15 * yard, crease = 3 * yard;
const phases = ['ready', 'live', 'goal', 'out', 'final'] as const;
const balls = ['draw', 'carry', 'pass', 'shot', 'loose', 'net'] as const;
const roles = ['Keeper', 'Defense', 'Midfield', 'Attack'] as const;
const poses = ['ready', 'faceoff', 'run', 'cradle', 'protect', 'dodge', 'pass', 'shoot', 'check', 'scoop',
  'receive', 'save', 'celebrate'] as const;
const events = ['', 'Faceoff won', 'Stick check', 'Ground ball', 'Interception', 'Save', 'Off the pipe',
  'Back of the cage', 'Shot backed up', 'Out of bounds', 'Stick protected'];

export function read(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, homeScore, awayScore, home, controlled, owner, target,
    lastTouch, ball, event, eventTicks, drawSide, ballX, ballY, ballZ, ballVx, ballVy, ballVz] = data;
  const header = 22, stride = 13;
  if (data.length !== header + 20 * stride) throw new Error('Invalid lacrosse snapshot.');
  const players = Array.from({ length: 20 }, (_, id) => {
    const i = header + stride * id;
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], pose: poses[data[i + 3]],
      poseTick: data[i + 4], x: data[i + 5], z: data[i + 6], vx: data[i + 7], vz: data[i + 8],
      yaw: data[i + 9], stride: data[i + 10], hand: data[i + 11], cooldown: data[i + 12],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, homeScore, awayScore, homePossession: !!home, controlled,
    owner, target, lastTouch, ball: balls[ball], event: events[event], eventTicks, drawSide, players,
    ballX, ballY, ballZ, ballVx, ballVy, ballVz,
  };
}

export type Frame = ReturnType<typeof read>;
export type Runner = Frame['players'][number];

export function hud(s: Frame, view: number): MatchHud {
  const home = s.homePossession, club = home ? 'Harbor' : 'Mesa';
  const p = s.players[s.controlled];
  const end = view === 1, up = s.drawSide < 0;
  if (s.phase === 'final') return {
    home, rules: 'Final', action: 'Rematch',
    notice: s.homeScore === s.awayScore ? 'Full time / Draw' : `${s.homeScore > s.awayScore ? 'Harbor' : 'Mesa'} wins`,
  };
  if (s.phase === 'goal') return {
    home, rules: 'Goal', action: s.clock ? 'Continue' : 'Full time',
    notice: `Goal / ${home ? 'Harbor Ospreys' : 'Mesa Kestrels'} #${s.players[s.lastTouch].number}`,
  };
  if (s.phase === 'out') return {
    home, rules: 'Restart', action: 'Play', notice: `${s.event} / ${club} ball`,
  };
  if (s.ball === 'draw') {
    const side = end ? (up ? 'left' : 'right') : (up ? 'up' : 'down');
    return {
      home, rules: 'Faceoff', action: s.phase === 'ready' ? 'Face off' : '', moving: true,
      notice: s.phase === 'ready' ? `Harbor attacks ${end ? 'up' : 'right'}` : '',
      hint: `Aim ${side} to win the clamp  /  WASD or stick to move  /  Shift or RT to sprint`,
    };
  }
  const pressure = (home ? 1 : -1) * Math.max(0, 1 - Math.abs(s.ballX - (home ? mid * 2 - line : line)) / 27);
  const common = { home, pressure, rules: `#${p.number} ${p.role}`, moving: true };
  const notice = s.event === 'Faceoff won' ? `${club} wins the draw` : s.event;
  if (s.ball === 'loose') return {
    ...common, action: 'Switch', notice, hint: 'Run to the loose ball to scoop it',
  };
  if (s.ball === 'shot') return { ...common, action: home ? '' : 'Switch', notice: 'Shot' };
  if (!home) return {
    ...common, action: 'Switch', e: 'Check', notice,
    hint: p.cooldown ? 'Recover and stay goal side' : 'Close on the carrier, then check the stick',
  };
  if (s.ball === 'pass') return {
    ...common, action: 'Relay', e: 'Quick shot', hint: `Pass to #${s.players[s.target].number}  /  Aim a quick stick before the catch`,
  };
  if (p.role === 'Keeper') return { ...common, action: 'Clear', notice, hint: 'Aim upfield for the outlet' };
  const hint = p.x > 2 * mid - line - .7 ? 'Behind the cage / Feed a cutter or wrap around' :
    p.x > 2 * mid - line - 15 ? `Aim ${end ? 'left or right' : 'up or down'} to pick a corner` :
    p.role === 'Defense' && p.x > mid - 3 ? 'Pass across midfield to stay onside' :
    p.role === 'Attack' && p.x < mid + 3 ? 'Stay onside  /  Look for a midfielder' :
    'Move to aim a pass  /  Dodge or cradle through a check';
  return { ...common, action: 'Pass', e: 'Shoot', q: 'Dodge', c: 'Cradle', hint, notice };
}
