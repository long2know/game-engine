import type { MatchHud } from '../sideline/exhibition';

export interface HockeyBridge {
  StartHockey(): number[];
  HockeyTick(x: number, z: number, buttons: number): number[];
}

const phases = ['ready', 'live', 'goal', 'final'] as const;
const modes = ['faceoff', 'stick', 'pass', 'shot', 'loose', 'net'] as const;
const roles = ['C', 'LW', 'RW', 'LD', 'RD', 'G'] as const;
const poses = ['skate', 'pass', 'shoot', 'check', 'deke', 'stop', 'save', 'celebrate'] as const;
const events = ['', 'Faceoff won', 'Stick check', 'Intercepted', 'Blocked', 'Pad save', 'Off the post',
  'Off the boards', 'One-timer'] as const;

export function readFrame(data: number[]) {
  const [tick, hz, phase, phaseTick, clock, home, homeScore, awayScore, controlled, owner, target, puck,
    puckX, puckY, puckZ, puckVx, puckVz, event, eventTicks, drawTicks] = data;
  const header = 20, stride = 12;
  if (data.length !== header + 12 * stride) throw new Error('Invalid hockey snapshot.');
  const players = Array.from({ length: 12 }, (_, id) => {
    const i = header + id * stride;
    return {
      home: !!data[i], number: data[i + 1], role: roles[data[i + 2]], pose: poses[data[i + 3]],
      poseTick: data[i + 4], x: data[i + 5], z: data[i + 6], vx: data[i + 7], vz: data[i + 8],
      yaw: data[i + 9], stride: data[i + 10], recovery: data[i + 11],
    };
  });
  return {
    tick, hz, phase: phases[phase], phaseTick, clock, homePossession: !!home, homeScore, awayScore,
    controlled, owner, target, puck: modes[puck], puckX, puckY, puckZ, puckVx, puckVz,
    event: events[event], eventTicks, drawTicks, players,
  };
}

export type Frame = ReturnType<typeof readFrame>;

export function hud(s: Frame, view: number): MatchHud {
  const home = s.homePossession, way = view === 1 ? 'up' : 'right';
  if (s.phase === 'ready') return {
    home, rules: 'Faceoff', action: 'Drop puck',
    hint: `Harbor in teal • Attack ${way}. Tap Win draw on green for a quick start.`,
  };
  if (s.phase === 'goal') return {
    home, rules: 'Goal', action: s.clock ? 'Faceoff' : 'Finish',
    notice: `${home ? 'Harbor' : 'Mesa'} goal!`,
    hint: !s.clock ? 'End of regulation' : home ? 'Next draw: tap Win draw as the puck lands.' : 'You have the next draw.',
  };
  if (s.phase === 'final') return {
    home, rules: 'Final', action: 'Rematch',
    notice: s.homeScore === s.awayScore ? 'Tie game' : s.homeScore > s.awayScore ? 'Harbor wins' : 'Mesa wins',
  };
  if (s.puck === 'faceoff') return {
    home, rules: 'Faceoff', action: '', e: 'Win draw',
    meter: { label: 'Win draw', value: s.phaseTick / s.drawTicks, target: .72, width: .56 },
    hint: home ? `Harbor has the edge • Attack ${way}` : 'Tap on green to win the puck.',
  };
  const attacking = home && s.owner >= 0, receiving = home && s.target >= 0;
  const danger = Math.max(0, (Math.abs(s.puckX) - 12) / 18) * Math.sign(s.puckX);
  if (s.puck === 'shot') return {
    home, rules: 'Shot', pressure: danger, action: 'Switch', c: 'Stop',
    hint: home ? 'Follow the shot for a rebound' : 'Cover the rebound in front of the net',
  };
  const notice = s.eventTicks ? s.event === 'Faceoff won' ? `${home ? 'Harbor' : 'Mesa'} wins the draw` : s.event : '';
  const recovering = s.players[s.controlled].recovery > 0;
  let hint = `Attack ${way} • Sprint to break away. Release to glide.`;
  if (receiving) hint = 'Shoot before the pass arrives for a one-timer.';
  else if (attacking && s.puckX > 15) hint = 'Aim across the goalie or shoot for the open corner.';
  else if (attacking && recovering) hint = 'Deke recovering • Pass or skate into space.';
  else if (s.puck === 'loose') hint = 'Skate onto the puck to collect it.';
  else if (!attacking) hint = recovering ? 'Check recovering • Stay goal-side or switch skaters.'
    : 'Close the gap and check the puck off the stick.';
  return {
    home, rules: s.puck === 'loose' ? 'Loose' : '5 on 5', pressure: danger,
    action: attacking ? 'Pass' : receiving ? '' : 'Switch', c: 'Stop',
    e: attacking ? 'Shoot' : receiving ? 'One-timer' : 'Check', q: attacking ? 'Deke' : '',
    notice, hint,
  };
}
