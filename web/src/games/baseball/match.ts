import type { MatchHud } from '../sideline/exhibition';

export interface Bridge {
  StartBaseball(): number[];
  BaseballTick(lateral: number, up: number, buttons: number): number[];
}

const phases = ['ready', 'live', 'call', 'change', 'final'] as const;
const balls = ['set', 'pitch', 'taken', 'foul', 'hit', 'gather', 'throw', 'covered', 'caught', 'walk', 'homer'] as const;
const pitches = ['Fastball', 'Curve', 'Changeup'] as const;
const calls = ['', 'Ball', 'Called strike', 'Swinging strike', 'Foul', 'Strikeout', 'Walk', 'Fly out',
  'Force out', 'Tagged out', 'Single', 'Double', 'Home run'] as const;
const roles = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'Batter', 'R1', 'R2', 'R3'] as const;
const names = ['Auto', 'First', 'Second', 'Third', 'Home'];

export function readFrame(data: number[]) {
  const header = 40, stride = 7;
  if (data.length !== header + roles.length * stride) throw new Error('Invalid baseball snapshot.');
  const [tick, hz, phase, phaseTick, homeScore, awayScore, inning, batting, ballsCount, strikes, outs, bases,
    runs, event, controlled, pitch, aimZ, aimY, inZone, windup, swingAt, plateTick, contactWindow, powerWindow,
    swingTick, power, timing, ball, ballTick, playTick, ballX, ballY, ballZ, fielder, receiver, retired,
    throwBase, throwTicks, sent, innings] = data;
  const players = roles.map((role, id) => {
    const i = header + stride * id;
    return {
      role, home: id < 9 ? !batting : !!batting, active: !!data[i], number: data[i], x: data[i + 1], z: data[i + 2],
      vx: data[i + 3], vz: data[i + 4], yaw: data[i + 5], stride: data[i + 6],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock: 0, homeScore, awayScore, inning, batting: !!batting,
    balls: ballsCount, strikes, outs, bases, runs, event: calls[event], controlled, pitch: pitches[pitch],
    aimZ, aimY, inZone: !!inZone, windup, swingAt, plateTick, contactWindow, powerWindow, swingTick,
    power: !!power, timing, ball: balls[ball], ballTick, playTick, ballX, ballY, ballZ, fielder, receiver,
    retired, throwBase, throwTicks, sent: !!sent, innings, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function hud(s: Frame): MatchHud {
  const bases = [4, 2, 1].map(b => s.bases & b ? '◆' : '◇').join('');
  const score = {
    home: s.batting, moving: false, rules: `B${s.balls} S${s.strikes} · ${s.outs} OUT`,
    time: `${s.batting ? '▲' : '▼'} ${s.inning}  ${bases}`,
  };
  if (s.phase === 'final') {
    const winner = s.homeScore === s.awayScore ? 'Tie game' : s.homeScore > s.awayScore ? 'Harbor wins' : 'Mesa wins';
    return { ...score, rules: s.event, time: 'Final', action: 'Rematch', notice: winner };
  }
  if (s.phase !== 'live') {
    const runs = s.runs ? ` · ${s.runs} run${s.runs === 1 ? '' : 's'}` : '';
    const timing = s.batting && (s.event === 'Swinging strike' || s.event === 'Foul') && s.timing
      ? (s.timing < 0 ? ' · Early' : ' · Late') : '';
    const notice = s.phase === 'change' ? `Side retired · ${s.batting ? 'Harbor bats' : 'You pitch'}` : s.event + runs + timing;
    if (!s.batting) return {
      ...score, notice, moving: true, action: 'Pitch', e: 'Fastball', q: 'Curve', c: 'Changeup',
      hint: `${s.pitch} · ${s.inZone ? 'In zone' : 'Outside'} · Aim with arrows or stick, then pitch`,
    };
    return {
      ...score, notice, action: s.phase === 'ready' ? 'Start' : 'Next pitch',
      hint: s.phase === 'ready' ? `Harbor bats first · ${s.innings} innings · Swing in the green band`
        : 'Swing in the green band or take a pitch outside the box',
    };
  }
  if (s.ball === 'set' || s.ball === 'pitch') {
    if (!s.batting) return { ...score, action: '', hint: `${s.pitch} · Call a throw if Mesa makes contact` };
    if (s.swingTick >= 0) return { ...score, action: '', hint: s.power ? 'Power swing' : 'Contact swing' };
    const duration = s.plateTick + 5;
    return {
      ...score, action: 'Swing', e: 'Power', hint: 'Swing in green · Power needs the center · Let bad pitches go',
      meter: { label: s.phaseTick < s.windup ? 'Get set' : s.pitch, value: s.phaseTick / duration,
        target: s.swingAt / duration, width: 2 * s.contactWindow / duration },
    };
  }
  const play = { ...score, action: '', pressure: s.batting ? .54 : -.54 };
  if (s.ball === 'taken') return { ...score, action: '' };
  if (s.ball === 'foul') return { ...score, action: '', notice: 'Foul ball' };
  if (s.ball === 'walk') return { ...play, notice: 'Ball four · Walk' };
  if (s.ball === 'caught') return { ...play, notice: 'Caught · Out' };
  if (s.ball === 'homer') return { ...play, notice: 'Home run!', pressure: s.batting ? 1 : -1 };
  if (s.ball === 'throw' || s.ball === 'covered') {
    return { ...play, notice: s.retired >= 0 ? 'Out!' : `Throw to ${names[s.throwBase]}` };
  }
  if (s.batting) return {
    ...play, action: s.sent ? '' : 'Send', notice: s.sent ? 'Extra base!' : s.playTick < 35 ? 'Fair ball' : '',
    hint: s.sent ? 'Beat the throw' : 'Runners advance automatically · Send for an extra base on deep hits',
  };
  return {
    ...play, action: 'Third', e: 'First', q: 'Second', c: 'Home',
    notice: s.throwBase ? `Throw to ${names[s.throwBase]}` : 'Ball in play',
    hint: 'Call the throw before the fielder releases · No call for automatic',
  };
}
