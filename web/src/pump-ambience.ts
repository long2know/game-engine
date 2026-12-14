export function createPumpAmbience() {
  let context: AudioContext | undefined;
  let turbine: GainNode | undefined;
  let intake: GainNode | undefined;
  let pitch: OscillatorNode | undefined;
  let enabled = false;
  let attempted = false;
  let powered = false;
  let pressure = 0;

  function apply() {
    if (!context || !turbine || !intake || !pitch) return;
    const now = context.currentTime;
    turbine.gain.setTargetAtTime(enabled && powered ? .041 : 0, now, .24);
    intake.gain.setTargetAtTime(enabled && powered ? .055 - .028 * pressure : 0, now, .14);
    pitch.frequency.setTargetAtTime(92 + 13 * pressure, now, .35);
  }

  return {
    get enabled() { return enabled; },
    get failed() { return attempted && !context; },
    unlock() {
      if (!attempted) {
        attempted = true;
        try {
          const audio = new AudioContext();
          turbine = audio.createGain();
          intake = audio.createGain();
          turbine.gain.value = intake.gain.value = 0;
          turbine.connect(audio.destination);
          intake.connect(audio.destination);
          pitch = audio.createOscillator();
          pitch.type = 'triangle';
          pitch.frequency.value = 92;
          const motorTone = audio.createBiquadFilter();
          motorTone.frequency.value = 215;
          pitch.connect(motorTone).connect(turbine);
          pitch.start();

          const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
          const samples = noise.getChannelData(0);
          let seed = 0x5d331;
          let last = 0;
          for (let i = 0; i < samples.length; i++) {
            seed = (1664525 * seed + 1013904223) >>> 0;
            samples[i] = last = .68 * last + .32 * (seed / 0x80000000 - 1);
          }
          const water = audio.createBufferSource();
          water.buffer = noise;
          water.loop = true;
          const strainer = audio.createBiquadFilter();
          strainer.type = 'bandpass';
          strainer.frequency.value = 620;
          strainer.Q.value = .62;
          water.connect(strainer).connect(intake);
          water.start();
          context = audio;
        } catch (error) {
          console.warn('Pump audio unavailable.', error);
        }
      }
    },
    toggle() {
      enabled = Boolean(context) && !enabled;
      if (enabled && context?.state === 'suspended')
        void context.resume().catch(error => console.warn('Pump audio could not resume.', error));
      apply();
    },
    update(active: boolean, fill: number) {
      if (powered === active && Math.abs(pressure - fill) < .02) return;
      powered = active;
      pressure = fill;
      apply();
    },
  };
}
