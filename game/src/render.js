// Everything the player sees: the sheet from above with the house, both teams' stones,
// the brush trail, the end, the hammer and the score on screen. The renderer owns the
// canvas and nothing else: it draws the state it is handed, each frame, at any window size.
import { FIELD, FONT, HOUSE_RINGS, PALETTE, SHEET, STONE, TEAMS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const ice = makeIce();

  /** The ice, painted once: pale blue with faint skate marks and speckles. */
  function makeIce() {
    const off = document.createElement('canvas');
    off.width = FIELD.width;
    off.height = FIELD.height;
    const g = off.getContext('2d');
    g.fillStyle = PALETTE.ice;
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    const random = createRandom(7);
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 1;
    for (let i = 0; i < 90; i += 1) {
      const x = SHEET.left + random() * (SHEET.right - SHEET.left);
      const y = SHEET.top + random() * (SHEET.bottom - SHEET.top);
      const len = 20 + random() * 90;
      const a = random() * Math.PI;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    g.fillStyle = 'rgba(120,160,190,0.25)';
    for (let i = 0; i < 2600; i += 1) {
      const x = SHEET.left + random() * (SHEET.right - SHEET.left);
      const y = SHEET.top + random() * (SHEET.bottom - SHEET.top);
      g.fillRect(x, y, 1.6, 1.6);
    }
    return off;
  }

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return { w, h, dpr };
  }

  function drawSheet() {
    ctx.fillStyle = PALETTE.surround;
    ctx.fillRect(-100, -100, FIELD.width + 200, FIELD.height + 200);
    ctx.fillStyle = PALETTE.boards;
    ctx.fillRect(SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28);
    ctx.drawImage(ice, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    ctx.strokeStyle = PALETTE.lineBlue;
    ctx.lineWidth = 2;
    ctx.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    // Centre line down the sheet.
    ctx.beginPath();
    ctx.moveTo(SHEET.left, SHEET.centreY);
    ctx.lineTo(SHEET.right, SHEET.centreY);
    ctx.stroke();
    // Hog line, tee line and back line.
    ctx.strokeStyle = PALETTE.lineRed;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(SHEET.hogX, SHEET.top);
    ctx.lineTo(SHEET.hogX, SHEET.bottom);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.lineBlue;
    ctx.beginPath();
    ctx.moveTo(SHEET.teeX, SHEET.top);
    ctx.lineTo(SHEET.teeX, SHEET.bottom);
    ctx.moveTo(SHEET.backX, SHEET.top);
    ctx.lineTo(SHEET.backX, SHEET.bottom);
    ctx.stroke();
    // The house: red, white, blue, white, outside in.
    const rings = ['#c0392b', '#f4f6f8', '#1d4e89', '#f4f6f8'];
    for (let i = 0; i < HOUSE_RINGS.length; i += 1) {
      ctx.fillStyle = rings[i];
      ctx.beginPath();
      ctx.arc(SHEET.houseX, SHEET.houseY, HOUSE_RINGS[i], 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, 4, 0, Math.PI * 2);
    ctx.fill();
    // The hack: two footholds at the throwing end.
    ctx.fillStyle = '#243447';
    ctx.fillRect(SHEET.hackX - 26, SHEET.centreY - 34, 14, 24);
    ctx.fillRect(SHEET.hackX - 26, SHEET.centreY + 10, 14, 24);
  }

  function drawTrail(trail) {
    if (trail.length < 2) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }

  function drawStone(stone, index) {
    const team = TEAMS[stone.team];
    ctx.fillStyle = 'rgba(20,30,45,0.28)';
    ctx.beginPath();
    ctx.ellipse(stone.x + 3, stone.y + 4, STONE.radius, STONE.radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(
      stone.x - 4, stone.y - 5, 2, stone.x, stone.y, STONE.radius,
    );
    grad.addColorStop(0, '#fdfdfd');
    grad.addColorStop(0.55, team.colour);
    grad.addColorStop(1, team.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE.radius - 2, 0, Math.PI * 2);
    ctx.stroke();
    // The handle, tipped by the turn the stone was thrown with.
    const tilt = stone.turn >= 0 ? 0.45 : -0.45;
    ctx.strokeStyle = team.handle;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(stone.x, stone.y);
    ctx.lineTo(stone.x + Math.sin(tilt) * 8, stone.y - Math.cos(tilt) * 8);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), stone.x, stone.y + 1);
  }

  function drawScoreboard(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(8, 8, FIELD.width - 16, 62);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, FIELD.width - 16, 62);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('FAIRUFY CURLING CLUB', 26, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('Rink 7  •  6 ends, 8 stones a side', 26, 54);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    const endText = state.phase === 'over' ? 'FULL TIME' : `END ${state.end} / 6`;
    ctx.fillText(endText, 640, 28);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const hammer = state.hammer === 'red' ? 'Embers' : 'Frost';
    ctx.fillText(`Hammer: ${hammer}`, 640, 52);
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS.red.colour;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`${state.scores.red}`, 1150, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('—', 1180, 30);
    ctx.fillStyle = TEAMS.blue.colour;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`${state.scores.blue}`, 1214, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Embers — Frost', 1238, 54);
    // Stones left, as dots under the score, left of the team label so the two never overlap.
    for (let i = 0; i < state.stonesLeft.red; i += 1) {
      ctx.fillStyle = TEAMS.red.colour;
      ctx.beginPath();
      ctx.arc(1020 + i * 12, 56, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < state.stonesLeft.blue; i += 1) {
      ctx.fillStyle = TEAMS.blue.colour;
      ctx.beginPath();
      ctx.arc(1020 + i * 12, 66, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // The message line under the panel.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, 640, 84);
  }

  function drawAim(preview, aimPoint, turn) {
    if (preview.length > 1) {
      ctx.fillStyle = 'rgba(20,40,70,0.75)';
      for (let i = 0; i < preview.length; i += 1) {
        const p = preview[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y, i === 0 ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The broom: where the player is aiming.
    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aimPoint.x, aimPoint.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(aimPoint.x - 17, aimPoint.y);
    ctx.lineTo(aimPoint.x + 17, aimPoint.y);
    ctx.moveTo(aimPoint.x, aimPoint.y - 17);
    ctx.lineTo(aimPoint.x, aimPoint.y + 17);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(turn >= 0 ? 'In-turn (A/D to change)' : 'Out-turn (A/D to change)', aimPoint.x + 20, aimPoint.y + 4);
  }

  function drawPower(charge) {
    if (charge === null) return;
    const x = 340;
    const y = 668;
    const w = 600;
    const h = 16;
    ctx.fillStyle = '#0a101a';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#223349';
    ctx.fillRect(x, y, w, h);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#7fd08a');
    grad.addColorStop(0.55, '#f2c94c');
    grad.addColorStop(1, '#d93b3b');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w * charge, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    const label = charge < 0.35 ? 'Guard weight' : charge < 0.6 ? 'Draw weight' : 'Take-out weight';
    ctx.fillText(`Power — ${label}`, 640, y + 34);
  }

  function overlay(title, lines) {
    ctx.fillStyle = 'rgba(8,13,21,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, 640, 250);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    lines.forEach((line, i) => {
      ctx.fillText(line, 640, 300 + i * 30);
    });
  }

  function draw(state, screen, extra) {
    const view = fit();
    void view;
    drawSheet();
    drawTrail(state.trail);
    state.stones.forEach((stone, index) => {
      if (stone.alive) drawStone(stone, index);
    });
    if (screen === SCREEN_PLAY && extra) {
      if (extra.preview) drawAim(extra.preview, extra.aimPoint, extra.turn);
      drawPower(extra.charge);
    }
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) {
      overlay('FAIRUFY CURLING CLUB', [
        'A full match on Rink 7: 6 ends, 8 stones a side, hammer and all.',
        'Aim with the mouse — hold Space or click to charge, release to throw.',
        'A / D picks the turn, S sweeps while the stone slides. P pauses.',
        '',
        'Click or press Space to step onto the ice.',
      ]);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to carry on.', 'R starts a fresh match.']);
    } else if (screen === SCREEN_OVER) {
      const winner =
        state.winner === 'draw'
          ? 'A draw — the rink keeps the honours.'
          : state.winner === 'red'
            ? 'Embers win the match!'
            : 'Frost win the match!';
      overlay('FULL TIME', [
        winner,
        `Embers ${state.scores.red} — ${state.scores.blue} Frost`,
        '',
        'Press R to play again.',
      ]);
    }
    if (state.endSummary && screen === SCREEN_PLAY && extra && extra.showSummary) {
      ctx.fillStyle = 'rgba(8,13,21,0.8)';
      ctx.fillRect(440, 300, 400, 90);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(440, 300, 400, 90);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      const s = state.endSummary;
      ctx.fillText(
        s.team === null ? `End ${s.end} blank` : `End ${s.end}: ${s.team === 'red' ? 'Embers' : 'Frost'} +${s.points}`,
        640,
        332,
      );
      ctx.font = `15px ${FONT}`;
      ctx.fillText(`Embers ${s.scores.red} — ${s.scores.blue} Frost`, 640, 362);
    }
  }

  return { draw };
}
