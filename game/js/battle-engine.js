// Battle engine: state, movement ranges, combat maths, abilities, enemy AI.
// Pure logic — rendering and input live in their own files.

import { GRID_W, GRID_H, TERRAIN, HERO_CLASSES, ENEMY_CLASSES, MISSIONS } from './data-missions.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

let nextId = 1;
export function makeUnit(classId, side, x, y) {
  const base = side === 'hero' ? HERO_CLASSES[classId] : ENEMY_CLASSES[classId];
  return {
    id: nextId++, classId, side, x, y, drawX: x, drawY: y,
    name: base.name, role: base.role, glyph: base.glyph,
    color: base.color, cloak: base.cloak,
    maxHp: base.hp, hp: base.hp, atk: base.atk, def: base.def,
    move: base.move, range: base.range, speed: base.speed,
    ability: base.ability || null, trait: base.trait,
    cooldown: 0, shield: 0, poison: 0, alive: true, acted: false, moved: false,
    flash: 0, lungeX: 0, lungeY: 0, novaUsed: false,
  };
}

export function newBattle(missionIndex) {
  const mission = MISSIONS[missionIndex];
  const units = [];
  for (const [c, x, y] of mission.heroes) units.push(makeUnit(c, 'hero', x, y));
  if (mission.bell) units.push(makeUnit('bell', 'ally', mission.bell[0], mission.bell[1]));
  for (const [c, x, y] of mission.enemies) units.push(makeUnit(c, 'enemy', x, y));
  const state = {
    missionIndex, mission, units, round: 1, queue: [], turnPos: 0,
    phase: 'battle', log: [], floaters: [], particles: [], shake: 0,
    kills: 0, damageDealt: 0, healsDone: 0, startedAt: Date.now(),
    cursor: { x: 2, y: 3 }, hover: null, abilityMode: false, undo: null,
    animating: false, enemyTimer: 0, banner: null, bannerT: 0,
  };
  pushLog(state, mission.intro);
  pushLog(state, 'Objective: ' + mission.objective + '.');
  startRound(state);
  return state;
}

export function pushLog(state, text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.shift();
}

export function terrainAt(state, x, y) {
  return TERRAIN[state.mission.map[y][x]];
}
export function terrainChar(state, x, y) {
  return state.mission.map[y][x];
}
export function unitAt(state, x, y) {
  return state.units.find(u => u.alive && u.x === x && u.y === y) || null;
}
export function heroesAlive(state) {
  return state.units.filter(u => u.alive && u.side === 'hero');
}
export function enemiesAlive(state) {
  return state.units.filter(u => u.alive && u.side === 'enemy');
}
export function currentUnit(state) {
  return state.queue[state.turnPos] || null;
}

export function startRound(state) {
  state.queue = state.units
    .filter(u => u.alive && u.side !== 'ally')
    .sort((a, b) => (b.speed - a.speed) || (a.side === 'hero' ? -1 : 1) || (a.id - b.id));
  state.turnPos = 0;
  for (const u of state.units) { u.acted = false; u.moved = false; }
  beginTurn(state);
}

export function beginTurn(state) {
  const u = currentUnit(state);
  state.abilityMode = false;
  state.undo = null;
  if (!u) return;
  state.cursor = { x: u.x, y: u.y };
  if (u.cooldown > 0) u.cooldown--;
  if (u.shield > 0) u.shield--;
  if (u.alive && u.poison > 0) {
    u.poison--;
    hurt(state, u, 2, 'poison');
    pushLog(state, `${u.name} takes 2 poison damage.`, 'bad');
  }
  if (u.alive && terrainChar(state, u.x, u.y) === 'L' && u.hp < u.maxHp) {
    heal(state, u, 4);
    pushLog(state, `The lantern shrine restores ${u.name} (+4 HP).`, 'good');
  }
  checkEnd(state);
}

export function endTurn(state) {
  const u = currentUnit(state);
  if (u) u.acted = true;
  state.abilityMode = false;
  state.undo = null;
  state.turnPos++;
  while (state.turnPos < state.queue.length && !state.queue[state.turnPos].alive) state.turnPos++;
  if (state.turnPos >= state.queue.length) {
    state.round++;
    pushLog(state, `— Round ${state.round} —`, 'round');
    startRound(state);
  } else {
    beginTurn(state);
  }
  const next = currentUnit(state);
  if (next) {
    state.banner = next.side === 'hero' ? `${next.name}'s turn` : `${next.name} acts…`;
    state.bannerT = 1.1;
  }
}

// Breadth-first movement range honouring terrain cost and blocking units.
export function moveRange(state, unit) {
  const seen = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inGrid(x, y)) continue;
      const ch = terrainChar(state, x, y);
      let cost = TERRAIN[ch].moveCost;
      if (unit.classId === 'wraith' && ch === 'W') cost = 1;
      if (cost >= 99) continue;
      const blocker = unitAt(state, x, y);
      if (blocker && blocker.side !== unit.side) continue; // cannot pass through foes
      const total = cur.cost + cost;
      if (total > unit.move) continue;
      const k = key(x, y);
      if (seen.has(k) && seen.get(k).cost <= total) continue;
      seen.set(k, { x, y, cost: total, from: key(cur.x, cur.y) });
      frontier.push({ x, y, cost: total });
    }
  }
  // Tiles occupied by anyone are not valid destinations.
  for (const [k, tile] of [...seen]) {
    const occ = unitAt(state, tile.x, tile.y);
    if (occ && occ !== unit) seen.delete(k);
  }
  return seen;
}

export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && range.has(k)) {
    const t = range.get(k);
    path.unshift({ x: t.x, y: t.y });
    k = t.from;
  }
  return path;
}

// Tiles a unit could attack from where it stands (annulus of its range).
export function attackTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= unit.range[0] && d <= unit.range[1] && !lineBlocked(state, fromX, fromY, x, y)) {
      tiles.push({ x, y });
    }
  }
  return tiles;
}

// Crag walls block ranged shots along a simple Bresenham line.
export function lineBlocked(state, x0, y0, x1, y1) {
  if (Math.abs(x1 - x0) + Math.abs(y1 - y0) <= 1) return false;
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, x = x0, y = y0;
  for (let guard = 0; guard < 40; guard++) {
    if (x === x1 && y === y1) return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if ((x !== x1 || y !== y1) && inGrid(x, y) && terrainChar(state, x, y) === '#') return true;
  }
  return false;
}

export function canAttack(state, attacker, defender) {
  const d = dist(attacker, defender);
  return d >= attacker.range[0] && d <= attacker.range[1] &&
    !lineBlocked(state, attacker.x, attacker.y, defender.x, defender.y);
}

export function previewAttack(state, attacker, defender) {
  const hillBonus = terrainChar(state, attacker.x, attacker.y) === 'H' ? 2 : 0;
  const cover = terrainAt(state, defender.x, defender.y).def;
  const shield = defender.shield > 0 ? 3 : 0;
  const dmg = Math.max(1, attacker.atk + hillBonus - defender.def - cover - shield);
  let hit = 90;
  if (terrainChar(state, defender.x, defender.y) === 'F') hit -= 20;
  if (attacker.classId === 'archer' && terrainChar(state, attacker.x, attacker.y) === 'H') hit += 10;
  if (defender.classId === 'wraith') hit -= 10;
  hit = Math.max(35, Math.min(100, hit));
  const crit = 10;
  let counter = null;
  if (defender.side !== 'ally' && canAttack(state, defender, attacker)) {
    const cHill = terrainChar(state, defender.x, defender.y) === 'H' ? 2 : 0;
    const cCover = terrainAt(state, attacker.x, attacker.y).def;
    let cDmg = Math.max(1, Math.round((defender.atk + cHill - attacker.def - cCover) * 0.7));
    if (attacker.classId === 'knight') cDmg = Math.max(1, cDmg - 2);
    counter = { dmg: cDmg, hit: 85 };
  }
  return {
    dmg, hit, crit, counter, cover, hillBonus, shield,
    lethal: dmg >= defender.hp,
    splash: attacker.classId === 'mage' ? 3 : 0,
  };
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, t: 0 });
}
export function burst(state, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 2.2;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.2, t: 0, color });
  }
}

export function hurt(state, unit, amount, source = '') {
  if (!unit.alive) return 0;
  const dealt = Math.min(unit.hp, amount);
  unit.hp -= amount;
  unit.flash = 0.35;
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.alive = false;
    burst(state, unit.x + 0.5, unit.y + 0.5, unit.color, 26);
    addFloater(state, unit.x + 0.5, unit.y, 'FALLEN', '#ff5d5d');
    pushLog(state, `${unit.name} has fallen!`, unit.side === 'hero' ? 'bad' : 'good');
    if (unit.side === 'enemy') state.kills++;
  }
  return dealt;
}

export function heal(state, unit, amount) {
  if (!unit.alive) return 0;
  const got = Math.min(unit.maxHp - unit.hp, amount);
  unit.hp += got;
  if (got > 0) addFloater(state, unit.x + 0.5, unit.y, '+' + got + ' HP', '#7dff9a');
  return got;
}

// Resolve one attack (with counterattack). Returns a summary for sound/log.
export function resolveAttack(state, attacker, defender, rng = Math.random) {
  const p = previewAttack(state, attacker, defender);
  attacker.lungeX = Math.sign(defender.x - attacker.x) * 0.28;
  attacker.lungeY = Math.sign(defender.y - attacker.y) * 0.28;
  const result = { hit: false, crit: false, dmg: 0, counterDmg: 0, killed: false };
  if (rng() * 100 >= p.hit) {
    addFloater(state, defender.x + 0.5, defender.y, 'MISS', '#cfd8ff');
    pushLog(state, `${attacker.name} attacks ${defender.name} — miss! (${p.hit}% to hit)`, 'info');
  } else {
    result.hit = true;
    result.crit = rng() * 100 < p.crit;
    result.dmg = result.crit ? Math.round(p.dmg * 1.5) : p.dmg;
    addFloater(state, defender.x + 0.5, defender.y,
      (result.crit ? 'CRIT ' : '') + '-' + result.dmg, result.crit ? '#ffd94d' : '#ff8a5d');
    burst(state, defender.x + 0.5, defender.y + 0.5, defender.color, result.crit ? 22 : 12);
    state.shake = result.crit ? 5 : 2.5;
    pushLog(state,
      `${attacker.name} hits ${defender.name} for ${result.dmg}${result.crit ? ' (critical!)' : ''}.`,
      attacker.side === 'hero' ? 'good' : 'bad');
    if (attacker.side === 'hero') state.damageDealt += result.dmg;
    hurt(state, defender, result.dmg);
    result.killed = !defender.alive;
    if (attacker.classId === 'mage') {
      for (const u of state.units) {
        if (u.alive && u !== defender && u.side !== attacker.side && dist(u, defender) === 1) {
          addFloater(state, u.x + 0.5, u.y, '-3 splash', '#ffb347');
          hurt(state, u, 3);
        }
      }
    }
    if (attacker.classId === 'spitter' && defender.alive) {
      defender.poison = 2;
      pushLog(state, `${defender.name} is poisoned!`, 'bad');
    }
    if (attacker.classId === 'brute') {
      for (const u of state.units) {
        if (u.alive && u !== defender && u.side !== attacker.side && dist(u, defender) === 1) {
          addFloater(state, u.x + 0.5, u.y, '-4 slam', '#ff8a5d');
          hurt(state, u, 4);
        }
      }
    }
    if (attacker.classId === 'wraith' && attacker.alive) heal(state, attacker, 4);
    if (defender.classId === 'king' && defender.alive && !defender.novaUsed &&
        defender.hp <= defender.maxHp / 2) {
      defender.novaUsed = true;
      pushLog(state, 'The Hollow King unleashes a Hollow Nova!', 'bad');
      addFloater(state, defender.x + 0.5, defender.y - 0.4, 'HOLLOW NOVA', '#c9a8ff');
      for (const u of heroesAlive(state)) {
        if (dist(u, defender) <= 2) hurt(state, u, 6);
      }
      burst(state, defender.x + 0.5, defender.y + 0.5, '#c9a8ff', 40);
      state.shake = 7;
    }
  }
  if (defender.alive && p.counter && attacker.alive) {
    if (rng() * 100 < p.counter.hit) {
      result.counterDmg = p.counter.dmg;
      addFloater(state, attacker.x + 0.5, attacker.y, '-' + p.counter.dmg + ' counter', '#ffb3b3');
      pushLog(state, `${defender.name} counters for ${p.counter.dmg}.`, 'info');
      hurt(state, attacker, p.counter.dmg);
    } else {
      addFloater(state, attacker.x + 0.5, attacker.y, 'counter MISS', '#cfd8ff');
    }
  }
  checkEnd(state);
  return result;
}

// Tiles an ability would affect if aimed at (tx, ty).
export function abilityTiles(state, unit, tx, ty) {
  const mode = unit.ability.mode;
  if (mode === 'self') {
    if (unit.classId === 'knight') {
      return [{ x: unit.x, y: unit.y },
        ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
          .filter(t => inGrid(t.x, t.y))];
    }
    const tiles = [];
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= 2) tiles.push({ x, y });
    }
    return tiles;
  }
  if (mode === 'line') {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    if (dx === 0 && dy === 0) return [];
    if (dx !== 0 && dy !== 0) return [];
    const tiles = [];
    for (let i = 1; i <= 3; i++) {
      const x = unit.x + dx * i, y = unit.y + dy * i;
      if (!inGrid(x, y) || terrainChar(state, x, y) === '#') break;
      tiles.push({ x, y });
    }
    return tiles;
  }
  // tile mode: a cross around the aim point
  return [{ x: tx, y: ty },
    ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: tx + dx, y: ty + dy }))
      .filter(t => inGrid(t.x, t.y))];
}

export function abilityValidAim(state, unit, tx, ty) {
  const mode = unit.ability.mode;
  if (mode === 'self') return true;
  if (mode === 'line') return abilityTiles(state, unit, tx, ty).length > 0 &&
    (tx === unit.x || ty === unit.y) && dist(unit, { x: tx, y: ty }) <= 3;
  const d = dist(unit, { x: tx, y: ty });
  return d >= 1 && d <= unit.ability.range && !lineBlocked(state, unit.x, unit.y, tx, ty);
}

export function resolveAbility(state, unit, tx, ty, rng = Math.random) {
  const tiles = abilityTiles(state, unit, tx, ty);
  unit.cooldown = unit.ability.cooldown;
  pushLog(state, `${unit.name} uses ${unit.ability.name}!`, 'good');
  addFloater(state, unit.x + 0.5, unit.y - 0.4, unit.ability.name.toUpperCase(), '#ffd94d');
  if (unit.classId === 'knight') {
    for (const t of tiles) {
      const u = unitAt(state, t.x, t.y);
      if (u && u.side === 'hero') { u.shield = 2; addFloater(state, u.x + 0.5, u.y, 'AEGIS +3 DEF', '#9ad1ff'); }
    }
    burst(state, unit.x + 0.5, unit.y + 0.5, '#9ad1ff', 20);
  } else if (unit.classId === 'cleric') {
    for (const t of tiles) {
      const u = unitAt(state, t.x, t.y);
      if (u && (u.side === 'hero' || u.side === 'ally')) {
        state.healsDone += heal(state, u, 11);
        u.poison = 0;
      }
    }
    burst(state, unit.x + 0.5, unit.y + 0.5, '#ffd97a', 24);
  } else {
    const mult = unit.classId === 'archer' ? 0.7 : 1;
    for (const t of tiles) {
      burst(state, t.x + 0.5, t.y + 0.5, unit.color, 8);
      const u = unitAt(state, t.x, t.y);
      if (u && u.side === 'enemy') {
        const cover = terrainAt(state, u.x, u.y).def;
        const dmg = Math.max(1, Math.round(unit.atk * mult) - u.def - cover);
        addFloater(state, u.x + 0.5, u.y, '-' + dmg, '#ffd94d');
        state.damageDealt += dmg;
        hurt(state, u, dmg);
      }
    }
    state.shake = 4;
  }
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.phase !== 'battle') return;
  const bell = state.units.find(u => u.classId === 'bell');
  if (bell && !bell.alive) {
    state.phase = 'lose';
    state.loseReason = 'The Dawn Bell has fallen silent.';
    return;
  }
  if (heroesAlive(state).length === 0) {
    state.phase = 'lose';
    state.loseReason = 'Every lantern has gone out.';
    return;
  }
  const king = state.units.find(u => u.classId === 'king');
  if (king) {
    if (!king.alive) state.phase = 'win';
  } else if (enemiesAlive(state).length === 0) {
    state.phase = 'win';
  }
  if (state.phase === 'win') {
    const heroes = heroesAlive(state).length;
    state.stars = 1 + (heroes >= 4 ? 1 : 0) + (state.round <= 6 ? 1 : 0);
    pushLog(state, 'Victory! The lanterns still burn.', 'good');
  }
}

// --- Enemy AI: take the best attack available after moving, else advance. ---
export function planEnemyTurn(state, unit) {
  const range = moveRange(state, unit);
  const targets = state.units.filter(u => u.alive &&
    (u.side === 'hero' || (u.side === 'ally' && unit.classId === 'brute')));
  let best = null;
  for (const tile of range.values()) {
    for (const target of targets) {
      const d = Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y);
      if (d < unit.range[0] || d > unit.range[1]) continue;
      if (lineBlocked(state, tile.x, tile.y, target.x, target.y)) continue;
      const ghost = { ...unit, x: tile.x, y: tile.y };
      const p = previewAttack(state, ghost, target);
      let score = p.dmg * (p.hit / 100) + (p.lethal ? 40 : 0);
      if (target.side === 'ally') score += 18;              // brutes hunt the bell
      if (target.classId === 'cleric') score += 6;          // focus the healer
      if (target.classId === 'mage') score += 4;
      score -= (p.counter ? p.counter.dmg * 0.5 : 0);
      score += terrainAt(state, tile.x, tile.y).def * 1.5;  // prefer cover
      if (!best || score > best.score) best = { score, tile, target };
    }
  }
  if (best) return { moveTo: best.tile, target: best.target, range };
  // No attack: advance toward the nearest hero (or the bell, for brutes).
  const goal = targets.slice().sort((a, b) => dist(unit, a) - dist(unit, b))[0];
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const tile of range.values()) {
    const d = goal ? Math.abs(tile.x - goal.x) + Math.abs(tile.y - goal.y) : 0;
    const score = -d * 3 + terrainAt(state, tile.x, tile.y).def;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { moveTo: bestTile, target: null, range };
}
