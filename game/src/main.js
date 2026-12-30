// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over. Frost
// (the blue team) is played by the AI; Embers (red) is the player.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, STONE } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SCORED, PHASE_AIM, PHASE_SLIDING } from './world.js';
import { chooseThrow } from './ai.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** Seconds Frost "thinks" before throwing. */
const AI_PAUSE = 0.9;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { showSummary: scene.summary });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let aiTimer = 0;
  let summaryTimer = 0;
  // The click (or Space) that steps off the title, full-time or pause screen also
  // starts a charge; its release must not throw a stone the player never aimed.
  let ignoreRelease = false;
  let cachedPreview = null;
  let cachedKey = '';

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    aiTimer = 0;
    summaryTimer = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Embers to throw first in end 1.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const { red, blue } = world.state.scores;
    const result = red === blue ? `Draw ${red}-${blue}` : red > blue ? `Embers ${red}-${blue}` : `Frost ${blue}-${red}`;
    if (best !== result) {
      best = result;
      saveBest(result);
    }
    announce(`Full time. ${result}.`);
  }

  /** Speed from a 0..1 charge: a soft guard at a tap, a take-out at full hold. */
  function speedFromCharge(charge) {
    return 140 + charge * (STONE.maxSpeed - 140);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      ignoreRelease = true;
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      ignoreRelease = true;
      announce('Playing.');
    }
  }

  function throwPlayerStone() {
    const release = input.takeRelease();
    if (release === null) return;
    if (ignoreRelease) {
      ignoreRelease = false;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (world.state.phase !== PHASE_AIM || world.state.thrower !== 'red') return;
    const aim = input.aim();
    audio.unlock();
    audio.throwStone();
    world.beginThrow(aim.angle, speedFromCharge(release), input.turn());
  }

  function step() {
    const sliding = world.state.phase === PHASE_SLIDING;
    const events = world.step(STEP, sliding ? input.sweeping(true) : false);
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_SCORED) {
      audio.score();
      summaryTimer = 2.5;
      // Let the summary banner be read before Frost throws the next end's first stone.
      aiTimer = -1.6;
    }
    if (events & EVENT_OVER) endGame();
    // Frost's turn: think, then throw.
    if (
      screen === SCREEN_PLAY &&
      world.state.phase === PHASE_AIM &&
      world.state.thrower === 'blue'
    ) {
      aiTimer += STEP;
      if (aiTimer >= AI_PAUSE) {
        aiTimer = 0;
        const pick = chooseThrow(world, random);
        audio.throwStone();
        world.beginThrow(pick.angle, pick.speed, pick.turn);
      }
    } else {
      aiTimer = 0;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    throwPlayerStone();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (summaryTimer > 0) summaryTimer -= 1 / 60;
    // The aim preview, recomputed only when the aim, the charge or the stones move.
    let preview = null;
    let charge = null;
    if (screen === SCREEN_PLAY && world.state.phase === PHASE_AIM && world.state.thrower === 'red') {
      charge = input.chargeLevel();
      const aim = input.aim();
      const speed = speedFromCharge(charge === null ? 0.3 : charge);
      const key = `${aim.angle.toFixed(3)}|${speed.toFixed(0)}|${input.turn()}|${world.state.stones.length}|${world.state.thrown}`;
      if (key !== cachedKey) {
        cachedKey = key;
        cachedPreview = world.previewPath(aim.angle, speed, input.turn());
      }
      preview = cachedPreview;
    } else {
      cachedKey = '';
      cachedPreview = null;
    }
    renderer.draw(world.state, screen, {
      preview,
      aimPoint: input.aim(),
      turn: input.turn(),
      charge,
      showSummary: summaryTimer > 0,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Fairufy Curling Club. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
