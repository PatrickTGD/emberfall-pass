// Board rendering: terrain, highlights, and hand-drawn unit figures.
// All art is canvas shapes — no images, no fonts beyond the system stack.

import { GRID_W, GRID_H } from './data-missions.js';
import { terrainChar, currentUnit, moveRange, attackTiles, abilityTiles, abilityValidAim } from './battle-engine.js';

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 24, y: 112, tile: 68 };
BOARD.w = GRID_W * BOARD.tile;
BOARD.h = GRID_H * BOARD.tile;

export function tileToPx(x, y) {
  return { px: BOARD.x + x * BOARD.tile, py: BOARD.y + y * BOARD.tile };
}
export function pxToTile(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  return (x >= 0 && y >= 0 && x < GRID_W && y < GRID_H) ? { x, y } : null;
}

// Deterministic per-tile pseudo-random for texture speckles.
function hash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 1274126177) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, state, time) {
  const pal = state.mission.palette;
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const { px, py } = tileToPx(x, y);
    const t = BOARD.tile;
    const ch = terrainChar(state, x, y);
    ctx.fillStyle = (x + y) % 2 === 0 ? pal.groundA : pal.groundB;
    ctx.fillRect(px, py, t, t);
    // speckles
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 6 + hash(x, y, i) * (t - 12), py + 6 + hash(y, x, i + 9) * (t - 12), 3, 3);
    }
    if (ch === '.' && hash(x, y, 3) > 0.55) { // worn path stones
      ctx.fillStyle = pal.path;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(px + t / 2, py + t / 2 + 8, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (ch === 'S') {
      ctx.fillStyle = 'rgba(220,228,255,0.55)';
      ctx.fillRect(px + 3, py + 3, t - 6, t - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 8 + hash(x, y, i + 20) * 50, py + 8 + hash(y, x, i) * 50, 3, 3);
    }
    if (ch === 'W') {
      const g = ctx.createLinearGradient(px, py, px, py + t);
      g.addColorStop(0, '#1d5f7a'); g.addColorStop(1, '#14455e');
      ctx.fillStyle = g;
      ctx.fillRect(px, py, t, t);
      ctx.strokeStyle = 'rgba(160,225,255,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const wy = py + 14 + i * 20 + Math.sin(time * 2 + x + i) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + t / 2, wy - 5, px + t - 8, wy);
        ctx.stroke();
      }
    }
    if (ch === 'B') {
      ctx.fillStyle = '#6b543a';
      ctx.fillRect(px, py + 6, t, t - 12);
      ctx.fillStyle = '#86694a';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 16, py + 9, 12, t - 18);
      ctx.fillStyle = '#4d3b28';
      ctx.fillRect(px, py + 4, t, 5);
      ctx.fillRect(px, py + t - 9, t, 5);
    }
    if (ch === 'F') drawPine(ctx, px + t / 2 - 13, py + t - 10, 0.85);
    if (ch === 'F') drawPine(ctx, px + t / 2 + 14, py + t - 6, 0.65);
    if (ch === 'H') {
      ctx.fillStyle = '#7a7f8f';
      ctx.beginPath();
      ctx.moveTo(px + 8, py + t - 8); ctx.lineTo(px + 26, py + 18); ctx.lineTo(px + 42, py + t - 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9aa0b4';
      ctx.beginPath();
      ctx.moveTo(px + 30, py + t - 8); ctx.lineTo(px + 46, py + 26); ctx.lineTo(px + t - 6, py + t - 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.moveTo(px + 21, py + 27); ctx.lineTo(px + 26, py + 18); ctx.lineTo(px + 31, py + 27);
      ctx.closePath(); ctx.fill();
    }
    if (ch === '#') {
      ctx.fillStyle = '#4a4f63';
      ctx.fillRect(px + 4, py + 10, t - 8, t - 14);
      ctx.fillStyle = '#5d637c';
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 22); ctx.lineTo(px + 22, py + 4); ctx.lineTo(px + 40, py + 20);
      ctx.lineTo(px + 54, py + 6); ctx.lineTo(px + t - 4, py + 22); ctx.lineTo(px + t - 4, py + t - 4);
      ctx.lineTo(px + 4, py + t - 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 20, py + 30); ctx.lineTo(px + 28, py + 48); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 44, py + 26); ctx.lineTo(px + 40, py + 46); ctx.stroke();
    }
    if (ch === 'L') drawLanternShrine(ctx, px + t / 2, py + t / 2, time);
    ctx.strokeStyle = 'rgba(6,10,20,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
  }
  // board frame
  ctx.strokeStyle = '#0a0f1e';
  ctx.lineWidth = 4;
  ctx.strokeRect(BOARD.x - 2, BOARD.y - 2, BOARD.w + 4, BOARD.h + 4);
  ctx.strokeStyle = state.mission.palette.accent;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(BOARD.x - 5, BOARD.y - 5, BOARD.w + 10, BOARD.h + 10);
}

function drawPine(ctx, cx, baseY, s) {
  ctx.fillStyle = '#4d3b28';
  ctx.fillRect(cx - 2.5 * s, baseY - 8 * s, 5 * s, 8 * s);
  const greens = ['#1e4d33', '#276544', '#2f7a50'];
  for (let i = 0; i < 3; i++) {
    const w = (30 - i * 7) * s, y = baseY - 8 * s - i * 13 * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y);
    ctx.lineTo(cx, y - 20 * s);
    ctx.lineTo(cx + w / 2, y);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,220,150,0.9)';
  ctx.beginPath(); ctx.arc(cx, baseY - 46 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();
}

export function drawLanternShrine(ctx, cx, cy, time) {
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 42);
  glow.addColorStop(0, 'rgba(255,190,90,0.5)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 42, cy - 42, 84, 84);
  ctx.fillStyle = '#3a3f52';
  ctx.fillRect(cx - 3, cy - 4, 6, 26);
  ctx.fillRect(cx - 12, cy + 20, 24, 5);
  const flicker = 0.85 + Math.sin(time * 7 + cx) * 0.15;
  ctx.fillStyle = '#2b2f42';
  roundRect(ctx, cx - 10, cy - 24, 20, 22, 3); ctx.fill();
  ctx.fillStyle = `rgba(255,${Math.round(190 * flicker)},80,1)`;
  roundRect(ctx, cx - 6, cy - 20, 12, 14, 2); ctx.fill();
  ctx.fillStyle = '#171b2c';
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 24); ctx.lineTo(cx, cy - 33); ctx.lineTo(cx + 13, cy - 24);
  ctx.closePath(); ctx.fill();
}

function drawHighlights(ctx, state, time) {
  const unit = currentUnit(state);
  if (!unit || state.phase !== 'battle') return;
  const t = BOARD.tile;
  if (unit.side === 'hero' && !unit.acted) {
    if (state.abilityMode && unit.ability) {
      const aim = state.hover || state.cursor;
      if (abilityValidAim(state, unit, aim.x, aim.y)) {
        for (const tile of abilityTiles(state, unit, aim.x, aim.y)) {
          const { px, py } = tileToPx(tile.x, tile.y);
          ctx.fillStyle = 'rgba(255,140,40,0.45)';
          ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
          ctx.strokeStyle = '#ffb347';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 3, py + 3, t - 6, t - 6);
        }
      }
      // aimable ring
      if (unit.ability.mode === 'tile') {
        for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
          const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
          if (d >= 1 && d <= unit.ability.range) {
            const { px, py } = tileToPx(x, y);
            ctx.strokeStyle = 'rgba(255,179,71,0.5)';
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(px + 6, py + 6, t - 12, t - 12);
            ctx.setLineDash([]);
          }
        }
      }
    } else {
      if (!unit.moved) {
        const range = moveRange(state, unit);
        for (const tile of range.values()) {
          if (tile.x === unit.x && tile.y === unit.y) continue;
          const { px, py } = tileToPx(tile.x, tile.y);
          ctx.fillStyle = 'rgba(70,160,255,0.34)';
          ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
          ctx.fillStyle = 'rgba(180,220,255,0.9)';
          ctx.beginPath();
          ctx.arc(px + t / 2, py + t / 2, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // attack ring from current position
      for (const tile of attackTiles(state, unit)) {
        const { px, py } = tileToPx(tile.x, tile.y);
        ctx.strokeStyle = 'rgba(255,80,80,0.85)';
        ctx.lineWidth = 2.5;
        const c = 11, o = 4;
        ctx.beginPath();
        ctx.moveTo(px + o, py + o + c); ctx.lineTo(px + o, py + o); ctx.lineTo(px + o + c, py + o);
        ctx.moveTo(px + t - o - c, py + o); ctx.lineTo(px + t - o, py + o); ctx.lineTo(px + t - o, py + o + c);
        ctx.moveTo(px + t - o, py + t - o - c); ctx.lineTo(px + t - o, py + t - o); ctx.lineTo(px + t - o - c, py + t - o);
        ctx.moveTo(px + o + c, py + t - o); ctx.lineTo(px + o, py + t - o); ctx.lineTo(px + o, py + t - o - c);
        ctx.stroke();
      }
    }
  }
  // current unit marker: pulsing ring + bouncing arrow
  const { px, py } = tileToPx(unit.x, unit.y);
  const pulse = 0.6 + Math.sin(time * 5) * 0.4;
  ctx.strokeStyle = unit.side === 'hero' ? `rgba(255,217,77,${pulse})` : `rgba(255,90,90,${pulse})`;
  ctx.lineWidth = 3.5;
  roundRect(ctx, px + 2, py + 2, t - 4, t - 4, 8);
  ctx.stroke();
  const bob = Math.sin(time * 5) * 3;
  ctx.fillStyle = unit.side === 'hero' ? '#ffd94d' : '#ff5d5d';
  ctx.beginPath();
  ctx.moveTo(px + t / 2 - 8, py - 12 + bob);
  ctx.lineTo(px + t / 2 + 8, py - 12 + bob);
  ctx.lineTo(px + t / 2, py - 2 + bob);
  ctx.closePath(); ctx.fill();
  // cursor
  const cur = tileToPx(state.cursor.x, state.cursor.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  roundRect(ctx, cur.px + 5, cur.py + 5, t - 10, t - 10, 6);
  ctx.stroke();
  ctx.setLineDash([]);
}

// One hand-drawn figure per class. cx,cy = feet centre; s = scale (~1 on board).
export function drawFigure(ctx, unit, cx, cy, s, time) {
  const bob = Math.sin(time * 3 + unit.id * 1.7) * 1.6 * s;
  const flash = unit.flash > 0;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(s, s);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (unit.classId === 'bell') {
    ctx.fillStyle = '#4d3b28';
    ctx.fillRect(-18, -52, 5, 54); ctx.fillRect(13, -52, 5, 54); ctx.fillRect(-22, -58, 44, 7);
    const g = ctx.createLinearGradient(-14, 0, 14, 0);
    g.addColorStop(0, '#c9973f'); g.addColorStop(0.5, '#ffe9a8'); g.addColorStop(1, '#b8862f');
    ctx.fillStyle = flash ? '#ffffff' : g;
    ctx.beginPath();
    ctx.moveTo(-6, -50); ctx.quadraticCurveTo(-16, -34, -17, -16);
    ctx.lineTo(17, -16); ctx.quadraticCurveTo(16, -34, 6, -50);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6d1f';
    ctx.fillRect(-18, -18, 36, 5);
    ctx.beginPath(); ctx.arc(0, -10, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  const big = unit.classId === 'brute' ? 1.22 : unit.classId === 'king' ? 1.3 : 1;
  ctx.scale(big, big);
  if (unit.classId === 'wraith') ctx.globalAlpha = 0.82;
  // cloak / body
  ctx.fillStyle = flash ? '#ffffff' : unit.cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.quadraticCurveTo(-15, -26, -8, -36);
  ctx.lineTo(8, -36);
  ctx.quadraticCurveTo(15, -26, 13, 0);
  ctx.quadraticCurveTo(6, -4, 0, 0);
  ctx.quadraticCurveTo(-6, -4, -13, 0);
  ctx.closePath(); ctx.fill();
  // chest plate / sash
  ctx.fillStyle = flash ? '#ffffff' : unit.color;
  roundRect(ctx, -8, -34, 16, 15, 4); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-8, -23, 16, 3);
  // head
  const skin = unit.side === 'hero' ? '#f2c79b' : '#cfc4e8';
  ctx.fillStyle = flash ? '#ffffff' : skin;
  ctx.beginPath(); ctx.arc(0, -43, 9, 0, Math.PI * 2); ctx.fill();
  // eyes
  if (unit.side === 'enemy') {
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(-3.4, -43, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.4, -43, 1.7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#26304a';
    ctx.beginPath(); ctx.arc(-3.2, -43, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.2, -43, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  drawHeadgearAndWeapon(ctx, unit, flash, time);
  ctx.restore();
}

function drawHeadgearAndWeapon(ctx, unit, flash, time) {
  const ink = flash ? '#ffffff' : '#26304a';
  switch (unit.classId) {
    case 'knight': // helm plume, shield, sword, lantern
      ctx.fillStyle = flash ? '#fff' : '#c8cfdd';
      ctx.beginPath(); ctx.arc(0, -45, 9.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-9.5, -46, 19, 3);
      ctx.fillStyle = flash ? '#fff' : '#ff7a59';
      ctx.beginPath(); ctx.ellipse(0, -56, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#8a5a2b';
      roundRect(ctx, -21, -34, 13, 20, 4); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#ffd94d';
      ctx.beginPath(); ctx.arc(-14.5, -24, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#dfe6f2'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(12, -26); ctx.lineTo(24, -44); ctx.stroke();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(9, -21); ctx.lineTo(14, -29); ctx.stroke();
      break;
    case 'archer': // hood + bow
      ctx.fillStyle = flash ? '#fff' : '#2e6b34';
      ctx.beginPath(); ctx.arc(0, -44, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(0, -60); ctx.lineTo(10, -44); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#8a5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(15, -28, 15, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(15 + 15 * Math.cos(-Math.PI / 2.4), -28 + 15 * Math.sin(-Math.PI / 2.4));
      ctx.lineTo(15 + 15 * Math.cos(Math.PI / 2.4), -28 + 15 * Math.sin(Math.PI / 2.4));
      ctx.stroke();
      ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(6, -28); ctx.lineTo(28, -28); ctx.stroke();
      break;
    case 'mage': // tall hat + ember staff
      ctx.fillStyle = flash ? '#fff' : '#4a2d6b';
      ctx.beginPath(); ctx.ellipse(0, -50, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, -50); ctx.lineTo(3, -74); ctx.lineTo(9, -50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#ffb347';
      ctx.beginPath(); ctx.arc(3, -74, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#6b4a2b'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(17, -52); ctx.stroke();
      const fl = 0.8 + Math.sin(time * 9) * 0.25;
      ctx.fillStyle = flash ? '#fff' : `rgba(255,140,50,${fl})`;
      ctx.beginPath(); ctx.arc(17, -57, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(17, -57, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'cleric': // dawn circlet + mace + lantern
      ctx.strokeStyle = flash ? '#fff' : '#ffd94d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -47, 9, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#ffd94d';
      ctx.beginPath(); ctx.arc(0, -56, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#8a5a2b'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(12, -18); ctx.lineTo(20, -38); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#ffe9a8';
      ctx.beginPath(); ctx.arc(21, -42, 6, 0, Math.PI * 2); ctx.fill();
      drawLanternShrine(ctx, -17, -16, time);
      break;
    case 'lancer': // crest helm + long lance
      ctx.fillStyle = flash ? '#fff' : '#5ec8d8';
      ctx.beginPath(); ctx.arc(0, -45, 9.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#ff5d8f';
      ctx.beginPath(); ctx.ellipse(-2, -57, 9, 3.6, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#a86b3a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(26, -58); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#dfe6f2';
      ctx.beginPath(); ctx.moveTo(26, -58); ctx.lineTo(31, -68); ctx.lineTo(22, -60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#ff5d8f';
      ctx.beginPath(); ctx.moveTo(23, -52); ctx.lineTo(33, -48); ctx.lineTo(22, -44); ctx.closePath(); ctx.fill();
      break;
    case 'husk': // cracked helm + rusty blade
      ctx.fillStyle = flash ? '#fff' : '#55506e';
      ctx.beginPath(); ctx.arc(0, -45, 9.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-3, -54); ctx.lineTo(1, -47); ctx.lineTo(-2, -44); ctx.stroke();
      ctx.strokeStyle = flash ? '#fff' : '#9aa0b4'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(-23, -40); ctx.stroke();
      break;
    case 'spitter': // bulging cheeks + sac
      ctx.fillStyle = flash ? '#fff' : '#8fd45e';
      ctx.beginPath(); ctx.arc(-8, -40, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8, -40, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -55, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#d8ffb0';
      ctx.beginPath(); ctx.arc(-1.5, -57, 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#5e8a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(11, -22); ctx.quadraticCurveTo(20, -30, 18, -40); ctx.stroke();
      break;
    case 'brute': // horns + club
      ctx.fillStyle = flash ? '#fff' : '#e8dcc8';
      ctx.beginPath(); ctx.moveTo(-8, -50); ctx.quadraticCurveTo(-18, -54, -17, -64); ctx.quadraticCurveTo(-11, -57, -6, -55); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(8, -50); ctx.quadraticCurveTo(18, -54, 17, -64); ctx.quadraticCurveTo(11, -57, 6, -55); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#6b4a2b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(13, -22); ctx.lineTo(25, -48); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#8a5a2b';
      ctx.beginPath(); ctx.arc(26, -50, 7, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wraith': // tattered hood
      ctx.fillStyle = flash ? '#fff' : 'rgba(140,190,230,0.9)';
      ctx.beginPath();
      ctx.moveTo(-11, -38); ctx.quadraticCurveTo(-12, -56, 0, -58);
      ctx.quadraticCurveTo(12, -56, 11, -38); ctx.lineTo(6, -44); ctx.lineTo(0, -38);
      ctx.lineTo(-6, -44); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : 'rgba(190,233,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, -26); ctx.quadraticCurveTo(-20, -32, -22, -42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -26); ctx.quadraticCurveTo(20, -32, 22, -42); ctx.stroke();
      break;
    case 'king': // crown, greatsword, tattered cape
      ctx.fillStyle = flash ? '#fff' : '#3a2d5e';
      ctx.beginPath(); ctx.moveTo(-14, -34); ctx.lineTo(-24, 2); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14, -34); ctx.lineTo(24, 2); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#ffd94d';
      ctx.fillRect(-10, -58, 20, 7);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 8 - 3.4, -58); ctx.lineTo(i * 8, -68 - (i === 0 ? 3 : 0)); ctx.lineTo(i * 8 + 3.4, -58);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = flash ? '#fff' : '#ff4d6d';
      ctx.beginPath(); ctx.arc(0, -54.5, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#e8d8ff'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(14, -20); ctx.lineTo(28, -56); ctx.stroke();
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(9, -26); ctx.lineTo(18, -20); ctx.stroke();
      break;
    default:
      break;
  }
}

function drawUnitOnBoard(ctx, state, unit, time) {
  const t = BOARD.tile;
  const cx = BOARD.x + (unit.drawX + unit.lungeX + 0.5) * t;
  const cy = BOARD.y + (unit.drawY + unit.lungeY + 0.94) * t;
  // side ring
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(255,179,71,0.95)'
    : unit.side === 'ally' ? 'rgba(255,233,168,0.95)' : 'rgba(190,120,255,0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, BOARD.y + (unit.drawY + 0.92) * t, 21, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  drawFigure(ctx, unit, cx, cy, 0.92, time);
  // HP bar + numbers
  const w = 52, x = cx - w / 2, y = BOARD.y + unit.drawY * t + 3;
  ctx.fillStyle = 'rgba(5,8,16,0.82)';
  roundRect(ctx, x - 1.5, y - 1.5, w + 3, 13, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58d977' : frac > 0.25 ? '#ffb347' : '#ff5d5d';
  if (frac > 0) { roundRect(ctx, x, y, w * frac, 10, 3); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, y + 5.5);
  // status pips
  let pipX = cx - 16;
  const pipY = BOARD.y + (unit.drawY + 1) * t - 7;
  if (unit.poison > 0) { drawPip(ctx, pipX, pipY, '#8fd45e', '☠'); pipX += 17; }
  if (unit.shield > 0) { drawPip(ctx, pipX, pipY, '#9ad1ff', '⛨'); pipX += 17; }
  if (unit.side === 'hero' && unit.cooldown === 0 && unit.ability) {
    drawPip(ctx, pipX, pipY, '#ffd94d', '★');
  }
}

function drawPip(ctx, x, y, color, glyph) {
  ctx.fillStyle = 'rgba(5,8,16,0.85)';
  ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(glyph, x, y + 0.5);
}

export function drawBoard(ctx, state, time) {
  drawTerrain(ctx, state, time);
  drawHighlights(ctx, state, time);
  const sorted = state.units.filter(u => u.alive).sort((a, b) => a.drawY - b.drawY);
  for (const u of sorted) drawUnitOnBoard(ctx, state, u, time);
  // particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t * 1.6);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(BOARD.x + p.x * BOARD.tile, BOARD.y + p.y * BOARD.tile, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floating combat text
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t * 0.75);
    ctx.font = '900 21px system-ui, sans-serif';
    const fx = BOARD.x + f.x * BOARD.tile;
    const fy = BOARD.y + f.y * BOARD.tile - f.t * 34;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(5,8,16,0.9)';
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}
