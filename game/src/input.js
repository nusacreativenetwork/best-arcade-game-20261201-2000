// Keyboard and mouse state, kept in one place so the game loop never reads the
// DOM directly. Movement keys are held; actions (dash, nova, confirm, pause)
// fire once per press, through the edge flags the loop consumes each step.

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function makeInput(canvas) {
  const input = {
    held: { up: false, down: false, left: false, right: false },
    mouse: { x: 0, y: 0, inside: false },
    dashPressed: false,
    novaPressed: false,
    confirmPressed: false,
    pausePressed: false,
    mutePressed: false,
    clicked: false,
  };

  function press(action) {
    input[action] = true;
  }

  window.addEventListener('keydown', (event) => {
    const direction = MOVE_KEYS[event.code];
    if (direction) {
      input.held[direction] = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space') { press('dashPressed'); event.preventDefault(); }
    if (event.code === 'Enter') press('confirmPressed');
    if (event.code === 'KeyP') press('pausePressed');
    if (event.code === 'KeyM') press('mutePressed');
  });
  window.addEventListener('keyup', (event) => {
    const direction = MOVE_KEYS[event.code];
    if (direction) input.held[direction] = false;
  });
  window.addEventListener('blur', () => {
    input.held.up = input.held.down = input.held.left = input.held.right = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    press('novaPressed');
    press('clicked');
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** Read-and-clear one edge flag. */
export function consume(input, flag) {
  const value = input[flag];
  input[flag] = false;
  return value;
}

/** The held movement direction as a unit-ish vector (0, 0 when idle). */
export function moveVector(input) {
  const x = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
  const y = (input.held.down ? 1 : 0) - (input.held.up ? 1 : 0);
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}
