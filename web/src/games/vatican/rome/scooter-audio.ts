import { bikes, type Ride } from '../ride';

const rate = 16000, turn = 320, lead = 7;
const referenceRpm = 60 * rate / turn;

function twoStroke(ctx: AudioContext) {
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
  return engine;
}

function fourCylinder(ctx: AudioContext) {
  const engine = ctx.createBuffer(1, (lead + 198) * turn, rate);
  const samples = engine.getChannelData(0), beat = turn / 2, pulse = new Float32Array(beat);
  // Two firings per turn, with a softer, resonant tail from the silencer.
  for (let i = 0; i < beat; i++) {
    const t = i / beat, a = 2 * Math.PI * t;
    pulse[i] = Math.exp(-3 * t) * (.8 * Math.sin(a) + .35 * Math.sin(2 * a) + .14 * Math.sin(5 * a));
  }
  const bank = [1, .81, .94, .86];
  for (let j = 0; j < samples.length / beat; j++) {
    const power = bank[j % 4] * (.93 + .07 * Math.random()) * Math.min(1, (j + 1) / (2 * lead));
    for (let i = 0; i < beat; i++) samples[j * beat + i] = pulse[i] * power * (.94 + .12 * Math.random());
  }
  return engine;
}

function synth(ctx: AudioContext) {
  const noise = ctx.createBuffer(2, rate * 4, rate);
  for (let ch = 0; ch < noise.numberOfChannels; ch++) {
    const data = noise.getChannelData(ch);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
  }
  let bike: AudioBuffer | undefined, car: AudioBuffer | undefined;
  function motor(driving: boolean) {
    if (driving) return car ??= fourCylinder(ctx);
    return bike ??= twoStroke(ctx);
  }
  return { noise, motor };
}

function start(ctx: AudioContext, sounds: ReturnType<typeof synth>, rollingRpm: number, driving: boolean) {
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
  motor.buffer = sounds.motor(driving);
  noise.buffer = sounds.noise;
  motor.loop = noise.loop = true;
  motor.loopStart = lead * turn / rate;
  motor.playbackRate.value = (rollingRpm || (driving ? 890 : 1380)) / referenceRpm;
  const exhaust = band(motor, 154, .85), port = band(motor, 580, 1.4);
  const road = band(noise, 85, .8), air = band(noise, 1050, .82), scrub = band(noise, 260, 2.2);
  const tyre = band(noise, 900, 12);
  motor.start(ctx.currentTime, rollingRpm ? motor.loopStart : 0);
  noise.start();
  return { motor, noise, output, exhaust, port, road, air, scrub, tyre, driving, speed: -1, slide: 0, open: false, braking: false };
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
    const car = ride?.car?.driving ? ride.car : undefined;
    if (!ride || (!ride.riding && !car) || (car ?? ride).damage?.wreckTick) return reset();
    if (voice && voice.driving !== !!car) reset();
    const { throttle, braking, speed: velocity, slip = 0 } = car ?? ride;
    const top = car ? (car.height > 1.75 ? 28 : 35) : bikes[ride.kind].speed;
    const speed = Math.min(1, Math.abs(velocity) / top), open = throttle && !braking;
    const friction = Math.min(1, Math.max(0, (Math.abs(slip) - .2) / 6));
    const slide = Math.min(1, Math.abs(velocity) / 8) * Math.sqrt(friction);
    if (voice && speed === voice.speed && slide === voice.slide && open === voice.open && braking === voice.braking) return;
    // Only the scooter has a variator; the other engines drop revs at each upshift.
    const sport = ride.kind === 'sport';
    const gear = speed < .32 ? 1 : speed < .54 ? .72 : speed < .77 ? .55 : .44;
    const rpm = car ? (open ? 1650 : 890) + 10200 * speed * gear
      : sport ? (open ? 3450 : 1600) + 15300 * speed * gear
      : open ? 3200 + 3650 * Math.sqrt(speed) : 1500 + (braking ? 2350 : 3800) * speed;
    sounds ??= synth(ctx);
    voice ??= start(ctx, sounds, speed > .04 ? rpm : 0, !!car);
    const now = ctx.currentTime;
    voice.motor.playbackRate.setTargetAtTime(rpm / referenceRpm, now, open ? .13 : braking ? .09 : .22);
    voice.exhaust.level.setTargetAtTime(open ? .125 : .071 + .009 * speed, now, .065);
    voice.port.level.setTargetAtTime(open ? .073 : .023 + .011 * speed, now, .045);
    voice.exhaust.hz.setTargetAtTime(car ? 78 + rpm / 64 : sport ? 131 + rpm / 95 : 154, now, .09);
    voice.port.hz.setTargetAtTime(car ? 280 + rpm / 21 : sport ? 760 + rpm / 17 : open ? 820 : 520, now, .07);
    voice.road.hz.setTargetAtTime(74 + 72 * speed, now, .11);
    voice.road.level.setTargetAtTime(.046 * Math.sqrt(speed), now, .09);
    voice.air.level.setTargetAtTime(.016 * speed * speed, now, .14);
    if (slide || voice.slide) {
      voice.tyre.hz.setTargetAtTime((car ? 620 : 790) + 340 * slide + 180 * speed, now, .047);
      voice.tyre.level.setTargetAtTime(.112 * slide, now, slide > voice.slide ? .032 : .078);
    }
    if (speed > .03 && ((braking && !voice.braking) || (voice.open && !open))) {
      const { hz, level } = voice.scrub;
      hz.setTargetAtTime(braking ? 1450 + 600 * speed : 260, now, .009);
      level.cancelScheduledValues(now);
      level.setTargetAtTime((braking ? .04 : .055) * Math.sqrt(speed), now, .006);
      level.setTargetAtTime(0, now + .026, braking ? .1 : .075);
    }
    voice.speed = speed;
    voice.slide = slide;
    voice.open = open;
    voice.braking = braking;
  }
  return { update, reset };
}
