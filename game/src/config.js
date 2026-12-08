// Floodlight Five — every constant the rest of the game shares: the view, the
// pitch, the two clubs, the formation and the difficulty ladder. One place to
// tune the whole game from.

export const VIEW = { width: 1280, height: 720 };

// The pitch is measured in metres-ish units: x runs goal to goal, y is the
// lane across the pitch (the side view squashes it onto a band of grass).
export const PITCH = {
  length: 100,
  width: 60,
  goalTop: 24,      // goal mouth, in lane units
  goalBottom: 36,
  boxDepth: 13,     // penalty box, measured in from each goal line
  boxTop: 13,
  boxBottom: 47,
  centreX: 50,
  centreY: 30,
};

export const TEAMS = [
  {
    name: 'Cinderford Athletic',
    short: 'CIN',
    shirt: '#c8102e',
    trim: '#ffffff',
    shorts: '#f4f4f4',
    socks: '#c8102e',
    keeperShirt: '#ffd23f',
    keeperShorts: '#22242a',
  },
  {
    name: 'Port Azure',
    short: 'AZU',
    shirt: '#2aa7df',
    trim: '#0b2a4a',
    shorts: '#0e2c4c',
    socks: '#2aa7df',
    keeperShirt: '#69d66f',
    keeperShorts: '#22242a',
  },
];

// Home spots for a five: keeper, two backs, one engine, one striker.
// x is measured from the team's own goal line; mirror it for the other end.
export const FORMATION = [
  { role: 'gk', x: 5, y: 30 },
  { role: 'df', x: 23, y: 19 },
  { role: 'df', x: 23, y: 41 },
  { role: 'mf', x: 41, y: 30 },
  { role: 'fw', x: 58, y: 30 },
];

// The ladder, tuned from playtests: Amateur's keeper is beatable and its
// press is lazy, so a first-time player learns by scoring; Legend presses
// in packs and passes almost without error. World Class sits between Pro
// and Legend for players who have outgrown one and fear the other.
export const DIFFICULTIES = [
  { id: 'amateur', label: 'Amateur', aiSpeed: 0.8, aiReact: 0.5, passError: 0.17, keeperReach: 0.78, press: 0.7 },
  { id: 'pro', label: 'Pro', aiSpeed: 0.95, aiReact: 0.32, passError: 0.09, keeperReach: 1.0, press: 1.0 },
  { id: 'worldclass', label: 'World Class', aiSpeed: 1.02, aiReact: 0.24, passError: 0.065, keeperReach: 1.1, press: 1.15 },
  { id: 'legend', label: 'Legend', aiSpeed: 1.09, aiReact: 0.18, passError: 0.045, keeperReach: 1.2, press: 1.3 },
];

export const MATCH = {
  halfSeconds: 75,        // real seconds a half lasts
  displayMinutes: 45,     // what the broadcast clock calls those seconds
  goalCelebration: 2.8,   // seconds the GOAL banner and confetti get
  kickoffPause: 1.1,      // breath before each restart
};

export const SKIN_TONES = ['#f2c79b', '#e0ac7e', '#c6885a', '#9c6644', '#7a4b28', '#5b3a22'];
export const HAIR_COLOURS = ['#1c1713', '#3a2a18', '#6e4a22', '#a97b3f', '#d8c49a', '#8c8c90', '#54260f'];
