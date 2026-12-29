import type { MatchHud } from '../sideline/exhibition';

export interface Bridge {
  StartVolleyball(): number[];
  VolleyballTick(x: number, z: number, buttons: number): number[];
}

const phases = ['ready', 'live', 'point', 'final'] as const;
const balls = ['held', 'toss', 'serve', 'pass', 'set', 'spike', 'roll', 'block'] as const;
const cues = ['Watch', 'Serve', 'Pass', 'Set', 'Spike', 'Block', 'Dig'] as const;
const events = ['', 'Too early', 'Perfect', 'Out of reach', 'Partner set', 'Block', 'Ace', 'Kill',
  'Inside the line', 'Out', 'Into the net', 'Ball down'] as const;
const poses = ['guard', 'move', 'hold', 'serve', 'pass', 'set', 'spike', 'block', 'dig', 'celebrate'] as const;

export function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, homeScore, awayScore, homePossession, controlled, server, sideOut,
    target, lastTouch, touches, ball, ballX, ballY, ballZ, event, eventTicks, cue, contactTicks, committed,
    spotX, spotZ, winningScore, window] = data;
  const header = 26, stride = 10;
  if (data.length !== header + 4 * stride) throw new Error('Invalid volleyball snapshot.');
  const players = Array.from({ length: 4 }, (_, id) => {
    const i = header + id * stride;
    return {
      home: !!data[i], number: data[i + 1], pose: poses[data[i + 2]], poseTick: data[i + 3],
      x: data[i + 4], z: data[i + 5], vx: data[i + 6], vz: data[i + 7], yaw: data[i + 8], stride: data[i + 9],
    };
  });
  return {
    tick, hz, clock: 0, phase: phases[phase], phaseTick, homeScore, awayScore, homePossession: !!homePossession,
    controlled, server, sideOut: !!sideOut, target, lastTouch, touches, ball: balls[ball], ballX, ballY, ballZ,
    event: events[event], eventTicks, cue: cues[cue], contactTicks, committed: !!committed, spotX, spotZ,
    winningScore, window, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function hud(s: Frame): MatchHud {
  const home = s.homePossession, winner = home ? 'Harbor' : 'Mesa';
  const matchPoint = Math.max(s.homeScore, s.awayScore) >= s.winningScore - 1 && s.homeScore !== s.awayScore;
  const rules = matchPoint ? 'Match pt' : 'Win by 2', time = `To ${s.winningScore}`;
  if (s.phase === 'ready') return {
    home, time, rules, action: 'Serve', hint: 'You’re teal • Move to aim • Release to auto-position • Time each touch on green',
  };
  if (s.phase === 'final') return {
    home, time: 'Final', rules: '2 v 2', notice: `${winner} wins the match`, action: 'Rematch',
    hint: `${s.event} • ${s.homeScore} – ${s.awayScore}`,
  };
  if (s.phase === 'point') return {
    home, time, rules, action: 'Next serve', notice: `${winner} point • ${s.event}`,
    hint: `${s.sideOut ? 'Side out • ' : ''}${winner} #${s.server % 2 + 1} serves`,
  };
  const turn = s.cue;
  const info: MatchHud = {
    home, time, rules: s.ball === 'toss' ? 'Service' : `Hit ${s.touches + 1}/3`, action: '',
    notice: s.eventTicks > 0 ? s.event : undefined,
    pressure: (home ? 1 : -1) * (s.ball === 'spike' || s.ball === 'block' ? .8 : .27),
  };
  if (turn === 'Serve') info.hint = 'Steer the serve toward an open corner';
  else if (turn === 'Watch') info.hint = s.ball === 'toss' ? 'Receive the serve • Watch for green' :
    s.ball === 'set' ? 'Watch for a short ball' : 'Cover the net • Get ready to block';
  else {
    const duration = turn === 'Dig' ? 44 : 92;
    const band = s.window * .67;
    info.meter = {
      label: `${turn}  ·  ${s.committed ? 'Called' : 'Tap on green'}`,
      value: 1 - Math.max(0, s.contactTicks + 4) / duration,
      target: 1 - (band / 2 + 4) / duration, width: band / duration,
    };
    if (turn === 'Block') {
      info.c = 'Block';
      info.hint = 'Jump on green or wait to dig';
    } else if (turn === 'Set') {
      info.action = 'Lob';
      info.q = 'Set';
      info.hint = 'Set up your partner or lob it over';
    } else if (turn === 'Spike') {
      info.action = 'Lob';
      info.e = 'Spike';
      info.hint = 'Aim as you hit • Find open sand';
    } else {
      info.action = turn;
      info.hint = 'Release movement for help getting under the ball';
    }
  }
  return info;
}
