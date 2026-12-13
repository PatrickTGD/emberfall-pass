// HUD rendering: top bar, turn-order strip, unit card, damage preview,
// battle log, and the title / help / win / lose overlays.

import { VIEW, BOARD, roundRect, drawFigure, drawLanternShrine } from './render-scene.js';
import {
  currentUnit, unitAt, terrainAt, previewAttack, canAttack,
  enemiesAlive, heroesAlive, abilityValidAim,
} from './battle-engine.js';
import { isMuted } from './sound-bleeps.js';

export const PANEL = { x: 792, w: 464 };
export let buttons = [];

const INK = '#f4f1e6';
const DIM = '#b9c2d9';
const CARD = 'rgba(18,24,44,0.94)';
const EDGE = 'rgba(255,179,71,0.55)';

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function card(ctx, x, y, w, h, edge = EDGE) {
  ctx.fillStyle = CARD;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function button(ctx, id, label, x, y, w, h, opts = {}) {
  const enabled = opts.enabled !== false;
  ctx.fillStyle = !enabled ? 'rgba(60,68,92,0.7)' : opts.hot ? '#b3541e' : 'rgba(44,58,96,0.95)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = enabled ? (opts.hot ? '#ffd94d' : 'rgba(160,190,255,0.7)') : 'rgba(120,130,160,0.4)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 16,
    enabled ? '#ffffff' : '#8b94ad', 'center', '800');
  if (enabled) buttons.push({ id, x, y, w, h });
}

export function drawBackground(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, state.mission.palette.sky);
  g.addColorStop(0.55, '#101830');
  g.addColorStop(1, '#0a0f22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // stars + moon + far peaks
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % VIEW.w, sy = (i * 97) % 300;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 16;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f6ecd2';
  ctx.beginPath(); ctx.arc(1218, 52, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = state.mission.palette.sky;
  ctx.beginPath(); ctx.arc(1206, 44, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(10,16,34,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  const peaks = [660, 600, 675, 615, 690, 625, 700, 640, 685, 655, 700, 665];
  peaks.forEach((py, i) => ctx.lineTo((VIEW.w / (peaks.length - 1)) * i, py));
  ctx.lineTo(VIEW.w, 720);
  ctx.closePath(); ctx.fill();
}

function drawTopBar(ctx, state) {
  card(ctx, 16, 12, VIEW.w - 32, 52);
  drawLanternShrine(ctx, 48, 40, 1);
  text(ctx, 'EMBERFALL PASS', 76, 30, 24, '#ffd94d', 'left', '900');
  text(ctx, state.mission.title, 76, 52, 14, DIM);
  text(ctx, '⚔ ' + state.mission.objective, 470, 38, 18, INK, 'left', '800');
  const foes = enemiesAlive(state).length;
  text(ctx, `Round ${state.round}`, 1032, 30, 18, INK, 'right', '800');
  text(ctx, `${foes} foe${foes === 1 ? '' : 's'} left · ${heroesAlive(state).length} heroes standing`,
    1032, 52, 14, DIM, 'right');
  button(ctx, 'help', '? Help', 1046, 20, 76, 36, { size: 15 });
  button(ctx, 'mute', isMuted() ? '♪ Off' : '♪ On', 1130, 20, 64, 36, { size: 15 });
  button(ctx, 'restart', '↻', 1202, 20, 46, 36, { size: 19 });
}

function drawTurnOrder(ctx, state, time) {
  text(ctx, 'TURN ORDER', BOARD.x, 84, 13, '#ffd94d', 'left', '900');
  const queue = state.queue;
  const chipW = Math.min(58, (BOARD.w - 96) / Math.max(1, queue.length));
  queue.forEach((u, i) => {
    const x = BOARD.x + 96 + i * chipW;
    const isCurrent = i === state.turnPos;
    const done = i < state.turnPos || !u.alive;
    ctx.globalAlpha = done ? 0.38 : 1;
    ctx.fillStyle = isCurrent ? 'rgba(255,179,71,0.28)' : 'rgba(18,24,44,0.9)';
    roundRect(ctx, x, 70, chipW - 5, 36, 8); ctx.fill();
    ctx.strokeStyle = isCurrent ? '#ffd94d' : u.side === 'hero' ? 'rgba(255,179,71,0.6)' : 'rgba(190,120,255,0.65)';
    ctx.lineWidth = isCurrent ? 2.6 : 1.4;
    roundRect(ctx, x, 70, chipW - 5, 36, 8); ctx.stroke();
    if (u.alive) drawFigure(ctx, u, x + (chipW - 5) / 2, 104, 0.42, time);
    // mini hp
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x + 5, 99, chipW - 15, 4);
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#58d977' : '#ff5d5d';
    ctx.fillRect(x + 5, 99, (chipW - 15) * Math.max(0, u.hp / u.maxHp), 4);
    if (isCurrent) text(ctx, '▼', x + (chipW - 5) / 2, 64, 13, '#ffd94d', 'center', '900');
    ctx.globalAlpha = 1;
  });
}

function statBox(ctx, label, value, x, y, w) {
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, x, y, w, 44, 8); ctx.fill();
  text(ctx, label, x + w / 2, y + 13, 11, DIM, 'center', '800');
  text(ctx, String(value), x + w / 2, y + 31, 19, INK, 'center', '900');
}

function drawUnitCard(ctx, state, time) {
  const u = currentUnit(state);
  const x = PANEL.x, y = 76, w = PANEL.w;
  card(ctx, x, y, w, 196);
  if (!u) return;
  const heroTurn = u.side === 'hero';
  text(ctx, heroTurn ? 'YOUR TURN' : 'ENEMY TURN', x + 18, y + 22, 13,
    heroTurn ? '#ffd94d' : '#ff8ab0', 'left', '900');
  // portrait medallion
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.arc(x + 62, y + 92, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.color; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(x + 62, y + 92, 46, 0, Math.PI * 2); ctx.stroke();
  drawFigure(ctx, u, x + 62, y + 128, 1.12, time);
  text(ctx, u.name, x + 124, y + 52, 25, INK, 'left', '900');
  text(ctx, u.role + (u.side === 'enemy' ? '  ·  Hollow Horde' : '  ·  Emberfall'),
    x + 124, y + 76, 15, u.color, 'left', '700');
  // hp bar
  const bw = w - 142;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x + 124, y + 90, bw, 18, 6); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58d977' : frac > 0.25 ? '#ffb347' : '#ff5d5d';
  if (frac > 0) { roundRect(ctx, x + 124, y + 90, bw * frac, 18, 6); ctx.fill(); }
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, x + 124 + bw / 2, y + 100, 14, '#ffffff', 'center', '900');
  const stats = [
    ['ATK', u.atk], ['DEF', u.def + (u.shield > 0 ? '+3' : '')],
    ['MOV', u.move], ['RNG', u.range[0] === u.range[1] ? u.range[0] : u.range[0] + '–' + u.range[1]],
    ['SPD', u.speed],
  ];
  stats.forEach(([label, value], i) => {
    statBox(ctx, label, value, x + 18 + i * ((w - 36) / 5), y + 140, (w - 36) / 5 - 7);
  });
}

function drawActionCard(ctx, state) {
  const u = currentUnit(state);
  const x = PANEL.x, y = 284, w = PANEL.w;
  card(ctx, x, y, w, 128);
  if (!u) return;
  if (u.side !== 'hero') {
    text(ctx, `${u.name} is moving…`, x + 18, y + 30, 19, '#ff8ab0', 'left', '800');
    wrapText(ctx, u.trait, x + 18, y + 60, w - 36, 16, DIM);
    text(ctx, 'Watch the red corner marks: that is its attack range.', x + 18, y + 104, 14, DIM);
    return;
  }
  if (u.ability) {
    const ready = u.cooldown === 0;
    text(ctx, '★ ' + u.ability.name, x + 18, y + 24, 19, ready ? '#ffd94d' : DIM, 'left', '900');
    text(ctx, ready ? 'READY' : `cooldown ${u.cooldown}`, x + w - 18, y + 24, 14,
      ready ? '#7dff9a' : '#ffb347', 'right', '900');
    wrapText(ctx, u.ability.desc, x + 18, y + 50, w - 36, 15, INK);
  }
  const by = y + 82;
  button(ctx, 'ability', state.abilityMode ? '✦ Aiming… (Esc)' : '★ Ability  [A]',
    x + 18, by, 196, 38, { hot: state.abilityMode, enabled: u.ability && u.cooldown === 0, size: 16 });
  button(ctx, 'undo', '↩ Undo move', x + 224, by, 128, 38,
    { enabled: !!state.undo && !state.abilityMode, size: 15 });
  button(ctx, 'wait', 'Wait ⏎', x + 362, by, 84, 38, { size: 16 });
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, ly, size, color);
      line = word; ly += size + 5;
    } else line = test;
  }
  if (line) text(ctx, line, x, ly, size, color);
  return ly;
}

function drawPreviewCard(ctx, state) {
  const x = PANEL.x, y = 424, w = PANEL.w;
  card(ctx, x, y, w, 138, 'rgba(255,90,90,0.55)');
  const u = currentUnit(state);
  const aim = state.hover || state.cursor;
  const target = aim ? unitAt(state, aim.x, aim.y) : null;
  text(ctx, 'DAMAGE PREVIEW', x + 18, y + 20, 13, '#ff8a5d', 'left', '900');
  if (u && u.side === 'hero' && state.abilityMode && u.ability) {
    const ok = abilityValidAim(state, u, aim.x, aim.y);
    text(ctx, ok ? `${u.ability.name} — click to unleash!` : 'Aim the orange tiles…',
      x + 18, y + 48, 18, ok ? '#ffd94d' : DIM, 'left', '800');
    wrapText(ctx, u.ability.desc, x + 18, y + 76, w - 36, 15, INK);
    return;
  }
  if (u && target && target !== u && target.side === 'enemy' && u.side === 'hero') {
    const inRange = canAttack(state, u, target);
    const p = previewAttack(state, u, target);
    text(ctx, `${u.name}  →  ${target.name}`, x + 18, y + 46, 18, INK, 'left', '900');
    if (!inRange) {
      text(ctx, 'Out of range — move closer (blue tiles), then strike.', x + 18, y + 76, 15, '#ffb347');
      text(ctx, `Target HP ${target.hp}/${target.maxHp} · DEF ${target.def}`, x + 18, y + 102, 15, DIM);
      return;
    }
    const rows = [
      ['Damage', `${p.dmg}${p.lethal ? '  ☠ LETHAL!' : ''}`, p.lethal ? '#ff5d5d' : '#ffd94d'],
      ['Hit chance', `${p.hit}%  (crit ${p.crit}% ×1.5)`, INK],
      ['Counter', p.counter ? `${p.counter.dmg} dmg at ${p.counter.hit}%` : 'none — safe!', p.counter ? '#ffb3b3' : '#7dff9a'],
    ];
    rows.forEach(([label, value, color], i) => {
      text(ctx, label, x + 18, y + 74 + i * 24, 15, DIM);
      text(ctx, value, x + 150, y + 74 + i * 24, 16, color, 'left', '800');
    });
    const notes = [];
    if (p.cover) notes.push(`cover +${p.cover} DEF`);
    if (p.hillBonus) notes.push('high ground +2 ATK');
    if (p.shield) notes.push('aegis +3 DEF');
    if (p.splash) notes.push('splash 3 to neighbours');
    if (notes.length) text(ctx, notes.join(' · '), x + w - 18, y + 46, 13, DIM, 'right');
    return;
  }
  if (u && target && target.side !== 'enemy' && u.classId === 'cleric' && target !== u) {
    text(ctx, `Heal ${target.name} for 10 HP`, x + 18, y + 48, 18, '#7dff9a', 'left', '900');
    text(ctx, `HP ${target.hp}/${target.maxHp} — click the ally to mend them.`, x + 18, y + 78, 15, DIM);
    return;
  }
  // otherwise: inspect cursor tile
  const t = terrainAt(state, state.cursor.x, state.cursor.y);
  const occ = unitAt(state, state.cursor.x, state.cursor.y);
  text(ctx, occ ? `${occ.name} — ${occ.role}` : t.name, x + 18, y + 46, 18, INK, 'left', '900');
  wrapText(ctx, occ ? `${occ.trait}  HP ${occ.hp}/${occ.maxHp}, ATK ${occ.atk}, DEF ${occ.def}.`
    : t.note, x + 18, y + 74, w - 36, 15, DIM);
  text(ctx, 'Blue = move · red corners = attack range · hover a foe to preview.',
    x + 18, y + 118, 13.5, DIM);
}

function drawLog(ctx, state) {
  const x = PANEL.x, y = 574, w = PANEL.w;
  card(ctx, x, y, w, 102, 'rgba(140,160,220,0.4)');
  text(ctx, 'BATTLE LOG', x + 18, y + 18, 12, DIM, 'left', '900');
  const lines = state.log.slice(-4);
  lines.forEach((entry, i) => {
    const color = entry.kind === 'good' ? '#a8e6b0' : entry.kind === 'bad' ? '#ffb3b3'
      : entry.kind === 'round' ? '#ffd94d' : DIM;
    let str = entry.text;
    ctx.font = '600 13.5px system-ui, sans-serif';
    while (ctx.measureText(str).width > w - 36 && str.length > 4) str = str.slice(0, -2);
    if (str !== entry.text) str += '…';
    text(ctx, str, x + 18, y + 40 + i * 17, 13.5, color);
  });
}

function drawHintBar(ctx, state) {
  text(ctx, 'Click blue tile = move · click foe = attack · A = ability · Space = wait · Arrows+Enter = keyboard · Tab = next foe · H = help',
    BOARD.x, 698, 14.5, DIM);
  const u = currentUnit(state);
  if (u && u.side === 'hero' && !u.moved && !state.abilityMode) {
    text(ctx, `${u.name}: move up to ${u.move} tiles, then attack — or attack first.`,
      BOARD.x, 674, 15, '#ffd94d', 'left', '700');
  } else if (u && u.side === 'hero' && u.moved) {
    text(ctx, `${u.name} has moved — now attack, use ★ ability, or Wait.`,
      BOARD.x, 674, 15, '#ffd94d', 'left', '700');
  }
}

export function drawHud(ctx, state, time) {
  buttons = [];
  drawTopBar(ctx, state);
  drawTurnOrder(ctx, state, time);
  drawUnitCard(ctx, state, time);
  drawActionCard(ctx, state);
  drawPreviewCard(ctx, state);
  drawLog(ctx, state);
  drawHintBar(ctx, state);
  if (state.bannerT > 0 && state.banner) {
    ctx.globalAlpha = Math.min(1, state.bannerT * 2);
    const bw = 420;
    ctx.fillStyle = 'rgba(10,14,30,0.88)';
    roundRect(ctx, BOARD.x + BOARD.w / 2 - bw / 2, 300, bw, 54, 14); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2;
    roundRect(ctx, BOARD.x + BOARD.w / 2 - bw / 2, 300, bw, 54, 14); ctx.stroke();
    text(ctx, state.banner, BOARD.x + BOARD.w / 2, 328, 26, '#ffd94d', 'center', '900');
    ctx.globalAlpha = 1;
  }
}

// ---------- overlays ----------
function dim(ctx) {
  ctx.fillStyle = 'rgba(6,9,20,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

export function drawTitle(ctx, state, time, unlocked) {
  buttons = [];
  dim(ctx);
  const x = 290, y = 66, w = 700, h = 588;
  card(ctx, x, y, w, h);
  drawLanternShrine(ctx, x + 86, y + 92, time);
  drawLanternShrine(ctx, x + w - 86, y + 92, time + 1.5);
  text(ctx, 'EMBERFALL PASS', VIEW.w / 2, y + 74, 54, '#ffd94d', 'center', '900');
  text(ctx, 'Five lantern knights. One mountain pass. The Hollow Horde is coming.',
    VIEW.w / 2, y + 116, 18, INK, 'center', '700');
  text(ctx, 'Turn-based tactics: initiative order, terrain cover, abilities, damage previews.',
    VIEW.w / 2, y + 144, 15.5, DIM, 'center');
  // hero lineup
  const heroes = state.units.filter(u => u.side === 'hero');
  heroes.forEach((u, i) => {
    const cx = VIEW.w / 2 - 220 + i * 110;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.arc(cx, y + 216, 44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.color; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, y + 216, 44, 0, Math.PI * 2); ctx.stroke();
    drawFigure(ctx, u, cx, y + 250, 1.05, time);
    text(ctx, u.name.split(' ').pop(), cx, y + 276, 14, INK, 'center', '800');
    text(ctx, u.role.replace('Lantern ', '').replace('Thorn ', '').replace('Ember ', '')
      .replace('Dawn ', '').replace('Pass ', ''), cx, y + 294, 12.5, u.color, 'center', '700');
  });
  const missions = ['1 · Emberfall Pass', '2 · Sunken Bell Ford', '3 · Hollow King'];
  missions.forEach((label, i) => {
    button(ctx, 'mission' + i, label, VIEW.w / 2 - 330 + i * 228, y + 330, 216, 48,
      { hot: i === state.missionIndex, enabled: i <= unlocked, size: 16 });
  });
  button(ctx, 'start', '▶  Begin the defence', VIEW.w / 2 - 170, y + 398, 340, 58,
    { hot: true, size: 22 });
  const how = [
    'Each round, everyone acts in SPEED order — watch the turn strip.',
    'Move on blue tiles, strike foes in the red corners, preview every hit.',
    'Pine cover and high rocks change the maths. Lantern shrines heal.',
    '★ abilities recharge in 3 rounds. Mouse or Arrows + Enter both work.',
  ];
  how.forEach((line, i) => text(ctx, '•  ' + line, VIEW.w / 2, y + 492 + i * 26, 15.5, DIM, 'center'));
}

export function drawHelp(ctx, state) {
  buttons = [];
  dim(ctx);
  const x = 240, y = 60, w = 800, h = 600;
  card(ctx, x, y, w, h);
  text(ctx, 'How to play Emberfall Pass', VIEW.w / 2, y + 44, 32, '#ffd94d', 'center', '900');
  const rows = [
    ['Goal', 'Clear each mission: rout the Horde, save the Dawn Bell, slay the Hollow King.'],
    ['Turn order', 'Units act one by one in SPEED order (strip above the board). Fast Pell and wraiths go first.'],
    ['Move + act', 'On a hero turn: move once (blue tiles) and act once — attack, heal, ★ ability, or Wait.'],
    ['Damage preview', 'Hover any foe: exact damage, hit %, crit, and the counterattack you would eat.'],
    ['Terrain', 'Pine cover +2 DEF & −20% to be hit · High rocks +2 ATK · Shrines heal 4 · Rivers block.'],
    ['Abilities', 'Aegis Wall, Rain of Arrows, Ember Nova, Dawn Blessing, Piercing Charge — 3-round cooldown.'],
    ['Foes', 'Spitters poison, brutes splash and hunt the bell, wraiths drain, the King novas at half HP.'],
    ['Keys', 'Arrows/WASD cursor · Enter confirm · Tab next foe · A ability · U undo · Space wait · M mute.'],
  ];
  rows.forEach(([label, body], i) => {
    text(ctx, label, x + 36, y + 102 + i * 54, 17, '#ffd94d', 'left', '900');
    wrapText(ctx, body, x + 196, y + 102 + i * 54, w - 232, 15.5, INK);
  });
  button(ctx, 'close-help', 'Back to battle  [Esc]', VIEW.w / 2 - 140, y + h - 66, 280, 46,
    { hot: true, size: 18 });
}

export function drawEnd(ctx, state, time) {
  buttons = [];
  dim(ctx);
  const won = state.phase === 'win';
  const x = 340, y = 120, w = 600, h = 470;
  card(ctx, x, y, w, h, won ? '#ffd94d' : 'rgba(255,90,90,0.7)');
  drawLanternShrine(ctx, x + 70, y + 84, time);
  drawLanternShrine(ctx, x + w - 70, y + 84, time + 2);
  text(ctx, won ? '★ VICTORY ★' : 'THE LANTERNS FALL', VIEW.w / 2, y + 66, 46,
    won ? '#ffd94d' : '#ff8ab0', 'center', '900');
  text(ctx, won ? state.mission.objective + ' — done!' : (state.loseReason || ''),
    VIEW.w / 2, y + 108, 18, INK, 'center', '700');
  if (won) {
    for (let i = 0; i < 3; i++) {
      text(ctx, i < (state.stars || 1) ? '★' : '☆', VIEW.w / 2 - 56 + i * 56, y + 152, 46,
        i < (state.stars || 1) ? '#ffd94d' : '#5a6480', 'center', '900');
    }
  }
  const heroes = heroesAlive(state);
  heroes.forEach((u, i) => {
    const cx = VIEW.w / 2 - (heroes.length - 1) * 55 + i * 110;
    drawFigure(ctx, u, cx, y + 258, 1.05, time);
    text(ctx, `${u.hp}/${u.maxHp} HP`, cx, y + 276, 13, DIM, 'center', '700');
  });
  const stats = [
    ['Rounds', state.round], ['Foes felled', state.kills],
    ['Damage dealt', state.damageDealt], ['Healing done', state.healsDone],
  ];
  stats.forEach(([label, value], i) => {
    statBox(ctx, label.toUpperCase(), value, x + 36 + i * ((w - 72) / 4), y + 300, (w - 72) / 4 - 8);
  });
  const last = state.missionIndex >= 2;
  if (won && !last) {
    button(ctx, 'next', '▶  Next mission', VIEW.w / 2 - 260, y + 376, 250, 54, { hot: true, size: 20 });
    button(ctx, 'replay', '↻ Replay', VIEW.w / 2 + 10, y + 376, 250, 54, { size: 20 });
  } else if (won && last) {
    text(ctx, 'The pass is safe. Dawn breaks over Emberfall. 🏮', VIEW.w / 2, y + 366, 18, '#ffd94d', 'center', '800');
    button(ctx, 'title', '▶  Play again', VIEW.w / 2 - 140, y + 392, 280, 54, { hot: true, size: 20 });
  } else {
    button(ctx, 'replay', '↻  Try again', VIEW.w / 2 - 260, y + 376, 250, 54, { hot: true, size: 20 });
    button(ctx, 'title', 'Mission select', VIEW.w / 2 + 10, y + 376, 250, 54, { size: 20 });
  }
}
