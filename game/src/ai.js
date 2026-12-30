// Frost's brain: pick a throw by trying candidates through the same physics the game
// uses and keeping the one that lands best. A draw goes for the button; when Embers sit
// in the house, Frost usually tries to knock the closest one out instead.
import { SHEET, STONE } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

function scoreDraw(result, target) {
  if (result.hogged || result.thrown === null) return -1000;
  const d = Math.hypot(result.thrown.x - target.x, result.thrown.y - target.y);
  let score = -d;
  if (inHouse(result.thrown)) score += 40;
  return score;
}

function scoreTakeout(result, victim) {
  let score = -1000;
  if (result.hogged || result.thrown === null) return score;
  score = 0;
  const after = result.stones.find((s) => s.id === victim.id);
  if (!after || !after.alive) score += 120;
  else {
    const moved = Math.hypot(after.x - victim.x, after.y - victim.y);
    score += Math.min(120, moved);
  }
  if (inHouse(result.thrown)) score += 60;
  score -= distanceToButton(result.thrown) / 4;
  return score;
}

export function chooseThrow(world, random, team = 'blue') {
  const state = world.state;
  const foe = team === 'red' ? 'blue' : 'red';
  const foesInHouse = state.stones.filter((s) => s.alive && s.team === foe && inHouse(s));
  const takeout = foesInHouse.length > 0 && random() < 0.7;
  let target;
  let baseSpeed;
  let turn;
  if (takeout) {
    foesInHouse.sort((a, b) => distanceToButton(a) - distanceToButton(b));
    target = { x: foesInHouse[0].x, y: foesInHouse[0].y, victim: foesInHouse[0] };
    baseSpeed = STONE.takeoutSpeed;
  } else {
    const guard = state.thrown < 4 && random() < 0.3;
    target = guard
      ? { x: SHEET.teeX - 170, y: SHEET.centreY + (random() < 0.5 ? -46 : 46) }
      : { x: SHEET.houseX + (random() - 0.5) * 36, y: SHEET.houseY + (random() - 0.5) * 36 };
    baseSpeed = guard ? STONE.guardSpeed + 15 : STONE.drawSpeed;
  }
  turn = target.y >= SHEET.centreY ? 1 : -1;
  const baseAngle = Math.atan2(target.y - SHEET.centreY, target.x - SHEET.hackX);
  let best = null;
  for (let da = -0.16; da <= 0.1601; da += 0.008) {
    for (let ds = -40; ds <= 40; ds += 8) {
      const speed = baseSpeed + ds;
      if (speed < 120 || speed > STONE.maxSpeed) continue;
      const result = world.simulateThrow(baseAngle + da, speed, turn, team);
      const score = takeout
        ? scoreTakeout(result, target.victim)
        : scoreDraw(result, target);
      if (best === null || score > best.score) {
        best = { angle: baseAngle + da, speed, score };
      }
    }
  }
  if (best === null) {
    return { angle: baseAngle, speed: baseSpeed, turn };
  }
  // Frost is good, not perfect: a little wobble on every throw.
  return {
    angle: best.angle + (random() - 0.5) * 0.02,
    speed: Math.min(STONE.maxSpeed, Math.max(120, best.speed + (random() - 0.5) * 14)),
    turn,
  };
}
