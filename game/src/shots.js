// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, throwing stones with the same physics and AI the player
// faces, so the frame is what a real game looks like and the same seed always gives the
// same frame.

import { STEP } from './config.js';
import { chooseThrow } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Throw one stone for `team` with the AI's choice, then run the slide to rest. */
function throwAndSettle(world, random, team) {
  const pick = chooseThrow(world, random, team);
  world.beginThrow(pick.angle, pick.speed, pick.turn);
  // Sweep a short stretch mid-slide, so the brush trail shows without the stone
  // running long: a swept draw travels further, and the AI's weights assume no sweep.
  let swept = false;
  for (let i = 0; i < 60 * 60; i += 1) {
    const sweeping = !swept && i > 60 && i < 95;
    if (sweeping) swept = true;
    const events = world.step(STEP, sweeping);
    if (world.state.phase !== 'sliding') break;
    void events;
  }
  return swept;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Start: the sheet at first throw, stones still in the rack, title over it.
    return { screen: SCREEN_TITLE, summary: false };
  }
  if (name === 'play') {
    // Mid-end: six stones thrown, both teams in the house, one sliding with the broom on it.
    for (let i = 0; i < 6; i += 1) throwAndSettle(world, random, world.state.thrower);
    // One more stone, caught mid-slide with sweeping on.
    const pick = chooseThrow(world, random, world.state.thrower);
    world.beginThrow(pick.angle, pick.speed, pick.turn);
    for (let i = 0; i < 150; i += 1) world.step(STEP, i > 40);
    return { screen: SCREEN_PLAY, summary: false };
  }
  // End: a full end played out, the scored stones still on the sheet and the end's
  // summary banner up, the scoreboard telling the story.
  for (let i = 0; i < 16; i += 1) {
    if (world.state.phase === 'over') break;
    throwAndSettle(world, random, world.state.thrower);
    if (world.state.endSummary) break;
  }
  const over = world.state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, summary: !over };
}
