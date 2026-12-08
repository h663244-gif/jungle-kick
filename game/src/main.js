// Jungle Kick boot: canvas setup, the fixed-step loop, screen flow, and the
// staged ?shot= scenes the screenshots are taken from. Tab switches reset the
// frame clock so the game never leaps forward when the tab comes back.
import { VIEW, STEP } from './config.js';
import { makeInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, controlledPlayer, makeWorld, resetMatch, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1');

if (shot) {
  // Staged screenshot: one deterministic frame, drawn synchronously.
  const world = stageShot(shot, seed);
  const control = world.phase === PHASE_TITLE ? null : controlledPlayer(world);
  render(ctx, world, control);
  status.textContent = `Jungle Kick screenshot: ${shot}.`;
} else {
  const input = makeInput(canvas);
  const world = makeWorld(20261208);
  let control = null;
  let acc = 0;
  let last = performance.now();

  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    acc = 0;
  });

  const announce = () => {
    if (world.phase === PHASE_GOAL) status.textContent = 'Goal!';
    else if (world.phase === PHASE_FULLTIME) status.textContent = 'Full time.';
    else status.textContent = `Jaguars ${world.score[0]}, Macaws ${world.score[1]}.`;
  };

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let stepped = false;
    while (acc >= STEP) {
      acc -= STEP;
      const edges = input.takeEdges();
      if (world.phase === PHASE_TITLE && edges.start) {
        world.phase = PHASE_PLAY;
        world.phaseTime = 0;
      } else if (world.phase === PHASE_FULLTIME && edges.start) {
        resetMatch(world, (Math.random() * 1e9) | 0);
        world.phase = PHASE_PLAY;
        world.phaseTime = 0;
      }
      if (world.phase === PHASE_PLAY || world.phase === PHASE_GOAL) {
        control = controlledPlayer(world);
        stepWorld(world, control, input.poll(), edges, STEP);
        stepped = true;
      }
    }
    if (stepped) announce();
    if (world.phase === PHASE_TITLE || world.phase === PHASE_FULLTIME) control = null;
    render(ctx, world, control);
  }
  requestAnimationFrame(frame);
}
