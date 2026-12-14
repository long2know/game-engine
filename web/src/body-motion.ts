type Gait = 'walk' | 'run' | 'crouch' | 'air' | 'off';
const still = { rise: 0, sway: 0, roll: 0 } as const;
const turn = Math.PI * 2;

export function createBodyMotion() {
  let phase = 0, weight = 0, lean = 0;
  let crouched = false;
  const reset = () => { phase = weight = lean = 0; crouched = false; };
  return {
    reset,
    update(dt: number, speed: number, gait: Gait) {
      if (gait === 'off') {
        reset();
        return still;
      }

      const step = Math.min(dt, .05);
      if (gait !== 'air') crouched = gait === 'crouch';
      const strideSpeed = gait === 'air' || speed < .06 ? 0 : speed;
      const effort = Math.min(1, strideSpeed / (crouched ? 1.3 : 2.15));
      const runLean = gait === 'run' ? Math.min(1, strideSpeed / 3.8) : 0;
      weight += (effort - weight) * (1 - Math.exp(-step * 13));
      lean = crouched ? 0 : lean + (runLean - lean) * (1 - Math.exp(-step * 10));
      if (strideSpeed === 0 && weight + lean < .001) {
        reset();
        return still;
      }

      // One stride moves across both feet; let each footfall lift and settle the view.
      phase = (phase + step * strideSpeed * turn / (crouched ? 1.8 : 2.45 + .45 * lean)) % turn;
      const swing = Math.sin(phase);
      return {
        rise: Math.cos(phase * 2) * weight * (crouched ? .011 : .027 + .018 * lean) - .072 * lean,
        sway: swing * weight * (crouched ? .005 : .014 + .010 * lean),
        roll: -swing * weight * (crouched ? .002 : .010 + .014 * lean),
      };
    },
  };
}

function readPreference(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function storePreference(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* The preference still applies for this session. */ }
}

export function bindMotionSettings(reducedButton: HTMLButtonElement) {
  const bodyButton = document.createElement('button');
  bodyButton.id = 'body-motion';
  bodyButton.type = 'button';
  bodyButton.setAttribute('aria-label', 'Body movement');
  reducedButton.after(bodyButton);

  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedKey = 'lock-nine:motion';
  const bodyKey = 'lock-nine:body-motion';
  const savedMotion = readPreference(reducedKey);
  let playerReduced = savedMotion === 'reduced' ? true : savedMotion === 'full' ? false : null;
  let playerBody = readPreference(bodyKey) !== 'off';
  const isReduced = () => playerReduced ?? systemMotion.matches;
  function updateButtons() {
    const reduced = isReduced();
    const source = playerReduced === null && reduced ? ' (system)' : '';
    reducedButton.textContent = `Reduced motion: ${reduced ? 'On' : 'Off'}${source}`;
    reducedButton.setAttribute('aria-pressed', String(reduced));
    bodyButton.disabled = reduced;
    bodyButton.textContent = reduced ? 'Body movement: Off (reduced motion)' : `Body movement: ${playerBody ? 'On' : 'Off'}`;
    bodyButton.setAttribute('aria-pressed', String(playerBody && !reduced));
  }
  function toggleReduced() {
    playerReduced = !isReduced();
    storePreference(reducedKey, playerReduced ? 'reduced' : 'full');
    updateButtons();
  }
  reducedButton.addEventListener('click', toggleReduced);
  bodyButton.addEventListener('click', () => {
    if (isReduced()) return;
    playerBody = !playerBody;
    storePreference(bodyKey, playerBody ? 'on' : 'off');
    updateButtons();
  });
  systemMotion.addEventListener('change', updateButtons);
  updateButtons();
  return { get reduced() { return isReduced(); }, get body() { return playerBody; }, toggleReduced };
}
