// A secondary finger on an action button need not generate a click while the first holds a stick.
export function bindPress(button: HTMLElement, press: () => void) {
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.matches(':disabled')) return;
    event.preventDefault();
    press();
  });
  button.addEventListener('click', event => { if (event.detail === 0) press(); });
}
