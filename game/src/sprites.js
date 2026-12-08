// The footballers, drawn the way the broadcast camera sees them: upright,
// side-on, in kit you can read at a glance — shirt, shorts, socks, boots —
// with a running stride that speeds up as they do, and a keeper who leaves
// his feet when he dives. The ball is a ball: white, patched, with a shadow
// that tells you how high it is.

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw one upright player standing on (sx, sy). Local space: feet at origin, up is -y. */
function drawFigure(ctx, player, s) {
  const face = player.face >= 0 ? 1 : -1;
  const speed = Math.min(1, player.speedMag / 26);
  const swing = Math.sin(player.runPhase) * (2 + 8 * speed);
  const bob = Math.abs(Math.cos(player.runPhase)) * 2.2 * speed;
  const kit = player.kit;

  ctx.lineCap = 'round';
  // Legs: thigh in shorts colour, shin in socks, boot at the end.
  for (const leg of [1, -1]) {
    const footX = face * swing * leg + face * 3 * leg;
    const footY = leg === 1 ? -Math.max(0, Math.sin(player.runPhase)) * 3 * speed : -Math.max(0, -Math.sin(player.runPhase)) * 3 * speed;
    const hipX = 2 * leg;
    const kneeX = (hipX + footX) / 2 + face * 2;
    const kneeY = -16 * s + footY * 0.4;
    ctx.strokeStyle = kit.shorts;
    ctx.lineWidth = 6.4 * s;
    ctx.beginPath();
    ctx.moveTo(hipX * s, -27 * s - bob * s);
    ctx.lineTo(kneeX * s, kneeY - bob * s);
    ctx.stroke();
    ctx.strokeStyle = kit.socks;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(kneeX * s, kneeY - bob * s);
    ctx.lineTo(footX * s, footY - 1 * s);
    ctx.stroke();
    ctx.fillStyle = '#191919';
    ctx.beginPath();
    ctx.ellipse(footX * s + face * 2.4 * s, footY - 1 * s, 4.6 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torso: shirt with a trim band and a sleeve in the same cloth.
  ctx.fillStyle = kit.shirt;
  roundRect(ctx, -7.5 * s, -56 * s - bob * s, 15 * s, 30 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = kit.trim;
  ctx.fillRect(-7.5 * s, -32 * s - bob * s, 15 * s, 3.4 * s);
  // Arm: swings against the legs; a keeper's ends in a glove.
  const armSwing = -swing * 0.8;
  const handX = face * (6 + armSwing) * 0.9;
  const handY = -30 * s - bob * s + Math.abs(armSwing) * 0.4 * s;
  ctx.strokeStyle = kit.shirt;
  ctx.lineWidth = 5.4 * s;
  ctx.beginPath();
  ctx.moveTo(face * 3 * s, -52 * s - bob * s);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  if (player.role === 'gk') {
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.arc(handX, handY, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head and hair.
  const headX = face * 1.6 * s;
  const headY = -63 * s - bob * s;
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(headX, headY, 6.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(headX, headY - 1.4 * s, 6.8 * s, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineTo(headX + 6.4 * s, headY - 1.2 * s);
  ctx.lineTo(headX - 6.4 * s, headY - 1.2 * s);
  ctx.closePath();
  ctx.fill();
}

export function drawPlayer(ctx, camera, player) {
  const { x: sx, y: sy } = camera.project(player.x, player.y);
  // Figures are drawn large on purpose: on a real broadcast a player is a
  // fifth of the picture height, and small figures are what made earlier
  // versions read as a top-down game.
  const s = camera.scaleAt(player.y) * 1.5;
  // Ground shadow first.
  ctx.fillStyle = 'rgba(10,40,16,0.35)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, 13 * s, 3.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(sx, sy);
  if (player.diveT > 0) {
    // A keeper mid-dive: the whole figure tips toward the ball.
    const t = 1 - player.diveT / 0.55;
    const angle = player.face * (Math.PI / 2.15) * Math.min(1, t * 1.6);
    ctx.rotate(angle);
    ctx.translate(0, -6 * s * t);
  }
  drawFigure(ctx, player, s);
  ctx.restore();

  // The human's player wears a marker so he can find himself at a glance.
  if (player.marker) {
    const bounce = Math.sin(player.runPhase * 0.5 + performance.now() / 240) * 2;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(sx - 7, sy - 84 * s + bounce);
    ctx.lineTo(sx + 7, sy - 84 * s + bounce);
    ctx.lineTo(sx, sy - 74 * s + bounce);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawBall(ctx, camera, ball) {
  const ground = camera.project(ball.x, ball.y);
  const s = camera.scaleAt(ball.y);
  const heightPx = ball.z * 3.1 * s;
  // Shadow stays on the grass and shrinks as the ball climbs.
  const shadowScale = Math.max(0.35, 1 - ball.z * 0.055);
  ctx.fillStyle = `rgba(10,40,16,${0.4 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 2, 8 * s * shadowScale + 2, 2.8 * s * shadowScale + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself.
  const bx = ground.x;
  const by = ground.y - 5 * s - heightPx;
  const r = 6.8 * s * 1.25;
  ctx.fillStyle = '#f7f7f2';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,20,20,0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#22242a';
  const spin = ball.spin;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.52, by + Math.sin(a) * r * 0.4, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
}
