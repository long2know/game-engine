export function bindWalkGestures(view: HTMLCanvasElement, stick: HTMLElement,
  canStart: (event: PointerEvent) => boolean, look: (yaw: number, pitch: number) => void) {
  const handle = stick.querySelector('span')!;
  let walk: { id: number; x: number; y: number; dx: number; dy: number } | undefined;
  let pan: { id: number; x: number; y: number } | undefined;

  function clear() {
    walk = pan = undefined;
    stick.hidden = true;
  }

  view.addEventListener('pointerdown', event => {
    if (event.button !== 0 || document.pointerLockElement === view || !canStart(event)) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    // A thumb keeps its role even when it crosses the middle of the screen.
    if (event.pointerType === 'touch' && x < innerWidth / 2) {
      if (walk) return;
      walk = { id, x, y, dx: 0, dy: 0 };
      stick.style.left = `${x}px`;
      stick.style.top = `${y}px`;
      handle.style.transform = '';
      stick.hidden = false;
    } else {
      if (pan) return;
      pan = { id, x, y };
    }
    view.focus({ preventScroll: true });
    view.setPointerCapture(id);
  });
  view.addEventListener('pointermove', event => {
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (id === walk?.id) {
      const d = Math.max(48, Math.hypot(x - walk.x, y - walk.y));
      walk.dx = (x - walk.x) / d;
      walk.dy = (walk.y - y) / d;
      handle.style.transform = `translate(${walk.dx * 36}px,${-walk.dy * 36}px)`;
    } else if (id === pan?.id) {
      look((x - pan.x) * .004, (pan.y - y) * .004);
      pan.x = x;
      pan.y = y;
    }
  });
  function release({ pointerId }: PointerEvent) {
    if (pointerId === walk?.id) { walk = undefined; stick.hidden = true; }
    if (pointerId === pan?.id) pan = undefined;
  }
  view.addEventListener('pointerup', release);
  view.addEventListener('pointercancel', release);
  view.addEventListener('lostpointercapture', release);
  window.addEventListener('resize', clear);
  document.addEventListener('pointerlockchange', clear);

  return {
    clear,
    get strafe() { return walk?.dx; },
    get forward() { return walk?.dy; },
    get sprint() { return (walk?.dy ?? 0) > .93; },
  };
}
