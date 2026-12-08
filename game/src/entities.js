// The things on the pitch: ten footballers and a ball. This module makes
// them and moves them — plain physics only. What they *decide* lives in
// ai.js; what the match does with them lives in match.js.

import { FORMATION, PITCH, SKIN_TONES, HAIR_COLOURS, TEAMS } from './config.js';
import { clamp, dist } from './random.js';

let nextPlayerId = 1;

export function createPlayer(team, spot, rng) {
  const club = TEAMS[team];
  const isKeeper = spot.role === 'gk';
  return {
    id: nextPlayerId++,
    team,
    role: spot.role,
    homeX: spot.x,
    homeY: spot.y,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    face: team === 0 ? 1 : -1,
    speedMag: 0,
    runPhase: rng.range(0, Math.PI * 2),
    stamina: 100,
    kit: isKeeper
      ? { shirt: club.keeperShirt, trim: '#22242a', shorts: club.keeperShorts, socks: club.socks }
      : { shirt: club.shirt, trim: club.trim, shorts: club.shorts, socks: club.socks },
    skin: rng.pick(SKIN_TONES),
    hair: rng.pick(HAIR_COLOURS),
    thinkT: rng.range(0, 0.3),     // time until the brain reconsiders
    spotX: spot.x,                 // where the brain currently wants him
    spotY: spot.y,
    kickCd: 0,                     // cooldown between kicks/tackles
    diveT: 0,                      // keeper dive animation timer
    holdT: 0,                      // keeper holding the ball before distributing
    marker: false,                 // the human's current player
  };
}

export function createTeam(team, rng) {
  return FORMATION.map((spot) => {
    // Formation x is measured from a team's own goal; team 1 defends the right.
    const placed = team === 0 ? spot : { ...spot, x: PITCH.length - spot.x };
    return createPlayer(team, placed, rng);
  });
}

export function createBall() {
  return {
    x: PITCH.centreX,
    y: PITCH.centreY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    owner: null,      // a player dribbling it, or null when loose
    lastTouch: 0,     // team index that touched it last
    captureCd: 0,     // seconds after a kick when nobody may trap it yet
  };
}

const GRAVITY = 62;
const BALL_FRICTION = 1.55;   // per second, rolling
const BALL_AIR_DRAG = 0.22;

/** Advance the ball one tick: flight, bounce, roll. Returns true if it bounced. */
export function stepBall(ball, dt) {
  if (ball.owner) return false;
  if (ball.captureCd > 0) ball.captureCd -= dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += (ball.vx * dt) / 2.4;
  let bounced = false;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= GRAVITY * dt;
    const drag = Math.max(0, 1 - BALL_AIR_DRAG * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 7) {
        ball.vz = -ball.vz * 0.52;
        bounced = true;
      } else {
        ball.vz = 0;
      }
    }
  } else {
    const f = Math.max(0, 1 - BALL_FRICTION * dt);
    ball.vx *= f;
    ball.vy *= f;
    if (Math.hypot(ball.vx, ball.vy) < 0.4) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  return bounced;
}

/** Kick the ball from a player toward a point. power is a top speed in units/s. */
export function kickBall(ball, kicker, tx, ty, power, lift = 0) {
  const d = Math.max(1, dist(ball.x, ball.y, tx, ty));
  const speed = clamp(power, 8, 62);
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0.01);
  ball.owner = null;
  ball.lastTouch = kicker.team;
  ball.captureCd = 0.28;
  kicker.kickCd = 0.32;
}

/** Move a player toward a target at up to maxSpeed, with honest acceleration. */
export function movePlayer(player, tx, ty, dt, maxSpeed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  const arrive = clamp(d / 3, 0.25, 1);
  const want = d > 0.05 ? Math.min(maxSpeed, maxSpeed * arrive + d * 2.2) : 0;
  const dirX = d > 0 ? dx / d : 0;
  const dirY = d > 0 ? dy / d : 0;
  const accel = 95;
  player.vx += clamp(dirX * want - player.vx, -accel * dt, accel * dt);
  player.vy += clamp(dirY * want - player.vy, -accel * dt, accel * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, -2, PITCH.length + 2);
  player.y = clamp(player.y, -2, PITCH.width + 2);
  player.speedMag = Math.hypot(player.vx, player.vy);
  if (Math.abs(player.vx) > 1.2) player.face = player.vx >= 0 ? 1 : -1;
  player.runPhase += player.speedMag * dt * 1.55;
  if (player.kickCd > 0) player.kickCd -= dt;
  if (player.diveT > 0) player.diveT -= dt;
}

/** Keep the ball glued just ahead of its owner as he runs with it. */
export function dribbleBall(ball, dt) {
  const owner = ball.owner;
  if (!owner) return;
  const lead = 1.5;
  const tx = owner.x + owner.face * lead + owner.vx * 0.06;
  const ty = owner.y + owner.vy * 0.06;
  const pull = 1 - Math.pow(0.0001, dt); // stiff spring, frame-rate independent
  ball.x += (tx - ball.x) * pull;
  ball.y += (ty - ball.y) * pull;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.spin += owner.speedMag * dt / 2.4;
}
