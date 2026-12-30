import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleBlink, sampleBreath } from '../../web/src/engine/living-body.ts';

test('travel quickens breathing, with a longer release and a delayed shoulder rise', () => {
  const hz = 100;
  function observe(speed, effort) {
    const sample = {}, peaks = [], troughs = [], lifts = [];
    let maximum = 0, previous = 0, rising = false, lifting = false, shoulder = 0;
    for (let i = 0; i < 30 * hz; i++) {
      const seconds = i / hz;
      const { chest, shoulders, exhale } = sampleBreath(seconds, .47, seconds * speed, effort, sample);
      if (rising && chest < previous) peaks.push(i);
      if (!rising && chest > previous) troughs.push(i);
      if (lifting && shoulders < shoulder) lifts.push(i);
      if (exhale > .01) assert.ok(chest < previous, 'jaw opens on release, not intake');
      maximum = Math.max(maximum, chest);
      rising = chest > previous;
      lifting = shoulders > shoulder;
      previous = chest;
      shoulder = shoulders;
    }
    for (const peak of peaks.slice(1, -1)) {
      const start = troughs.findLast(i => i < peak), end = troughs.find(i => i > peak);
      assert.ok(peak - start < end - peak);
      const delay = lifts.find(i => i > peak) - peak;
      assert.ok(delay > 0 && delay < .25 * hz);
    }
    return { count: peaks.length, maximum };
  }
  const rest = observe(0, 0), run = observe(5, 1);
  assert.ok(rest.count >= 5 && rest.count <= 9 && run.count > 1.6 * rest.count);
  assert.ok(run.maximum > 1.5 * rest.maximum && run.maximum <= 1);
});

test('changing effort late in a replay deepens rather than restarts the current breath', () => {
  const out = {};
  for (let i = 0; i < 50; i++) {
    const time = 18000 + i / 10;
    const rest = sampleBreath(time, .38, 307, 0, {});
    const hard = sampleBreath(time, .38, 307, 1, out);
    assert.ok(rest.chest * hard.chest >= 0 && rest.shoulders * hard.shoulders >= 0);
    assert.equal(rest.exhale, 0);
    sampleBreath(-24, .2, 0, .5, out);
    assert.deepEqual(sampleBreath(time, .38, 307, 0, out), rest);
  }
});

test('different seeds blink independently and seeking backwards reproduces every pose', () => {
  const times = Array.from({ length: 1201 }, (_, i) => (i - 600) / 60);
  const poses = times.map(time => sampleBlink(time, .27));
  assert.ok(poses.some((pose, i) => times[i] < 0 && pose === 1));
  assert.ok(poses.some((pose, i) => Math.abs(pose - sampleBlink(times[i], .81)) > .9));
  for (let i = times.length - 1; i >= 0; i--) assert.equal(sampleBlink(times[i], .27), poses[i]);
});

test('lids close quickly, seal completely and take longer to reopen', () => {
  const poses = Array.from({ length: 600 }, (_, i) => sampleBlink(i / 100, 0));
  const shut = poses.indexOf(1);
  assert.ok(shut > 0);
  const close = shut - poses.lastIndexOf(0, shut);
  const open = poses.indexOf(0, shut);
  const release = open - poses.lastIndexOf(1, open);
  assert.ok(close > 1 && close <= 12);
  assert.ok(release > close && release < 25);
});

test('closure stays bounded and continuous across varied gaps and occasional doubles', () => {
  const hz = 200;
  const starts = [];
  let previous = sampleBlink(-60, .37);
  for (let tick = -60 * hz + 1; tick <= 60 * hz; tick++) {
    const time = tick / hz, pose = sampleBlink(time, .37);
    assert.ok(pose >= 0 && pose <= 1);
    assert.ok(Math.abs(pose - previous) < .15, `jump at ${time}s`);
    if (previous === 0 && pose > 0) starts.push(time);
    previous = pose;
  }
  const gaps = starts.slice(1).map((start, i) => start - starts[i]);
  const normalGaps = gaps.filter(gap => gap > 1);
  assert.ok(gaps.some(gap => gap > .2 && gap < .6));
  assert.ok(normalGaps.length > .7 * gaps.length);
  assert.ok(Math.max(...normalGaps) - Math.min(...normalGaps) > 1);
});
