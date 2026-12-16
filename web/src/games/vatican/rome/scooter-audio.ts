import { bikes, type Ride } from '../ride';

const rate = 16000, turn = 320, lead = 7;
const referenceRpm = 60 * rate / turn;

function synth(ctx: AudioContext) {
  const engine = ctx.createBuffer(1, (lead + 198) * turn, rate);
  const samples = engine.getChannelData(0);
  // One exhaust pulse per turn of a small two-stroke, then the return from the pipe.
  function fire(at: number, strength: number) {
    const start = Math.round(at * turn), echo = Math.round(turn * (.12 + .02 * Math.random()));
    for (let i = 0; i < turn / 2; i++) {
      const t = i / turn;
      const puff = strength * (Math.exp(-12 * t) - Math.exp(-145 * t)) * (.68 + .62 * Math.random());
      samples[start + i] += puff;
      samples[start + i + echo] -= .48 * puff;
    }
  }
  // A few uneven kicks before it catches. Only the running portion loops.
  for (const [at, power] of [[0, .42], [2.4, .54], [4, .85], [5.15, 1], [6.1, .94]]) fire(at, power);
  for (let i = lead; i < engine.length / turn; i++) {
    const timing = .05 + .034 * Math.sin(i * .29) + .026 * (Math.random() - .5);
    fire(i + timing, (i % 2 ? 1 : .84) * (.78 + .22 * Math.random()));
  }
  const noise = ctx.createBuffer(2, rate * 4, rate);
  for (let ch = 0; ch < noise.numberOfChannels; ch++) {
    const data = noise.getChannelData(ch);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
  }
  return { engine, noise };
}

function start(ctx: AudioContext, sounds: ReturnType<typeof synth>, rollingRpm: number) {
  const output = ctx.createGain();
  output.connect(ctx.destination);
  function band(source: AudioBufferSourceNode, hz: number, q: number) {
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    return { hz: filter.frequency, level: gain.gain };
  }
  const motor = ctx.createBufferSource(), noise = ctx.createBufferSource();
  motor.buffer = sounds.engine;
  noise.buffer = sounds.noise;
  motor.loop = noise.loop = true;
  motor.loopStart = lead * turn / rate;
  motor.playbackRate.value = (rollingRpm || 1380) / referenceRpm;
  const exhaust = band(motor, 154, .85), port = band(motor, 580, 1.4);
  const road = band(noise, 85, .8), air = band(noise, 1050, .82), scrub = band(noise, 260, 2.2);
  motor.start(ctx.currentTime, rollingRpm ? motor.loopStart : 0);
  noise.start();
  return { motor, noise, output, exhaust, port, road, air, scrub, speed: -1, open: false, braking: false };
}

export function createScooterAudio(ctx: AudioContext) {
  let sounds: ReturnType<typeof synth> | undefined, voice: ReturnType<typeof start> | undefined;
  function reset() {
    if (!voice) return;
    voice.output.disconnect();
    voice.motor.stop();
    voice.noise.stop();
    voice = undefined;
  }
  function update(ride?: Ride) {
    if (!ride?.riding) return reset();
    const { kind, throttle, braking } = ride, sport = kind === 'sport';
    const speed = Math.min(1, Math.abs(ride.speed) / bikes[kind].speed), open = throttle && !braking;
    if (voice && speed === voice.speed && open === voice.open && braking === voice.braking) return;
    // The scooter has a variator; the sport bike drops revs at each upshift.
    const gear = speed < .32 ? 1 : speed < .54 ? .72 : speed < .77 ? .55 : .44;
    const rpm = sport ? (open ? 3450 : 1600) + 15300 * speed * gear
      : open ? 3200 + 3650 * Math.sqrt(speed) : 1500 + (braking ? 2350 : 3800) * speed;
    sounds ??= synth(ctx);
    voice ??= start(ctx, sounds, speed > .04 ? rpm : 0);
    const now = ctx.currentTime;
    voice.motor.playbackRate.setTargetAtTime(rpm / referenceRpm, now, open ? .13 : braking ? .09 : .22);
    voice.exhaust.level.setTargetAtTime(open ? .125 : .071 + .009 * speed, now, .065);
    voice.port.level.setTargetAtTime(open ? .073 : .023 + .011 * speed, now, .045);
    voice.exhaust.hz.setTargetAtTime(sport ? 131 + rpm / 95 : 154, now, .09);
    voice.port.hz.setTargetAtTime(sport ? 760 + rpm / 17 : open ? 820 : 520, now, .07);
    voice.road.hz.setTargetAtTime(74 + 72 * speed, now, .11);
    voice.road.level.setTargetAtTime(.046 * Math.sqrt(speed), now, .09);
    voice.air.level.setTargetAtTime(.016 * speed * speed, now, .14);
    if (speed > .03 && ((braking && !voice.braking) || (voice.open && !open))) {
      const { hz, level } = voice.scrub;
      hz.setTargetAtTime(braking ? 1450 + 600 * speed : 260, now, .009);
      level.cancelScheduledValues(now);
      level.setTargetAtTime((braking ? .04 : .055) * Math.sqrt(speed), now, .006);
      level.setTargetAtTime(0, now + .026, braking ? .1 : .075);
    }
    voice.speed = speed;
    voice.open = open;
    voice.braking = braking;
  }
  return { update, reset };
}
