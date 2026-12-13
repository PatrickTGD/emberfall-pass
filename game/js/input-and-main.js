// Entry point: canvas setup, mouse + keyboard input, turn flow, animation loop.

import { VIEW, BOARD, pxToTile, drawBoard } from './render-scene.js';
import { drawBackground, drawHud, drawTitle, drawHelp, drawEnd, buttons } from './render-panels.js';
import {
  newBattle, currentUnit, unitAt, moveRange, pathTo, canAttack, dist,
  resolveAttack, resolveAbility, abilityValidAim, endTurn, heal, pushLog,
  enemiesAlive,
} from './battle-engine.js';
import { sfx, setMuted, isMuted } from './sound-bleeps.js';
import { stagedState } from './screenshot-staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = (shot && stagedState(shot)) || newBattle(0);
let screen = shot ? 'battle' : 'title'; // title | battle | help | end
let unlocked = 2; // all three missions open — pick any from the title screen
let moveAnim = null; // {unit, path, t, onDone}
let actTimer = 0;    // pause after an action before the next turn
let endSoundPlayed = false;

function announce(msg) { statusEl.textContent = msg; }

function startMission(index) {
  state = newBattle(index);
  screen = 'battle';
  moveAnim = null;
  actTimer = 0;
  endSoundPlayed = false;
  announce(state.mission.title + '. ' + state.mission.objective);
}

function afterAction() {
  if (state.phase === 'win' || state.phase === 'lose') {
    actTimer = 1.0;
    return;
  }
  actTimer = 0.55;
}

function finishTurn() {
  endTurn(state);
  const u = currentUnit(state);
  if (u) announce(u.side === 'hero' ? `${u.name}'s turn.` : `${u.name} is acting.`);
  if (u && u.side === 'hero') sfx.turn();
}

function animateMove(unit, path, onDone) {
  if (path.length <= 1) { onDone && onDone(); return; }
  moveAnim = { unit, path, t: 0, onDone };
  state.animating = true;
  sfx.move();
}

function heroMoveTo(unit, x, y) {
  const range = moveRange(state, unit);
  const tile = range.get(x + ',' + y);
  if (!tile) return false;
  state.undo = { x: unit.x, y: unit.y };
  const path = pathTo(range, x, y);
  unit.x = x; unit.y = y; unit.moved = true;
  state.cursor = { x, y };
  animateMove(unit, path, () => { state.animating = false; });
  pushLog(state, `${unit.name} moves to hold new ground.`);
  return true;
}

function heroAttack(unit, target) {
  const r = resolveAttack(state, unit, target);
  if (!r.hit) sfx.miss(); else if (r.crit) sfx.crit(); else sfx.hit();
  if (r.killed) sfx.death();
  unit.acted = true;
  afterAction();
}

function heroAbility(unit, x, y) {
  resolveAbility(state, unit, x, y);
  if (unit.classId === 'cleric') sfx.heal(); else sfx.ability();
  unit.acted = true;
  state.abilityMode = false;
  afterAction();
}

function handleTileClick(x, y) {
  if (screen !== 'battle' || state.phase !== 'battle' || state.animating || actTimer > 0) return;
  const unit = currentUnit(state);
  if (!unit || unit.side !== 'hero') return;
  state.cursor = { x, y };
  const target = unitAt(state, x, y);
  if (state.abilityMode && unit.ability) {
    if (unit.ability.mode === 'self' || abilityValidAim(state, unit, x, y)) {
      heroAbility(unit, x, y);
    } else {
      sfx.miss();
    }
    return;
  }
  if (target && target.side === 'enemy') {
    if (canAttack(state, unit, target)) { heroAttack(unit, target); return; }
    // Clicking a far foe: walk toward it if a move tile gets us in range.
    if (!unit.moved) {
      const range = moveRange(state, unit);
      let best = null;
      for (const tile of range.values()) {
        const d = Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y);
        if (d >= unit.range[0] && d <= unit.range[1] && (!best || tile.cost < best.cost)) best = tile;
      }
      if (best && heroMoveTo(unit, best.x, best.y)) {
        const check = setInterval(() => {
          if (!state.animating) {
            clearInterval(check);
            if (state.phase === 'battle' && canAttack(state, unit, target)) heroAttack(unit, target);
          }
        }, 60);
        return;
      }
    }
    sfx.miss();
    return;
  }
  if (target && target.side !== 'enemy' && unit.classId === 'cleric' && target !== unit) {
    if (dist(unit, target) >= 1 && dist(unit, target) <= 2 && target.hp < target.maxHp) {
      const got = heal(state, target, 10);
      state.healsDone += got;
      target.poison = 0;
      pushLog(state, `Mother Sable mends ${target.name} (+${got} HP).`, 'good');
      sfx.heal();
      unit.acted = true;
      afterAction();
      return;
    }
  }
  if (!unit.moved && heroMoveTo(unit, x, y)) { sfx.select(); return; }
  if (target === unit) sfx.select();
}

function handleButton(id) {
  const unit = currentUnit(state);
  switch (id) {
    case 'help': screen = 'help'; break;
    case 'close-help': screen = 'battle'; break;
    case 'mute': setMuted(!isMuted()); break;
    case 'restart': startMission(state.missionIndex); break;
    case 'start': startMission(state.missionIndex); sfx.ability(); break;
    case 'mission0': case 'mission1': case 'mission2': {
      const i = Number(id.slice(-1));
      state = newBattle(i);
      sfx.select();
      break;
    }
    case 'next': {
      unlocked = Math.max(unlocked, state.missionIndex + 1);
      localStorage.setItem('emberfall-unlocked', String(unlocked));
      startMission(Math.min(2, state.missionIndex + 1));
      break;
    }
    case 'replay': startMission(state.missionIndex); break;
    case 'title': screen = 'title'; state = newBattle(state.missionIndex); break;
    case 'ability':
      if (unit && unit.side === 'hero' && unit.ability && unit.cooldown === 0 &&
          screen === 'battle' && !state.animating && actTimer <= 0) {
        if (unit.ability.mode === 'self' && state.abilityMode) {
          heroAbility(unit, unit.x, unit.y);
        } else {
          state.abilityMode = !state.abilityMode;
          sfx.select();
        }
      }
      break;
    case 'undo':
      if (unit && state.undo && !unit.acted) {
        unit.x = state.undo.x; unit.y = state.undo.y;
        unit.drawX = unit.x; unit.drawY = unit.y;
        unit.moved = false;
        state.undo = null;
        state.cursor = { x: unit.x, y: unit.y };
        sfx.select();
      }
      break;
    case 'wait':
      if (unit && unit.side === 'hero' && screen === 'battle' && !state.animating && actTimer <= 0) {
        pushLog(state, `${unit.name} waits, lantern raised.`);
        unit.acted = true;
        afterAction();
      }
      break;
    default: break;
  }
}

// Enemy turns run themselves, one visible step at a time.
import { planEnemyTurn } from './battle-engine.js';
function runEnemyTurn(unit) {
  const plan = planEnemyTurn(state, unit);
  const dest = plan.moveTo;
  const doAttack = () => {
    state.animating = false;
    if (state.phase !== 'battle') { afterAction(); return; }
    if (plan.target && plan.target.alive && canAttack(state, unit, plan.target)) {
      const r = resolveAttack(state, unit, plan.target);
      if (!r.hit) sfx.miss(); else if (r.crit) sfx.crit(); else sfx.hit();
      if (r.killed) sfx.death();
    } else {
      pushLog(state, `${unit.name} advances through the dark.`, 'bad');
    }
    unit.acted = true;
    afterAction();
  };
  if (dest.x !== unit.x || dest.y !== unit.y) {
    const path = pathTo(plan.range, dest.x, dest.y);
    unit.x = dest.x; unit.y = dest.y; unit.moved = true;
    animateMove(unit, path, doAttack);
  } else {
    doAttack();
  }
}

function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return {
    x: (ev.clientX - rect.left - ox) / scale,
    y: (ev.clientY - rect.top - oy) / scale,
  };
}

canvas.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  const tile = pxToTile(p.x, p.y);
  state.hover = tile;
  if (tile && screen === 'battle') state.cursor = tile;
});
canvas.addEventListener('pointerdown', (ev) => {
  const p = toLogical(ev);
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  const tile = pxToTile(p.x, p.y);
  if (tile) handleTileClick(tile.x, tile.y);
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  if (screen === 'title') {
    if (k === 'enter' || k === ' ') handleButton('start');
    if (['1', '2', '3'].includes(k)) {
      const i = Number(k) - 1;
      if (i <= unlocked) handleButton('mission' + i);
    }
    if (k === 'h') screen = 'help';
    return;
  }
  if (screen === 'help') {
    if (k === 'escape' || k === 'h' || k === 'enter') screen = 'battle';
    return;
  }
  if (screen === 'end') {
    if (k === 'enter' || k === ' ') {
      handleButton(state.phase === 'win' && state.missionIndex < 2 ? 'next' : 'replay');
    }
    return;
  }
  const unit = currentUnit(state);
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: null, arrowright: [1, 0], d: [1, 0] };
  if (k === 'a') { handleButton('ability'); return; }
  if (moves[k]) {
    const [dx, dy] = moves[k];
    state.cursor = {
      x: Math.max(0, Math.min(10, state.cursor.x + dx)),
      y: Math.max(0, Math.min(7, state.cursor.y + dy)),
    };
    state.hover = state.cursor;
    return;
  }
  switch (k) {
    case 'enter': handleTileClick(state.cursor.x, state.cursor.y); break;
    case ' ': handleButton('wait'); break;
    case 'escape':
      if (state.abilityMode) state.abilityMode = false;
      else screen = 'help';
      break;
    case 'h': screen = 'help'; break;
    case 'm': setMuted(!isMuted()); break;
    case 'u': handleButton('undo'); break;
    case 'r': startMission(state.missionIndex); break;
    case 'tab': {
      ev.preventDefault();
      const foes = enemiesAlive(state);
      if (foes.length) {
        const cur = foes.findIndex(f => f.x === state.cursor.x && f.y === state.cursor.y);
        const next = foes[(cur + 1) % foes.length];
        state.cursor = { x: next.x, y: next.y };
        state.hover = state.cursor;
        sfx.select();
      }
      break;
    }
    default: break;
  }
  void unit;
});

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  // --- update ---
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 18);
  for (const u of state.units) {
    if (u.flash > 0) u.flash -= dt;
    u.lungeX *= Math.pow(0.001, dt);
    u.lungeY *= Math.pow(0.001, dt);
    if (!moveAnim || moveAnim.unit !== u) {
      u.drawX += (u.x - u.drawX) * Math.min(1, dt * 14);
      u.drawY += (u.y - u.drawY) * Math.min(1, dt * 14);
    }
  }
  state.floaters = state.floaters.filter(f => (f.t += dt) < 1.35);
  state.particles = state.particles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt;
    return p.t < 0.65;
  });
  if (moveAnim) {
    moveAnim.t += dt * 5.2;
    const path = moveAnim.path;
    const seg = Math.min(path.length - 2, Math.floor(moveAnim.t));
    const frac = Math.min(1, moveAnim.t - seg);
    const a = path[seg], b = path[seg + 1];
    moveAnim.unit.drawX = a.x + (b.x - a.x) * frac;
    moveAnim.unit.drawY = a.y + (b.y - a.y) * frac;
    if (moveAnim.t >= path.length - 1) {
      moveAnim.unit.drawX = moveAnim.unit.x;
      moveAnim.unit.drawY = moveAnim.unit.y;
      const done = moveAnim.onDone;
      moveAnim = null;
      done && done();
    }
  }
  if (screen === 'battle' && !shot) {
    if (actTimer > 0 && !state.animating) {
      actTimer -= dt;
      if (actTimer <= 0) {
        if (state.phase === 'win' || state.phase === 'lose') {
          screen = 'end';
          if (!endSoundPlayed) {
            endSoundPlayed = true;
            if (state.phase === 'win') {
              sfx.win();
              unlocked = Math.max(unlocked, Math.min(2, state.missionIndex + 1));
              localStorage.setItem('emberfall-unlocked', String(unlocked));
            } else sfx.lose();
          }
        } else {
          finishTurn();
        }
      }
    } else if (state.phase === 'battle' && !state.animating) {
      const u = currentUnit(state);
      if (u && u.side === 'enemy' && !u.acted) {
        state.enemyTimer += dt;
        if (state.enemyTimer > 0.55) {
          state.enemyTimer = 0;
          runEnemyTurn(u);
        }
      } else {
        state.enemyTimer = 0;
      }
    }
  }
  if (shot === 'victory') screen = 'end';

  // --- draw ---
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070b18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, state, time);
  drawBoard(ctx, state, time);
  if (screen === 'title') drawTitle(ctx, state, time, unlocked);
  else if (screen === 'help') { drawHud(ctx, state, time); drawHelp(ctx, state); }
  else if (screen === 'end') { drawHud(ctx, state, time); drawEnd(ctx, state, time); }
  else drawHud(ctx, state, time);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: lets a headless driver verify the full loop without pixel hunting.
window.__emberfall = {
  get state() { return state; },
  get screen() { return screen; },
  startMission, handleTileClick, handleButton,
};
