// W3C standard mapping, named by position (Xbox labels in the HUD).
export const pad = {
  a: 1, b: 2, x: 4, y: 8, lb: 16, rb: 32, lt: 64, rt: 128,
  view: 256, start: 512, ls: 1024, rs: 2048,
  up: 4096, down: 8192, left: 16384, right: 32768,
};

const neutral = { right: 0, forward: 0, yaw: 0, pitch: 0, held: 0, pressed: 0, released: 0, lost: false };
export type PadFrame = typeof neutral;

function stick(x = 0, y = 0) {
  const radius = Math.hypot(x, y), dead = .18;
  if (!Number.isFinite(radius) || radius <= dead) return [0, 0];
  const scale = (Math.min(1, radius) - dead) / ((1 - dead) * radius);
  return [x * scale, -y * scale];
}

export function gamepadReader() {
  let index = -1, blocked = 0, waitForRest = false;
  let state = neutral;
  function clear() {
    blocked |= state.held;
    waitForRest ||= !!(state.right || state.forward || state.yaw || state.pitch);
    state = neutral;
  }
  function read(pads: readonly (Gamepad | null)[], focused = true) {
    // A disconnect cancels a held action (notably a charged shot), rather than releasing it.
    if (index !== -1 && (!pads[index]?.connected || pads[index]?.mapping !== 'standard')) {
      index = -1;
      blocked = 0;
      waitForRest = false;
      return state = { ...neutral, lost: true };
    }
    for (const device of pads) {
      if (!device?.connected || device.mapping !== 'standard' || (index !== -1 && index !== device.index)) continue;
      let held = 0;
      for (let i = 0; i < 16; i++) if (device.buttons[i]?.pressed) held |= 1 << i;
      let [right, forward] = stick(device.axes[0], device.axes[1]);
      let [yaw, pitch] = stick(device.axes[2], device.axes[3]);
      const tilted = !!(right || forward || yaw || pitch);
      if (index === -1 && !held && !tilted) continue;
      index = device.index;
      if (!focused) {
        blocked = held;
        waitForRest = tilted;
        return state = neutral;
      }
      blocked &= held;
      held &= ~blocked;
      if (!tilted) waitForRest = false;
      if (waitForRest) right = forward = yaw = pitch = 0;
      const pressed = held & ~state.held, released = state.held & ~held;
      return state = { right, forward, yaw, pitch, held, pressed, released, lost: false };
    }
    return state = neutral;
  }
  return { read, clear, get state() { return state; } };
}

export function bindGamepad() {
  const reader = gamepadReader();
  let active = false, available = !!navigator.getGamepads, blurred = false;
  function use(value: boolean) {
    if (active === value) return;
    active = value;
    document.body.toggleAttribute('data-gamepad', value);
  }
  window.addEventListener('pointerdown', () => use(false), true);
  window.addEventListener('keydown', () => use(false), true);
  window.addEventListener('blur', () => { blurred = true; reader.clear(); });
  function poll() {
    if (!available) return neutral;
    let devices: (Gamepad | null)[];
    try { devices = navigator.getGamepads(); }
    catch {
      // Permissions Policy can disable the API even when the method exists.
      available = false;
      devices = [];
    }
    const focus = !document.hidden && document.hasFocus();
    const frame = reader.read(devices, focus && !blurred);
    blurred = !focus;
    if (frame.lost) use(false);
    else if (frame.pressed || frame.right || frame.forward || frame.yaw || frame.pitch) use(true);
    return frame;
  }
  return { poll, clear: reader.clear, get state() { return reader.state; }, get active() { return active; } };
}

export function gamepadMenu(menu: HTMLElement, pressed: number, back: () => void) {
  if (!pressed) return;
  if (pressed & (pad.b | pad.start)) return back();
  const items = [...menu.querySelectorAll<HTMLElement>('button:enabled, select:enabled, a[href]:not([target], [download])')]
    .filter(el => el.getClientRects().length);
  if (!items.length) return;
  const current = document.activeElement;
  const index = items.findIndex(el => el === current);
  const horizontal = Number(!!(pressed & pad.right)) - Number(!!(pressed & pad.left));
  const vertical = Number(!!(pressed & pad.down)) - Number(!!(pressed & pad.up));
  if (current instanceof HTMLSelectElement && index >= 0 && horizontal) {
    current.selectedIndex = (current.selectedIndex + horizontal + current.length) % current.length;
    current.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (vertical || horizontal) {
    const next = (index + (vertical || horizontal) + items.length) % items.length;
    items[next].focus({ preventScroll: true });
    items[next].scrollIntoView({ block: 'nearest' });
  } else if (pressed & pad.a && index >= 0 && !(current instanceof HTMLSelectElement)) items[index].click();
}
