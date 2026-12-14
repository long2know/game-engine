import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifySurveyTrace } from '../../scripts/review/survey.mjs';

const scene = { zone: 'lock-nine', entrance: 'entrance' };
const input = { version: 1, zone: scene.zone, start: scene.entrance, inputs: [
  [440, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 4], [239, 0, 0, 0, 0, 0],
] };
const drone = { id: 1, kind: 'drone', x: 3, y: 1.4, z: 2, roll: 0, phase: .3 };
const roller = { id: 2, kind: 'roller', x: 2, y: .3, z: 3, roll: 0, phase: 0 };
const puck = { id: 3, kind: 'probe', x: 1.2, y: 1.2, z: 3.2, roll: 0, phase: .94 };
const sample = (tick, launches, contacts, contactTick, actors) =>
  ({ ms: tick * 1000 / 60, state: { tick, launches, contacts, contactTick,
    surveyScan: contacts && tick - contactTick < 150 ? 1 : 0, pumpOn: true, relayUses: 1 }, actors });

function fixture() {
  return { marks: {
    active: sample(271, 0, 0, -1, [drone, roller]),
    airborne: sample(445, 1, 0, -1, [drone, roller, puck]),
    impact: sample(455, 1, 1, 455, [drone, roller, puck]),
    settled: sample(680, 1, 1, 455, [{ ...drone, z: -1 }, { ...roller, x: 4, roll: 2 }]),
  } };
}

test('survey trace rejects missing launch evidence, false movement and respawned target IDs', () => {
  verifySurveyTrace(fixture(), input, scene);
  const missing = fixture();
  missing.marks.airborne.actors = [drone, roller];
  assert.throws(() => verifySurveyTrace(missing, input, scene), /in-flight puck/);

  const motionless = fixture();
  motionless.marks.settled.actors[1] = roller;
  assert.throws(() => verifySurveyTrace(motionless, input, scene), /transferred impulse/);

  const respawned = fixture();
  respawned.marks.settled.actors[1].id = 4;
  assert.throws(() => verifySurveyTrace(respawned, input, scene), /stable actor IDs/);
});
