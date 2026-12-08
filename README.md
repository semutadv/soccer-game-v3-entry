[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/semutadv/soccer-game-v3-entry/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/semutadv/soccer-game-v3-entry/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Floodlight Five

A five-a-side football game shot like a television broadcast. Instead of the
usual plan view, Floodlight Five puts the camera in the gantry: the pitch
recedes toward a far touchline, the stands and LED hoardings glow behind the
play, and the players are big upright figures seen from the side, the way a
match actually looks on TV.

You manage Cinderford Athletic under the floodlights — pick a difficulty,
take kickoff, and try to outscore the visitors over two halves while the
scorebug in the corner keeps the clock and the score, broadcast style.

## The broadcast treatment

- **Gantry camera.** A perspective projection flattens the centre circle,
  stretches the near touchline, and lets players grow as they run toward the
  camera side of the pitch.
- **A living stadium.** Dim crowd banks, scrolling LED advertising boards,
  floodlight glare and a channel bug in the corner sell the illusion that
  this is going out live.
- **Match presentation.** A "GOAL!" flash names the scorer under a burst of
  confetti, the half-time and full-time panels read like a results service,
  and a Star Man line closes the show.
- **Synthesised sound.** Everything is generated with WebAudio — a low crowd
  bed, the referee's whistle, boot-on-ball thumps, the clang of the post and
  a little sting when the net ripples. No audio files, nothing to download.

## Playing a match

Matches run over two halves with the ends swapped at the break. Restarts are
handled properly: kickoffs after goals, throw-ins and corners when the ball
leaves play, and goal kicks when an attack dribbles dead. Keepers parry what
they can reach, defenders step in to block shots, and a struck ball can
deflect off a body and wrong-foot everyone.

Four difficulties — Amateur, Pro, World Class and Legend — change how fast
and how cleverly the visitors press, pass and finish. Your own players tire:
sprinting drains a stamina bar that only refills when you ease off, so
holding the sprint key for ninety minutes is a plan that fails by half-time.

### Controls

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrow keys / WASD | Left stick / D-pad | Virtual stick |
| Pass | Z / J | A / Cross | PASS button |
| Shoot | X / K | B / Circle | SHOOT button |
| Sprint | Shift / L | RT / R2 | SPRINT button |
| Switch player | C / Space | LB / L1 | SWITCH button |
| Pause | P / Esc | Start | Pause icon |

## Screenshots

![Title menu over the live demo match](screenshots/1-menu.jpg)
![Open play, Cinderford ahead](screenshots/2-play.jpg)
![Goal flash as the scorer is named](screenshots/3-goal.jpg)
![Full-time panel with match statistics](screenshots/4-fulltime.jpg)

## Match flow and house rules

A fixture follows the rhythm of a televised game. The title menu idles over
a live demonstration match played entirely by the AI, so the first thing a
visitor sees is football, not a settings screen. Choosing a difficulty drops
straight into the pre-match panel and then kickoff.

- **Two halves, ends swapped.** The clock on the scorebug runs for each
  half; at the interval the teams turn around and the second half starts
  with the visitors' kickoff.
- **Restarts.** Out of play over the touchline is a throw-in, behind the
  goal line it is a corner or a goal kick depending on the last touch, and
  every goal is followed by a kickoff for the side that conceded.
- **Goals and deflections.** Shots can be parried by the keeper, blocked by
  a defender stepping across the line of the shot, or turned in by a
  deflection — the goal flash credits whoever the ball last came off when
  it crosses the line.
- **Full-time panel.** The results screen reports the score, the scorers,
  shots and shots on target, completed passes and the Star Man of the
  match, and offers an immediate rematch on the same difficulty.

## Running it locally

The game is plain static files — no build step and no network calls. Serve
the `game/` folder with any static file server and open `index.html` in a
desktop browser:

```sh
node serve.ts        # or: python3 -m http.server --directory game
```

`main.ts` is the hand-in program for the competition: it copies `game/` and
`screenshots/` to the output directory and writes the entry dossier.

## Layout

- `game/index.html` — the page that boots the broadcast
- `game/src/` — the game itself: `match.js` runs the fixture, `ai.js` thinks
  for both teams, `render.js` and `camera.js` draw the gantry view,
  `sprites.js` and `stadium.js` build the players and the ground,
  `audio.js` synthesises the sound, `input.js` merges keyboard, gamepad and
  touch, and `screens.js` draws the menus and panels
- `screenshots/` — stills taken from the game's own simulation runs
- `vendor/makefun-game.ts` — the kit's dossier library, vendored unchanged

## Licence

MIT — see `LICENSE`.
