// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The sheet runs left to right: the hack on the left, the house on the right.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match is 6 ends, 8 stones per team per end. */
export const ENDS = 6;
export const STONES_PER_END = 8;

/** The sheet, in logical pixels. */
export const SHEET = {
  left: 40,
  right: 1240,
  top: 90,
  bottom: 630,
  centreY: 360,
  hackX: 110,
  hogX: 800,
  teeX: 1060,
  backX: 1160,
  houseX: 1060,
  houseY: 360,
};

/** The house rings, outside in: 12-foot, 8-foot, 4-foot, button. */
export const HOUSE_RINGS = [100, 66, 34, 12];

export const STONE = {
  radius: 13,
  /** Draw weight from the hack to the button, roughly. */
  drawSpeed: 245,
  guardSpeed: 205,
  /** A take-out arrives with just enough pace to clear the house, not peel it. */
  takeoutSpeed: 300,
  maxSpeed: 540,
};

/** Ice physics, in px/s^2. */
export const PHYSICS = {
  friction: 30,
  sweepFriction: 16,
  /** Lateral acceleration while the stone curls; grows as the stone slows. */
  curl: 8,
  sweepCurl: 3,
  /** Below this speed a stone is at rest. */
  stopSpeed: 5,
  /** How much velocity survives a stone-on-stone hit. */
  restitution: 0.94,
};

export const TEAMS = {
  red: { name: 'Embers', colour: '#d93b3b', dark: '#8f1f1f', handle: '#ffd166' },
  blue: { name: 'Frost', colour: '#2f6fd6', dark: '#173f8a', handle: '#9fd8ff' },
};

export const PALETTE = {
  surround: '#0e1622',
  boards: '#3a2c1e',
  ice: '#d7ecf5',
  iceShadow: '#bcd9e8',
  lineBlue: '#1d4e89',
  lineRed: '#c0392b',
  panel: '#131c29',
  panelEdge: '#2a3a4f',
  text: '#eef1f5',
  muted: '#9aa7b8',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'fairufy-curling.best';
