// The stadium the broadcast camera looks at: a night sky, floodlight glare,
// two tiers of crowd, a strip of LED boards, then the pitch itself with its
// markings and a goal at each end. The crowd is a field of dots baked once
// from a seed; on match day they bounce, and when the ball crosses the line
// they bounce a great deal more.

import { PITCH, VIEW } from './config.js';
import { FRAME } from './camera.js';
import { clamp } from './random.js';

const BOARD_BRANDS = [
  ['VOLTA COLA', '#e8f4ff', '#1450a0'],
  ['KESTREL AIR', '#10222e', '#7fe0ff'],
  ['PELANGI BANK', '#fff3d6', '#c07f13'],
  ['NOCTA BOOTS', '#1c1c22', '#ffcf3f'],
  ['ORBIT OATS', '#eaffea', '#2e8b3a'],
  ['FLOODLIGHT FIVE', '#2b1055', '#ffd23f'],
];

const CROWD_PALETTE = ['#31435f', '#3d547a', '#5b3a4a', '#6e5636', '#476b52', '#715f78', '#8c3b34', '#2e5f6e', '#77683a', '#4a4a72', '#93553a', '#3f6b4f'];

export class Stadium {
  constructor(rng) {
    this.crowd = [];
    const rows = 15;
    for (let r = 0; r < rows; r++) {
      const y = 118 + r * 11.5;
      const count = 118;
      for (let i = 0; i < count; i++) {
        this.crowd.push({
          x: 26 + i * 10.4 + rng.range(-2.4, 2.4),
          y: y + rng.range(-2, 2),
          // Weighted toward the dark end of the palette: a night crowd is
          // mostly shadow with the odd bright shirt picked out.
          colour: rng.weighted(CROWD_PALETTE.map((c, idx) => [c, idx < 8 ? 3 : 1])),
          phase: rng.range(0, Math.PI * 2),
          row: r,
        });
      }
    }
    this.boardOffset = 0;
  }

  drawBackdrop(ctx, time, excitement) {
    const { width, height } = VIEW;
    // Night sky.
    const sky = ctx.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#070d24');
    sky.addColorStop(1, '#16264d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, 320);
    // Roof silhouette and light rigs.
    ctx.fillStyle = '#0a0f1e';
    ctx.fillRect(0, 0, width, 46);
    ctx.fillStyle = '#111a30';
    ctx.fillRect(0, 46, width, 26);
    for (const fx of [120, 470, 810, 1160]) {
      const glow = ctx.createRadialGradient(fx, 58, 4, fx, 58, 130);
      glow.addColorStop(0, 'rgba(255,246,200,0.85)');
      glow.addColorStop(0.25, 'rgba(255,240,180,0.28)');
      glow.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(fx - 140, 0, 280, 210);
      ctx.fillStyle = '#f8f3cf';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) ctx.fillRect(fx - 26 + c * 13, 46 + r * 11, 9, 7);
      }
    }
    // Stands: two dark tiers behind the crowd.
    ctx.fillStyle = '#1d2a47';
    ctx.fillRect(0, 96, width, 92);
    ctx.fillStyle = '#24355a';
    ctx.fillRect(0, 188, width, 74);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 184, width, 6);
    // The crowd itself: small dim dots, so the mass reads as a night crowd
    // in shadow rather than a wall of confetti.
    const bounce = 1 + excitement * 5;
    for (const fan of this.crowd) {
      const hop = Math.max(0, Math.sin(time * (2.1 + excitement * 5) + fan.phase + fan.x * 0.012)) * bounce;
      ctx.fillStyle = fan.colour;
      ctx.fillRect(fan.x, fan.y - hop, 4.4, 4.4);
    }
    // Gangways.
    ctx.fillStyle = 'rgba(10,14,26,0.55)';
    for (const gx of [300, 630, 960]) ctx.fillRect(gx, 100, 16, 160);
    this.#drawBoards(ctx, time);
  }

  #drawBoards(ctx, time) {
    const boardY = 268;
    const boardH = 40;
    ctx.fillStyle = '#0c0f16';
    ctx.fillRect(0, boardY, VIEW.width, boardH + 14);
    const segW = 256;
    this.boardOffset = (time * 14) % segW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, boardY, VIEW.width, boardH);
    ctx.clip();
    for (let i = -1; i < VIEW.width / segW + 1; i++) {
      const brand = BOARD_BRANDS[((i % BOARD_BRANDS.length) + BOARD_BRANDS.length) % BOARD_BRANDS.length];
      const x = i * segW - this.boardOffset;
      ctx.fillStyle = brand[2];
      ctx.fillRect(x, boardY, segW - 4, boardH);
      ctx.fillStyle = brand[1];
      ctx.font = '700 21px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(brand[0], x + segW / 2 - 2, boardY + boardH / 2 + 1);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, boardY, VIEW.width, 3);
  }

  drawPitch(ctx, camera) {
    const top = FRAME.farY - 14;
    const bottom = VIEW.height;
    // Apron: one trapezoid of darker green under everything.
    const aTL = camera.project(-4, -3), aTR = camera.project(104, -3);
    const aBR = camera.project(104, 63), aBL = camera.project(-4, 63);
    ctx.fillStyle = '#1e7a33';
    ctx.beginPath();
    ctx.moveTo(aTL.x, aTL.y);
    ctx.lineTo(aTR.x, aTR.y);
    ctx.lineTo(aBR.x, aBR.y);
    ctx.lineTo(aBL.x, aBL.y);
    ctx.closePath();
    ctx.fill();
    // Mowing stripes as wedges converging on the far touchline — the wedge
    // shape is what makes the eye read this as a side view, not a plan.
    for (let i = 0; i < PITCH.length / 5; i++) {
      const tA = camera.project(i * 5, -3), tB = camera.project(i * 5 + 5, -3);
      const bA = camera.project(i * 5, 63), bB = camera.project(i * 5 + 5, 63);
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a913e';
      ctx.beginPath();
      ctx.moveTo(tA.x, tA.y);
      ctx.lineTo(tB.x, tB.y);
      ctx.lineTo(bB.x, bB.y);
      ctx.lineTo(bA.x, bA.y);
      ctx.closePath();
      ctx.fill();
    }
    // Light falls off toward the near touchline.
    const shade = ctx.createLinearGradient(0, top, 0, bottom);
    shade.addColorStop(0, 'rgba(0,0,0,0.16)');
    shade.addColorStop(0.35, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.13)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, top, VIEW.width, bottom - top);
    this.#markings(ctx, camera);
  }

  #markings(ctx, camera) {
    const P = (x, y) => camera.project(x, y);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    const tl = P(0, 0), tr = P(PITCH.length, 0), br = P(PITCH.length, PITCH.width), bl = P(0, PITCH.width);
    // Boundary as a four-corner path: the touchlines converge in this view,
    // so a plain rectangle would betray the perspective.
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.stroke();
    // Halfway line and centre circle (squashed flat by the side view).
    const c = P(PITCH.centreX, PITCH.centreY);
    ctx.beginPath();
    ctx.moveTo(c.x, tl.y);
    ctx.lineTo(c.x, br.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, camera.unitX() * 9.15, camera.unitX() * 9.15 * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.x, c.y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Boxes and spots at both ends, each a four-corner path for the same reason.
    for (const side of [0, 1]) {
      const goalX = side === 0 ? 0 : PITCH.length;
      const inward = side === 0 ? PITCH.boxDepth : PITCH.length - PITCH.boxDepth;
      const x0 = Math.min(goalX, inward), x1 = Math.max(goalX, inward);
      const boxPath = (xa, xb, ya, yb) => {
        const p1 = P(xa, ya), p2 = P(xb, ya), p3 = P(xb, yb), p4 = P(xa, yb);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.stroke();
      };
      boxPath(x0, x1, PITCH.boxTop, PITCH.boxBottom);
      const spot = P(side === 0 ? 8 : PITCH.length - 8, PITCH.centreY);
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 3, 0, Math.PI * 2);
      ctx.fill();
      // Six-yard box.
      boxPath(x0, side === 0 ? 5 : PITCH.length - 5, 21, 39);
    }
  }

  /** A goal in profile at each end: frame, crossbar and a net that bulges back. */
  drawGoal(ctx, camera, side) {
    const goalX = side === 0 ? 0 : PITCH.length;
    const dir = side === 0 ? -1 : 1; // the net reaches away from the pitch
    const topPost = camera.project(goalX, PITCH.goalTop);
    const botPost = camera.project(goalX, PITCH.goalBottom);
    const barHeight = 52 * camera.scaleAt(PITCH.centreY);
    const depth = camera.unitX() * 3.4 * dir;
    const midY = (topPost.y + botPost.y) / 2;
    // Net box.
    ctx.strokeStyle = 'rgba(230,238,245,0.5)';
    ctx.lineWidth = 1.4;
    const backTop = { x: topPost.x + depth, y: topPost.y + 8 };
    const backBot = { x: botPost.x + depth, y: botPost.y - 8 };
    ctx.beginPath();
    ctx.moveTo(topPost.x, topPost.y - barHeight);
    ctx.lineTo(backTop.x, backTop.y - barHeight + 10);
    ctx.lineTo(backBot.x, backBot.y - barHeight + 26);
    ctx.lineTo(botPost.x, botPost.y);
    ctx.moveTo(topPost.x, topPost.y);
    ctx.lineTo(backTop.x, backTop.y);
    ctx.moveTo(botPost.x, botPost.y);
    ctx.lineTo(backBot.x, backBot.y);
    ctx.moveTo(backTop.x, backTop.y - barHeight + 10);
    ctx.lineTo(backTop.x, backTop.y);
    ctx.lineTo(backBot.x, backBot.y);
    ctx.lineTo(backBot.x, backBot.y - barHeight + 26);
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(230,238,245,0.18)';
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      ctx.beginPath();
      ctx.moveTo(topPost.x + depth * t, topPost.y + (backTop.y - topPost.y) * t - barHeight * (1 - t * 0.4));
      ctx.lineTo(botPost.x + depth * t, botPost.y + (backBot.y - botPost.y) * t);
      ctx.stroke();
    }
    // Frame: two posts and the bar, chunky and white.
    ctx.strokeStyle = '#f5f7f9';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(topPost.x, topPost.y);
    ctx.lineTo(topPost.x, topPost.y - barHeight);
    ctx.lineTo(botPost.x, botPost.y - barHeight);
    ctx.lineTo(botPost.x, botPost.y);
    ctx.stroke();
    void midY;
  }
}
