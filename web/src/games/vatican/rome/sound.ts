import { trafficStride } from '../ride';
import { romeVoices } from './sites';

const reach = { river: 125, fountain: 80, cafe: 58, bells: 245, traffic: 130, pines: 95, ruins: 115, birds: 145 };
type Kind = keyof typeof reach;
type Clip = Kind | 'china' | 'echo' | 'wind' | 'shutter' | 'rain' | 'splash';
const seconds: Record<Clip, number> = {
  river: 5.7, fountain: 4.3, cafe: 5.1, bells: 6.8, traffic: 5.2, pines: 6.1, ruins: 4.7, birds: .49,
  china: .49, echo: 1.45, wind: 8.6, shutter: 2.2, rain: 9.7, splash: .19,
};
const beds = new Set<Clip>(['river', 'fountain', 'cafe', 'pines', 'ruins', 'wind', 'rain']);
const rate = 16000, radians = 2 * Math.PI / rate, seam = 1600;
const between = (a: number, b: number) => a + Math.random() * (b - a);

// Two noise bands needn't swell in unison, even in the same stream.
function wash(a: Float32Array, low: number, high: number, level: number) {
  const lo = 1 - Math.exp(-low * radians), hi = 1 - Math.exp(-high * radians);
  let bass = 0, top = 0, gust = 0, swell = 0;
  for (let i = 0; i < a.length; i++) {
    const n = 2 * Math.random() - 1;
    bass += lo * (n - bass);
    top += hi * (n - top);
    gust += .001 * (n - gust);
    swell += .00045 * (gust - swell);
    a[i] += level * (top - bass) * (1 + 22 * swell);
  }
}

// One damped mode, with its decay baked into the recurrence.
function ring(a: Float32Array, at: number, hz: number, level: number, tail: number) {
  const r = Math.exp(-7 / (tail * rate)), c = 2 * r * Math.cos(hz * radians);
  const start = Math.floor(at * rate), end = Math.min(a.length, start + tail * rate);
  let last = -level * Math.sin(hz * radians), value = 0;
  for (let i = start; i < end; i++) {
    const next = c * value - r * r * last;
    last = value;
    value = next;
    a[i] += value;
  }
}

function chatter(a: Float32Array) {
  wash(a, 130, 950, .019);
  const vowels = [[420, 1730], [690, 1210], [510, 980], [380, 2100], [610, 1520]];
  for (const pitch of [113, 143, 181, 206, 232]) {
    for (let t = between(0, .23); t < a.length / rate;) {
      const [low, high] = vowels[Math.floor(Math.random() * vowels.length)];
      const span = between(.075, .24), note = pitch * between(.83, 1.2), slope = between(-.2, .12);
      for (let dt = 0; dt < span; dt += 1 / (note * (1 + slope * dt / span))) {
        const strength = .007 * Math.sin(Math.PI * dt / span);
        ring(a, t + dt, low, strength, .026);
        ring(a, t + dt, high, .43 * strength, .016);
      }
      t += span + (Math.random() < .26 ? between(.11, .54) : between(.01, .055));
    }
  }
}

function draw(clip: Clip, a: Float32Array, side: number) {
  const duration = seconds[clip];
  if (clip === 'bells') {
    // Hum, prime, tierce, quint and split upper partials beat against one another.
    for (const [ratio, strength, tail] of [
      [.498, .021, 6.8], [1, .025, 5.8], [1.003, .012, 5.5], [1.193, .014, 4.1],
      [1.506, .009, 3.6], [2, .019, 3.1], [2.006, .008, 2.8], [2.687, .011, 1.6],
      [3.04, .01, .92], [4.18, .008, .59], [5.46, .007, .24], [6.54, .004, .12],
    ]) ring(a, 0, 293 * ratio, strength, tail);
  } else if (clip === 'wind') {
    wash(a, 42, 215, .051);
    wash(a, 310, 1480, .009);
    // A short, muffled return between façades gives the gusts a hollow pitch.
    const gap = Math.round(rate * (side ? .0083 : .0088));
    let bounce = 0;
    for (let i = gap; i < a.length; i++) {
      bounce += .22 * (a[i - gap] - bounce);
      a[i] += .76 * bounce;
    }
    // Keep rain outside the wind resonator: a soft wash and uneven drops on stone.
    wash(a, 590, 3980, .0045);
    for (let t = between(0, .018); t < duration; t += between(.003, .038)) {
      const drop = between(.002, .009);
      ring(a, t, between(680, 2340), drop, between(.016, .04));
      ring(a, t + .0015, between(2360, 4490), .46 * drop, .012);
    }
  } else if (clip === 'rain' || clip === 'splash') {
    // Fine spatter over a distant wash, or a short, denser spray from a shoe.
    const shoe = clip === 'splash';
    if (!shoe) wash(a, 140, 890, .021);
    wash(a, 810, 4790, shoe ? .049 : .011);
    for (let t = between(0, .01); t < duration; t += between(.002, shoe ? .009 : .027)) {
      const size = Math.random() ** 2, drop = (shoe ? .038 : .014) * size;
      ring(a, t, between(1030, 2310) - 520 * size, drop, .013 + .024 * size);
      ring(a, t + between(.001, .004), between(2370, 4890), .55 * drop, .012);
    }
    if (shoe) for (let i = 0; i < a.length; i++) a[i] *= Math.exp(-23 * i / rate);
  } else if (clip === 'shutter') {
    for (const [at, level] of [[0, .017], [.16, .008], [.47, .004]]) {
      ring(a, at, 158, level, .73);
      ring(a, at, 381, .74 * level, .48);
      ring(a, at, 1165, .41 * level, 1.5);
    }
  } else if (clip === 'river' || clip === 'fountain') {
    const jets = clip === 'fountain';
    wash(a, jets ? 240 : 48, jets ? 1650 : 330, jets ? .048 : .087);
    wash(a, jets ? 1600 : 380, jets ? 5400 : 1200, jets ? .036 : .021);
    for (let t = 0; t < duration; t += between(.012, jets ? .034 : .11)) {
      const hz = jets ? between(700, 2900) : between(180, 550);
      ring(a, t, hz, between(.007, .024), .06);
      ring(a, t + .006, hz * 1.24, .012, .031);
    }
  } else if (clip === 'pines') {
    wash(a, 190, 1460, .013);
    for (let t = 0; t < duration; t += between(.009, .013)) {
      const pulse = .004 * (.56 + .44 * Math.sin(3.1 * t + side) + .2 * Math.sin(17 * t));
      ring(a, t, between(3820, 4270), pulse, .024);
      ring(a, t + .002, between(5150, 5620), pulse * .6, .013);
    }
  } else if (clip === 'cafe') {
    chatter(a);
  } else if (clip === 'china') {
    ring(a, 0, 1240, .015, .19);
    ring(a, 0, 2420, .022, .49);
    ring(a, 0, 4150, .011, .095);
  } else if (clip === 'ruins') {
    wash(a, 68, 530, .017);
  } else if (clip === 'echo') {
    // Distant stone footfalls: discrete wall returns over a diffuse, decaying field.
    wash(a, 120, 1250, .033);
    for (let i = 0; i < a.length; i++) a[i] *= i < .05 * rate ? 0 : Math.exp(-4.7 * i / rate);
    for (const t of [.055, .126, .188, .285, .406]) {
      const at = t + between(0, .012), level = .023 * Math.exp(-5 * t);
      ring(a, at, 233, level, .16);
      ring(a, at, 573, level * .56, .095);
      ring(a, at, 1190, level * .43, .046);
    }
  } else if (clip === 'birds') {
    let phase = 0, flutter = 0;
    for (let i = 0; i < a.length; i++) {
      const u = i / a.length;
      flutter += .2 * (between(-1, 1) - flutter);
      const hz = 2550 + 1480 * Math.min(1, u * 6) - 2030 * u ** 3 + 67 * Math.sin(157 * u) + 300 * flutter;
      phase += hz * radians;
      a[i] = .013 * Math.sin(phase) * Math.min(1, 9 * u, 4 * (1 - u)) * (.81 + .19 * Math.sin(193 * u));
    }
  } else if (clip === 'traffic') {
    wash(a, 85, 660, .066);
    wash(a, 540, 2270, .022);
    let engine = 0;
    for (let i = 0; i < a.length; i++) {
      const u = i / a.length, pass = u - .44;
      engine += radians * (98 - 10 * pass / Math.sqrt(.018 + pass * pass));
      a[i] = (a[i] + .008 * Math.sin(engine) + .004 * Math.sin(2 * engine)) *
        Math.sin(Math.PI * u) / (1 + 29 * pass * pass);
    }
  }
  if (clip === 'bells' || clip === 'shutter') {
    const delay = Math.round(rate * (side ? .138 : .094));
    for (let i = delay; i < a.length; i++) a[i] += .18 * a[i - delay];
  }
}

function synth(ctx: AudioContext, clip: Clip) {
  const loop = beds.has(clip), stereo = loop || clip === 'bells' || clip === 'shutter' || clip === 'echo';
  const buffer = ctx.createBuffer(stereo ? 2 : 1, Math.round(seconds[clip] * rate), rate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const a = buffer.getChannelData(ch);
    draw(clip, a, ch);
    if (loop) {
      for (let i = 0; i < seam; i++) {
        const t = i / seam;
        a[i] = Math.sqrt(t) * a[i] + Math.sqrt(1 - t) * a[a.length - seam + i];
      }
    } else {
      const attack = clip === 'china' ? 8 : 96;
      for (let i = 0; i < attack; i++) a[i] *= i / attack;
    }
  }
  return buffer;
}

export function createRomeSound(ctx: AudioContext, voices: ReadonlyArray<typeof romeVoices[number]> = romeVoices) {
  const buffers = new Map<Clip, AudioBuffer>();
  const motor = ctx.createOscillator(), tyre = ctx.createBufferSource(), engine = ctx.createGain();
  const pass = ctx.createStereoPanner(), volume = ctx.createGain();
  const rolling = ctx.createBuffer(1, rate * 2, rate);
  wash(rolling.getChannelData(0), 220, 1550, .095);
  tyre.buffer = rolling;
  tyre.loop = true;
  volume.gain.value = 0;
  motor.type = 'triangle';
  engine.gain.value = .012;
  motor.connect(engine).connect(pass);
  tyre.connect(pass);
  pass.connect(volume).connect(ctx.destination);
  motor.start(); tyre.start();
  function layer(kind: Kind | 'wind' | 'rain') {
    const air = ctx.createBiquadFilter(), level = ctx.createGain(), stereo = ctx.createStereoPanner();
    air.Q.value = -3;
    level.gain.value = 0;
    air.connect(level).connect(stereo).connect(ctx.destination);
    const sources = new Set<AudioBufferSourceNode>();
    function play(clip: Clip, at: number, pitch = 1, volume = 1, sweep = 0) {
      let buffer = buffers.get(clip);
      if (!buffer) {
        buffer = synth(ctx, clip);
        buffers.set(clip, buffer);
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = pitch;
      gain.gain.value = volume;
      let output: AudioNode = source.connect(gain);
      if (sweep) {
        const pass = ctx.createStereoPanner();
        pass.pan.setValueAtTime(-sweep, at);
        pass.pan.linearRampToValueAtTime(sweep, at + buffer.duration / pitch);
        output = gain.connect(pass);
      }
      output.connect(air);
      source.loop = beds.has(clip);
      if (source.loop) source.loopEnd = buffer.duration - seam / rate;
      sources.add(source);
      source.onended = () => {
        output.disconnect();
        sources.delete(source);
      };
      source.start(at, source.loop ? between(0, source.loopEnd) : 0);
    }
    if (beds.has(kind)) play(kind, ctx.currentTime, between(.94, 1.06));
    let next = kind === 'wind' ? ctx.currentTime + between(3, 7) : 0, lastGain = 0, lastPan = 0;
    return {
      play,
      position(strength: number, pan: number) {
        const now = ctx.currentTime;
        if (strength !== lastGain) {
          level.gain.setTargetAtTime(strength, now, .11);
          air.frequency.setTargetAtTime(950 + 6750 * (kind === 'rain' ? strength : Math.sqrt(strength)), now, .11);
          lastGain = strength;
        }
        if (pan !== lastPan) {
          stereo.pan.setTargetAtTime(pan, now, .075);
          lastPan = pan;
        }
        if (now < next) return;
        const at = now + between(.3, kind === 'traffic' ? 5 : 1.6), direction = Math.random() < .5 ? -1 : 1;
        if (kind === 'wind') {
          if (Math.random() < .35) play('bells', at, between(.53, .66), .24);
          else play('shutter', at, between(.72, 1.05), between(.65, .95));
          next = at + between(13, 26);
        } else if (kind === 'bells') {
          const pitch = Math.random() < .5 ? 1 : .84;
          play(kind, at, pitch);
          play(kind, at + between(1.85, 2.6), pitch, .8);
          next = at + between(22, 39);
        } else if (kind === 'birds') {
          play(kind, at, between(.84, 1.12), 1, direction * .34);
          play(kind, at + between(.27, .95), between(.92, 1.19), .63, direction * .41);
          next = at + between(4, 11);
        } else if (kind === 'traffic') {
          play(kind, at, between(.82, 1.2), between(.65, 1), direction * .87);
          next = at + between(15, 32);
        } else if (kind === 'cafe' || kind === 'ruins') {
          const cup = kind === 'cafe', sound = cup ? 'china' : 'echo';
          play(sound, at, between(.72, 1.23));
          play(sound, at + (cup ? between(.09, .26) : between(.43, .62)), between(.81, 1.16), .65);
          next = at + between(3.7, 9.5);
        } else next = Infinity;
      },
      stop() {
        stereo.disconnect();
        for (const source of sources) source.stop();
      },
    };
  }

  // Several points can describe a riverbank or square. Blend bearings, not volumes.
  const groups = (Object.keys(reach) as Kind[]).map(kind => ({
    kind, sites: voices.filter(v => v.kind === kind), active: undefined as ReturnType<typeof layer> | undefined,
  }));
  let wind: ReturnType<typeof layer> | undefined, rain: ReturnType<typeof layer> | undefined;
  let last = -Infinity, lastRain = -Infinity, px = 0, pz = 0;
  function reset() {
    last = lastRain = -Infinity;
    volume.gain.cancelScheduledValues(ctx.currentTime);
    volume.gain.setValueAtTime(0, ctx.currentTime);
    wind?.stop();
    wind = undefined;
    rain?.stop();
    rain = undefined;
    for (const group of groups) {
      group.active?.stop();
      group.active = undefined;
    }
  }
  function update(tick: number, x: number, y: number, z: number, yaw: number, cars?: readonly number[],
    movingCount = 0, taken?: readonly number[], outbreak = false, rainLevel = 0) {
    if (tick < last || (x - px) ** 2 + (z - pz) ** 2 > 16 ** 2) reset();
    if (tick - last < 4 && outbreak === !!wind && (!rainLevel || !!rain)) return;
    last = tick;
    px = x; pz = z;
    const rightX = Math.cos(yaw), rightZ = Math.sin(yaw);
    // Only the closest engine needs a moving point source. The distant bed
    // remains available on side streets, without a source per vehicle.
    let closest = 34, at = -1;
    if (cars) for (let i = 0; i < movingCount * trafficStride; i += trafficStride) {
      if (taken?.includes(i / trafficStride)) continue;
      const distance = Math.hypot(cars[i] - x, cars[i + 1] - y, cars[i + 2] - z);
      if (distance < closest) { closest = distance; at = i; }
    }
    const t = ctx.currentTime;
    if (cars && at >= 0) {
      const dx = cars[at] - x, dz = cars[at + 2] - z, course = cars[at + 3], speed = cars[at + 4];
      const radial = (Math.sin(course) * dx - Math.cos(course) * dz) * speed / Math.max(1, closest);
      const gain = (1 - closest / 34) ** 2 / (1 + closest * closest / 65);
      pass.pan.setTargetAtTime((dx * rightX + dz * rightZ) / Math.max(1, closest), t, .1);
      motor.frequency.setTargetAtTime((57 + 11 * speed + at % 13) * (1 - radial / 343), t, .086);
      tyre.playbackRate.setTargetAtTime(.51 + .077 * speed, t, .11);
      volume.gain.setTargetAtTime(gain * (.25 + .18 * speed), t, .072);
    } else volume.gain.setTargetAtTime(0, t, .1);
    let baked = outbreak && !buffers.has('wind');
    if (outbreak) {
      wind ??= layer('wind');
      wind.position(.71 + .14 * Math.sin(.47 * t) + .08 * Math.sin(1.07 * t), 0);
    } else if (wind) {
      wind.stop();
      wind = undefined;
    }
    if (rainLevel) {
      baked ||= !buffers.has('rain');
      rain ??= layer('rain');
      rain.position(rainLevel * (.8 + .1 * Math.sin(.31 * t) + .06 * Math.sin(.83 * t)), 0);
      lastRain = t;
    } else if (rain) {
      // Fade across the district boundary, but never double the outbreak storm.
      if (outbreak || t - lastRain > .6) {
        rain.stop();
        rain = undefined;
      } else rain.position(0, 0);
    }
    for (const group of groups) {
      const r2 = reach[group.kind] ** 2;
      let strength = 0, pan = 0, weight = 0;
      if (!outbreak || group.kind === 'river' || group.kind === 'fountain') for (const site of group.sites) {
        const dx = site.x - x, dz = site.z - z, d2 = dx * dx + dz * dz + y * y;
        if (d2 >= r2) continue;
        const u = d2 / r2, gain = (1 - u) ** 2 / (1 + 5 * u);
        strength = Math.max(strength, gain);
        pan += gain * gain * (rightX * dx + rightZ * dz) / Math.sqrt(d2 + .004 * r2);
        weight += gain * gain;
      }
      if (weight) {
        // Spread first-use synthesis across frames, never across every emitter.
        if (!buffers.has(group.kind)) {
          if (baked) continue;
          baked = true;
        }
        group.active ??= layer(group.kind);
        group.active.position(outbreak ? .3 * strength : strength, .8 * pan / weight);
      } else {
        group.active?.stop();
        group.active = undefined;
      }
    }
  }
  function splash(side: number, weight: number) {
    rain?.play('splash', ctx.currentTime + between(.008, .024), between(.82, 1.19), weight * between(.6, 1), -.14 * side);
  }
  return { update, reset, splash };
}
