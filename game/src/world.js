// The game's rules and state, with no drawing and no browser in it: the ends, the hammer,
// the stones, the hog line, the scoring, and the slide itself. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. The AI and the aim preview run the same slide on a copy
// through simulateThrow().
import { ENDS, PHYSICS, SHEET, STEP, STONES_PER_END } from './config.js';
import { collide, distanceToButton, inHouse, isOutOfSheet, stepStone } from './physics.js';

export const EVENT_HIT = 1;
export const EVENT_STOPPED = 2;
export const EVENT_SCORED = 4;
export const EVENT_OVER = 8;
export const EVENT_HOGGED = 16;

export const PHASE_AIM = 'aim';
export const PHASE_SLIDING = 'sliding';
export const PHASE_OVER = 'over';

function otherTeam(team) {
  return team === 'red' ? 'blue' : 'red';
}

function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

/** One physics pass over a stone list; returns true while any stone is still moving. */
function stepStones(stones, dt, sweeping, thrownId) {
  let moving = false;
  for (const stone of stones) {
    if (!stone.alive || (!stone.moving && stone.vx === 0 && stone.vy === 0)) continue;
    const isThrown = stone.id === thrownId;
    const still = stepStone(stone, dt, sweeping && isThrown, isThrown ? stone.turn : 0);
    stone.moving = still;
    if (still) moving = true;
    if (stone.alive && isOutOfSheet(stone)) {
      stone.alive = false;
      stone.moving = false;
      stone.vx = 0;
      stone.vy = 0;
    }
  }
  let hit = false;
  for (let i = 0; i < stones.length; i += 1) {
    if (!stones[i].alive) continue;
    for (let j = i + 1; j < stones.length; j += 1) {
      if (!stones[j].alive) continue;
      if (collide(stones[i], stones[j])) {
        hit = true;
        if (stones[i].vx !== 0 || stones[i].vy !== 0) stones[i].moving = true;
        if (stones[j].vx !== 0 || stones[j].vy !== 0) stones[j].moving = true;
      }
    }
  }
  // A stone a collision just set moving counts as moving this step, or the throw would
  // be called done while stones are still rolling away from the hit.
  if (!moving) {
    moving = stones.some(
      (s) => s.alive && (s.moving || Math.hypot(s.vx, s.vy) >= PHYSICS.stopSpeed),
    );
  }
  return { moving, hit };
}

export function createWorld(random) {
  const state = {
    end: 1,
    scores: { red: 0, blue: 0 },
    hammer: 'red',
    thrower: 'blue',
    phase: PHASE_AIM,
    stones: [],
    stonesLeft: { red: STONES_PER_END, blue: STONES_PER_END },
    thrown: 0,
    message: '',
    trail: [],
    endSummary: null,
    winner: null,
    /** True after an end is scored, until the next end's first stone clears the sheet. */
    endSettled: false,
  };
  let nextId = 1;
  let thrownStone = null;
  let thrownMaxX = 0;
  let swept = false;

  function reset() {
    state.end = 1;
    state.scores = { red: 0, blue: 0 };
    state.hammer = 'red';
    state.phase = PHASE_AIM;
    state.trail = [];
    state.endSummary = null;
    state.winner = null;
    state.endSettled = false;
    nextId = 1;
    thrownStone = null;
    resetEnd();
  }

  function resetEnd() {
    state.stones = [];
    state.stonesLeft = { red: STONES_PER_END, blue: STONES_PER_END };
    state.thrown = 0;
    state.thrower = otherTeam(state.hammer);
    state.phase = PHASE_AIM;
    state.trail = [];
    state.endSummary = null;
    state.endSettled = false;
    state.message =
      state.end === 1
        ? 'End 1 — aim with the mouse, hold to charge, release to throw.'
        : `End ${state.end} — ${state.thrower === 'red' ? 'Embers' : 'Frost'} to throw first.`;
  }

  /** Put a stone on the hack and send it down the sheet. */
  function beginThrow(angle, speed, turn) {
    // A new end starts with the first stone: only now does the scored end's sheet clear,
    // so the end's stones stay visible while the summary shows.
    if (state.endSettled) {
      state.stones = [];
      state.stonesLeft = { red: STONES_PER_END, blue: STONES_PER_END };
      state.thrown = 0;
      state.trail = [];
      state.endSummary = null;
      state.endSettled = false;
    }
    const team = state.thrower;
    const stone = {
      id: nextId,
      team,
      x: SHEET.hackX,
      y: SHEET.centreY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      turn,
      moving: true,
      alive: true,
    };
    nextId += 1;
    state.stones.push(stone);
    state.stonesLeft[team] -= 1;
    state.thrown += 1;
    thrownStone = stone;
    thrownMaxX = SHEET.hackX;
    swept = false;
    state.trail = [];
    state.phase = PHASE_SLIDING;
    state.message = team === 'red' ? 'Stone away — hold S to sweep!' : 'Frost is throwing…';
    return stone;
  }

  /** Score the end: the team with the closest stone takes one for each of its stones
   *  nearer the button than the other team's closest. Returns the points scored. */
  function scoreEnd() {
    const inHouseStones = state.stones.filter((s) => s.alive && inHouse(s));
    if (inHouseStones.length === 0) return { team: null, points: 0 };
    inHouseStones.sort((a, b) => distanceToButton(a) - distanceToButton(b));
    const best = inHouseStones[0];
    const bestTeam = best.team;
    const bestDist = distanceToButton(best);
    const otherBest = inHouseStones
      .filter((s) => s.team !== bestTeam)
      .reduce((min, s) => Math.min(min, distanceToButton(s)), Infinity);
    let points = 0;
    for (const stone of inHouseStones) {
      if (stone.team === bestTeam && distanceToButton(stone) < otherBest) points += 1;
    }
    return { team: bestTeam, points, bestDist };
  }

  function finishEnd() {
    const result = scoreEnd();
    if (result.team !== null) {
      state.scores[result.team] += result.points;
      state.hammer = otherTeam(result.team);
    }
    state.endSummary = {
      end: state.end,
      team: result.team,
      points: result.points,
      scores: { ...state.scores },
    };
    state.message =
      result.team === null
        ? `End ${state.end} blank — no score.`
        : `End ${state.end}: ${result.team === 'red' ? 'Embers' : 'Frost'} scores ${result.points}.`;
    if (state.end >= ENDS) {
      state.phase = PHASE_OVER;
      const { red, blue } = state.scores;
      state.winner = red === blue ? 'draw' : red > blue ? 'red' : 'blue';
      return EVENT_SCORED | EVENT_OVER;
    }
    // The scored stones stay on the sheet until the next end's first throw clears them.
    state.end += 1;
    state.thrower = otherTeam(state.hammer);
    state.phase = PHASE_AIM;
    state.endSettled = true;
    return EVENT_SCORED;
  }

  function step(dt, sweeping) {
    if (state.phase !== PHASE_SLIDING) return 0;
    if (sweeping) swept = true;
    const { moving, hit } = stepStones(state.stones, dt, sweeping, thrownStone ? thrownStone.id : -1);
    let events = 0;
    if (hit) events |= EVENT_HIT;
    if (thrownStone && thrownStone.alive) {
      thrownMaxX = Math.max(thrownMaxX, thrownStone.x);
      if (sweeping && thrownStone.moving) {
        const last = state.trail[state.trail.length - 1];
        if (!last || Math.hypot(thrownStone.x - last.x, thrownStone.y - last.y) > 14) {
          state.trail.push({ x: thrownStone.x, y: thrownStone.y });
        }
      }
    }
    if (!moving) {
      events |= EVENT_STOPPED;
      if (thrownStone && thrownStone.alive && thrownMaxX < SHEET.hogX) {
        thrownStone.alive = false;
        state.message = 'Hogged! The stone stopped short of the hog line.';
        events |= EVENT_HOGGED;
      } else if (thrownStone && !thrownStone.alive) {
        state.message = 'Stone out of play.';
      }
      thrownStone = null;
      if (state.thrown >= STONES_PER_END * 2) {
        events |= finishEnd();
      } else {
        state.thrower = otherTeam(state.thrower);
        state.phase = PHASE_AIM;
        state.message =
          state.thrower === 'red'
            ? 'Your stone — aim, charge, release.'
            : 'Frost to throw…';
      }
    }
    return events;
  }

  /**
   * Run a throw on a copy of the stones and report where everything ends up. The AI and
   * the aim preview use this; the real game never changes.
   */
  function simulateThrow(angle, speed, turn, team) {
    const stones = cloneStones(state.stones.filter((s) => s.alive));
    const stone = {
      id: -1,
      team,
      x: SHEET.hackX,
      y: SHEET.centreY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      turn,
      moving: true,
      alive: true,
    };
    stones.push(stone);
    let maxX = SHEET.hackX;
    for (let i = 0; i < 60 * 40; i += 1) {
      const { moving } = stepStones(stones, STEP, false, -1);
      if (stone.alive) maxX = Math.max(maxX, stone.x);
      if (!moving) break;
    }
    const hogged = stone.alive && maxX < SHEET.hogX;
    return { stones, thrown: hogged ? null : stone, hogged };
  }

  /** Sampled points along the thrown stone's path, for the aim preview. */
  function previewPath(angle, speed, turn) {
    const stones = cloneStones(state.stones.filter((s) => s.alive));
    const stone = {
      id: -1,
      team: state.thrower,
      x: SHEET.hackX,
      y: SHEET.centreY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      turn,
      moving: true,
      alive: true,
    };
    stones.push(stone);
    const points = [{ x: stone.x, y: stone.y }];
    for (let i = 0; i < 60 * 40; i += 1) {
      const { moving } = stepStones(stones, STEP, false, -1);
      if (i % 4 === 0 && stone.alive) points.push({ x: stone.x, y: stone.y });
      if (!moving || !stone.alive) break;
    }
    return points;
  }

  return { state, reset, resetEnd, beginThrow, step, scoreEnd, simulateThrow, previewPath };
}
