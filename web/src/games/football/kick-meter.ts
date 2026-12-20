import { byId, text } from '../sideline/controls';
import { kicks, type Frame, type Match } from './match';

export function kickMeter(match: Match) {
  const meter = byId('meter'), aim = byId<HTMLInputElement>('aim');
  const power = byId('power'), required = byId('required'), strength = byId('strength');
  let elapsed = 0, charging = false, direction = 0;
  aim.oninput = () => { direction = aim.valueAsNumber; };
  function reset() {
    direction = elapsed = 0;
    charging = false;
    aim.value = '0';
  }
  function value() {
    const triangle = 1 - Math.abs(1 - (elapsed % 2));
    return Math.min(1, .2 + triangle * .92);
  }
  return {
    reset,
    get charging() { return charging; },
    press() {
      if (!charging) charging = true;
      else {
        match.action(value(), aim.valueAsNumber / 100);
        reset();
      }
    },
    tick(dt: number, right: number) {
      if (meter.hidden) return;
      if (charging) elapsed += dt;
      if (right) {
        direction = Math.max(-100, Math.min(100, direction + right * 110 * dt));
        aim.valueAsNumber = direction;
      }
    },
    display(s: Frame, film: boolean) {
      meter.hidden = film || s.phase !== 'ready' || !s.homeOffense || s.play < kicks.punt;
      if (meter.hidden) return;
      const percent = charging ? Math.round(100 * value()) : 0;
      power.style.width = `${percent}%`;
      required.hidden = !s.kickDistance || s.kickDistance > s.kickRange;
      required.style.left = `${Math.min(100, 100 * s.kickDistance / s.kickRange)}%`;
      text(strength, `${percent}%`);
    },
  };
}
