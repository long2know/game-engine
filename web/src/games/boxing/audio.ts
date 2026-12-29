import type { Frame } from './match';

function partial(ctx: AudioContext, hz: number, end: number, level: number, duration: number, delay = 0) {
  const voice = ctx.createOscillator(), gain = ctx.createGain();
  const t = ctx.currentTime + delay;
  voice.frequency.setValueAtTime(hz, t);
  voice.frequency.exponentialRampToValueAtTime(end, t + duration * .7);
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.exponentialRampToValueAtTime(level, t + .004);
  gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
  voice.connect(gain).connect(ctx.destination);
  voice.start(t);
  voice.stop(t + duration);
}

export function bell(ctx: AudioContext, phase: string, previous?: string) {
  if (phase !== 'break' && phase !== 'final' && !(phase === 'live' && previous !== 'count')) return;
  for (let i = 0; i < (phase === 'final' ? 3 : 1); i++) {
    for (const [hz, level, length] of [[707, .092, 1.52], [713, .049, 1.27], [1373, .046, .7], [2412, .023, .53]])
      partial(ctx, hz, hz * .997, level, length, .26 * i);
  }
}

export function gloveSounds() {
  let air: AudioBuffer | undefined;
  return (ctx: AudioContext, s: Frame) => {
    const whiff = s.impact === 'miss' || s.impact === 'slip', guarded = s.impact === 'block';
    const amount = guarded ? .36 : .38 + s.power * .62;
    if (!air) {
      air = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .18), ctx.sampleRate);
      const data = air.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const tap = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    const now = ctx.currentTime;
    tap.buffer = air;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(whiff ? 550 : guarded ? 1020 : s.body ? 770 : 1920, now);
    filter.frequency.exponentialRampToValueAtTime(250, now + .12);
    filter.Q.value = whiff ? 2 : .78;
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(whiff ? .12 : .55 * amount, now + (whiff ? .055 : .003));
    gain.gain.exponentialRampToValueAtTime(.0001, now + (whiff ? .17 : .105));
    tap.connect(filter).connect(gain).connect(ctx.destination);
    tap.start(now);
    if (!whiff) partial(ctx, s.body ? 115 : 154, 51, amount * .24, .22);
  };
}
