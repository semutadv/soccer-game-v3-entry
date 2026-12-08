// Everything the viewer sees, composed in broadcast order: stadium, pitch,
// goals, the players and ball sorted by how close they stand to the camera,
// then the television furniture — the score bug in the corner, the stamina
// bar, the GOAL flash and its confetti, and the touch controls when a
// touchscreen is driving.

import { TEAMS, VIEW } from './config.js';
import { drawBall, drawPlayer } from './sprites.js';
import { clamp } from './random.js';

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScene(ctx, stadium, camera, match, time) {
  stadium.drawBackdrop(ctx, time, match.excitement);
  stadium.drawPitch(ctx, camera);
  stadium.drawGoal(ctx, camera, 0);
  stadium.drawGoal(ctx, camera, 1);
  // Nearer players overlap farther ones; the ball joins the same sort.
  const cast = match.players.map((p) => ({ y: p.y, draw: () => drawPlayer(ctx, camera, p) }));
  cast.push({ y: match.ball.y + 0.01, draw: () => drawBall(ctx, camera, match.ball) });
  cast.sort((a, b) => a.y - b.y);
  for (const item of cast) item.draw();
}

export function drawScorebug(ctx, match) {
  const [home, away] = TEAMS;
  ctx.save();
  // Main bug, top-left, as broadcast graphics go.
  roundRectPath(ctx, 18, 16, 318, 56, 9);
  ctx.fillStyle = 'rgba(8,12,22,0.88)';
  ctx.fill();
  ctx.fillStyle = '#e5322d';
  ctx.beginPath();
  ctx.arc(40, 36, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', 52, 37);
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(`${home.short} ${match.scores[0]} — ${match.scores[1]} ${away.short}`, 96, 38);
  ctx.font = '700 19px "DejaVu Sans Mono", monospace';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(match.displayClock(), 96, 61 - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  const halfLabel = match.phase === 'fulltime' ? 'FULL TIME' : match.phase === 'halftime' ? 'HALF TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(halfLabel, 168, 59);
  ctx.fillText(match.difficulty.label.toUpperCase(), 262, 59);
  // Stamina for the human's legs, under the bug.
  if (match.controlled && !match.demo) {
    const w = 148;
    roundRectPath(ctx, 18, 80, w, 13, 6);
    ctx.fillStyle = 'rgba(8,12,22,0.7)';
    ctx.fill();
    const fill = clamp(match.controlled.stamina / 100, 0, 1);
    roundRectPath(ctx, 20, 82, (w - 4) * fill, 9, 4);
    ctx.fillStyle = fill > 0.3 ? '#69d66f' : '#e5322d';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('SPRINT', 174, 87);
  }
  // The channel bug, bottom-right, the way a broadcaster brands the feed.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('FF5', VIEW.width - 20, VIEW.height - 16);
  ctx.restore();
}

const CONFETTI_COLOURS = ['#ffd23f', '#e5322d', '#2aa7df', '#69d66f', '#ffffff', '#ff9f1c'];

export function drawGoalFlash(ctx, match, time) {
  if (match.phase !== 'goal') return;
  const scorer = match.goalScorer;
  const team = scorer ? TEAMS[scorer.team] : TEAMS[0];
  ctx.save();
  // Confetti, procedurally scattered so every frame is a fresh handful.
  for (let i = 0; i < 110; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3) % VIEW.width;
    const fall = (time * (120 + (i % 5) * 36) + seed * 3.1) % (VIEW.height + 40) - 20;
    ctx.fillStyle = CONFETTI_COLOURS[i % CONFETTI_COLOURS.length];
    ctx.save();
    ctx.translate(x, fall);
    ctx.rotate(seed + time * 3);
    ctx.fillRect(-4, -2.4, 8, 4.8);
    ctx.restore();
  }
  const pulse = 1 + Math.sin(time * 9) * 0.03;
  ctx.translate(VIEW.width / 2, 196);
  ctx.scale(pulse, pulse);
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(8,12,22,0.85)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.lineWidth = 8;
  const line = scorer ? `${scorer.name} — ${team.name}` : team.name;
  ctx.strokeText(line, 0, 66);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, 0, 66);
  ctx.restore();
}

export function drawTouchControls(ctx, input) {
  if (!input.touch.active) return;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ffffff';
  for (const [x, label] of [[VIEW.width - 96, 'SHOOT'], [VIEW.width - 196, 'PASS'], [VIEW.width - 296, 'SPRINT']]) {
    ctx.beginPath();
    ctx.arc(x, VIEW.height - 74, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#10131a';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, VIEW.height - 70);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
  }
  ctx.beginPath();
  ctx.arc(104, VIEW.height - 84, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawControlsHint(ctx, match) {
  if (match.demo || match.half !== 1 || match.clock > 9 || match.phase !== 'play') return;
  ctx.save();
  ctx.globalAlpha = clamp(1 - match.clock / 9, 0, 1) * 0.92;
  roundRectPath(ctx, VIEW.width / 2 - 305, VIEW.height - 46, 610, 32, 8);
  ctx.fillStyle = 'rgba(8,12,22,0.85)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MOVE  ←↑↓→ / WASD      PASS  J      SHOOT  K      SPRINT  SHIFT      SWITCH  L', VIEW.width / 2, VIEW.height - 29);
  ctx.restore();
}
