import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { requireThat } from './packet.mjs';

export const hydraulicShots = ['idle', 'filling', 'recirculating'];

export function verifyHydraulics(samples, scene) {
  const [idle, mid, full] = hydraulicShots.map(id => samples[id]);
  const { idleLevel, level } = scene.basin;
  requireThat(Number.isFinite(idleLevel) && level > idleLevel && [idle, mid, full].every(s => s &&
    Number.isInteger(s.tick) && Number.isFinite(s.fill) && Number.isFinite(s.water?.level) && Number.isFinite(s.water.inlet)),
  'Missing basin fill measurements');
  requireThat(idle.fill === 0 && !idle.pumpOn && idle.water.inlet === 0 &&
    mid.pumpOn && mid.fill >= .48 && mid.fill <= .70 && mid.water.inlet > .8 &&
    full.pumpOn && full.fill === 1 && full.water.inlet > .05 && full.water.inlet < mid.water.inlet &&
    idle.tick < mid.tick && mid.tick < full.tick &&
    [idle, mid, full].every(s => Math.abs(s.water.level - (idleLevel + s.fill * (level - idleLevel))) < .002),
  'Rendered water did not fill from standby or settle at the recirculation level');
}

export async function collectHydraulics(game, dir) {
  const { page, info } = game;
  await page.bringToFront();
  await mkdir(join(dir, 'hydraulics'));
  const samples = {};
  async function capture(id) {
    samples[id] = await page.evaluate(async () => {
      const api = window.lockNine;
      api.pause(true);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const { tick, fill, pumpOn } = api.snapshot();
      return { tick, fill, pumpOn, water: api.water() };
    });
    await page.screenshot({ path: join(dir, 'hydraulics', `${id}.png`) });
  }
  await page.evaluate(() => {
    window.lockNine.reset();
    window.lockNine.setPose('basin');
  });
  await capture('idle');
  await page.evaluate(({ zone, hydraulics }) => {
    const api = window.lockNine;
    void api.playReplay({ version: 1, zone, start: 'relay', inputs: [
      [1, 0, 0, 0, 0, 1], [hydraulics.fillTicks + 120, 0, 0, 0, 0, 0],
    ] });
    api.setPose('basin');
  }, info.scene);
  await page.waitForFunction(() => window.lockNine.snapshot().fill >= .5, null, { timeout: 20_000 });
  await capture('filling');
  await page.evaluate(() => window.lockNine.pause(false));
  await page.waitForFunction(() => window.lockNine.snapshot().fill === 1, null, { timeout: 20_000 });
  await capture('recirculating');
  verifyHydraulics(samples, info.scene);
  requireThat(game.errors.length === 0, `Hydraulics browser errors: ${game.errors.join('; ')}`);
  return samples;
}
