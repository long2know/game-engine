import { bindGamepad, pad } from '../engine/gamepad';

const games = [...document.querySelectorAll<HTMLAnchorElement>('#games a')];
const controls = document.querySelector<HTMLButtonElement>('#controls')!;
const random = document.querySelector<HTMLButtonElement>('#random')!;
const guide = document.querySelector<HTMLDialogElement>('#guide')!;
const controller = bindGamepad();
const arrows = new Map([['ArrowLeft', pad.left], ['ArrowRight', pad.right], ['ArrowUp', pad.up], ['ArrowDown', pad.down]]);

controls.onclick = () => guide.showModal();
random.onclick = () => games[Math.floor(Math.random() * games.length)].click();
document.querySelectorAll<HTMLElement>('.actions, .keys, .pad').forEach(el => el.hidden = false);

// Restore the last tile without writing a browsing history to storage.
if (document.referrer) {
  const previous = new URL(document.referrer);
  const path = previous.pathname.replace(/index\.html$/, '').toLowerCase();
  if (previous.origin === location.origin) {
    games.find(game => game.pathname.toLowerCase() === path ||
      new URL(`../${game.dataset.game}/`, location.href).pathname.toLowerCase() === path)?.focus();
  }
}

function browse(direction: number) {
  const current = games.findIndex(link => link === document.activeElement);
  let next = games[0];
  if (current >= 0) {
    if (direction === pad.left || direction === pad.right) {
      next = games[(current + games.length + (direction === pad.left ? -1 : 1)) % games.length];
    } else {
      // Follow the rendered rows, including the full-width first tile on phones.
      const from = games[current], center = (el: HTMLElement) => el.offsetLeft + el.offsetWidth / 2;
      const rows = [...new Set(games.map(link => link.offsetTop))];
      const row = (rows.indexOf(from.offsetTop) + rows.length + (direction === pad.up ? -1 : 1)) % rows.length;
      const distance = (el: HTMLElement) => Math.abs(center(el) - center(from));
      next = games.filter(link => link.offsetTop === rows[row]).sort((a, b) => distance(a) - distance(b))[0];
    }
  }
  next.focus();
}

window.addEventListener('keydown', event => {
  if (guide.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = arrows.get(event.key);
  if (direction) {
    event.preventDefault();
    browse(direction);
  } else if (event.key === 'Enter' && document.activeElement === document.body && !event.repeat) {
    games[0].click();
  }
});

let stick = 0, armed = false;
function poll() {
  const { pressed, held, right, forward } = controller.poll();
  // Returning from a game's pause menu can carry a held A button into this page.
  if (!(held & pad.a)) armed = true;
  const tilt = Math.abs(right) > Math.abs(forward) ? right > .55 ? pad.right : right < -.55 ? pad.left : 0
    : forward > .55 ? pad.up : forward < -.55 ? pad.down : 0;
  const direction = pressed & (pad.left | pad.right | pad.up | pad.down) || (tilt !== stick ? tilt : 0);
  stick = tilt;
  if (guide.open) {
    if (pressed & (pad.a | pad.b | pad.x | pad.start)) guide.close();
    else if (direction === pad.up || direction === pad.down) guide.scrollBy(0, direction === pad.down ? 120 : -120);
  } else if (pressed & (pad.x | pad.start)) controls.click();
  else if (pressed & pad.y) random.click();
  else if (direction) browse(direction);
  else if (armed && pressed & pad.a) {
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
    else (games.find(game => game === document.activeElement) ?? games[0]).click();
  }
  requestAnimationFrame(poll);
}
if ('getGamepads' in navigator) requestAnimationFrame(poll);
