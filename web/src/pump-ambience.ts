import type { GameState, SceneFile, Vec3 } from './scene';

interface SoundEvents {
  stepped: boolean;
  wading: boolean;
  showering: boolean;
  outdoors: boolean;
  sliding: number;
}

function createMix(audio: AudioContext, { objects, basin, doors }: SceneFile, fountain: Vec3, falls: Vec3) {
  const pump = objects.find(o => o.id === 'pump-body');
  if (!pump) throw new Error('Missing pump body for spatial audio.');
  const [pumpX, , pumpZ] = pump.at;
  // The basin return strikes the water just inside the north rim.
  const inletX = basin.min[0] + .27 * (basin.max[0] - basin.min[0]);
  const inletZ = basin.min[1] + .36;

  const pitch = audio.createOscillator();
  pitch.type = 'triangle';
  pitch.frequency.value = 92;
  const noise = audio.createBuffer(1, Math.round(audio.sampleRate * 5.37), audio.sampleRate);
  const samples = noise.getChannelData(0);
  let seed = 0x5d331, last = 0;
  for (let i = 0; i < samples.length; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    samples[i] = last = .68 * last + .32 * (seed / 0x80000000 - 1);
  }
  const water = audio.createBufferSource();
  water.buffer = noise;
  water.loop = true;

  function layer(source: AudioNode, hz: number, type: BiquadFilterType = 'bandpass') {
    const filter = audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = .7;
    const level = audio.createGain();
    level.gain.value = 0;
    const stereo = audio.createStereoPanner();
    source.connect(filter).connect(level).connect(stereo).connect(audio.destination);
    return { gain: level.gain, pan: stereo.pan, tone: filter.frequency };
  }
  const turbine = layer(pitch, 215, 'lowpass');
  const intake = layer(water, 620);
  const shower = layer(water, 2650);
  const courtyard = layer(water, 1190);
  const cataract = layer(water, 465, 'lowpass');
  const spray = layer(water, 2350);
  const rollers = layer(water, 370);
  const heel = layer(water, 165);
  const sole = layer(water, 850);
  pitch.start();
  water.start();

  let previous: GameState | undefined;
  let spraying = false, side = 1, moving = -1;

  function place(voice: typeof turbine, dx: number, dz: number, yaw: number, level: number) {
    const r2 = dx * dx + dz * dz;
    const falloff = Math.max(0, 1 - r2 / (18 * 18)) / (1 + r2 / 16);
    const right = dx * Math.cos(yaw) + dz * Math.sin(yaw);
    voice.pan.setTargetAtTime(.72 * right / Math.sqrt(1 + r2), audio.currentTime, .06);
    voice.gain.setTargetAtTime(level * falloff, audio.currentTime, .14);
  }

  function strike(voice: typeof heel, hz: number, level: number, attack: number, decay: number) {
    const now = audio.currentTime;
    voice.pan.value = side * .09;
    voice.tone.value = hz;
    voice.gain.cancelScheduledValues(now);
    voice.gain.setValueAtTime(0, now);
    voice.gain.linearRampToValueAtTime(level, now + attack);
    voice.gain.setTargetAtTime(0, now + attack, decay);
  }

  return {
    audio,
    reset() {
      for (const voice of [turbine, intake, shower, courtyard, cataract, spray, rollers, heel, sole]) {
        voice.gain.cancelScheduledValues(audio.currentTime);
        voice.gain.setValueAtTime(0, audio.currentTime);
      }
      previous = undefined;
      spraying = false;
      moving = -1;
      side = 1;
    },
    update(state: GameState, { stepped, wading, showering, outdoors, sliding }: SoundEvents) {
      const { tick, x, y, z, yaw, pumpOn, fill } = state;
      if (tick === previous?.tick) return;
      const moved = previous?.yaw !== yaw || previous.x !== x || previous.z !== z;
      if (moved) {
        place(courtyard, fountain[0] - x, fountain[2] - z, yaw, outdoors ? .045 : .003);
        place(cataract, (falls[0] - x) * .55, (falls[2] - z) * .55, yaw, outdoors ? .135 : 0);
        place(spray, falls[0] - x, falls[2] - z, yaw, outdoors ? .074 : 0);
      }
      const panel = doors?.[sliding];
      if (panel && (sliding !== moving || moved)) {
        place(rollers, panel.at[0] - x, panel.at[2] - z, yaw, .046);
      } else if (moving !== -1 && !panel) {
        rollers.gain.setTargetAtTime(0, audio.currentTime, .042);
      }
      moving = sliding;
      if (pumpOn && (!previous?.pumpOn || previous.fill !== fill || moved)) {
        place(turbine, pumpX - x, pumpZ - z, yaw, .041);
        place(intake, inletX - x, inletZ - z, yaw, .055 - .028 * fill);
        if (!previous?.pumpOn || previous.fill !== fill)
          pitch.frequency.setTargetAtTime(92 + 13 * fill, audio.currentTime, .35);
      } else if (!pumpOn && previous?.pumpOn) {
        turbine.gain.setTargetAtTime(0, audio.currentTime, .14);
        intake.gain.setTargetAtTime(0, audio.currentTime, .14);
      }
      if (showering !== spraying) {
        spraying = showering;
        shower.gain.setTargetAtTime(spraying ? .058 : 0, audio.currentTime, .08);
      }
      if (stepped && state.grounded) {
        const wet = wading || (y < basin.level && x >= basin.min[0] && x <= basin.max[0] &&
          z >= basin.min[1] && z <= basin.max[1]);
        const variation = 1 + .12 * Math.sin(tick * 2.4 + side);
        const weight = (state.crouched ? .48 : state.sprinting ? 1.24 : 1) * variation;
        strike(heel, 165 / variation, (wet ? .062 : .15) * weight, .007, .03);
        if (wet) strike(sole, 1480 * variation, .092 * weight, .028, .06);
        else strike(sole, 850 * variation, .038 * weight, .021, .023);
        side = -side;
      }
      previous = state;
    },
  };
}

export function createPumpAmbience(scene: SceneFile, fountain: Vec3, falls: Vec3) {
  let mix: ReturnType<typeof createMix> | undefined;
  let enabled = false, attempted = false, running = false;

  function run(active: boolean) {
    if (!mix || running === active) return;
    running = active;
    if (!active) mix.reset();
    void (active ? mix.audio.resume() : mix.audio.suspend())
      .catch(error => console.warn('Pump audio could not change state.', error));
  }

  return {
    get enabled() { return enabled; },
    get failed() { return attempted && !mix; },
    unlock() {
      if (attempted) return;
      attempted = true;
      let audio: AudioContext | undefined;
      try {
        audio = new AudioContext();
        mix = createMix(audio, scene, fountain, falls);
      } catch (error) {
        void audio?.close();
        console.warn('Pump audio unavailable.', error);
      }
    },
    toggle() {
      enabled = Boolean(mix) && !enabled;
      run(enabled);
    },
    reset() { run(false); },
    update(state: GameState, events: SoundEvents) {
      if (!enabled || !mix) return;
      run(!state.paused);
      if (running) mix.update(state, events);
    },
  };
}
