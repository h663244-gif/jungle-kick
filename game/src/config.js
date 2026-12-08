// Jungle Kick: every tunable number for the rainforest-clearing soccer game.
// The pitch is a muddy clearing under a canopy; the ball rolls slower in the
// mud and the rain never quite stops.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const RAIN_DROPS = 90; // streaks drawn each frame

// The pitch rectangle, inside the canopy band at the top and the hint bar at the bottom.
export const PITCH = { x: 80, y: 132, w: 1120, h: 512 };
export const GOAL_HALF = 58; // half the height of each goal mouth
export const GOAL_DEPTH = 26;

export const PLAYER_RADIUS = 17;
export const BALL_RADIUS = 10;

// Muddy patches: ellipses in pitch coordinates where the ball grips and players slow.
export const MUD = [
  { x: 0.30, y: 0.38, rx: 0.13, ry: 0.20 },
  { x: 0.52, y: 0.66, rx: 0.11, ry: 0.17 },
  { x: 0.74, y: 0.30, rx: 0.12, ry: 0.18 },
];

export const TEAMS = [
  {
    key: 'jag',
    name: 'JAGUARS',
    short: 'JAG',
    jersey: '#2fae4e',
    trim: '#ffd23e',
    shorts: '#1d7a34',
    number: '#ffffff',
    attacks: 1, // attacks the right-hand goal
    home: [
      { role: 'GK', x: 0.05, y: 0.50 },
      { role: 'DF', x: 0.20, y: 0.26 },
      { role: 'DF', x: 0.20, y: 0.74 },
      { role: 'MF', x: 0.40, y: 0.50 },
      { role: 'FW', x: 0.58, y: 0.50 },
    ],
  },
  {
    key: 'mac',
    name: 'MACAWS',
    short: 'MAC',
    jersey: '#d92626',
    trim: '#1c1c22',
    shorts: '#5c1010',
    number: '#ffffff',
    attacks: -1, // attacks the left-hand goal
    home: [
      { role: 'GK', x: 0.95, y: 0.50 },
      { role: 'DF', x: 0.80, y: 0.26 },
      { role: 'DF', x: 0.80, y: 0.74 },
      { role: 'MF', x: 0.60, y: 0.50 },
      { role: 'FW', x: 0.42, y: 0.50 },
    ],
  },
];

export const PLAYER_SPEED = 235; // px/s on firm ground
export const KEEPER_SPEED = 265;
export const MUD_SLOW = 0.72; // player speed multiplier standing in mud
export const BALL_GRASS_KEEP = 0.52; // fraction of ball speed kept per second on grass
export const BALL_MUD_KEEP = 0.16; // fraction kept per second in mud
export const SHOOT_SPEED = 640;
export const PASS_SPEED = 430;
export const TACKLE_TIME = 0.28; // seconds of contact before a steal
export const SHOT_LOCK = 0.35; // seconds after a kick before anyone can trap the ball
export const GOAL_BANNER = 1.7; // seconds the GOAL banner shows
export const KICKOFF_DELAY = 0.6; // seconds of whistle pause after a goal before play resumes
