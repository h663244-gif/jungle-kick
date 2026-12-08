// Jungle Kick renderer: a rainforest canopy over a muddy clearing, the pitch
// markings, two five-a-side teams, the ball, the scoreboard and the overlays.
// Rain streaks come from a stream seeded by the frame, so a staged frame is
// always the same picture.
import { GOAL_DEPTH, GOAL_HALF, MUD, PITCH, PLAYER_RADIUS, BALL_RADIUS, RAIN_DROPS, TEAMS, VIEW } from './config.js';
import { makeRng, range } from './rng.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE, clockText, resultText } from './world.js';

const CANOPY_H = 108;

// Tree blobs for the canopy, fixed at load from one seed.
const TREES = (() => {
  const rng = makeRng(1234);
  const list = [];
  for (let i = 0; i < 26; i += 1) {
    list.push({
      x: range(rng, -30, VIEW.width + 30),
      y: range(rng, -18, CANOPY_H - 26),
      r: range(rng, 34, 74),
      shade: range(rng, 0, 1),
    });
  }
  return list;
})();

// Mud speckle dots, fixed at load from one seed.
const SPECKLES = (() => {
  const rng = makeRng(99);
  const list = [];
  for (let i = 0; i < 240; i += 1) {
    list.push({
      x: range(rng, PITCH.x, PITCH.x + PITCH.w),
      y: range(rng, PITCH.y, PITCH.y + PITCH.h),
      r: range(rng, 1.5, 4.5),
      a: range(rng, 0.08, 0.22),
    });
  }
  return list;
})();

function teamStyle(key) {
  return TEAMS.find((t) => t.key === key);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCanopy(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, CANOPY_H + 30);
  g.addColorStop(0, '#0a2010');
  g.addColorStop(0.7, '#123a1c');
  g.addColorStop(1, '#1a4a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, CANOPY_H + 30);
  for (const t of TREES) {
    ctx.fillStyle = t.shade < 0.5 ? '#0e2c14' : '#17492a';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hanging vines.
  ctx.strokeStyle = 'rgba(20,60,28,0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i += 1) {
    const x = 40 + i * 90 + ((i * 37) % 40);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 12, 44, x + 4, 78 + ((i * 53) % 30));
    ctx.stroke();
  }
  // Leaf fringe along the canopy edge.
  ctx.fillStyle = '#1d5a2c';
  for (let x = 0; x < VIEW.width; x += 26) {
    const h = 10 + ((x * 7919) % 14);
    ctx.beginPath();
    ctx.moveTo(x, CANOPY_H + 8);
    ctx.lineTo(x + 13, CANOPY_H + 8);
    ctx.lineTo(x + 6, CANOPY_H + 8 + h);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Muddy clearing: worn grass over brown earth.
  const g = ctx.createLinearGradient(0, PITCH.y, 0, PITCH.y + PITCH.h);
  g.addColorStop(0, '#5d7a33');
  g.addColorStop(0.5, '#4f6d2a');
  g.addColorStop(1, '#5a6b2c');
  ctx.fillStyle = g;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Mow stripes.
  for (let i = 0; i < 8; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 8, PITCH.y, PITCH.w / 8, PITCH.h);
  }
  // Mud patches.
  for (const m of MUD) {
    const cx = PITCH.x + m.x * PITCH.w;
    const cy = PITCH.y + m.y * PITCH.h;
    ctx.fillStyle = 'rgba(96,66,38,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, m.rx * PITCH.w, m.ry * PITCH.h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(70,46,26,0.4)';
    ctx.beginPath();
    ctx.ellipse(cx + 14, cy + 10, m.rx * PITCH.w * 0.6, m.ry * PITCH.h * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of SPECKLES) {
    ctx.fillStyle = `rgba(60,40,20,${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  const boxW = 150;
  const boxH = 210;
  const cy = PITCH.y + PITCH.h / 2;
  ctx.strokeRect(PITCH.x, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(PITCH.x + PITCH.w - boxW, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(PITCH.x, cy - 88, 56, 176);
  ctx.strokeRect(PITCH.x + PITCH.w - 56, cy - 88, 56, 176);
  ctx.beginPath();
  ctx.arc(PITCH.x + 104, cy, 3.5, 0, Math.PI * 2);
  ctx.arc(PITCH.x + PITCH.w - 104, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Corner arcs.
  for (const [cx, cy2, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy2, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, left) {
  const cy = PITCH.y + PITCH.h / 2;
  const y0 = cy - GOAL_HALF;
  const y1 = cy + GOAL_HALF;
  const xOuter = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w + GOAL_DEPTH;
  const xLine = left ? PITCH.x : PITCH.x + PITCH.w;
  // Net.
  ctx.fillStyle = 'rgba(235,242,235,0.35)';
  ctx.fillRect(Math.min(xOuter, xLine), y0, GOAL_DEPTH, y1 - y0);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  for (let y = y0; y <= y1; y += 14) {
    ctx.beginPath();
    ctx.moveTo(Math.min(xOuter, xLine), y);
    ctx.lineTo(Math.max(xOuter, xLine), y);
    ctx.stroke();
  }
  for (let x = Math.min(xOuter, xLine); x <= Math.max(xOuter, xLine); x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
  }
  // Posts and bar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(xLine, y0);
  ctx.lineTo(xLine, y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(xLine, y0);
  ctx.lineTo(xOuter, y0);
  ctx.moveTo(xLine, y1);
  ctx.lineTo(xOuter, y1);
  ctx.stroke();
}

function drawPlayer(ctx, p, controlled) {
  const st = teamStyle(p.team);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + PLAYER_RADIUS - 4, PLAYER_RADIUS, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    // Direction arrow above the controlled player.
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 14);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 24);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = st.jersey;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = st.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Shoulder stripe in the facing direction.
  ctx.strokeStyle = st.trim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x - p.face * 4, p.y - 10);
  ctx.lineTo(p.x + p.face * 12, p.y - 10 + (p.faceY || 0) * 0.03);
  ctx.stroke();
  // Number.
  ctx.fillStyle = st.number;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);
  if (p.role === 'GK') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('GK', p.x, p.y - PLAYER_RADIUS - 8);
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL_RADIUS - 3, BALL_RADIUS, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7f5ee';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 5, ball.y + 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, ball.y - 6, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawRain(ctx, frame) {
  const rng = makeRng(5000 + (frame % 24));
  ctx.strokeStyle = 'rgba(200,220,235,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < RAIN_DROPS; i += 1) {
    const x = range(rng, 0, VIEW.width);
    const y = range(rng, 0, VIEW.height);
    const len = range(rng, 9, 18);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + len);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, world) {
  const w = 430;
  const h = 56;
  const x = (VIEW.width - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(8,20,10,0.82)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team names.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7ce38b';
  ctx.fillText('JAGUARS', x + 128, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff7a7a';
  ctx.fillText('MACAWS', x + w - 128, y + h / 2);
  // Score.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${world.score[0]} – ${world.score[1]}`, x + w / 2, y + h / 2 - 8);
  // Clock.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(clockText(world), x + w / 2, y + h - 13);
  // Title tag.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('🌿 JUNGLE KICK', 24, 34);
  ctx.textAlign = 'right';
  ctx.fillText('5-A-SIDE · MUD PITCH', VIEW.width - 24, 34);
}

function drawHint(ctx) {
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows — move    ·    Space or click — shoot at the cursor    ·    F — pass    ·    Enter — start', VIEW.width / 2, VIEW.height - 18);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,16,8,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 340 + i * 36);
  });
}

export function render(ctx, world, control) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawCanopy(ctx);
  drawPitch(ctx);
  drawGoal(ctx, true);
  drawGoal(ctx, false);
  // Draw order: players sorted by y, ball above the carrier's feet.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, control === p);
  drawBall(ctx, world.ball);
  drawRain(ctx, world.frame);
  drawScoreboard(ctx, world);
  drawHint(ctx);

  if (world.phase === PHASE_TITLE) {
    overlay(ctx, 'JUNGLE KICK', [
      'Five-a-side soccer in a rainforest clearing.',
      'The mud grips the ball — keep your passes short and your shots low.',
      'WASD / arrows to move · Space or click to shoot · F to pass',
      'PRESS ENTER OR CLICK TO KICK OFF',
    ], '#ffd23e');
  } else if (world.phase === PHASE_GOAL) {
    const name = TEAMS[world.scorer].name;
    overlay(ctx, 'GOAL!', [`${name} score in the jungle — ${world.score[0]} – ${world.score[1]}`], '#7ce38b');
  } else if (world.phase === PHASE_FULLTIME) {
    overlay(ctx, 'FULL TIME', [
      resultText(world),
      `JAGUARS ${world.score[0]} – ${world.score[1]} MACAWS`,
      'PRESS ENTER OR CLICK TO PLAY AGAIN',
    ], '#ffd23e');
  }
}
