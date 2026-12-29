import type { MatchHud } from '../sideline/exhibition';

export interface RugbyBridge {
  StartRugby(): number[];
  RugbyTick(x: number, z: number, buttons: number): number[];
}

const phases = ['ready', 'live', 'touch', 'try', 'conversion', 'result', 'final'] as const;
const balls = ['carry', 'pass', 'kickoff', 'punt', 'loose', 'lineout', 'ruck', 'grounded', 'conversion'] as const;
const poses = ['ready', 'run', 'pass', 'catch', 'kick', 'step', 'tackle', 'down', 'bind', 'dive',
  'cheer', 'throwIn', 'jump'] as const;
const events = ['', 'No support behind', 'Line break', 'Intercepted', 'Ball secured', 'Turnover'] as const;

export function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, homeScore, awayScore, homePossession, controlled,
    owner, lastTouch, target, ball, ballTick, flightTicks, ballX, ballY, ballZ, ballVx, ballVy, ballVz,
    targetX, targetZ, event, dropout, made, meter, width, locked] = data;
  const header = 29, stride = 13;
  if (data.length !== header + stride * 14) throw new Error('Invalid rugby snapshot.');
  const players = Array.from({ length: 14 }, (_, id) => {
    const i = header + stride * id;
    return {
      home: !!data[i], number: data[i + 1], pose: poses[data[i + 2]], poseTick: data[i + 3],
      variant: data[i + 4], x: data[i + 5], z: data[i + 6], vx: data[i + 7], vz: data[i + 8],
      yaw: data[i + 9], stride: data[i + 10], cooldown: data[i + 11], eligible: !!data[i + 12],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, homeScore, awayScore, homePossession: !!homePossession,
    controlled, owner, lastTouch, target, ball: balls[ball], ballTick, flightTicks,
    ballX, ballY, ballZ, ballVx, ballVy, ballVz, targetX, targetZ, event: events[event],
    dropout: !!dropout, made: !!made, meter, width, locked: !!locked, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function hud(s: Frame, view: number): MatchHud {
  const home = s.homePossession, club = home ? 'Harbor' : 'Mesa', forward = view === 1 ? '↑' : '→';
  const timing = (label: string) => ({ label, value: s.meter, width: s.width, target: .5 });
  const pressure = (home ? 1 : -1) * Math.max(0, Math.min(1, 1 - (home ? 100 - s.ballX : s.ballX) / 28));
  switch (s.phase) {
    case 'ready': return {
      home, rules: s.dropout ? '22 drop-out' : 'Sevens', action: home ? 'Kick off' : 'Receive',
      hint: `Harbor attack ${forward}  ·  Run over the try line for 5  ·  Conversion adds 2`,
    };
    case 'touch': return {
      home, rules: 'Touch', action: 'Lineout', notice: `${club} throw-in`,
      hint: home ? 'Win the ball in the air, then spread it wide.' : 'Close down the jumper when Mesa land.',
    };
    case 'try': return {
      home, rules: 'Try', action: 'Conversion', notice: `${club} try  +5`, pressure,
    };
    case 'conversion': return {
      home, rules: 'Conversion', action: home && !s.locked ? 'Drop kick' : '',
      hint: !home ? 'Mesa kick for two' : s.locked ? 'Over the bar and between the posts…' : 'Kick when the marker crosses mint.',
      meter: home && !s.locked ? timing(`Conversion  ·  2 points  ·  ${Math.ceil(8 - s.phaseTick / s.hz)}s`) : undefined, pressure,
    };
    case 'result': return {
      home, rules: 'Conversion', action: s.clock ? 'Continue' : 'Full time',
      notice: s.made ? 'Converted  +2' : 'Wide  ·  No goal',
    };
    case 'final': return {
      home, rules: 'Full time', action: 'Rematch',
      notice: s.homeScore === s.awayScore ? 'Draw' : s.homeScore > s.awayScore ? 'Harbor win' : 'Mesa win',
    };
  }
  const live = { home, pressure, moving: true, notice: s.event };
  switch (s.ball) {
    case 'kickoff': return {
      ...live, rules: s.dropout ? 'Drop-out' : 'Kick-off', action: '',
      hint: home ? 'Chase the kick, then tackle the receiver.' : `Catch is automatic  ·  Sprint ${forward} or pass wide`,
    };
    case 'lineout': return { ...live, rules: 'Lineout', action: '' };
    case 'grounded': return { home, rules: 'In-goal', action: '', pressure };
    case 'ruck': return {
      home, rules: 'Ruck', action: '', e: s.locked ? '' : 'Bind', pressure,
      meter: timing(s.locked ? 'Bound' : home ? 'Secure the ball' : 'Steal the ball'),
      hint: s.locked ? 'Contest in progress' : 'Bind when the marker crosses mint.',
    };
    case 'loose':
    case 'punt': return {
      ...live, rules: s.ball === 'punt' ? 'Punt' : 'Loose ball', action: 'Switch', hint: 'Race to the ball',
    };
  }
  if (home) {
    if (s.ball === 'pass') return { ...live, rules: 'Pass', action: '' };
    return {
      ...live, rules: `Attack ${forward}`, action: 'Pass', e: s.players[s.owner].cooldown ? '' : 'Step',
      q: 'Punt', c: 'Skip pass', hint: `Aim ${view === 1 ? 'left or right' : 'up or down'}  ·  Mint rings can receive`,
    };
  }
  return {
    ...live, rules: 'Defend', action: 'Switch', e: s.owner < 0 || s.players[s.controlled].cooldown ? '' : 'Tackle',
    hint: 'Cut off the runner  ·  Tackle from close range',
  };
}
