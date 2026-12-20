import type { Frame } from './match';

function mix(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  function band(hz: number, pan: number) {
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain(), stereo = ctx.createStereoPanner();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    stereo.pan.value = pan;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(stereo).connect(ctx.destination);
    return gain.gain;
  }
  const stands = band(480, -.45), roar = band(930, .55), pads = band(155, 0);
  source.start();
  function hit(time: number, strength: number) {
    pads.cancelScheduledValues(time);
    pads.setValueAtTime(strength, time);
    pads.exponentialRampToValueAtTime(.001, time + .25);
  }
  function whistle(time: number) {
    for (const hz of [2390, 2430]) {
      const tone = ctx.createOscillator(), gain = ctx.createGain();
      tone.frequency.setValueAtTime(hz, time);
      tone.frequency.linearRampToValueAtTime(hz + 180, time + .1);
      gain.gain.setValueAtTime(.001, time);
      gain.gain.linearRampToValueAtTime(.014, time + .04);
      gain.gain.exponentialRampToValueAtTime(.001, time + .31);
      tone.connect(gain).connect(ctx.destination);
      tone.start(time);
      tone.stop(time + .32);
    }
  }
  let phase: Frame['phase'] | undefined;
  return (s: Frame) => {
    if (s.phase === phase) return;
    const now = ctx.currentTime;
    stands.setTargetAtTime(s.phase === 'live' ? .14 : .065, now, .36);
    roar.cancelScheduledValues(now);
    if (s.phase === 'live') hit(now, .37);
    if (phase === 'live' && s.result) {
      if (s.players.some(p => p.pose === 'down')) hit(now, .92);
      whistle(now + .12);
      roar.setTargetAtTime(s.result === 'Touchdown' ? .65 : .23, now, .12);
    }
    roar.setTargetAtTime(.032, now + .5, .64);
    phase = s.phase;
  };
}

export function stadiumSound(button: HTMLButtonElement) {
  let ctx: AudioContext | undefined, play: ReturnType<typeof mix> | undefined, enabled = false;
  function fail(error: unknown) {
    enabled = false;
    void ctx?.close();
    ctx = undefined;
    button.disabled = true;
    button.textContent = 'Sound unavailable';
    console.error('Could not play stadium audio.', error);
  }
  button.onclick = () => {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        play = mix(ctx);
        void ctx.suspend().catch(fail);
      }
      enabled = !enabled;
      button.setAttribute('aria-pressed', `${enabled}`);
      button.textContent = `Sound: ${enabled ? 'On' : 'Off'}`;
    } catch (error) { fail(error); }
  };
  return {
    pause(paused: boolean) {
      if (ctx && enabled) void (paused ? ctx.suspend() : ctx.resume()).catch(fail);
    },
    update(s: Frame) { if (enabled) play?.(s); },
  };
}
