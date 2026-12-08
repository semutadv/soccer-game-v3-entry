// The brains. Every computer player reconsiders his orders a few times a
// second (the difficulty sets how often, and how wrong his passes are): a
// target spot to run to, and sometimes a kick to make. match.js executes the
// orders; this file only decides them. The human's teammates run the same
// brains as the opposition — the difficulty mostly sharpens the other side.

import { PITCH } from './config.js';
import { clamp, dist } from './random.js';

const GOAL_CENTRE = (PITCH.goalTop + PITCH.goalBottom) / 2;

function nearestOpponent(match, player) {
  let best = null;
  let bestD = Infinity;
  for (const other of match.players) {
    if (other.team === player.team) continue;
    const d = dist(player.x, player.y, other.x, other.y);
    if (d < bestD) { bestD = d; best = other; }
  }
  return { player: best, d: bestD };
}

function bestPassTarget(match, player) {
  const dir = match.attackDirFor(player.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== player.team || mate === player || mate.role === 'gk') continue;
    const forward = (mate.x - player.x) * dir;
    const { d: cover } = nearestOpponent(match, mate);
    const score = forward * 1.4 + cover * 1.1 - dist(player.x, player.y, mate.x, mate.y) * 0.22;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

/** Where this player's home spot sits once the whole shape leans toward the ball. */
function shapeSpot(match, player) {
  const dir = match.attackDirFor(player.team);
  const home = match.homeSpotFor(player);
  const lean = (match.ball.x - PITCH.centreX) * 0.34;
  const x = clamp(home.x + lean + dir * (match.ball.owner?.team === player.team ? 4 : -3), 3, PITCH.length - 3);
  const y = clamp(home.y + (match.ball.y - PITCH.centreY) * 0.22, 3, PITCH.width - 3);
  return { x, y };
}

function planCarrier(match, player) {
  const dir = match.attackDirFor(player.team);
  const goalX = dir > 0 ? PITCH.length : 0;
  const toGoal = Math.abs(goalX - player.x);
  const { d: pressure } = nearestOpponent(match, player);
  const keeper = match.players.find((p) => p.team !== player.team && p.role === 'gk');

  // Close enough to have a go: a defender counts as blocking only if he is
  // right in the shooting lane and near — and inside 17 metres a carrier
  // backs his power anyway and lets the block rules sort it out. Aim for
  // the corner the keeper is not covering, with a human amount of error.
  const laneBlocked = toGoal > 17 && match.players.some((o) => o.team !== player.team && o.role !== 'gk'
    && Math.sign(o.x - player.x) === dir
    && Math.abs(o.x - player.x) < 14
    && Math.abs(o.y - player.y) < 2.1);
  if (toGoal < 24 && Math.abs(player.y - GOAL_CENTRE) < 15 && !laneBlocked) {
    const aimY = (keeper && keeper.y > GOAL_CENTRE ? PITCH.goalTop + 1.7 : PITCH.goalBottom - 1.7)
      + match.rng.range(-0.8, 0.8);
    return { kind: 'shoot', tx: goalX, ty: aimY };
  }
  // Pressed, or — further from goal — as a way to keep a move alive: pass.
  // Near the box a carrier backs himself instead and keeps coming.
  const mate = bestPassTarget(match, player);
  if (mate && (pressure < 4.5 || match.rng.chance(toGoal < 34 ? 0.13 : 0.45))) {
    return { kind: 'pass', targetPlayer: mate };
  }
  // Otherwise carry it: at the goal, weaving away from whoever is in front.
  const blocker = nearestOpponent(match, player).player;
  let lane = GOAL_CENTRE + Math.sin(player.id * 2.7) * 6;
  if (blocker && Math.abs(blocker.y - player.y) < 4 && Math.abs(blocker.x - player.x) < 7) {
    lane = player.y + (player.y >= blocker.y ? 9 : -9);
  }
  player.spotX = goalX;
  player.spotY = clamp(lane, 4, PITCH.width - 4);
  return null;
}

function planKeeper(match, keeper) {
  const dir = match.attackDirFor(keeper.team);
  const ownGoalX = dir > 0 ? 0 : PITCH.length;
  const ball = match.ball;
  if (ball.owner === keeper) {
    if (keeper.holdT > 0.85) {
      // Punt it long toward a flank, or roll it to a back when one is free.
      const backs = match.players.filter((p) => p.team === keeper.team && p.role === 'df');
      const free = backs.find((b) => nearestOpponent(match, b).d > 7);
      if (free && match.rng.chance(0.6)) return { kind: 'pass', targetPlayer: free };
      return { kind: 'clear', tx: ownGoalX + dir * 52, ty: match.rng.pick([10, 50]) };
    }
    keeper.spotX = keeper.x;
    keeper.spotY = keeper.y;
    return null;
  }
  // Come for a loose ball rolling into the box, otherwise hold the line.
  const ballNear = Math.abs(ball.x - ownGoalX) < 15 && !ball.owner;
  keeper.spotX = ownGoalX - dir * (Math.abs(ball.x - ownGoalX) > 55 ? 4.6 : 2.3);
  keeper.spotY = ballNear ? ball.y : clamp(ball.y, PITCH.goalTop - 3.5, PITCH.goalBottom + 3.5);
  if (ballNear && dist(keeper.x, keeper.y, ball.x, ball.y) < 9) {
    keeper.spotX = ball.x;
    keeper.spotY = ball.y;
  }
  return null;
}

/** Refresh one player's orders. Returns a kick action or null. */
export function planPlayer(match, player) {
  const ball = match.ball;
  if (player.role === 'gk') return planKeeper(match, player);
  if (ball.owner === player) return planCarrier(match, player);

  const myBall = ball.owner && ball.owner.team === player.team;
  const theirBall = ball.owner && ball.owner.team !== player.team;

  if (myBall) {
    // Support: hold the shape, strikers bend a run in behind.
    const spot = shapeSpot(match, player);
    if (player.role === 'fw') {
      const dir = match.attackDirFor(player.team);
      spot.x = clamp(ball.x + dir * 15, 4, PITCH.length - 4);
      spot.y = clamp(PITCH.centreY + (PITCH.centreY - ball.y) * 0.55, 5, PITCH.width - 5);
    }
    player.spotX = spot.x;
    player.spotY = spot.y;
    return null;
  }

  if (theirBall) {
    // The closest man presses and may tackle; the rest fall goal-side.
    const carrier = ball.owner;
    const mates = match.players
      .filter((p) => p.team === player.team && p.role !== 'gk')
      .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (mates[0] === player) {
      player.spotX = carrier.x;
      player.spotY = carrier.y;
      if (dist(player.x, player.y, carrier.x, carrier.y) < 1.9 && player.kickCd <= 0) {
        return { kind: 'tackle' };
      }
    } else if (mates[1] === player) {
      const dir = match.attackDirFor(player.team);
      player.spotX = carrier.x - dir * 6;
      player.spotY = carrier.y + (GOAL_CENTRE - carrier.y) * 0.25;
    } else {
      const spot = shapeSpot(match, player);
      player.spotX = spot.x;
      player.spotY = spot.y;
    }
    return null;
  }

  // Loose ball: the nearest man goes; a second joins only when it is
  // bouncing around our own box. Everyone else keeps the shape honest.
  const chasers = match.players
    .filter((p) => p.team === player.team && p.role !== 'gk')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const nearOwnGoal = Math.abs(ball.x - match.ownGoalX(player.team)) < 26;
  if (chasers[0] === player || (nearOwnGoal && chasers[1] === player)) {
    player.spotX = ball.x + ball.vx * 0.25;
    player.spotY = ball.y + ball.vy * 0.25;
  } else {
    const spot = shapeSpot(match, player);
    player.spotX = spot.x;
    player.spotY = spot.y;
  }
  return null;
}
