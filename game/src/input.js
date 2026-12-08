// Keyboard + mouse input for Jungle Kick. The game reads a snapshot each step:
// a move direction, an aim point in canvas pixels, and edge-triggered actions.
// Losing the window clears held keys, so a player never runs on by themselves.
export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 640, y: 360, down: false, clicked: false };
  let shootEdge = false;
  let passEdge = false;
  let startEdge = false;

  const onKeyDown = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ') shootEdge = true;
    if (k === 'f' || k === 'e') passEdge = true;
    if (k === 'Enter') startEdge = true;
  };
  const onKeyUp = (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  };
  const onBlur = () => {
    keys.clear();
    mouse.down = false;
  };
  const rectOf = () => canvas.getBoundingClientRect();
  const onMove = (e) => {
    const r = rectOf();
    mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    mouse.y = ((e.clientY - r.top) / r.height) * 720;
  };
  const onDown = (e) => {
    onMove(e);
    mouse.down = true;
    mouse.clicked = true;
    startEdge = true;
  };
  const onUp = () => {
    mouse.down = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);

  return {
    mouse,
    /** Direction from the movement keys, normalised, plus the aim point. */
    poll() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) dx += 1;
      if (keys.has('w') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) dy += 1;
      const len = Math.hypot(dx, dy);
      return { mx: len > 0 ? dx / len : 0, my: len > 0 ? dy / len : 0, aimX: mouse.x, aimY: mouse.y };
    },
    /** Edge-triggered actions since the last snapshot; each fires once. */
    takeEdges() {
      const out = { shoot: shootEdge || mouse.clicked, pass: passEdge, start: startEdge };
      shootEdge = false;
      passEdge = false;
      startEdge = false;
      mouse.clicked = false;
      return out;
    },
  };
}
