// Floodlight Five — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. A 5-a-side night match: Azure (blue, attacks right) vs Crimson (red, attacks
// left), two minutes on the clock, kickoff after every goal, full time at 0:00.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself: stands sit above and below it, goals hang off its left and right ends. */
export const PITCH = { x: 80, y: 84, w: 1120, h: 552 };
export const GOAL = { halfHeight: 55, depth: 26 };
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the match clock; it only runs while the ball is in play. */
export const MATCH_SECONDS = 120;

/** Seconds the GOAL! banner holds the game before the next kickoff. */
export const GOAL_PAUSE = 2.4;

export const PLAYER = {
  radius: 14,
  speed: 235,
  sprint: 1.28,
  accel: 1900,
  gkSpeed: 255,
};

export const BALL = {
  radius: 8,
  /** Rolling friction: velocity decays by this factor per second. */
  drag: 0.85,
  shootSpeed: 820,
  passSpeed: 430,
  dribbleOffset: 20,
};

/** How close an opponent must get to poke the ball loose, and how often it may try. */
export const TACKLE = { reach: 24, cooldown: 1.1, chance: 0.15 };

export const TEAMS = [
  {
    key: 'azure',
    name: 'Azure',
    short: 'AZU',
    colour: '#3b82f6',
    dark: '#1d4ed8',
    light: '#93c5fd',
    attack: 1, // attacks the right-hand goal
    players: [
      { role: 'GK', name: 'HALE', number: 1 },
      { role: 'DF', name: 'OKAFOR', number: 4 },
      { role: 'DF', name: 'LINDT', number: 3 },
      { role: 'MF', name: 'MARSH', number: 8 },
      { role: 'FW', name: 'ADEYEMI', number: 9 },
    ],
  },
  {
    key: 'crimson',
    name: 'Crimson',
    short: 'CRI',
    colour: '#e5484d',
    dark: '#991b1b',
    light: '#fca5a5',
    attack: -1, // attacks the left-hand goal
    players: [
      { role: 'GK', name: 'VOSS', number: 1 },
      { role: 'DF', name: 'PETROV', number: 5 },
      { role: 'DF', name: 'KANE', number: 2 },
      { role: 'MF', name: 'DUARTE', number: 7 },
      { role: 'FW', name: 'SILVA', number: 10 },
    ],
  },
];

export const PALETTE = {
  sky: '#0b1226',
  stand: '#101a30',
  standEdge: '#1c2947',
  pitchA: '#2f9440',
  pitchB: '#2a8a3a',
  line: 'rgba(255,255,255,0.88)',
  lineSoft: 'rgba(255,255,255,0.45)',
  net: 'rgba(255,255,255,0.4)',
  panel: 'rgba(8,14,28,0.88)',
  panelEdge: 'rgba(255,255,255,0.16)',
  text: '#f4f7fb',
  muted: '#9fb0c8',
  gold: '#f5c542',
  ball: '#f8fafc',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'floodlight-five.best';
