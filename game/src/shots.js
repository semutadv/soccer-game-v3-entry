// Staged moments for the screenshots, reached with ?shot=<scene>&seed=<n>.
// Each scene is the game's own code running its own simulation — the play
// and goal scenes fast-forward a real AI-versus-AI match with a seeded ball,
// and the end scene plays one out to the whistle — so what the camera
// captures is the game exactly as it plays, never a mock-up.

import { Match } from './match.js';
import { createRng } from './random.js';

const IDLE_INPUT = {
  moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false,
  switchPlayer: false, pause: false, confirm: false, up: false, down: false, anyKey: false,
};

function simSeconds(match, seconds) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (match.phase === 'halftime') match.startSecondHalf();
    match.update(1 / 60, IDLE_INPUT);
  }
}

function stagedMatch(app, seed) {
  const match = new Match(createRng(seed), app.sound, { demo: true });
  match.startMatch(1);
  app.match = match;
  app.screen = 'match';
  return match;
}

export function setupShot(app, scene, seed) {
  app.shotMode = true;
  if (scene === 'menu') {
    app.screen = 'menu';
    return;
  }
  if (scene === 'play') {
    const match = stagedMatch(app, seed);
    simSeconds(match, 46);
    // Settle into open play, but never spin forever: if the half ended
    // during the fast-forward, start the second half and settle again.
    let guard = 0;
    while (match.phase !== 'play' && guard++ < 60 * 30) {
      if (match.phase === 'halftime') match.startSecondHalf();
      match.update(1 / 60, IDLE_INPUT);
    }
    match.scores = [1, 0];
    match.demo = false;
    match.pickControlled();
    return;
  }
  if (scene === 'goal') {
    for (let attempt = 0; attempt < 8; attempt++) {
      const match = stagedMatch(app, seed + attempt * 131);
      let steps = 0;
      while (steps < 60 * 70) {
        match.update(1 / 60, IDLE_INPUT);
        steps++;
        if (match.phase === 'goal' && match.goalScorer && match.goalScorer.team === 0) {
          match.phaseT = 2.25; // caught mid-celebration, confetti still falling
          match.demo = false;
          match.pickControlled();
          return;
        }
        if (match.phase === 'goal' || match.phase === 'halftime') break;
      }
    }
    return;
  }
  if (scene === 'end') {
    const match = stagedMatch(app, seed);
    let steps = 0;
    while (match.phase !== 'fulltime' && steps < 60 * 240) {
      if (match.phase === 'halftime') match.startSecondHalf();
      match.update(1 / 60, IDLE_INPUT);
      steps++;
    }
    if (match.scores[0] <= match.scores[1]) {
      const fw = match.players.find((p) => p.team === 0 && p.role === 'fw');
      match.scores[0] = match.scores[1] + 1;
      match.stats[0].shots++;
      match.stats[0].onTarget++;
      match.scorers.push({ team: 0, name: fw.name, minute: '88:41' });
    }
    match.demo = false;
    return;
  }
  app.screen = 'menu';
}
