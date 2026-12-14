import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyBasinTraversal, verifyHydraulics } from '../../scripts/review/hydraulics.mjs';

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

test('basin traversal rejects the old invisible floor and requires a return to the deck', () => {
  const sample = (tick, x, y, z) => ({ tick, x, y, z, grounded: true });
  const track = { basin: { min: [1.7, -2.2], max: [3.7, .8], floor: -.29 },
    objects: [{ id: 'rim-west', at: [1.575, -.075, -.7], size: [.25, .39, 3.5] }] };
  const input = { inputs: [[232, 0, 0, 0, 0, 0]] };
  const trace = { rim: sample(42, 1.2, 0, -.72), floor: sample(112, 2.45, -.29, -.72),
    walked: sample(152, 2.45, -.29, .53), deck: sample(232, 2.45, 0, 2.45) };
  verifyBasinTraversal(trace, input, track);
  assert.throws(() => verifyBasinTraversal({ ...trace, floor: { ...trace.floor, y: .195 } }, input, track), /submerged floor/);
  assert.throws(() => verifyBasinTraversal({ ...trace, deck: { ...trace.deck, z: .85 } }, input, track), /deck/);
});
