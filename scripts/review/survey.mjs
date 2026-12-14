import { requireThat } from './packet.mjs';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const actor = (sample, kind) => sample.actors.find(a => a.kind === kind);

export function verifySurveyTrace(trace, input, scene) {
  requireThat(input.version === 1 && input.zone === scene.zone && input.start === scene.entrance &&
    Array.isArray(input.inputs) && input.inputs.length > 0 &&
    input.inputs.every(run => run.length === 6 && run.every(Number.isFinite) &&
      Number.isInteger(run[0]) && run[0] > 0 && Math.abs(run[1]) <= 1 && Math.abs(run[2]) <= 1 &&
      Number.isInteger(run[5]) && run[5] >= 0 && run[5] <= 31) &&
    input.inputs.reduce((casts, run) => casts + ((run[5] & 4) ? run[0] : 0), 0) === 1,
  'Expected the single-cast survey tick input');
  const { active, airborne, impact, settled } = trace.marks;
  for (const mark of [active, airborne, impact, settled]) {
    requireThat(mark && Number.isFinite(mark.ms) && mark.ms >= 0 && Number.isInteger(mark.state.tick) &&
      Array.isArray(mark.actors) && mark.actors.every(a =>
        Number.isInteger(a.id) && [a.x, a.y, a.z, a.roll, a.phase].every(Number.isFinite)),
    'Survey is missing a rendered actor sample');
  }
  const targets = [active, airborne, impact, settled].map(mark => actor(mark, 'roller'));
  const drones = [active, airborne, impact, settled].map(mark => actor(mark, 'drone'));
  requireThat(targets.every(a => a && a.id === targets[0].id) && drones.every(a => a && a.id === drones[0].id) &&
    active.state.pumpOn && active.state.relayUses === 1 && active.state.launches === 0 &&
    airborne.state.launches === 1 && airborne.state.contacts === 0 && actor(airborne, 'probe')?.phase > 0 &&
    impact.state.contacts === 1 && impact.state.surveyScan > 0 && impact.state.contactTick > airborne.state.tick &&
    impact.state.contactTick <= impact.state.tick && settled.state.launches === 1 &&
    settled.state.contacts === 1 && settled.state.surveyScan === 0 && settled.state.contactTick === impact.state.contactTick &&
    settled.state.tick === input.inputs.reduce((sum, run) => sum + run[0], 0) &&
    settled.actors.length === (scene.activity?.marker ? 3 : 2) && !actor(settled, 'probe') &&
    distance(targets[0], targets[3]) > .5 && targets[3].roll > 1 &&
    distance(drones[0], drones[3]) > .5 && active.ms < airborne.ms && airborne.ms < impact.ms && impact.ms < settled.ms,
  'Survey did not render a patrol, in-flight puck, a transferred impulse, a scan response, and expiry for stable actor IDs');
  if (scene.hydraulics) {
    const { crouch, jump } = trace.marks;
    requireThat(crouch?.state.crouched && crouch.state.eyeHeight < 1.35 && crouch.state.grounded &&
      jump && !jump.state.grounded && jump.state.y > .18 && settled.state.grounded && !settled.state.crouched &&
      active.state.fill < .02 && impact.state.fill > .25 && impact.state.fill < .65 && settled.state.fill === 1,
    'Survey did not crouch, jump, land and fill the basin to its regulated level');
  }
}

export async function playSurvey(game, input, startedAt) {
  await game.page.bringToFront();
  const marks = await game.page.evaluate(async ({ input, startedAt }) => {
    const api = window.lockNine;
    const marks = {};
    const snapshot = () => ({ ms: Date.now() - startedAt, state: api.snapshot(), actors: api.activity() });
    let active = true;
    const frame = () => {
      if (!active) return;
      const state = api.snapshot();
      if (!marks.active && state.pumpOn && state.launches === 0) marks.active = snapshot();
      if (!marks.airborne && state.launches === 1 && state.contacts === 0 &&
          api.activity().some(a => a.kind === 'probe')) marks.airborne = snapshot();
      if (!marks.impact && state.contacts === 1) marks.impact = snapshot();
      if (!marks.crouch && state.crouched && state.grounded) marks.crouch = snapshot();
      if (!marks.jump && !state.grounded && state.y > .18) marks.jump = snapshot();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    let deadline;
    try {
      await Promise.race([
        api.playReplay(input),
        new Promise((_, reject) => {
          deadline = setTimeout(() => reject(new Error('Survey playback did not reach its final tick')), 45000);
        }),
      ]);
      marks.settled = snapshot();
      return marks;
    } finally {
      active = false;
      clearTimeout(deadline);
    }
  }, { input, startedAt });
  const trace = { marks };
  verifySurveyTrace(trace, input, game.info.scene);
  requireThat(game.errors.length === 0, `Survey browser errors: ${game.errors.join('; ')}`);
  return trace;
}
