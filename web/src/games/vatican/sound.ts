import { createFootfalls } from '../../body-motion';
import type { Fracture } from '../../engine/breakables';
import { isOutbreak, type Ride } from './ride';
import type { Country } from './rome/country';
import { createScooterAudio } from './rome/scooter-audio';
import { ignitionDelay } from './rome/damage';
import { createRomeSound } from './rome/sound';
import { castleLevel, sheltered } from './rome/sites';
import type { Journey } from './rome/transit/journey';
import { railArea } from './rome/transit/layout';
import { centre, fontana, inRome, level, place, wing } from './route';

type ScenerySound = (ctx: AudioContext) => {
  update(tick: number, previous: number, hits: ReadonlyMap<string, Fracture>): void;
  reset(): void;
};

type Sites = Parameters<typeof createRomeSound>[1];

function mix(ctx: AudioContext, ambience?: ScenerySound, sites?: Sites) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const room = ctx.createConvolver();
  const impulse = ctx.createBuffer(2, ctx.sampleRate * 2.95, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = Math.round(.045 * ctx.sampleRate); i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6;
  }
  room.buffer = impulse;
  const send = ctx.createGain();
  send.gain.value = 0;
  send.connect(room).connect(ctx.destination);
  function voice(tone: number) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = tone;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const stereo = ctx.createStereoPanner();
    source.connect(band).connect(gain).connect(stereo).connect(ctx.destination);
    stereo.connect(send);
    return { pan: stereo.pan, level: gain.gain, hz: band.frequency };
  }
  const heel = voice(185), stone = voice(1370), latch = voice(384), spark = voice(1080);
  const breath = voice(322);
  const water = [voice(985), voice(1310)];
  const wheels = voice(82), motor = voice(154), air = voice(2440);
  const thump = voice(103), crunch = voice(760), glass = voice(4100), flames = voice(261);
  source.start();
  const feet = createFootfalls();
  const rome = ambience ? undefined : createRomeSound(ctx, sites);
  const scenery = ambience?.(ctx);
  const engine = createScooterAudio(ctx);
  function strike(v: typeof heel, strength: number, decay: number) {
    const t = ctx.currentTime;
    v.level.cancelScheduledValues(t);
    v.level.setValueAtTime(0, t);
    v.level.linearRampToValueAtTime(strength, t + .007);
    v.level.setTargetAtTime(0, t + .007, decay);
  }
  let lastTick = -1, lastSpatial = -4, lastEffect = -1, lastBeat = -1, opening = false, boarding = false;
  return {
    ctx,
    reset() {
      lastTick = -1;
      lastSpatial = -4;
      lastEffect = lastBeat = -1;
      opening = boarding = false;
      feet.reset();
      rome?.reset();
      scenery?.reset();
      engine.reset();
      for (const { level } of [heel, stone, latch, spark, breath, wheels, motor, air, thump, crunch, glass, flames, ...water]) {
        level.cancelScheduledValues(ctx.currentTime);
        level.setValueAtTime(0, ctx.currentTime);
      }
    },
    update(tick: number, x: number, y: number, z: number, yaw: number, grounded: boolean, crouched: boolean, running: boolean,
      ride?: Ride, cars?: readonly number[], movingCount = 0, trip?: Journey, hits?: ReadonlyMap<string, Fracture>, rain = false,
      country?: Country) {
      if (tick === lastTick) return;
      const previous = lastTick;
      lastTick = tick;
      const { id } = place(x, y, z);
      const castle = castleLevel(x, y - level.street, z);
      const outside = castle ? castle === 'Terrazza dell’Angelo' || castle === 'Cortile dell’Angelo' :
        id === 'square' || id === 'borgo' || x >= wing.gate || inRome(z);
      engine.update(ride);
      const { car, arcade } = ride ?? {};
      let fire = 0;
      if (ride) for (const d of ride.damageById.values()) {
        const dx = d.hitX - x, dz = d.hitZ - z, distance = Math.hypot(dx, dz);
        if (distance > 48) continue;
        const gain = 1 / (1 + .025 * distance * distance);
        const age = tick - d.wreckTick - ignitionDelay;
        const ignition = d.wreckTick > 0 && age >= 0 && previous < d.wreckTick + ignitionDelay;
        if (d.wreckTick && age >= 0) fire = Math.max(fire, gain * Math.max(0, 1 - age / 600));
        if (previous < 0 || (!ignition && (previous >= d.hitTick || tick < d.hitTick))) continue;
        const strength = gain * (ignition ? 1 : Math.min(1, d.impact / 24));
        thump.pan.value = crunch.pan.value = glass.pan.value =
          (Math.cos(yaw) * dx + Math.sin(yaw) * dz) / Math.max(distance, 2);
        thump.hz.value = ignition ? 74 : 124;
        strike(thump, .74 * strength, ignition ? .33 : .088);
        strike(crunch, .29 * strength, ignition ? .23 : .092);
        if (!ignition && d.impact > 9) strike(glass, .143 * strength, .19);
      }
      if (opening !== !!car?.busy) {
        opening = !!car?.busy;
        latch.hz.value = opening ? 610 : 238;
        strike(latch, .28, .088);
      }
      const event = arcade?.event;
      if (event && event.tick !== lastEffect && tick - event.tick < 12) {
        lastEffect = event.tick;
        spark.hz.value = event.type === 'pulse' ? 2150 : event.type === 'cure' ? 1330 : 463;
        strike(spark, event.hit ? .26 : .11, event.type === 'pulse' ? .13 : .058);
      }
      const outbreak = isOutbreak(ride);
      const raining = rain && !outbreak;
      const covered = raining && (trip?.aboard || car?.driving || car?.busy || sheltered(x, y - level.street, z));
      rome?.update(tick, x, y, z, yaw, cars, movingCount, ride?.taken, outbreak, !raining ? 0 : covered ? .2 : 1);
      if (country && lastBeat !== country.marks.beats) {
        // The same hoof contact that stamps a print drives the low thud
        // and the short, wetter surface sound. Never replay one after pause.
        if (lastBeat >= 0 && country.horse.riding) {
          const { mud, speed } = country.horse;
          const strength = .54 + .051 * Math.abs(speed);
          thump.hz.value = 112 + 21 * Math.random();
          thump.pan.value = stone.pan.value = lastBeat % 2 ? .14 : -.14;
          strike(thump, .74 * strength, .049);
          stone.hz.value = 710 + 1130 * mud + 80 * Math.random();
          strike(stone, (.165 - .086 * mud) * strength, .021 + .071 * mud);
        }
        lastBeat = country.marks.beats;
      }
      const step = feet.track(tick / 60, x, z, yaw,
        grounded && !country?.horse.riding && !trip?.aboard && !ride?.riding && !car?.driving && !car?.busy, crouched, running);
      if (step) {
        const weight = (crouched ? .4 : running ? 1.24 : 1) * (.9 + .18 * Math.random());
        heel.hz.value = 166 + Math.random() * 30;
        heel.pan.value = stone.pan.value = step.side * .11;
        strike(heel, .39 * weight, .045);
        strike(stone, (outside ? .063 : .037) * weight, .026);
        if (raining && !covered) rome?.splash(step.side, weight);
      }
      if (hits) scenery?.update(tick, previous, hits);
      if (tick - lastSpatial < 4) return;
      lastSpatial = tick;
      // From the bodycam the closest pursuer can be just outside the frame.
      let distance = 9, side = 0, rasp = 0;
      if (arcade?.zombies && arcade.result === 'playing') for (const actor of arcade.actors) {
        if (!actor.stamina) continue;
        const dx = actor.x - x, dz = actor.z - z, d = Math.hypot(dx, dz, actor.y - y);
        if (d >= distance) continue;
        distance = d;
        side = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(.3, d);
        const phase = tick * .063 + actor.id;
        rasp = .15 + .69 * Math.max(0, Math.cos(phase)) ** 3 + .33 * Math.max(0, -Math.cos(phase)) ** 6;
      }
      breath.hz.setTargetAtTime(182 + 295 * rasp, ctx.currentTime, .07);
      breath.level.setTargetAtTime(.33 * rasp * (1 - distance / 9) ** 2, ctx.currentTime, .06);
      breath.pan.setTargetAtTime(.86 * side, ctx.currentTime, .08);
      flames.level.setTargetAtTime(.14 * fire, ctx.currentTime, .15);
      const service = trip?.fleet.find(v => Math.hypot(v.x - x, v.z - z) < 52);
      const speed = service?.speed ?? 0, rail = railArea(x);
      const gain = service ? trip?.aboard ? .89 : 1 / (1 + .016 * ((service.x - x) ** 2 + (service.z - z) ** 2)) : 0;
      const roll = rail && service ? .75 + .25 * Math.cos(service.metres * 1.84) : 1;
      wheels.hz.setTargetAtTime(74 + speed * 5.4, ctx.currentTime, .12);
      wheels.level.setTargetAtTime(gain * Math.min(.138, speed * .018) * roll, ctx.currentTime, .11);
      motor.hz.setTargetAtTime((rail ? 182 : 92) + speed * (rail ? 16 : 10), ctx.currentTime, .16);
      motor.level.setTargetAtTime(gain * (rail ? .017 : .047) + (rail ? .013 : 0), ctx.currentTime, .11);
      const doors = !!service && service.door > .24;
      if (doors !== boarding) {
        boarding = doors;
        strike(air, gain * .081, .22);
        strike(latch, gain * .31, .082);
      }
      for (const [i, spring] of water.entries()) {
        const dx = (i ? fontana : -fontana) - x, dz = centre - z;
        const distance = Math.hypot(dx, dz);
        const right = Math.cos(yaw) * dx + Math.sin(yaw) * dz;
        spring.pan.setTargetAtTime(.78 * right / Math.max(distance, 1), ctx.currentTime, .14);
        spring.level.setTargetAtTime(.095 * Math.max(0, 1 - distance / 90) / (1 + distance * distance / 278), ctx.currentTime, .25);
      }
      send.gain.setTargetAtTime(rail ? .46 : outside ? .06 : id === 'basilica' ? .79 : .52, ctx.currentTime, .12);
    },
  };
}

export function tourSound(button: HTMLButtonElement, ambience?: ScenerySound, sites?: Sites) {
  let voices: ReturnType<typeof mix> | undefined, enabled = false;
  function playback(playing: boolean) {
    if (!voices) return;
    if (!playing) voices.reset();
    void (playing ? voices.ctx.resume() : voices.ctx.suspend()).catch(error => {
      console.error('Unable to start or pause tour audio.', error);
      button.textContent = 'Sound unavailable';
      button.disabled = true;
    });
  }
  button.addEventListener('click', () => {
    let audio: AudioContext | undefined;
    try {
      if (!voices) {
        audio = new AudioContext();
        voices = mix(audio, ambience, sites);
      }
    } catch (error) {
      void audio?.close();
      button.disabled = true;
      button.textContent = 'Sound unavailable';
      console.error('Unable to create tour audio.', error);
      return;
    }
    enabled = !enabled;
    button.setAttribute('aria-pressed', `${enabled}`);
    button.textContent = `Sound: ${enabled ? 'On' : 'Off'}`;
    if (!enabled) playback(false);
  });
  return {
    pause: (value: boolean) => playback(!value && enabled),
    reset: () => voices?.reset(),
    get active() { return enabled ? voices : undefined; },
  };
}
