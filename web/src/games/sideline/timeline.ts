// The Sideline games record the last passage of play, not camera angles or rendered frames.
export function timeline<T extends { phase: string; hz: number }>(initial: T, seconds: number, followThrough?: (frame: T) => boolean) {
  let current = initial, previous = initial, accumulator = 0, cursor = -1;
  const film: T[] = [];
  function clear() {
    accumulator = 0;
    previous = current;
  }
  return {
    get state() { return current; },
    get replaying() { return cursor >= 0; },
    get canReplay() { return film.length > 1 && current.phase !== 'live' && current.phase !== 'ready'; },
    clear,
    reset(frame: T) {
      current = frame;
      film.length = 0;
      cursor = -1;
      clear();
    },
    toggleReplay() {
      if (!this.canReplay) return;
      cursor = cursor < 0 ? 0 : -1;
      clear();
    },
    advance(dt: number, step: (state: T) => T) {
      if (cursor >= 0) {
        cursor += dt * current.hz * .65;
        if (cursor < film.length + current.hz * .6) {
          const end = Math.min(film.length - 1, Math.floor(cursor));
          return { before: film[Math.max(0, end - 1)], after: film[end], alpha: Math.min(1, cursor - end) };
        }
        cursor = -1;
      }
      accumulator += dt * current.hz;
      while (accumulator >= 1) {
        accumulator--;
        previous = current;
        current = step(previous);
        if (previous.phase !== 'live' && current.phase === 'live') film.length = 0;
        if (current.phase === 'live' || previous.phase === 'live' || followThrough?.(current)) {
          film.push(current);
          if (film.length > seconds * current.hz) film.shift();
        }
      }
      return { before: previous, after: current, alpha: accumulator };
    },
  };
}
