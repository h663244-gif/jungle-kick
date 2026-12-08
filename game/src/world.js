// Jungle Kick world: five-a-side soccer on a muddy rainforest clearing.
// One fixed step, deterministic from its seed: players chase, dribble, tackle,
// shoot and keep goal; the ball grips in the mud and the match ends at 0:00.
import {
  BALL_GRASS_KEEP,
  BALL_MUD_KEEP,
  BALL_RADIUS,
  GOAL_BANNER,
  GOAL_HALF,
  KEEPER_SPEED,
  KICKOFF_DELAY,
  MATCH_SECONDS,
  MUD,
  MUD_SLOW,
  PASS_SPEED,
  PITCH,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SHOT_LOCK,
  SHOOT_SPEED,
  STEP,
  TACKLE_TIME,
  TEAMS,
} from './config.js';
import { makeRng } from './rng.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';
export const EVENT_GOAL = 1;

const px = (fx) => PITCH.x + fx * PITCH.w;
const py = (fy) => PITCH.y + fy * PITCH.h;

function makePlayer(team, index, spot) {
  return {
    team: team.key,
    teamIndex: index,
    number: index + 1,
    role: spot.role,
    x: px(spot.x),
    y: py(spot.y),
    hx: px(spot.x),
    hy: py(spot.y),
    vx: 0,
    vy: 0,
    face: team.attacks, // facing, -1 left / 1 right
    faceY: 0, // facing's vertical part, normalised -1..1
    contact: 0, // seconds spent touching the ball carrier
    cool: 0, // tackle/block cooldown
  };
}

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    phase: PHASE_TITLE,
    clock: MATCH_SECONDS,
    score: [0, 0],
    scorer: -1, // team index that just scored
    phaseTime: 0,
    kickoffTeam: 0,
    ball: { x: px(0.5), y: py(0.5), vx: 0, vy: 0, owner: null, lock: 0 },
    players: [],
    frame: 0,
    rainSeed: 7,
  };
  for (let t = 0; t < TEAMS.length; t += 1) {
    for (let i = 0; i < TEAMS[t].home.length; i += 1) {
      world.players.push(makePlayer(TEAMS[t], i, TEAMS[t].home[i]));
    }
  }
  return world;
}

/** Back to kickoff spots; the conceding team starts with the ball. */
export function resetKickoff(world, possessingTeam) {
  for (const p of world.players) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0;
    p.vy = 0;
    p.face = TEAMS[p.team === 'jag' ? 0 : 1].attacks;
    p.faceY = 0;
    p.contact = 0;
    p.cool = 0;
  }
  const fw = world.players.find((p) => p.team === TEAMS[possessingTeam].key && p.role === 'FW');
  world.ball.x = px(0.5);
  world.ball.y = py(0.5);
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = fw;
  world.ball.lock = 0.5;
  world.kickoffTeam = possessingTeam;
}

export function resetMatch(world, seed) {
  world.rng = makeRng(seed);
  world.phase = PHASE_TITLE;
  world.clock = MATCH_SECONDS;
  world.score = [0, 0];
  world.scorer = -1;
  world.phaseTime = 0;
  world.frame = 0;
  resetKickoff(world, 0);
}

function inMud(x, y) {
  for (const m of MUD) {
    const cx = px(m.x);
    const cy = py(m.y);
    const dx = (x - cx) / (m.rx * PITCH.w);
    const dy = (y - cy) / (m.ry * PITCH.h);
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}

function goalMouthY() {
  const cy = PITCH.y + PITCH.h / 2;
  return { y0: cy - GOAL_HALF, y1: cy + GOAL_HALF };
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, p.x));
  p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, p.y));
}

/** Steer a player toward a point at its speed, slowed by mud. */
function steer(world, p, tx, ty, speedScale) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const mud = inMud(p.x, p.y) ? MUD_SLOW : 1;
  const top = (p.role === 'GK' ? KEEPER_SPEED : PLAYER_SPEED) * mud * speedScale;
  if (d < 4) {
    p.vx *= 0.6;
    p.vy *= 0.6;
    return;
  }
  const want = top;
  p.vx += ((dx / d) * want - p.vx) * 0.35;
  p.vy += ((dy / d) * want - p.vy) * 0.35;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > top) {
    p.vx = (p.vx / sp) * top;
    p.vy = (p.vy / sp) * top;
  }
  // Facing is a unit direction: the dribble offset in stepWorld multiplies it
  // by a few pixels, so it must never carry raw velocity.
  const sp2 = Math.hypot(p.vx, p.vy);
  if (sp2 > 4) {
    p.face = p.vx >= 0 ? 1 : -1;
    p.faceY = p.vy / sp2;
  }
}

function teamOf(world, key) {
  return TEAMS.findIndex((t) => t.key === key);
}

/** Where this player should stand when the ball is elsewhere: home shifted toward the ball. */
function holdingSpot(p, ball) {
  const shift = 0.30;
  return {
    x: p.hx + (ball.x - p.hx) * shift,
    y: p.hy + (ball.y - p.hy) * shift,
  };
}

/** Outfielders of one team, nearest the ball first. */
function rankedMates(world, teamKey, ball) {
  return world.players
    .filter((p) => p.team === teamKey && p.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
}

function goalTarget(teamIndex) {
  const cy = PITCH.y + PITCH.h / 2;
  return TEAMS[teamIndex].attacks === 1
    ? { x: PITCH.x + PITCH.w, y: cy }
    : { x: PITCH.x, y: cy };
}

/**
 * Simple AI: one chaser per team goes to a loose ball, one more presses the
 * carrier, the rest hold shape; the carrier dribbles, shoots in range or
 * passes when crowded; the keeper tracks the ball and dives at fast shots.
 */
function aiDrive(world, p, dt) {
  const ball = world.ball;
  const me = teamOf(world, p.team);
  const target = goalTarget(me);

  if (p.role === 'GK') {
    const gx = p.team === 'jag' ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
    const { y0, y1 } = goalMouthY();
    const ty = Math.max(y0 - 8, Math.min(y1 + 8, ball.y));
    steer(world, p, gx, ty, 1);
    // Dive at a fast ball arriving close to the mouth.
    if (ball.owner === null && Math.hypot(ball.vx, ball.vy) > 240 && Math.abs(ball.x - gx) < 110) {
      steer(world, p, ball.x, ball.y, 1.25);
    }
    return;
  }

  const order = rankedMates(world, p.team, ball);
  const rank = order.indexOf(p);
  const iOwn = ball.owner === p;

  if (iOwn) {
    // Dribble at the goal; shoot in range, pass if a defender is on top of us.
    const dg = Math.hypot(target.x - p.x, target.y - p.y);
    const pressured = world.players.some(
      (q) => q.team !== p.team && Math.hypot(q.x - p.x, q.y - p.y) < 46,
    );
    if (dg < 250) {
      kickBall(world, p, target.x + (world.rng() - 0.5) * 26, target.y + (world.rng() - 0.5) * 30, SHOOT_SPEED);
    } else if (pressured && world.rng() < 0.02) {
      const mate = order.filter((q) => q !== p)[0];
      if (mate) kickBall(world, p, mate.x, mate.y, PASS_SPEED);
    } else {
      steer(world, p, target.x, target.y + (world.rng() - 0.5) * 60, 1);
    }
    return;
  }

  if (ball.owner !== null && ball.owner.team === p.team) {
    // Support the carrier: run ahead into space.
    const spot = holdingSpot(p, ball);
    steer(world, p, spot.x + TEAMS[me].attacks * 90, spot.y, 0.9);
    return;
  }

  if (rank === 0) {
    // Only the nearest outfielder chases a loose ball or the carrier.
    steer(world, p, ball.x, ball.y, 1);
    return;
  }
  if (rank === 1 && ball.owner !== null && ball.owner.team !== p.team) {
    // The second-nearest presses the carrier when close.
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < 230) {
      steer(world, p, ball.owner.x, ball.owner.y, 0.95);
      return;
    }
  }
  const spot = holdingSpot(p, ball);
  steer(world, p, spot.x, spot.y, 0.85);
}

function kickBall(world, p, tx, ty, speed) {
  const ball = world.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.owner = null;
  ball.lock = SHOT_LOCK;
  p.cool = 0.3;
}

/** Human drive: move, shoot toward the aim, pass to the nearest mate ahead. */
function humanDrive(world, p, input, edges, dt) {
  const ball = world.ball;
  if (input.mx !== 0 || input.my !== 0) {
    const mud = inMud(p.x, p.y) ? MUD_SLOW : 1;
    const top = PLAYER_SPEED * mud;
    p.vx += (input.mx * top - p.vx) * 0.4;
    p.vy += (input.my * top - p.vy) * 0.4;
    p.face = input.mx !== 0 ? Math.sign(input.mx) : p.face;
    p.faceY = input.my;
  } else {
    p.vx *= 0.6;
    p.vy *= 0.6;
  }
  if (ball.owner === p) {
    if (edges.shoot) {
      kickBall(world, p, input.aimX, input.aimY, SHOOT_SPEED);
    } else if (edges.pass) {
      const mates = world.players
        .filter((q) => q.team === p.team && q !== p)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      if (mates.length > 0) kickBall(world, p, mates[0].x, mates[0].y, PASS_SPEED);
    }
  } else if (edges.shoot && ball.owner === null && Math.hypot(ball.x - p.x, ball.y - p.y) < 40) {
    // First-time strike on a loose ball.
    kickBall(world, p, input.aimX, input.aimY, SHOOT_SPEED);
  }
}

/** Keep stacked players from standing exactly on top of each other. */
function separate(world) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        clampToPitch(a);
        clampToPitch(b);
      }
    }
  }
}

/**
 * Advance the world one step. `control` is the human player (or null) and
 * `input`/`edges` are that frame's snapshots. Returns EVENT_GOAL when a goal lands.
 */
export function stepWorld(world, control, input, edges, dt = STEP) {
  world.frame += 1;
  if (world.phase === PHASE_GOAL) {
    world.phaseTime += dt;
    if (world.phaseTime >= GOAL_BANNER + KICKOFF_DELAY) {
      resetKickoff(world, 1 - world.scorer);
      world.phase = PHASE_PLAY;
      world.phaseTime = 0;
    }
    return 0;
  }
  if (world.phase !== PHASE_PLAY) return 0;

  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = PHASE_FULLTIME;
    world.phaseTime = 0;
    return 0;
  }

  const ball = world.ball;
  if (ball.lock > 0) ball.lock -= dt;

  // Drive every player.
  for (const p of world.players) {
    if (p.cool > 0) p.cool -= dt;
    if (control === p) humanDrive(world, p, input, edges, dt);
    else aiDrive(world, p, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
  }
  separate(world);

  // Ball: carried, or free and rolling.
  if (ball.owner) {
    const o = ball.owner;
    const ahead = 20;
    ball.x = o.x + o.face * ahead;
    ball.y = o.y + (o.faceY || 0) * 8;
    // Never let a carried ball leave the pitch, whatever the facing says.
    ball.x = Math.max(PITCH.x + BALL_RADIUS, Math.min(PITCH.x + PITCH.w - BALL_RADIUS, ball.x));
    ball.y = Math.max(PITCH.y + BALL_RADIUS, Math.min(PITCH.y + PITCH.h - BALL_RADIUS, ball.y));
    ball.vx = o.vx;
    ball.vy = o.vy;
    // Steals: a defender glued to the carrier wins it back.
    for (const q of world.players) {
      if (q.team === o.team || q.cool > 0) continue;
      if (Math.hypot(q.x - o.x, q.y - o.y) < PLAYER_RADIUS + 6) {
        q.contact += dt;
        if (q.contact >= TACKLE_TIME) {
          ball.owner = q;
          ball.lock = 0.25;
          q.contact = 0;
          q.cool = 0.3;
        }
      } else {
        q.contact = 0;
      }
    }
  } else {
    const keep = inMud(ball.x, ball.y) ? BALL_MUD_KEEP : BALL_GRASS_KEEP;
    const f = Math.pow(keep, dt);
    ball.vx *= f;
    ball.vy *= f;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Walls: bounce everywhere except the two goal mouths.
    const { y0, y1 } = goalMouthY();
    if (ball.y < PITCH.y + BALL_RADIUS) {
      ball.y = PITCH.y + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.6;
    }
    if (ball.y > PITCH.y + PITCH.h - BALL_RADIUS) {
      ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    const inMouth = ball.y > y0 && ball.y < y1;
    if (!inMouth) {
      if (ball.x < PITCH.x + BALL_RADIUS) {
        ball.x = PITCH.x + BALL_RADIUS;
        ball.vx = Math.abs(ball.vx) * 0.6;
      }
      if (ball.x > PITCH.x + PITCH.w - BALL_RADIUS) {
        ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
        ball.vx = -Math.abs(ball.vx) * 0.6;
      }
    }
    // Blocks: a fast ball striking a player (a keeper's save, a defender's
    // block) rebounds deadened instead of flying straight through them. The
    // kicker's own cooldown keeps a fresh shot from blocking on their foot.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 200) {
      for (const p of world.players) {
        if (p.cool > 0) continue;
        const dx = ball.x - p.x;
        const dy = ball.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < PLAYER_RADIUS + BALL_RADIUS && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx = (ball.vx - 2 * dot * nx) * 0.45;
            ball.vy = (ball.vy - 2 * dot * ny) * 0.45;
            ball.x = p.x + nx * (PLAYER_RADIUS + BALL_RADIUS);
            ball.y = p.y + ny * (PLAYER_RADIUS + BALL_RADIUS);
            ball.lock = 0.25;
            p.cool = 0.35;
          }
          break;
        }
      }
    }
    // Trap: a nearby player gathers a slow-enough loose ball.
    if (ball.lock <= 0) {
      let best = null;
      let bestD = Infinity;
      for (const p of world.players) {
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < PLAYER_RADIUS + BALL_RADIUS + 4 && d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best && Math.hypot(ball.vx, ball.vy) < 560) {
        ball.owner = best;
        ball.lock = 0.15;
      }
    }
    // Goals.
    if (ball.x < PITCH.x - 4 && inMouth) return scoreGoal(world, 1);
    if (ball.x > PITCH.x + PITCH.w + 4 && inMouth) return scoreGoal(world, 0);
  }
  return 0;
}

function scoreGoal(world, teamIndex) {
  world.score[teamIndex] += 1;
  world.scorer = teamIndex;
  world.phase = PHASE_GOAL;
  world.phaseTime = 0;
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  return EVENT_GOAL;
}

/** The player the human controls: the Jaguars outfielder nearest the ball. */
export function controlledPlayer(world) {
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

export function clockText(world) {
  const s = Math.max(0, Math.ceil(world.clock));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function resultText(world) {
  const [a, b] = world.score;
  if (a > b) return 'JAGUARS WIN THE JUNGLE';
  if (b > a) return 'MACAWS WIN THE JUNGLE';
  return 'HONOURS EVEN IN THE JUNGLE';
}
