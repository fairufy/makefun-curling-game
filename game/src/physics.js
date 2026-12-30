// The ice: how one stone slides, curls and hits others. No drawing and no browser here,
// so the AI and the aim preview can run the same physics on a copied stone list.
import { PHYSICS, SHEET, STONE } from './config.js';

/** Turn: +1 curls the stone to the left of its travel, -1 to the right, 0 straight. */
export function curlDirection(turn) {
  return turn;
}

/**
 * Advance one moving stone by dt. `sweeping` is true while a broom works the ice ahead of
 * it: less friction (it runs further) and less curl (it runs straighter). Returns true
 * while the stone is still moving.
 */
export function stepStone(stone, dt, sweeping, turn) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    return false;
  }
  const friction = sweeping ? PHYSICS.sweepFriction : PHYSICS.friction;
  const curl = sweeping ? PHYSICS.sweepCurl : PHYSICS.curl;
  // Friction pulls straight back along the velocity.
  const decel = (friction * dt) / speed;
  let vx = stone.vx - stone.vx * decel;
  let vy = stone.vy - stone.vy * decel;
  // Curl pushes sideways, harder as the stone slows down.
  const slow = Math.min(1, Math.max(0.15, 1 - speed / 340));
  const side = curl * slow * dt * curlDirection(turn);
  const nx = -vy / speed;
  const ny = vx / speed;
  vx += nx * side;
  vy += ny * side;
  stone.vx = vx;
  stone.vy = vy;
  stone.x += vx * dt;
  stone.y += vy * dt;
  return Math.hypot(vx, vy) >= PHYSICS.stopSpeed;
}

/** Push two overlapping stones apart and trade their velocity along the line between them. */
export function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE.radius * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const avn = a.vx * nx + a.vy * ny;
  const bvn = b.vx * nx + b.vy * ny;
  if (bvn - avn >= 0) return true;
  // Equal masses: the impulse trades the normal velocities. The stone that was
  // moving loses its normal speed to the stone it hits; the hit stone takes it.
  const swap = ((avn - bvn) * (1 + PHYSICS.restitution)) / 2;
  a.vx -= nx * swap;
  a.vy -= ny * swap;
  b.vx += nx * swap;
  b.vy += ny * swap;
  return true;
}

/** True when the stone has left the sheet through a side line or past the back line. */
export function isOutOfSheet(stone) {
  return (
    stone.y < SHEET.top + STONE.radius ||
    stone.y > SHEET.bottom - STONE.radius ||
    stone.x > SHEET.backX + STONE.radius * 2
  );
}

/** True when the stone is inside the house (its centre within the outer ring). */
export function inHouse(stone) {
  const dx = stone.x - SHEET.houseX;
  const dy = stone.y - SHEET.houseY;
  return Math.hypot(dx, dy) <= 100;
}

/** Distance from the stone's centre to the button. */
export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}
