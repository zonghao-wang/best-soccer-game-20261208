// Floodlight Five — the match itself: players, ball, goals, clock and the two teams' AI.
// No drawing here (render.js paints state) and no input here (main.js translates keys and
// clicks into the `human` command below). Everything random comes from the world's seeded
// generator, so the same seed replays the same match.

import { BALL, CENTRE, GOAL, MATCH_SECONDS, GOAL_PAUSE, PITCH, PLAYER, STEP, TACKLE, TEAMS } from './config.js';
import { createRandom } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_PASS = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_SAVE = 32;

const CROWD_COLOURS = ['#e8b98a', '#c98d64', '#8a5a3b', '#f2f2f2', '#d94f4f', '#4f7ad9', '#e8c33c', '#57a773', '#7a5fb0', '#e07b39'];

/** Formation anchors for a team attacking right; mirrored for a team attacking left. */
function anchor(teamIndex, roleIndex) {
  const spots = [
    { x: PITCH.x + 34, y: CENTRE.y }, // GK
    { x: PITCH.x + 240, y: CENTRE.y - 130 }, // DF
    { x: PITCH.x + 240, y: CENTRE.y + 130 }, // DF
    { x: PITCH.x + 480, y: CENTRE.y }, // MF
    { x: PITCH.x + 740, y: CENTRE.y }, // FW — outside the centre circle at kickoff
  ];
  const spot = spots[roleIndex];
  if (TEAMS[teamIndex].attack === 1) return { x: spot.x, y: spot.y };
  return { x: PITCH.x + PITCH.w - (spot.x - PITCH.x), y: spot.y };
}

function goalX(teamIndex) {
  // The x of the goal the team attacks.
  return TEAMS[teamIndex].attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
}

function ownGoalX(teamIndex) {
  return TEAMS[teamIndex].attack === 1 ? PITCH.x : PITCH.x + PITCH.w;
}

export function createWorld(random) {
  const world = {
    rng: random,
    phase: 'title', // title | play | goal | fulltime
    clock: MATCH_SECONDS,
    score: [0, 0],
    shots: [0, 0],
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null, lastTouch: null },
    active: null,
    moveTarget: null,
    goalBanner: null, // { team, scorer, t }
    goalTimer: 0,
    kickoffTeam: 0,
    confetti: [],
    crowd: [],
    time: 0,
  };
  reset(world);
  return world;
}

export function reset(world) {
  world.phase = 'title';
  world.clock = MATCH_SECONDS;
  world.score = [0, 0];
  world.shots = [0, 0];
  world.players = [];
  world.ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null, lastTouch: null, noCollect: 0 };
  world.goalBanner = null;
  world.goalTimer = 0;
  world.kickoffTeam = 0;
  world.confetti = [];
  world.moveTarget = null;
  world.time = 0;
  for (let t = 0; t < 2; t += 1) {
    for (let i = 0; i < 5; i += 1) {
      const spot = anchor(t, i);
      world.players.push({
        team: t,
        index: i,
        role: TEAMS[t].players[i].role,
        name: TEAMS[t].players[i].name,
        number: TEAMS[t].players[i].number,
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        face: TEAMS[t].attack === 1 ? 0 : Math.PI,
        tackleCd: 0,
        shootCd: 0,
        safeCd: 0, // brief shield after winning the ball: no tackle lands at once
        home: spot,
      });
    }
  }
  world.active = world.players[4]; // Azure's forward starts on the ball.
  buildCrowd(world);
  setupKickoff(world, 0);
}

function buildCrowd(world) {
  const rng = world.rng;
  world.crowd = [];
  const bands = [
    { y0: 10, y1: 74 },
    { y0: 646, y1: 710 },
  ];
  for (const band of bands) {
    for (let x = 14; x < 1280; x += 15) {
      for (let y = band.y0; y < band.y1; y += 13) {
        if (rng() < 0.22) continue; // empty seats
        world.crowd.push({
          x: x + (rng() - 0.5) * 8,
          y: y + (rng() - 0.5) * 6,
          r: 2.4 + rng() * 1.6,
          colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)],
        });
      }
    }
  }
}

/** Put both teams on their marks and give the ball to `team`'s midfielder. */
export function setupKickoff(world, team) {
  for (const p of world.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.tackleCd = 0;
    p.face = TEAMS[p.team].attack === 1 ? 0 : Math.PI;
  }
  const taker = world.players[team * 5 + 3]; // the kicking team's midfielder
  // The taker stands on the centre spot for the kickoff, so the ball never teleports.
  taker.x = CENTRE.x;
  taker.y = CENTRE.y;
  taker.vx = 0;
  taker.vy = 0;
  world.ball.x = CENTRE.x;
  world.ball.y = CENTRE.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = taker;
  world.ball.lastTouch = taker;
  world.ball.noCollect = 0;
  taker.safeCd = 1.5; // the taker gets a breath to play out of the kickoff
  world.kickoffTeam = team;
  world.moveTarget = null;
  world.active = world.players[4];
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestOpponent(world, player) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team === player.team) continue;
    const d = dist(p.x, p.y, player.x, player.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, d: bestD };
}

/** The teammate with the most room: furthest from their nearest opponent, biased forward. A
 * pass whose lane runs straight through an opponent is not on: that target is skipped. */
function bestPassTarget(world, carrier) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of world.players) {
    if (p.team !== carrier.team || p === carrier) continue;
    // Too close to pass to: the ball would blow straight past them.
    if (dist(p.x, p.y, carrier.x, carrier.y) < 60) continue;
    if (!laneClear(world, carrier, p)) continue;
    const opp = nearestOpponent(world, p);
    const forward = (p.x - carrier.x) * TEAMS[carrier.team].attack;
    const score = opp.d + forward * 0.9;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** True when no opponent stands in the passing lane from `from` to `to` (within 42px). */
function laneClear(world, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy || 1;
  for (const p of world.players) {
    if (p.team === from.team) continue;
    const t = Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.y - from.y) * dy) / len2));
    const px = from.x + dx * t;
    const py = from.y + dy * t;
    if (dist(p.x, p.y, px, py) < 42) return false;
  }
  return true;
}

/** A pass is worth playing when it goes forward or its receiver has real room. */
function passQuality(world, passer, target) {
  const forward = (target.x - passer.x) * TEAMS[passer.team].attack;
  const room = nearestOpponent(world, target).d;
  return forward > 40 || room > 130;
}

/** A clearance: a long firm kick upfield, over the press, when no pass is on. */
function clearBall(world, player) {
  const gx = goalX(player.team);
  const ty = CENTRE.y + (world.rng() - 0.5) * 260;
  const dx = gx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy) || 1;
  world.ball.owner = null;
  world.ball.vx = (dx / len) * 780;
  world.ball.vy = (dy / len) * 780;
  world.ball.lastTouch = player;
  world.ball.noCollect = 0.3;
}

function shoot(world, shooter) {
  const gx = goalX(shooter.team);
  // Aim inside the mouth, often toward a corner: the keeper holds the middle.
  const jitter = (world.rng() - 0.5) * 96;
  const ty = CENTRE.y + jitter;
  const dx = gx - shooter.x;
  const dy = ty - shooter.y;
  const len = Math.hypot(dx, dy) || 1;
  world.ball.owner = null;
  world.ball.vx = (dx / len) * BALL.shootSpeed;
  world.ball.vy = (dy / len) * BALL.shootSpeed;
  world.ball.lastTouch = shooter;
  world.ball.noCollect = 0.35; // let the shot leave the shooter's feet before anyone can take it
  world.shots[shooter.team] += 1;
}

function passBall(world, passer, target) {
  const tx = target.x + target.vx * 0.25;
  const ty = target.y + target.vy * 0.25;
  const dx = tx - world.ball.x;
  const dy = ty - world.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  // Soft for a short pass, firm for a long one: a pass must arrive collectable, not blow
  // past its receiver.
  const speed = Math.min(560, Math.max(240, len * 1.6));
  world.ball.owner = null;
  world.ball.vx = (dx / len) * speed;
  world.ball.vy = (dy / len) * speed;
  world.ball.lastTouch = passer;
  world.ball.noCollect = 0.2; // let the pass leave the passer's feet before anyone can take it
}

function spawnConfetti(world, team) {
  const colours = [TEAMS[team].colour, TEAMS[team].light, '#f5c542', '#ffffff'];
  for (let i = 0; i < 140; i += 1) {
    world.confetti.push({
      x: CENTRE.x + (world.rng() - 0.5) * 700,
      y: 60 + world.rng() * 120,
      vx: (world.rng() - 0.5) * 60,
      vy: 40 + world.rng() * 90,
      rot: world.rng() * Math.PI * 2,
      vr: (world.rng() - 0.5) * 6,
      colour: colours[Math.floor(world.rng() * colours.length)],
      size: 4 + world.rng() * 5,
      life: 2.6 + world.rng(),
    });
  }
}

/**
 * One AI command for a player: where to run, and whether to shoot or pass.
 * The human's active player is driven by `human` instead; everyone else runs this.
 */
function aiCommand(world, player) {
  const ball = world.ball;
  const gx = goalX(player.team);
  const ogx = ownGoalX(player.team);
  const cmd = { x: 0, y: 0, shoot: false, pass: false, clear: false };

  if (player.role === 'GK') {
    // With the ball, the keeper distributes at once: pick the pass when one is on, clear
    // it long when the press has every lane covered — never stand still holding it.
    if (ball.owner === player) {
      const target = bestPassTarget(world, player);
      if (target && passQuality(world, player, target)) cmd.pass = true;
      else cmd.clear = true;
      return cmd;
    }
    // Hold the line, tracking the ball loosely: a well-placed shot to the corner beats the
    // keeper, a central one does not. Rush out only for a loose ball close to the box.
    let tx = ogx + TEAMS[player.team].attack * 34;
    let ty = CENTRE.y + Math.max(-30, Math.min(30, (ball.y - CENTRE.y) * 0.3));
    if (ball.owner === null && dist(ball.x, ball.y, ogx, CENTRE.y) < 170) {
      tx = ball.x;
      ty = ball.y;
    }
    const d = dist(player.x, player.y, tx, ty);
    if (d > 6) {
      cmd.x = (tx - player.x) / d;
      cmd.y = (ty - player.y) / d;
    }
    return cmd;
  }

  const owner = ball.owner;
  const myBall = owner !== null && owner.team === player.team;
  const isCarrier = owner === player;

  if (isCarrier) {
    // Dribble at the goal; shoot in range, pass when closed down — but only when a pass is
    // actually on. Pressed in your own half with no pass on, clear it long instead of
    // feeding the press; pressed further up, dribble on around the marker.
    const goalD = dist(player.x, player.y, gx, CENTRE.y);
    const opp = nearestOpponent(world, player);
    if (goalD < 350) {
      cmd.shoot = true;
      return cmd;
    }
    if (opp.d < 30) {
      const target = bestPassTarget(world, player);
      if (target && passQuality(world, player, target)) {
        cmd.pass = true;
        return cmd;
      }
      const inOwnHalf = (player.x - CENTRE.x) * TEAMS[player.team].attack < 0;
      if (inOwnHalf) {
        cmd.clear = true;
        return cmd;
      }
    }
    // Steer around the nearest opponent on the way to goal.
    let tx = gx;
    let ty = CENTRE.y + (player.y - CENTRE.y) * 0.3;
    if (opp.d < 130) {
      const away = player.y < opp.player.y ? -1 : 1;
      ty = player.y + away * 90;
    }
    const d = dist(player.x, player.y, tx, ty);
    cmd.x = (tx - player.x) / d;
    cmd.y = (ty - player.y) / d;
    return cmd;
  }

  if (myBall) {
    // Support run: push up-field into space, ahead of the ball — but hold the shape, so
    // the pitch stays stretched and the carrier has somewhere to pass to.
    const anchorX = player.home.x + (ball.x - player.home.x) * 0.25;
    const anchorY = player.home.y + (ball.y - player.home.y) * 0.25;
    const tx = anchorX + TEAMS[player.team].attack * 30;
    const ty = anchorY;
    const d = dist(player.x, player.y, tx, ty);
    if (d > 14) {
      cmd.x = (tx - player.x) / d;
      cmd.y = (ty - player.y) / d;
    }
    return cmd;
  }

  // Defending or chasing a loose ball: the closest outfield player presses it.
  let chaser = null;
  let chaserD = Infinity;
  for (const p of world.players) {
    if (p.team !== player.team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < chaserD) {
      chaserD = d;
      chaser = p;
    }
  }
  if (chaser === player) {
    const px = ball.x + ball.vx * 0.22;
    const py = ball.y + ball.vy * 0.22;
    const d = dist(player.x, player.y, px, py);
    if (d > 4) {
      cmd.x = (px - player.x) / d;
      cmd.y = (py - player.y) / d;
    }
    return cmd;
  }
  // Everyone else: goal-side of the ball, near their anchor — hold the shape.
  const tx = player.home.x + (ball.x - player.home.x) * 0.2;
  const ty = player.home.y + (ball.y - player.home.y) * 0.2;
  const d = dist(player.x, player.y, tx, ty);
  if (d > 16) {
    cmd.x = (tx - player.x) / d;
    cmd.y = (ty - player.y) / d;
  }
  return cmd;
}

/** Move a player toward a unit direction (or hold still) with acceleration and friction. */
function movePlayer(player, dir, dt, speed) {
  const tx = dir.x * speed;
  const ty = dir.y * speed;
  const k = Math.min(1, 11 * dt);
  player.vx += (tx - player.vx) * k;
  player.vy += (ty - player.vy) * k;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(PITCH.x - 10, Math.min(PITCH.x + PITCH.w + 10, player.x));
  player.y = Math.max(PITCH.y - 6, Math.min(PITCH.y + PITCH.h + 6, player.y));
  if (Math.hypot(player.vx, player.vy) > 30) {
    player.face = Math.atan2(player.vy, player.vx);
  }
}

/** Keep two players from overlapping: push them apart along the line between them. */
function separatePlayers(world) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function checkGoal(world) {
  const ball = world.ball;
  if (ball.vx < 0 && ball.x - BALL.radius <= PITCH.x && Math.abs(ball.y - CENTRE.y) < GOAL.halfHeight) {
    return 1; // Crimson attacks the left goal.
  }
  if (ball.vx > 0 && ball.x + BALL.radius >= PITCH.x + PITCH.w && Math.abs(ball.y - CENTRE.y) < GOAL.halfHeight) {
    return 0; // Azure attacks the right goal.
  }
  return -1;
}

function onGoal(world, team) {
  const scorer = world.ball.lastTouch;
  world.score[team] += 1;
  world.phase = 'goal';
  world.goalTimer = GOAL_PAUSE;
  world.goalBanner = { team, scorer: scorer ? scorer.name : TEAMS[team].name, t: 0 };
  world.ball.owner = null;
  spawnConfetti(world, team);
  return EVENT_GOAL | EVENT_WHISTLE;
}

/**
 * Advance the world one fixed step. `human` drives Azure's active player:
 * { dir: {x, y}, sprint, shoot, pass, click: {x, y} | null, switch: bool }.
 * Pass null and the active player is AI-driven too (title-screen demo, staged shots).
 * Returns an EVENT_* bitmask for sounds and announcements.
 */
export function step(world, dt, human) {
  let events = 0;
  world.time += dt;
  world.ball.noCollect = Math.max(0, world.ball.noCollect - dt);

  // Confetti falls whenever it exists.
  for (let i = world.confetti.length - 1; i >= 0; i -= 1) {
    const c = world.confetti[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
    if (c.life <= 0) world.confetti.splice(i, 1);
  }

  if (world.phase === 'goal') {
    // The banner holds; the ball rolls on into the net, players catch their breath.
    world.goalTimer -= dt;
    if (world.goalBanner) world.goalBanner.t += dt;
    const ball = world.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.exp(-2.2 * dt);
    ball.vy *= Math.exp(-2.2 * dt);
    // The net stops the ball just past the line.
    ball.x = Math.max(PITCH.x - GOAL.depth, Math.min(PITCH.x + PITCH.w + GOAL.depth, ball.x));
    if (world.goalTimer <= 0) {
      if (world.clock <= 0) {
        world.phase = 'fulltime';
        return EVENT_FULLTIME | EVENT_WHISTLE;
      }
      setupKickoff(world, 1 - world.goalBanner.team);
      world.phase = 'play';
      return EVENT_WHISTLE;
    }
    return 0;
  }

  if (world.phase !== 'play' && world.phase !== 'title') return 0;

  // The clock only runs in real play, never on the title screen.
  if (world.phase === 'play') {
    world.clock -= dt;
    if (world.clock <= 0) {
      world.clock = 0;
      world.phase = 'fulltime';
      return EVENT_FULLTIME | EVENT_WHISTLE;
    }
  }

  const ball = world.ball;
  const demo = world.phase === 'title';

  // --- Commands: the human drives Azure's active player; AI drives the rest. ---
  for (const p of world.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.safeCd = Math.max(0, p.safeCd - dt);
    const isActive = !demo && p === world.active;
    let cmd;
    if (isActive && human) {
      cmd = { x: human.dir.x, y: human.dir.y, shoot: false, pass: false };
      if (human.shoot && ball.owner === p) cmd.shoot = true;
      if (human.pass && ball.owner === p) cmd.pass = true;
      if (human.click && ball.owner !== p) {
        // Click-to-move: run to the clicked point until told otherwise.
        world.moveTarget = human.click;
      }
      if (human.switch) {
        cycleActive(world);
      }
      if (cmd.x === 0 && cmd.y === 0 && world.moveTarget && ball.owner !== p) {
        const d = dist(p.x, p.y, world.moveTarget.x, world.moveTarget.y);
        if (d > 12) {
          cmd.x = (world.moveTarget.x - p.x) / d;
          cmd.y = (world.moveTarget.y - p.y) / d;
        } else {
          world.moveTarget = null;
        }
      }
    } else {
      cmd = aiCommand(world, p);
    }

    if (cmd.shoot && ball.owner === p && p.shootCd <= 0) {
      shoot(world, p);
      p.shootCd = 0.9;
      events |= EVENT_KICK;
    } else if (cmd.clear && ball.owner === p) {
      clearBall(world, p);
      events |= EVENT_KICK;
    } else if (cmd.pass && ball.owner === p) {
      // A pass only goes ahead when there is a pass on: a teammate in front of the ball,
      // or one with real room. Otherwise the carrier keeps dribbling instead of pinging
      // the ball back to where it came from.
      const target = bestPassTarget(world, p);
      if (target && passQuality(world, p, target)) {
        passBall(world, p, target);
        events |= EVENT_PASS;
      }
    }

    const speed = p.role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed * (isActive && human && human.sprint ? PLAYER.sprint : 1) * (ball.owner === p ? 1.15 : 1);
    movePlayer(p, cmd, dt, speed);
  }

  // --- Ball: dribble with its owner, or roll free. ---
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * BALL.dribbleOffset;
    ball.y = o.y + Math.sin(o.face) * BALL.dribbleOffset;
    ball.vx = o.vx;
    ball.vy = o.vy;
    // A nearby opponent can poke it loose — but not in the first breath after the
    // carrier wins the ball.
    const opp = nearestOpponent(world, o);
    if (opp.d < TACKLE.reach && o.safeCd <= 0 && o.tackleCd <= 0 && opp.player.tackleCd <= 0) {
      if (world.rng() < TACKLE.chance * dt * 8) {
        const a = Math.atan2(ball.y - opp.player.y, ball.x - opp.player.x) + (world.rng() - 0.5) * 0.8;
        ball.owner = null;
        ball.vx = Math.cos(a) * 300;
        ball.vy = Math.sin(a) * 300;
        ball.noCollect = 0.25;
        opp.player.tackleCd = TACKLE.cooldown;
        events |= EVENT_KICK;
      }
    }
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-BALL.drag * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.hypot(ball.vx, ball.vy);

    // The goalkeeper smothers a shot on target; a hard shot flies straight past everyone
    // else, and a slow ball is collected by whoever reaches it first.
    for (const p of world.players) {
      if (dist(p.x, p.y, ball.x, ball.y) > PLAYER.radius + BALL.radius + 4) continue;
      if (p.role === 'GK' && speed > 320) {
        ball.vx *= -0.18;
        ball.vy = (world.rng() - 0.5) * 260;
        ball.x = p.x + Math.sign(ball.x - p.x || 1) * (PLAYER.radius + BALL.radius + 2);
        events |= EVENT_SAVE;
      } else if (speed < 520 && ball.noCollect <= 0) {
        ball.owner = p;
        ball.lastTouch = p;
        ball.vx = 0;
        ball.vy = 0;
        p.safeCd = 0.8;
      }
      break;
    }

    // Walls: the ball bounces off the touchlines and the goal line outside the mouth.
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y + BALL.radius > PITCH.y + PITCH.h) {
      ball.y = PITCH.y + PITCH.h - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    const inMouth = Math.abs(ball.y - CENTRE.y) < GOAL.halfHeight;
    if (ball.x - BALL.radius < PITCH.x && !inMouth) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x + BALL.radius > PITCH.x + PITCH.w && !inMouth) {
      ball.x = PITCH.x + PITCH.w - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }

    const scorer = checkGoal(world);
    if (scorer >= 0) {
      return events | onGoal(world, scorer);
    }
  }

  separatePlayers(world);

  // The active player follows the ball: Azure's ball-carrier takes over at once, otherwise
  // whoever on Azure is closest to a loose ball or a Crimson carrier does. Never yank control
  // away while the human is steering a player who is engaged with the ball; when their player
  // is far from the play, control still follows the ball.
  const steering = human && (human.dir.x !== 0 || human.dir.y !== 0);
  const engaged = world.active && dist(world.active.x, world.active.y, ball.x, ball.y) < 260;
  if (!demo && !(steering && engaged)) {
    if (ball.owner && ball.owner.team === 0 && ball.owner.role !== 'GK' && ball.owner !== world.active) {
      world.active = ball.owner;
      world.moveTarget = null;
    } else if (ball.owner !== world.active) {
      let best = null;
      let bestD = Infinity;
      for (const p of world.players) {
        if (p.team !== 0 || p.role === 'GK') continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best && best !== world.active && (ball.owner === null || ball.owner.team !== 0)) {
        world.active = best;
        world.moveTarget = null;
      }
    }
  }

  return events;
}

/** Tab (or the autopilot) hands control to the next closest Azure outfield player. */
function cycleActive(world) {
  const outfield = world.players
    .filter((p) => p.team === 0 && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y));
  const at = outfield.indexOf(world.active);
  world.active = outfield[(at + 1) % outfield.length];
  world.moveTarget = null;
}

/** Start a fresh match from the title screen. */
export function startMatch(world) {
  reset(world);
  world.phase = 'play';
}

export { STEP };
