import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyHydraulics } from '../../scripts/review/hydraulics.mjs';

const scene = { basin: { idleLevel: -.16, level: -.04 } };
const sample = (tick, fill, pumpOn, level, inlet) => ({ tick, fill, pumpOn, water: { level, inlet } });
const shots = {
  idle: sample(0, 0, false, -.16, 0),
  filling: sample(229, .5, true, -.10, 1),
  recirculating: sample(457, 1, true, -.04, .37),
};

test('hydraulics proof requires the visible surface to rise and the inlet to regulate', () => {
  verifyHydraulics(shots, scene);
  assert.throws(() => verifyHydraulics({
    ...shots, filling: sample(229, .5, true, -.16, 1),
  }, scene), /Rendered water/);
  assert.throws(() => verifyHydraulics({
    ...shots, recirculating: sample(457, 1, true, -.04, 1),
  }, scene), /recirculation/);
});
