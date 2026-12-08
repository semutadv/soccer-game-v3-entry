// The match itself: two teams of five, two halves, a clock, a score, and all
// the little laws — kickoffs, throw-ins, corners, goal kicks, posts, keeper
// saves, tackles — that turn ten running figures into a game of football.
// The human plays Cinderford (team 0); everyone else takes orders from ai.js.

import { DIFFICULTIES, MATCH, PITCH, TEAMS } from './config.js';
import { createBall, createTeam, dribbleBall, kickBall, movePlayer, stepBall } from './entities.js';
import { planPlayer } from './ai.js';
import { clamp, dist } from './random.js';

const SURNAMES = ['Alder', 'Bram', 'Cato', 'Dario', 'Emre', 'Fenn', 'Goran', 'Hale', 'Ivo', 'Joren', 'Kasper', 'Ludo', 'Marek', 'Nils', 'Oren', 'Pavel', 'Rurik', 'Soren', 'Tomas', 'Vince'];
const GOAL_CENTRE = (PITCH.goalTop + PITCH.goalBottom) / 2;
const BAR_HEIGHT = 7.6;

export class Match {
  constructor(rng, sound, { demo = false } = {}) {
    this.rng = rng;
    this.sound = sound;
    this.demo = demo;
    this.difficulty = DIFFICULTIES[1];
    this.players = [...createTeam(0, rng), ...createTeam(1, rng)];
    this.players.forEach((p, i) => { p.name = SURNAMES[(i * 3 + p.team * 7) % SURNAMES.length]; });
    this.ball = createBall();
    this.phase = 'idle'; // idle | kickoff | play | goal | setpiece | halftime | fulltime
    this.phaseT = 0;
    this.paused = false;
    this.half = 1;
    this.clock = 0;
    this.scores = [0, 0];
    this.stats = [freshStats(), freshStats()];
    this.scorers = [];
    this.controlled = null;
    this.excitement = 0.3;
    this.goalScorer = null;
    this.setpiece = null;
    this.career = { won: 0, drawn: 0, lost: 0 };
  }

  // ---- orientation -------------------------------------------------------

  /** +1 when the team attacks the right-hand goal this half. */
  attackDirFor(team) {
    const base = team === 0 ? 1 : -1;
    return this.half === 1 ? base : -base;
  }

  ownGoalX(team) {
    return this.attackDirFor(team) > 0 ? 0 : PITCH.length;
  }

  oppGoalX(team) {
    return this.attackDirFor(team) > 0 ? PITCH.length : 0;
  }

  homeSpotFor(player) {
    const defendsLeft = this.attackDirFor(player.team) > 0;
    const fromOwnGoal = player.team === 0 ? player.homeX : PITCH.length - player.homeX;
    return { x: defendsLeft ? fromOwnGoal : PITCH.length - fromOwnGoal, y: player.homeY };
  }

  // ---- flow --------------------------------------------------------------

  startMatch(difficultyIndex) {
    this.difficulty = DIFFICULTIES[difficultyIndex];
    this.scores = [0, 0];
    this.stats = [freshStats(), freshStats()];
    this.scorers = [];
    this.half = 1;
    this.setupKickoff(0);
  }

  setupKickoff(kickoffTeam) {
    for (const p of this.players) {
      const home = this.homeSpotFor(p);
      p.x = home.x;
      p.y = home.y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = 100;
      p.diveT = 0;
      p.holdT = 0;
    }
    const taker = this.players.find((p) => p.team === kickoffTeam && p.role === 'fw');
    taker.x = PITCH.centreX - this.attackDirFor(kickoffTeam) * 2;
    taker.y = PITCH.centreY;
    this.ball.x = PITCH.centreX;
    this.ball.y = PITCH.centreY;
    this.ball.z = 0;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.owner = taker;
    this.ball.lastTouch = kickoffTeam;
    this.phase = 'kickoff';
    this.phaseT = MATCH.kickoffPause;
    this.pickControlled();
  }

  startSecondHalf() {
    this.half = 2;
    this.clock = 0;
    this.setupKickoff(1);
    this.clock = 0;
  }

  endHalf() {
    if (this.half === 1) {
      this.phase = 'halftime';
      this.sound.whistle(2);
    } else {
      this.phase = 'fulltime';
      this.sound.whistle(3);
      if (!this.demo) {
        if (this.scores[0] > this.scores[1]) this.career.won++;
        else if (this.scores[0] < this.scores[1]) this.career.lost++;
        else this.career.drawn++;
      }
    }
    this.ball.owner = null;
  }

  displayClock() {
    const halfSpan = MATCH.displayMinutes * 60;
    const total = (this.half - 1) * halfSpan + (this.clock / MATCH.halfSeconds) * halfSpan;
    const mm = Math.floor(total / 60);
    const ss = Math.floor(total % 60);
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  // ---- kicks ---------------------------------------------------------------

  passErrorFor(team) {
    return team === 1 ? this.difficulty.passError : 0.07;
  }

  executeKick(player, action) {
    const ball = this.ball;
    if (action.kind === 'pass') {
      const target = action.targetPlayer;
      const d = dist(player.x, player.y, target.x, target.y);
      const lead = clamp(d / 40, 0, 0.55);
      let tx = target.x + target.vx * lead;
      let ty = target.y + target.vy * lead;
      const err = this.passErrorFor(player.team) * d;
      tx += this.rng.range(-err, err) * 0.35;
      ty += this.rng.range(-err, err) * 0.8;
      ball.passFrom = player;
      kickBall(ball, player, tx, ty, clamp(d * 2.7, 22, 42), d > 27 ? 4.5 : 0);
      this.sound.kick(0.4);
    } else if (action.kind === 'shoot') {
      const d = dist(player.x, player.y, action.tx, action.ty);
      ball.shotBy = player;
      this.stats[player.team].shots++;
      kickBall(ball, player, action.tx, action.ty, clamp(30 + d * 0.55, 34, 52), d > 19 ? 4.2 : 1.6);
      this.sound.kick(0.95);
    } else if (action.kind === 'clear') {
      kickBall(ball, player, action.tx, action.ty, 52, 9);
      this.sound.kick(0.8);
    } else if (action.kind === 'tackle') {
      const carrier = ball.owner;
      if (carrier && carrier.team !== player.team && dist(player.x, player.y, carrier.x, carrier.y) < 2.2) {
        const chance = player.team === 0 && !this.demo ? 0.7 : 0.6;
        if (this.rng.chance(chance)) {
          ball.owner = player;
          ball.lastTouch = player.team;
          carrier.kickCd = 0.5;
        } else {
          player.kickCd = 0.5;
          player.vx *= 0.25;
          player.vy *= 0.25;
        }
      }
    }
  }

  pickControlled() {
    if (this.demo) { this.controlled = null; return; }
    const outfield = this.players.filter((p) => p.team === 0 && p.role !== 'gk');
    let nearest = outfield[0];
    for (const p of outfield) {
      if (dist(p.x, p.y, this.ball.x, this.ball.y) < dist(nearest.x, nearest.y, this.ball.x, this.ball.y)) nearest = p;
    }
    const current = this.controlled;
    if (!current || current.team !== 0 || current.role === 'gk' || this.ball.owner === nearest) {
      this.controlled = nearest;
    } else if (this.ball.owner !== current) {
      const dCur = dist(current.x, current.y, this.ball.x, this.ball.y);
      const dNear = dist(nearest.x, nearest.y, this.ball.x, this.ball.y);
      if (dNear < dCur * 0.72) this.controlled = nearest;
    }
    for (const p of this.players) p.marker = p === this.controlled;
  }

  // ---- the tick --------------------------------------------------------------

  update(dt, input) {
    this.sound.setCrowd(this.excitement);
    if (this.paused) return;
    if (this.phase === 'halftime' || this.phase === 'fulltime' || this.phase === 'idle') {
      this.excitement = Math.max(0.22, this.excitement - dt * 0.1);
      for (const p of this.players) { p.runPhase += dt * 1.2; }
      return;
    }

    if (this.phase === 'kickoff' || this.phase === 'setpiece') {
      this.phaseT -= dt;
      this.#walkToSpots(dt);
      if (this.ball.owner) dribbleBall(this.ball, dt);
      if (this.phaseT <= 0) this.#releaseSetPlay();
      return;
    }

    if (this.phase === 'goal') {
      this.phaseT -= dt;
      stepBall(this.ball, dt);
      this.ball.x = clamp(this.ball.x, -3.4, PITCH.length + 3.4);
      this.ball.y = clamp(this.ball.y, PITCH.goalTop - 1, PITCH.goalBottom + 1);
      this.#walkToSpots(dt, true);
      if (this.phaseT <= 0) {
        if (this.clock >= MATCH.halfSeconds) this.endHalf();
        else this.setupKickoff(1 - this.goalScorer.team);
      }
      return;
    }

    // Open play.
    this.clock += dt;
    if (this.clock >= MATCH.halfSeconds) { this.endHalf(); return; }
    const ownerTeam = this.ball.owner ? this.ball.owner.team : this.ball.lastTouch;
    this.stats[ownerTeam].possession += dt;

    this.pickControlled();
    this.#runPlayers(dt, input);
    if (this.ball.owner) dribbleBall(this.ball, dt);
    else if (stepBall(this.ball, dt)) this.sound.bounce();
    this.#separatePlayers();
    this.#resolveCaptures();
    this.#resolveKeeperSaves();
    this.#resolveBoundaries();
    this.#updateExcitement(dt);
  }

  #walkToSpots(dt, celebrate = false) {
    for (const p of this.players) {
      if (this.ball.owner === p) continue;
      const home = this.homeSpotFor(p);
      const speed = celebrate && this.goalScorer && p.team === this.goalScorer.team ? 15 : 10;
      movePlayer(p, home.x, home.y, dt, speed);
    }
    const owner = this.ball.owner;
    if (owner) movePlayer(owner, owner.x, owner.y, dt, 4);
  }

  #releaseSetPlay() {
    if (this.phase === 'kickoff') {
      this.phase = 'play';
      this.sound.whistle(1);
      return;
    }
    const sp = this.setpiece;
    this.phase = 'play';
    if (!sp) return;
    if (sp.kind === 'throwin') {
      this.ball.owner = sp.taker;
      if (sp.taker.team === 1 || this.demo || sp.taker !== this.controlled) {
        const mate = this.#bestPassMate(sp.taker);
        if (mate) this.executeKick(sp.taker, { kind: 'pass', targetPlayer: mate });
      }
    } else if (sp.kind === 'corner') {
      if (sp.taker === this.controlled && !this.demo) {
        this.ball.owner = sp.taker;
      } else {
        const goalX = sp.goalX;
        this.executeKick(sp.taker, {
          kind: 'clear',
          tx: goalX + (goalX === 0 ? 9.5 : -9.5),
          ty: PITCH.centreY + this.rng.range(-5, 5),
        });
        this.ball.vz = 11;
      }
    } else if (sp.kind === 'goalkick') {
      this.ball.owner = sp.taker;
      sp.taker.holdT = 0.9;
    }
    this.setpiece = null;
  }

  #bestPassMate(player) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'gk') continue;
      const { d } = { d: dist(player.x, player.y, mate.x, mate.y) };
      const open = Math.min(...this.players.filter((o) => o.team !== player.team).map((o) => dist(mate.x, mate.y, o.x, o.y)));
      const score = open * 2 - d * 0.3;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  #runPlayers(dt, input) {
    for (const p of this.players) {
      const isHuman = !this.demo && p === this.controlled;
      if (p.role === 'gk' && this.ball.owner === p) p.holdT += dt;
      if (isHuman) this.#runHuman(p, dt, input);
      else {
        p.thinkT -= dt;
        if (p.thinkT <= 0) {
          p.thinkT = (p.team === 1 ? this.difficulty.aiReact : 0.27) + this.rng.range(0, 0.12);
          const action = planPlayer(this, p);
          if (action && p.kickCd <= 0) {
            if (action.kind === 'tackle') this.executeKick(p, action);
            else if (this.ball.owner === p) this.executeKick(p, action);
          }
        }
        const carrying = this.ball.owner === p;
        const base = p.role === 'gk' ? 19.5 : 21.5;
        const teamFactor = p.team === 1 ? this.difficulty.aiSpeed : 0.97;
        movePlayer(p, p.spotX, p.spotY, dt, base * teamFactor * (carrying ? 0.92 : 1));
      }
    }
  }

  #runHuman(p, dt, input) {
    const sprinting = input.sprint && p.stamina > 4 && (input.moveX !== 0 || input.moveY !== 0);
    p.stamina = clamp(p.stamina + (sprinting ? -26 : 11) * dt, 0, 100);
    const carrying = this.ball.owner === p;
    const speed = 22.5 * (sprinting ? 1.3 : 1) * (carrying ? 0.94 : 1);
    const tx = p.x + input.moveX * 6;
    const ty = p.y + input.moveY * 6;
    if (input.moveX !== 0 || input.moveY !== 0) movePlayer(p, tx, ty, dt, speed);
    else { p.vx *= 0.7; p.vy *= 0.7; p.speedMag = Math.hypot(p.vx, p.vy); }

    if (input.switchPlayer) {
      const outfield = this.players.filter((q) => q.team === 0 && q.role !== 'gk' && q !== p)
        .sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y));
      if (outfield[0]) {
        this.controlled = outfield[0];
        for (const q of this.players) q.marker = q === this.controlled;
      }
      return;
    }
    if (p.kickCd > 0) return;
    if (carrying) {
      if (input.pass) {
        const mate = this.#humanPassTarget(p, input);
        if (mate) this.executeKick(p, { kind: 'pass', targetPlayer: mate });
      } else if (input.shoot) {
        const goalX = this.oppGoalX(0);
        const keeper = this.players.find((q) => q.team === 1 && q.role === 'gk');
        let aimY = keeper && keeper.y > GOAL_CENTRE ? PITCH.goalTop + 1.8 : PITCH.goalBottom - 1.8;
        if (input.moveY < 0) aimY = PITCH.goalTop + 1.8;
        if (input.moveY > 0) aimY = PITCH.goalBottom - 1.8;
        this.executeKick(p, { kind: 'shoot', tx: goalX, ty: aimY });
      }
    } else if (input.pass) {
      this.executeKick(p, { kind: 'tackle' });
    }
  }

  #humanPassTarget(p, input) {
    const dirX = input.moveX !== 0 ? input.moveX : p.face;
    const dirY = input.moveY;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.players) {
      if (mate.team !== 0 || mate === p || mate.role === 'gk') continue;
      const dx = mate.x - p.x;
      const dy = mate.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const alignment = (dx / d) * dirX + (dy / d) * dirY;
      const open = Math.min(...this.players.filter((o) => o.team === 1).map((o) => dist(mate.x, mate.y, o.x, o.y)));
      const score = alignment * 3 + open * 0.5 - d * 0.02;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  #separatePlayers() {
    const ps = this.players;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i];
        const b = ps[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 1.35) {
          const push = ((1.35 - d) / 2) * 0.8;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }
  }

  #resolveCaptures() {
    const ball = this.ball;
    if (ball.owner || ball.z > 3.6 || ball.captureCd > 0) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of this.players) {
      if (dist(p.x, p.y, ball.x, ball.y) > 2.0) continue;
      // A driven shot is blocked, not trapped, by an opponent it reaches at pace.
      if (ball.shotBy && !ball.passFrom && p.team !== ball.shotBy.team && p.role !== 'gk' && speed > 26) {
        if (this.rng.chance(0.78)) {
          ball.vx = -ball.vx * 0.22 + this.rng.range(-3, 3);
          ball.vy = this.rng.range(-9, 9);
          ball.vz = Math.max(ball.vz, 3);
          ball.lastTouch = p.team;
          ball.shotBy = null;
          this.sound.bounce();
        }
        return;
      }
      ball.owner = p;
      ball.lastTouch = p.team;
      if (ball.passFrom && ball.passFrom.team === p.team && ball.passFrom !== p) {
        this.stats[p.team].passes++;
      }
      ball.passFrom = null;
      if (p.role === 'gk') p.holdT = 0;
      return;
    }
  }

  #resolveKeeperSaves() {
    const ball = this.ball;
    if (ball.owner) return;
    for (const keeper of this.players) {
      if (keeper.role !== 'gk') continue;
      const goalX = this.ownGoalX(keeper.team);
      const headingIn = goalX === 0 ? ball.vx < -4 : ball.vx > 4;
      if (!headingIn) continue;
      if (Math.abs(ball.x - goalX) > 11 || ball.z > 6.4) continue;
      const reach = dist(keeper.x, keeper.y, ball.x, ball.y);
      const reachLimit = keeper.team === 1 ? 3.9 * this.difficulty.keeperReach + 0.6 : 4.6;
      if (reach > reachLimit) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 16) {
        ball.owner = keeper;
        keeper.holdT = 0;
        ball.lastTouch = keeper.team;
        if (ball.shotBy) { this.stats[ball.shotBy.team].onTarget++; ball.shotBy = null; }
        return;
      }
      const saveChance = 0.34 * (keeper.team === 1 ? this.difficulty.keeperReach : 1.05);
      if (this.rng.chance(saveChance)) {
        keeper.diveT = 0.55;
        keeper.face = ball.x > keeper.x ? 1 : -1;
        ball.vx = -ball.vx * 0.32;
        ball.vy = this.rng.range(-13, 13);
        ball.vz = this.rng.range(5, 13);
        ball.lastTouch = keeper.team;
        if (ball.shotBy) { this.stats[ball.shotBy.team].onTarget++; ball.shotBy = null; }
        this.sound.bounce();
        this.excitement = Math.min(1, this.excitement + 0.25);
        return;
      }
    }
  }

  #resolveBoundaries() {
    const ball = this.ball;
    if (ball.owner) return;
    // Goal lines.
    for (const side of [0, 1]) {
      const lineX = side === 0 ? 0 : PITCH.length;
      const crossed = side === 0 ? ball.x <= 0.1 : ball.x >= PITCH.length - 0.1;
      if (!crossed || this.phase !== 'play') continue;
      const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
      const nearPost = Math.min(Math.abs(ball.y - PITCH.goalTop), Math.abs(ball.y - PITCH.goalBottom)) < 1.15;
      if (inMouth && nearPost && ball.z < BAR_HEIGHT) {
        ball.vx = -ball.vx * 0.55;
        ball.vy += this.rng.range(-3, 3);
        this.sound.post();
        if (ball.shotBy) { this.stats[ball.shotBy.team].onTarget++; ball.shotBy = null; }
        return;
      }
      if (inMouth && ball.z >= BAR_HEIGHT - 0.5 && ball.z < BAR_HEIGHT + 1.6) {
        ball.vz = -Math.abs(ball.vz) * 0.45;
        ball.vx *= 0.55;
        this.sound.post();
        if (ball.shotBy) { this.stats[ball.shotBy.team].onTarget++; ball.shotBy = null; }
        return;
      }
      if (inMouth && ball.z < BAR_HEIGHT) {
        const defendingTeam = this.ownGoalX(0) === lineX ? 0 : 1;
        this.#goalScored(1 - defendingTeam, side);
        return;
      }
      // Past the line outside the goal: corner or goal kick.
      const defendingTeam = this.ownGoalX(0) === lineX ? 0 : 1;
      if (ball.lastTouch === defendingTeam) this.#setupCorner(1 - defendingTeam, lineX);
      else this.#setupGoalKick(defendingTeam);
      return;
    }
    // Touchlines.
    if (ball.y < -0.5 || ball.y > PITCH.width + 0.5) {
      this.#setupThrowIn(1 - ball.lastTouch, clamp(ball.x, 4, PITCH.length - 4), ball.y < 0 ? 1.2 : PITCH.width - 1.2);
    }
  }

  #goalScored(scoringTeam, side) {
    this.scores[scoringTeam]++;
    const scorer = this.ball.shotBy && this.ball.shotBy.team === scoringTeam
      ? this.ball.shotBy
      : this.players.find((p) => p.team === scoringTeam && p.role === 'fw');
    if (this.ball.shotBy) this.stats[scoringTeam].onTarget++;
    this.ball.shotBy = null;
    this.goalScorer = scorer;
    this.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : 'Unknown', minute: this.displayClock() });
    this.phase = 'goal';
    this.phaseT = MATCH.goalCelebration;
    this.excitement = 1;
    this.sound.goalSting();
    void side;
  }

  #setupThrowIn(team, x, y) {
    const taker = this.#nearestOutfield(team, x, y);
    this.ball.x = x;
    this.ball.y = y;
    this.ball.z = 0;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.owner = null;
    if (taker) { taker.x = x; taker.y = y; }
    this.setpiece = { kind: 'throwin', team, taker };
    this.phase = 'setpiece';
    this.phaseT = 0.85;
  }

  #setupCorner(attackingTeam, goalX) {
    const cornerY = this.ball.y < PITCH.centreY ? 2.2 : PITCH.width - 2.2;
    const cornerX = goalX === 0 ? 1.4 : PITCH.length - 1.4;
    const taker = this.#nearestOutfield(attackingTeam, cornerX, cornerY);
    this.ball.x = cornerX;
    this.ball.y = cornerY;
    this.ball.z = 0;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.owner = null;
    if (taker) { taker.x = cornerX; taker.y = cornerY; }
    this.setpiece = { kind: 'corner', team: attackingTeam, taker, goalX };
    this.phase = 'setpiece';
    this.phaseT = 0.95;
  }

  #setupGoalKick(defendingTeam) {
    const keeper = this.players.find((p) => p.team === defendingTeam && p.role === 'gk');
    const home = this.homeSpotFor(keeper);
    keeper.x = home.x + (this.attackDirFor(defendingTeam) > 0 ? 4 : -4);
    keeper.y = PITCH.centreY;
    this.ball.x = keeper.x;
    this.ball.y = keeper.y;
    this.ball.z = 0;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.ball.owner = null;
    this.setpiece = { kind: 'goalkick', team: defendingTeam, taker: keeper };
    this.phase = 'setpiece';
    this.phaseT = 0.7;
  }

  #nearestOutfield(team, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'gk') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  #updateExcitement(dt) {
    let target = 0.3;
    const ball = this.ball;
    const nearEitherGoal = Math.min(ball.x, PITCH.length - ball.x) < 24;
    if (nearEitherGoal) target = 0.55;
    if (ball.owner && Math.min(Math.abs(ball.x - this.oppGoalX(ball.owner.team)), 99) < 22) target = 0.78;
    if (this.phase === 'goal') target = 1;
    this.excitement += (target - this.excitement) * Math.min(1, dt * 1.6);
  }
}

function freshStats() {
  return { shots: 0, onTarget: 0, passes: 0, possession: 0 };
}
