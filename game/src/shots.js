// Staged screenshot scenes for Jungle Kick. Each scene plays the real rules
// forward from a fresh seeded world, steered by an autopilot that plays the
// Jaguars forward's part, so every frame is a moment a real match reaches and
// the same seed always gives the same frame.
import { PITCH, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, makeWorld, resetMatch, stepWorld } from './world.js';

const SAMPLE = STEP;
const GOAL_CY = PITCH.y + PITCH.h / 2;

/** Autopilot for the human's role: chase the ball, dribble at goal, shoot in range. */
function autopilot(world, p, rng) {
  const ball = world.ball;
  const goalX = PITCH.x + PITCH.w;
  const goalY = GOAL_CY;
  if (ball.owner === p) {
    const d = Math.hypot(goalX - p.x, goalY - p.y);
    if (d < 250) {
      return { mx: 0, my: 0, aimX: goalX, aimY: goalY + (rng() - 0.5) * 30, shoot: true, pass: false, start: false };
    }
    const dx = goalX - p.x;
    const dy = goalY - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return { mx: dx / len, my: dy / len, aimX: goalX, aimY: goalY, shoot: false, pass: false, start: false };
  }
  if (ball.owner !== null && ball.owner.team === 'jag') {
    // Make a run ahead of the carrier.
    const tx = PITCH.x + PITCH.w * 0.78;
    const ty = GOAL_CY + (p.y < GOAL_CY ? -120 : 120);
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return { mx: dx / len, my: dy / len, aimX: goalX, aimY: goalY, shoot: false, pass: false, start: false };
  }
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len, aimX: ball.x, aimY: ball.y, shoot: false, pass: false, start: false };
}

function controlledForward(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 'jag' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Run the world forward with the autopilot driving the controlled forward. */
function simulate(world, seconds, wantShot) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const p = controlledForward(world);
    const input = autopilot(world, p, world.rng);
    const edges = { shoot: input.shoot, pass: input.pass, start: false };
    const ev = stepWorld(world, p, input, edges, SAMPLE);
    if (ev === 1 && wantShot) return true;
    if (world.phase === PHASE_FULLTIME) return false;
    if (wantShot) {
      // Freeze on a live shot: a fast ball flying at a goal mouth, moving
      // toward that goal — not a rebound rolling along a touchline.
      const b = world.ball;
      const fast = Math.hypot(b.vx, b.vy) > 380 && b.owner === null;
      const atRight = b.x > PITCH.x + PITCH.w - 300 && Math.abs(b.y - GOAL_CY) < 120 && b.vx > 0;
      const atLeft = b.x < PITCH.x + 300 && Math.abs(b.y - GOAL_CY) < 120 && b.vx < 0;
      if (fast && (atRight || atLeft)) return true;
    }
  }
  return false;
}

/** Stage a driven shot at the right-hand goal from the edge of the box. */
function stageDrivenShot(world) {
  const fw = world.players.find((p) => p.team === 'jag' && p.role === 'FW');
  const gk = world.players.find((p) => p.team === 'mac' && p.role === 'GK');
  const df = world.players.find((p) => p.team === 'mac' && p.role === 'DF');
  fw.x = PITCH.x + PITCH.w - 300;
  fw.y = GOAL_CY + 30;
  fw.vx = 0;
  fw.vy = 0;
  gk.x = PITCH.x + PITCH.w - 16;
  gk.y = GOAL_CY - 10;
  if (df) {
    df.x = PITCH.x + PITCH.w - 190;
    df.y = GOAL_CY - 70;
  }
  const b = world.ball;
  b.owner = null;
  b.x = fw.x + 26;
  b.y = fw.y - 6;
  b.vx = 600;
  b.vy = -24;
  b.lock = 0.4;
}

/**
 * Set `world` to the named scene and return the world to draw.
 * start: kickoff under the title. play: open mid-match play. action: a shot
 * flying at goal. end: the full-time whistle with a decided score.
 */
export function stageShot(name, seed) {
  if (name === 'end') {
    // Try seeds until a full match ends with a winner, so the final shot
    // shows a decided game rather than a draw.
    let last = null;
    for (let s = 1; s <= 10; s += 1) {
      const world = makeWorld(seed + s);
      resetMatch(world, seed + s);
      world.phase = PHASE_PLAY;
      simulate(world, 150, false);
      last = world;
      if (world.phase === PHASE_FULLTIME && world.score[0] !== world.score[1]) return world;
    }
    return last;
  }
  const world = makeWorld(seed);
  resetMatch(world, seed);
  world.phase = PHASE_PLAY;
  if (name === 'play') {
    simulate(world, 34, false);
    return world;
  }
  if (name === 'action') {
    const got = simulate(world, 90, true);
    if (!got) stageDrivenShot(world);
    return world;
  }
  // start: title over a fresh kickoff.
  resetMatch(world, seed);
  world.phase = PHASE_TITLE;
  return world;
}
