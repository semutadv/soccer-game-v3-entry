// The screens that are not the match: the title menu (with the difficulty
// ladder and the controls card), half time, full time with the match's
// numbers, and the pause veil. All panels over the live scene, so the game
// never stops looking like a broadcast.

import { DIFFICULTIES, TEAMS, VIEW } from './config.js';
import { roundRectPath } from './render.js';

function panel(ctx, w, h) {
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(7,11,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y, w, h };
}

function scoreLine(ctx, match, cx, y, size) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${TEAMS[0].short}  ${match.scores[0]} — ${match.scores[1]}  ${TEAMS[1].short}`, cx, y);
}

function statsRows(ctx, match, x, y, w) {
  const total = match.stats[0].possession + match.stats[1].possession || 1;
  const rows = [
    ['Shots', match.stats[0].shots, match.stats[1].shots],
    ['On target', match.stats[0].onTarget, match.stats[1].onTarget],
    ['Passes completed', match.stats[0].passes, match.stats[1].passes],
    ['Possession', `${Math.round((match.stats[0].possession / total) * 100)}%`, `${Math.round((match.stats[1].possession / total) * 100)}%`],
  ];
  ctx.font = '600 17px system-ui, sans-serif';
  rows.forEach(([label, a, b], i) => {
    const ry = y + i * 30;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, ry);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(a), x + w / 2 - 90, ry);
    ctx.textAlign = 'left';
    ctx.fillText(String(b), x + w / 2 + 90, ry);
  });
  return y + rows.length * 30;
}

function scorerLines(ctx, match, cx, y) {
  if (match.scorers.length === 0) return y;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'center';
  const text = match.scorers.map((s) => `${s.name} ${s.minute}'`).join('   •   ');
  ctx.fillText(text, cx, y);
  return y + 26;
}

// The broadcast always names a star man: whoever scored most, earliest first.
function starMan(match) {
  const tally = new Map();
  for (const s of match.scorers) tally.set(s.name, (tally.get(s.name) || 0) + 1);
  let best = null;
  for (const [name, goals] of tally) if (!best || goals > best.goals) best = { name, goals };
  return best && best.goals >= 2 ? best : null;
}

export const MENU_ROWS = ['KICK OFF', 'DIFFICULTY', 'HOW TO PLAY'];

export function drawMenu(ctx, menu, time) {
  const { x, y, w } = panel(ctx, 560, menu.showHelp ? 470 : 400);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT FIVE', cx, y + 62);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('BROADCAST FIVE-A-SIDE  •  CINDERFORD ATHLETIC v PORT AZURE', cx, y + 102);

  if (menu.showHelp) {
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    const lines = [
      'Move — Arrow keys or WASD',
      'Pass / tackle — J        Shoot — K',
      'Sprint — SHIFT (mind the stamina bar)',
      'Switch player — L        Pause — P',
      'Touch: left stick, PASS and SHOOT buttons',
      '',
      'Two halves. Beat the keeper, top the group.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, y + 158 + i * 30));
    ctx.fillStyle = '#ffd23f';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('ENTER — BACK', cx, y + 158 + lines.length * 30 + 12);
    return;
  }

  MENU_ROWS.forEach((label, i) => {
    const ry = y + 168 + i * 58;
    const selected = menu.row === i;
    if (selected) {
      roundRectPath(ctx, x + 70, ry - 24, w - 140, 48, 10);
      ctx.fillStyle = 'rgba(255,210,63,0.16)';
      ctx.fill();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = selected ? '#ffd23f' : '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    const value = label === 'DIFFICULTY' ? `DIFFICULTY: ${DIFFICULTIES[menu.diff].label.toUpperCase()}` : label;
    ctx.fillText(value, cx, ry);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 14px system-ui, sans-serif';
  const blink = Math.sin(time * 2.4) > -0.2 ? '↑↓ CHOOSE   •   ENTER CONFIRM   •   CLICK WORKS TOO' : '';
  ctx.fillText(blink, cx, y + 356);
}

export function drawHalfTime(ctx, match) {
  const { x, y, w } = panel(ctx, 520, 360);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('HALF TIME', cx, y + 46);
  scoreLine(ctx, match, cx, y + 100, 40);
  const after = statsRows(ctx, match, x + 40, y + 152, w - 80);
  scorerLines(ctx, match, cx, after + 6);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('ENTER — START THE SECOND HALF (YOU ATTACK LEFT NOW)', cx, y + 326);
}

export function drawFullTime(ctx, match) {
  const { x, y, w } = panel(ctx, 560, 420);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, y + 48);
  const verdict = match.scores[0] > match.scores[1]
    ? 'CINDERFORD WIN IT UNDER THE LIGHTS'
    : match.scores[0] < match.scores[1]
      ? 'PORT AZURE TAKE THE POINTS'
      : 'HONOURS EVEN AT THE WHISTLE';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(verdict, cx, y + 88);
  scoreLine(ctx, match, cx, y + 132, 44);
  const after = statsRows(ctx, match, x + 50, y + 182, w - 100);
  const afterScorers = scorerLines(ctx, match, cx, after + 8);
  const star = starMan(match);
  if (star) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`STAR MAN — ${star.name.toUpperCase()}  (${star.goals} GOALS)`, cx, afterScorers + 12);
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('R — REMATCH        M — BACK TO THE MENU', cx, y + 384);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,6,12,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 12);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('P — RESUME', VIEW.width / 2, VIEW.height / 2 + 34);
}
