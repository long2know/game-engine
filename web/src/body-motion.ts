type Gait = 'walk' | 'run' | 'crouch' | 'air' | 'off';
const still = { rise: 0, sway: 0, roll: 0 } as const;
const turn = Math.PI * 2;
const strideLength = (crouched: boolean, run: number) => crouched ? 1.8 : 2.45 + .45 * run;

export interface Footfall {
  time: number;
  x: number;
  z: number;
  side: number;
}

// Foot placement follows real grounded displacement, even with the camera sway turned off.
export function createFootfalls() {
  let last = -1, px = 0, pz = 0, progress = 0, side = 1, inAir = false;
  function reset() {
    last = -1;
    progress = 0;
    side = 1;
    inAir = false;
  }
  function track(time: number, x: number, z: number, yaw: number, grounded: boolean, crouched: boolean,
    sprinting: boolean): Footfall | null {
    if (time === last) return null;
    if (time < last) reset();
    const dx = x - px, dz = z - pz, dt = time - last;
    const moved = Math.hypot(dx, dz);
    let event = null;
    if (last >= 0 && grounded) {
      const step = 2 * moved / strideLength(crouched, Number(sprinting));
      progress = inAir ? 1 : progress + step;
      if (progress >= 1) {
        progress -= 1;
        const back = step > 0 ? progress / step : 0;
        event = {
          time: time - dt * back, x: x - dx * back + side * .102 * Math.cos(yaw),
          z: z - dz * back + side * .102 * Math.sin(yaw), side,
        };
        side = -side;
      }
    }
    last = time;
    px = x; pz = z;
    inAir = !grounded;
    return event;
  }
  return { track, reset };
}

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
      phase = (phase + step * strideSpeed * turn / strideLength(crouched, lean)) % turn;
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

export function bindMotionSettings(reducedButton: HTMLButtonElement, title = 'lock-nine') {
  const bodyButton = document.createElement('button');
  bodyButton.id = 'body-motion';
  bodyButton.type = 'button';
  bodyButton.setAttribute('aria-label', 'Body movement');
  reducedButton.after(bodyButton);

  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedKey = `${title}:motion`;
  const bodyKey = `${title}:body-motion`;
  const savedMotion = readPreference(reducedKey);
  let playerReduced = savedMotion === 'reduced' ? true : savedMotion === 'full' ? false : null;
  let playerBody = readPreference(bodyKey) !== 'off';
  const isReduced = () => playerReduced ?? systemMotion.matches;
  const bodyEnabled = () => playerBody && !isReduced();
  function updateButtons() {
    const reduced = isReduced();
    const source = playerReduced === null && reduced ? ' (system)' : '';
    reducedButton.textContent = `Reduced motion: ${reduced ? 'On' : 'Off'}${source}`;
    reducedButton.setAttribute('aria-pressed', String(reduced));
    bodyButton.disabled = reduced;
    bodyButton.textContent = reduced ? 'Body movement: Off (reduced motion)' : `Body movement: ${playerBody ? 'On' : 'Off'}`;
    bodyButton.setAttribute('aria-pressed', String(bodyEnabled()));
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
  return { get reduced() { return isReduced(); }, get body() { return bodyEnabled(); }, toggleReduced };
}
