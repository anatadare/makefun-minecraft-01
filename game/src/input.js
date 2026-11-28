// Keyboard and mouse: held keys walk and jump, the pointer aims at a cell, holding the left button
// digs and the right places (the game paces the repeats), 1 to 3 or the wheel pick a block, and M
// mutes the island. One-shot presses (start, pause, mute) are queued as bit flags for the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2 };
  const buttons = { dig: false, place: false };
  let actions = 0;
  let slotChoice = 1;

  function aim(event) {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    if (event.code === 'KeyM' && !event.repeat) actions |= ACTION_MUTE;
    if (/^Digit[1-3]$/.test(event.code)) slotChoice = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    buttons.dig = false;
    buttons.place = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', (event) => {
    aim(event);
    if (event.button === 0) buttons.dig = true;
    if (event.button === 2) buttons.place = true;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(event.pointerId); } catch { /* no capture, mouse still works */ }
    }
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) buttons.dig = false;
    if (event.button === 2) buttons.place = false;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    slotChoice = (slotChoice + 3 + (event.deltaY > 0 ? 1 : -1)) % 3;
  }, { passive: false });

  return {
    mouse,
    buttons,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      return slotChoice;
    },
    /** Drop a click that began on the title card, so it does not dig the first frame. */
    clearClicks() {
      buttons.dig = false;
      buttons.place = false;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
