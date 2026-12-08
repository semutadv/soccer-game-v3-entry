// Floodlight Five — the boot and the loop. Behind the menu an exhibition
// match plays itself; kicking off swaps it for the real thing with the human
// on Cinderford. One requestAnimationFrame loop drives whichever match is
// live, feeds it the frame's input, follows the ball with the camera and
// paints the broadcast.

import { DIFFICULTIES, VIEW } from './config.js';
import { Camera } from './camera.js';
import { Stadium } from './stadium.js';
import { Match } from './match.js';
import { Input } from './input.js';
import { SoundBox } from './audio.js';
import { createRng } from './random.js';
import { drawScene, drawScorebug, drawGoalFlash, drawTouchControls, drawControlsHint } from './render.js';
import { drawMenu, drawHalfTime, drawFullTime, drawPause, MENU_ROWS } from './screens.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;

const app = {
  screen: 'menu',
  menu: { row: 0, diff: 1, showHelp: false },
  diffIndex: 1,
  demo: null,
  match: null,
  shotMode: false,
  sound: new SoundBox(),
  camera: new Camera(),
  stadium: new Stadium(createRng(seed * 977 + 13)),
  input: null,
};
app.input = new Input(canvas);
app.demo = new Match(createRng(seed + 41), app.sound, { demo: true });
app.demo.startMatch(1);

function activeMatch() {
  return app.screen === 'match' ? app.match : app.demo;
}

function kickOff() {
  app.diffIndex = app.menu.diff;
  app.match = new Match(createRng((Math.random() * 1e9) | 0), app.sound);
  app.match.startMatch(app.diffIndex);
  app.screen = 'match';
  app.sound.uiClick();
}

function backToMenu() {
  app.screen = 'menu';
  app.demo = new Match(createRng((Math.random() * 1e9) | 0), app.sound, { demo: true });
  app.demo.startMatch(app.menu.diff);
}

const extraKeys = new Set();
window.addEventListener('keydown', (event) => {
  app.sound.unlock();
  extraKeys.add(event.code);
});
canvas.addEventListener('pointerdown', () => {
  app.sound.unlock();
  extraKeys.add('Click');
});

function handleMenu(frame) {
  const menu = app.menu;
  if (menu.showHelp) {
    if (frame.confirm || extraKeys.has('Click')) menu.showHelp = false;
    return;
  }
  if (frame.up) { menu.row = (menu.row + MENU_ROWS.length - 1) % MENU_ROWS.length; app.sound.uiClick(); }
  if (frame.down) { menu.row = (menu.row + 1) % MENU_ROWS.length; app.sound.uiClick(); }
  if (frame.confirm || extraKeys.has('Click')) {
    if (menu.row === 0) kickOff();
    else if (menu.row === 1) { menu.diff = (menu.diff + 1) % DIFFICULTIES.length; app.sound.uiClick(); }
    else menu.showHelp = true;
  }
}

function handleMatch(frame) {
  const match = app.match;
  if (match.phase === 'halftime') {
    if (frame.confirm || extraKeys.has('Click')) match.startSecondHalf();
    return;
  }
  if (match.phase === 'fulltime') {
    if (extraKeys.has('KeyR')) match.startMatch(app.diffIndex);
    if (extraKeys.has('KeyM')) backToMenu();
    return;
  }
  if (frame.pause) match.paused = !match.paused;
}

let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  elapsed += dt;
  const inputFrame = app.input.read();

  if (!app.shotMode) {
    if (app.screen === 'menu') handleMenu(inputFrame);
    else handleMatch(inputFrame);
  }
  extraKeys.clear();

  const live = activeMatch();
  if (app.screen === 'menu') {
    if (live.phase === 'halftime') live.startSecondHalf();
    if (live.phase === 'fulltime') live.startMatch(app.menu.diff);
  }
  live.update(dt, inputFrame);
  app.camera.follow(live.ball, dt);

  drawScene(ctx, app.stadium, app.camera, live, elapsed);
  if (app.screen === 'match') {
    drawScorebug(ctx, live);
    drawGoalFlash(ctx, live, elapsed);
    drawControlsHint(ctx, live);
    if (live.phase === 'halftime') drawHalfTime(ctx, live);
    if (live.phase === 'fulltime') drawFullTime(ctx, live);
    if (live.paused) drawPause(ctx);
  } else {
    drawMenu(ctx, app.menu, elapsed);
  }
  drawTouchControls(ctx, app.input);
  app.input.flush();
  requestAnimationFrame(frame);
}

if (params.get('shot')) setupShot(app, params.get('shot'), seed);
window.__ff = app;
requestAnimationFrame(frame);
