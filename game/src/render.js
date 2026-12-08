// Floodlight Five — everything the eye sees: a night stadium under floodlights, a striped
// pitch, two goals with nets, two teams in their colours, the ball, the scoreboard and the
// clock, plus the title, goal and full-time cards. It paints state only; it never decides
// what anything means.

import { BALL, CENTRE, FIELD, GOAL, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GK_COLOURS = ['#f0b429', '#34d399'];
const FLOODLIGHTS = [
  { x: 46, y: 60 },
  { x: 1234, y: 60 },
  { x: 46, y: 660 },
  { x: 1234, y: 660 },
];

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawStands(world) {
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stands: dark bands top and bottom, packed with a seeded crowd.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, PITCH.y - 6);
    ctx.fillRect(0, PITCH.y + PITCH.h + 6, FIELD.width, FIELD.height - PITCH.y - PITCH.h - 6);
    ctx.fillStyle = PALETTE.standEdge;
    ctx.fillRect(0, PITCH.y - 6, FIELD.width, 6);
    ctx.fillRect(0, PITCH.y + PITCH.h, FIELD.width, 6);
    for (const fan of world.crowd) {
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y, fan.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floodlight glow in the corners.
    for (const lamp of FLOODLIGHTS) {
      const glow = ctx.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, 190);
      glow.addColorStop(0, 'rgba(255,244,200,0.30)');
      glow.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lamp.x - 190, lamp.y - 190, 380, 380);
      ctx.fillStyle = '#fff7d6';
      ctx.fillRect(lamp.x - 10, lamp.y - 5, 20, 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lamp.x, lamp.y + 5);
      ctx.lineTo(lamp.x, lamp.y + 42);
      ctx.stroke();
    }
  }

  function drawPitch() {
    // Mow stripes, then a soft vignette so the middle reads brightest.
    const stripeW = 80;
    for (let x = PITCH.x, i = 0; x < PITCH.x + PITCH.w; x += stripeW, i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(x, PITCH.y, Math.min(stripeW, PITCH.x + PITCH.w - x), PITCH.h);
    }
    const vig = ctx.createRadialGradient(CENTRE.x, CENTRE.y, 240, CENTRE.x, CENTRE.y, 760);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, spots and arcs, both ends.
    for (const side of [1, -1]) {
      const gx = side === 1 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 1 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), CENTRE.y - 150, 150, 300);
      ctx.strokeRect(Math.min(gx, gx + dir * 60), CENTRE.y - 90, 60, 180);
      ctx.beginPath();
      ctx.arc(gx + dir * 110, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 150, CENTRE.y, 70, side === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoal(side) {
    // side 1: left goal (Crimson defends it); side -1: right goal (Azure defends it).
    const gx = side === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 1 ? -1 : 1;
    const top = CENTRE.y - GOAL.halfHeight;
    const bottom = CENTRE.y + GOAL.halfHeight;
    // Net: a shallow box behind the line, hatched.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), top, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let x = 0; x <= GOAL.depth; x += 8) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * x, top);
      ctx.lineTo(gx + dir * x, bottom);
      ctx.stroke();
    }
    for (let y = top; y <= bottom; y += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + dir * GOAL.depth, y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + dir * GOAL.depth, top);
    ctx.lineTo(gx + dir * GOAL.depth, bottom);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
  }

  function drawPlayer(player, isActive) {
    const team = TEAMS[player.team];
    const colour = player.role === 'GK' ? GK_COLOURS[player.team] : team.colour;
    const dark = player.role === 'GK' ? 'rgba(0,0,0,0.45)' : team.dark;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + 10, PLAYER.radius, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Active player: a white ring and a marker above.
    if (isActive) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 14);
      ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 22);
      ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 22);
      ctx.closePath();
      ctx.fill();
    }
    // Body: a shaded disc in the team colour, with the shirt number.
    const grad = ctx.createRadialGradient(
      player.x - 5, player.y - 6, 2,
      player.x, player.y, PLAYER.radius + 2,
    );
    grad.addColorStop(0, team.light);
    grad.addColorStop(0.35, colour);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Facing tick: a short nose in the direction of travel.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.face) * (PLAYER.radius - 2), player.y + Math.sin(player.face) * (PLAYER.radius - 2));
    ctx.lineTo(player.x + Math.cos(player.face) * (PLAYER.radius + 4), player.y + Math.sin(player.face) * (PLAYER.radius + 4));
    ctx.stroke();
  }

  function drawBall(world) {
    const ball = world.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail on a hard shot.
    if (speed > 420) {
      for (let i = 1; i <= 3; i += 1) {
        ctx.fillStyle = `rgba(255,255,255,${0.22 - i * 0.05})`;
        ctx.beginPath();
        ctx.arc(ball.x - (ball.vx / speed) * i * 14, ball.y - (ball.vy / speed) * i * 14, BALL.radius - i, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 6, BALL.radius, BALL.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // The black patches of a classic ball.
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 3.5, ball.y + 3, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 2.5, ball.y - 4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(world) {
    for (const c of world.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(world) {
    const w = 560;
    const h = 52;
    const x = (FIELD.width - w) / 2;
    const y = 10;
    ctx.fillStyle = PALETTE.panel;
    roundRectPath(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Team chips and names.
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].colour;
    roundRectPath(ctx, x + 16, y + 17, 14, 14, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText('AZURE', x + 38, y + 25);
    ctx.fillStyle = TEAMS[1].colour;
    roundRectPath(ctx, x + w - 30, y + 17, 14, 14, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText('CRIMSON', x + w - 38, y + 25);
    // The score, big in the middle.
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, FIELD.width / 2, y + 21);
    // The clock under the score.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`⏱ ${clockText(world.clock)}`, FIELD.width / 2, y + 43);
  }

  function drawGoalBanner(world) {
    const banner = world.goalBanner;
    if (!banner) return;
    const team = TEAMS[banner.team];
    const pop = Math.min(1, banner.t * 4);
    const scale = 0.6 + 0.4 * pop;
    ctx.save();
    ctx.translate(FIELD.width / 2, 300);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, banner.t * 3);
    ctx.fillStyle = 'rgba(8,14,28,0.82)';
    roundRectPath(ctx, -260, -58, 520, 116, 18);
    ctx.fill();
    ctx.strokeStyle = team.colour;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.light;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, -14);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`${banner.scorer} scores for ${team.name}  ·  ${world.score[0]} – ${world.score[1]}`, 0, 30);
    ctx.restore();
  }

  function drawHint() {
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('WASD / Arrows — move · SHIFT — sprint · SPACE — shoot · X — pass · Click — pass to a point · P — pause', FIELD.width / 2, FIELD.height - 12);
  }

  function overlay(alpha) {
    ctx.fillStyle = `rgba(6,10,20,${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(world, best) {
    overlay(0.62);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★  SUNSET CUP FINAL  ★', FIELD.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('FLOODLIGHT FIVE', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Azure vs Crimson — five-a-side football under the lights', FIELD.width / 2, 296);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 372);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Move  WASD / Arrows      Shoot  SPACE      Pass  X      Sprint  SHIFT      Pause  P', FIELD.width / 2, 420);
    ctx.fillText('Two minutes on the clock. Most goals when the whistle blows takes the cup.', FIELD.width / 2, 448);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`Best result so far: ${best}`, FIELD.width / 2, 492);
    }
  }

  function drawPaused() {
    overlay(0.55);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P or SPACE to carry on', FIELD.width / 2, FIELD.height / 2 + 36);
  }

  function drawOver(world) {
    overlay(0.68);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const a = world.score[0];
    const b = world.score[1];
    const result = a > b
      ? 'Azure lift the Sunset Cup!'
      : b > a
        ? 'Crimson take the cup — Azure will want a rematch.'
        : 'All square after two minutes — honours even under the lights.';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★  FULL TIME  ★', FIELD.width / 2, 178);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('FULL TIME', FIELD.width / 2, 236);
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(`${a}  –  ${b}`, FIELD.width / 2, 316);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Azure ${a} · ${b} Crimson`, FIELD.width / 2, 366);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(result, FIELD.width / 2, 410);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Shots: Azure ${world.shots[0]} · Crimson ${world.shots[1]}`, FIELD.width / 2, 448);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press SPACE to play again', FIELD.width / 2, 500);
  }

  function draw(world, screen, best) {
    drawStands(world);
    drawPitch();
    drawGoal(1);
    drawGoal(-1);
    // Players furthest up the pitch paint first, so nearer ones overlap them.
    const sorted = [...world.players].sort((p, q) => p.y - q.y);
    for (const p of sorted) drawPlayer(p, screen === SCREEN_PLAY && p === world.active);
    drawBall(world);
    drawConfetti(world);
    drawScoreboard(world);
    if (world.phase === 'goal') drawGoalBanner(world);
    if (screen === SCREEN_PLAY) {
      if (world.moveTarget) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(world.moveTarget.x, world.moveTarget.y, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(world.moveTarget.x - 5, world.moveTarget.y - 5);
        ctx.lineTo(world.moveTarget.x + 5, world.moveTarget.y + 5);
        ctx.moveTo(world.moveTarget.x + 5, world.moveTarget.y - 5);
        ctx.lineTo(world.moveTarget.x - 5, world.moveTarget.y + 5);
        ctx.stroke();
      }
      drawHint();
    }
    if (screen === SCREEN_TITLE) drawTitle(world, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(world);
  }

  return { draw };
}
