// Mouse and keyboard: aim with the mouse, hold Space or the mouse button to charge the
// throw, release to send the stone; A/D pick the turn, S (or holding Space while the stone
// slides) sweeps. Everything the game loop needs is read through takeState() each frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const mouse = { x: 640, y: 360, down: false };
  const keys = new Set();
  let confirmPressed = false;
  let pausePressed = false;
  let restartPressed = false;
  let charging = false;
  let charge = 0;
  let chargeStart = 0;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    if (event.button === 0) {
      // A click also confirms: it steps off the title screen and past the
      // full-time screen, where the keyboard is not the only way in.
      confirmPressed = true;
      charging = true;
      chargeStart = performance.now();
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      mouse.down = false;
      if (charging) {
        charging = false;
        charge = Math.min(1, (performance.now() - chargeStart) / 1200);
      }
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') {
      event.preventDefault();
      if (!charging) {
        charging = true;
        chargeStart = performance.now();
      }
      confirmPressed = true;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') pausePressed = true;
    if (event.code === 'KeyR') restartPressed = true;
    if (event.code === 'Enter') confirmPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space' && charging) {
      charging = false;
      charge = Math.min(1, (performance.now() - chargeStart) / 1200);
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    charging = false;
  });

  /** The aim point in logical coordinates, and the angle from the hack to it. */
  function aim() {
    const angle = Math.atan2(mouse.y - 360, mouse.x - 110);
    return { x: mouse.x, y: mouse.y, angle };
  }

  /** 0..1 while the throw is being charged, else null. */
  function chargeLevel() {
    if (!charging) return null;
    return Math.min(1, (performance.now() - chargeStart) / 1200);
  }

  /** The turn the player picked: A is in-turn (curls down the sheet), D is out-turn. */
  function turn() {
    if (keys.has('KeyD')) return -1;
    return 1;
  }

  /** True while the player is sweeping: S held, or Space held while a stone slides. */
  function sweeping(sliding) {
    return keys.has('KeyS') || (sliding && keys.has('Space'));
  }

  function takeActions() {
    let actions = 0;
    if (confirmPressed) actions |= ACTION_CONFIRM;
    if (pausePressed) actions |= ACTION_PAUSE;
    if (restartPressed) actions |= ACTION_RESTART;
    confirmPressed = false;
    pausePressed = false;
    restartPressed = false;
    return actions;
  }

  /** The charge of a throw just released, 0..1, or null when nothing was released. */
  function takeRelease() {
    if (charge === 0) return null;
    const value = charge;
    charge = 0;
    return value;
  }

  return { aim, chargeLevel, turn, sweeping, takeActions, takeRelease };
}
