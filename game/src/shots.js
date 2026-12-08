// The screenshot scenes behind ?shot=cover|goal|play|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot that drives
// Azure's active player the way a decent player would — chase the ball, dribble at the goal,
// shoot in range, pass when closed down — so the frame is what a real match looks like and
// the same seed always gives the same frame. The clock freezes at the staged moment.
import { CENTRE, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, reset, step } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 16;
const PLAY_SECONDS = 48;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 170;

/** The autopilot's command for Azure's active player, in the shape main.js passes in. */
export function autopilot(world) {
  const active = world.active;
  const ball = world.ball;
  const cmd = { dir: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, click: null, switch: false };
  if (!active) return cmd;
  const gx = PITCH.x + PITCH.w; // Azure attacks the right-hand goal.
  if (ball.owner === active) {
    const goalD = Math.hypot(gx - active.x, CENTRE.y - active.y);
    let nearest = Infinity;
    for (const p of world.players) {
      if (p.team === active.team) continue;
      nearest = Math.min(nearest, Math.hypot(p.x - active.x, p.y - active.y));
    }
    if (goalD < 300) {
      cmd.shoot = true;
      return cmd;
    }
    if (nearest < 52) {
      cmd.pass = true;
      return cmd;
    }
    const tx = gx;
    const ty = CENTRE.y + (active.y - CENTRE.y) * 0.3;
    const d = Math.hypot(tx - active.x, ty - active.y) || 1;
    cmd.dir = { x: (tx - active.x) / d, y: (ty - active.y) / d };
    cmd.sprint = true;
    return cmd;
  }
  const px = ball.x + ball.vx * 0.22;
  const py = ball.y + ball.vy * 0.22;
  const d = Math.hypot(px - active.x, py - active.y) || 1;
  cmd.dir = { x: (px - active.x) / d, y: (py - active.y) / d };
  cmd.sprint = true;
  return cmd;
}

function playFor(world, seconds, stopOn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = step(world, STEP, autopilot(world));
    if (stopOn && events & stopOn) return events;
    if (world.phase === 'fulltime') return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (cover, goal, play or end; any other name is the title) and
 * return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  if (name === 'goal') {
    reset(world);
    world.phase = 'play';
    playFor(world, GOAL_LIMIT_SECONDS, EVENT_GOAL);
    // A few frames into the celebration, so the banner is up and the net is rippling.
    for (let i = 0; i < Math.floor(0.6 / STEP); i += 1) step(world, STEP, null);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'play') {
    reset(world);
    world.phase = 'play';
    playFor(world, PLAY_SECONDS, 0);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'end') {
    reset(world);
    world.phase = 'play';
    playFor(world, END_LIMIT_SECONDS, EVENT_FULLTIME);
    return { screen: SCREEN_OVER, best: '' };
  }
  if (name === 'cover') {
    reset(world);
    world.phase = 'play';
    playFor(world, COVER_SECONDS, 0);
    return { screen: SCREEN_PLAY, best: '' };
  }
  world.reset();
  for (let i = 0; i < Math.floor(5 / STEP); i += 1) step(world, STEP, null);
  return { screen: SCREEN_TITLE, best: '' };
}
