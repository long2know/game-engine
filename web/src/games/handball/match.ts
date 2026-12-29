import type { MatchHud } from '../sideline/exhibition';

export interface Bridge {
  StartHandball(): number[];
  HandballTick(x: number, z: number, buttons: number): number[];
}

const phases = ['ready', 'live', 'goal', 'whistle', 'final'] as const;
const balls = ['held', 'bounce', 'pass', 'shot', 'loose', 'net'] as const;
const events = ['', 'Steps', 'Three seconds', 'Double dribble', 'Out of bounds',
  'Steal', 'Intercepted', 'Blocked', 'Keeper save', 'Off target'] as const;
const roles = ['CB', 'LB', 'RB', 'LW', 'RW', 'PV', 'GK'] as const;
const poses = ['ready', 'move', 'guard', 'carry', 'dribble', 'pass', 'shoot', 'jump',
  'steal', 'block', 'reach', 'catch', 'celebrate'] as const;

export function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, homeScore, awayScore, home, controlled, owner, target, ball,
    ballX, ballY, ballZ, steps, heldTicks, dribbled, press, event, eventTicks] = data;
  const header = 21, stride = 13;
  if (data.length !== header + 14 * stride) throw new Error('Invalid handball snapshot.');
  const players = Array.from({ length: 14 }, (_, id) => {
    const i = header + stride * id;
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], pose: poses[data[i + 3]],
      poseTick: data[i + 4], duration: data[i + 5], x: data[i + 6], z: data[i + 7],
      vx: data[i + 8], vz: data[i + 9], yaw: data[i + 10], stride: data[i + 11], lift: data[i + 12],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, homeScore, awayScore, homePossession: !!home,
    controlled, owner, target, ball: balls[ball], ballX, ballY, ballZ, steps, heldTicks, dribbled: !!dribbled,
    press, event: events[event], eventTicks, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function hud(s: Frame, view: number): MatchHud {
  const home = s.homePossession, club = home ? 'Harbor' : 'Mesa', other = home ? 'Mesa' : 'Harbor';
  if (s.phase === 'ready') return {
    home, rules: '7 on 7', action: 'Play',
    hint: `Attack ${view === 1 ? 'upcourt' : 'right'} · Three steps or three seconds · Shoot outside the solid arc`,
  };
  if (s.phase === 'goal') return {
    home, rules: 'Goal', notice: `${club} scores!`, action: s.clock ? 'Throw-off' : 'Finish',
    hint: s.clock ? `${other} restarts from the centre` : 'At the buzzer',
  };
  if (s.phase === 'whistle') return {
    home: !home, rules: 'Turnover', notice: `${s.event} · ${other} ball`, action: 'Free throw',
    hint: 'Take three steps, dribble once, then take three more',
  };
  if (s.phase === 'final') return {
    home, rules: 'Final', action: 'Rematch',
    notice: s.homeScore === s.awayScore ? 'Draw' : `${s.homeScore > s.awayScore ? 'Harbor' : 'Mesa'} wins`,
  };

  const distance = Math.hypot(home ? 40 - s.ballX : s.ballX, s.ballZ);
  const pressure = (home ? 1 : -1) * Math.max(0, Math.min(1, (17 - distance) / 10));
  const status = { home, pressure, notice: s.eventTicks > 0 ? s.event : undefined };
  const p = s.players[s.owner];
  if (s.ball === 'shot' && home) return { ...status, rules: 'Shot', action: '', hint: `${club} shooting` };
  const incoming = p?.pose === 'jump' || p?.pose === 'shoot' || s.ball === 'shot';
  if (!home || s.ball === 'loose') return {
    ...status, rules: s.ball === 'loose' ? 'Loose ball' : incoming ? 'Shot' : s.press ? 'Pressing' : 'Defend',
    action: 'Switch', e: 'Steal', q: 'Block', c: 'Press',
    hint: s.ball === 'loose' ? 'Race to the rebound' : incoming ? 'Block the shooting lane!' :
      'Close the gap · Steal on the bounce or block the throw',
  };
  if (p?.role === 'GK') return { ...status, rules: 'Keeper', action: 'Outlet', hint: 'Aim for a teammate' };
  const bouncing = s.ball === 'bounce', gathered = s.dribbled && !bouncing && !!p;
  const urgent = s.steps >= 3 || s.heldTicks > 2 * s.hz;
  const left = (3 - s.heldTicks / s.hz).toFixed(1);
  const direction = view === 1 ? 'upcourt' : 'right';
  let hint = `Aim ${view === 1 ? 'left / right' : 'up / down'} for a corner · Jump over the block`;
  if (urgent) hint = gathered ? 'Pass or shoot now!' : 'Dribble, pass or shoot now!';
  else if (bouncing) hint = distance > 13 ? `Drive ${direction} to the dashed arc · Gather for three more steps` :
    'Gather for three more steps or shoot on the bounce';
  else if (gathered) hint = 'No second dribble · Pass or shoot';
  else if (distance > 13) hint = `Pass ahead or dribble ${direction} · Shoot from closer in`;
  return {
    ...status, hint, rules: bouncing ? 'Dribbling' : !p ? 'Pass' : `${s.steps}/3 · ${left}s`,
    action: 'Pass', e: 'Shoot', q: 'Jump shot', c: gathered ? undefined : bouncing ? 'Gather' : 'Dribble',
  };
}
