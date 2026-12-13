// Screenshot staging: ?shot=cover|nova|king|victory arranges a real mid-battle
// state (same units, same rules) so the cover shows the whole game at a glance.
// Normal play never passes ?shot, so this is inert for players.

import { newBattle, pushLog } from './battle-engine.js';

function place(state, classId, x, y, hp) {
  const u = state.units.find(v => v.classId === classId && v.alive);
  if (!u) return null;
  u.x = x; u.y = y; u.drawX = x; u.drawY = y;
  if (hp) u.hp = hp;
  return u;
}
function wound(state, classId, hp) {
  const u = state.units.find(v => v.classId === classId);
  if (u) u.hp = hp;
}
function setQueue(state, firstClassId) {
  state.queue = state.units
    .filter(u => u.alive && u.side !== 'ally')
    .sort((a, b) => (b.speed - a.speed) || (a.side === 'hero' ? -1 : 1));
  const i = state.queue.findIndex(u => u.classId === firstClassId);
  if (i > 0) {
    const [first] = state.queue.splice(i, 1);
    state.queue.unshift(first);
  }
  state.turnPos = 0;
  const u = state.queue[0];
  u.moved = false; u.acted = false;
  state.cursor = { x: u.x, y: u.y };
  return u;
}

export function stagedState(shot) {
  if (shot === 'cover') {
    // Mission 1, round 3: Wren the archer aims at a wounded brute while the
    // whole line is engaged — move tiles, attack corners, preview, turn order.
    const s = newBattle(0);
    s.round = 3;
    place(s, 'knight', 5, 3, 33);
    place(s, 'archer', 4, 4, 29);
    place(s, 'mage', 3, 6, 20);
    place(s, 'cleric', 3, 2, 27);
    place(s, 'lancer', 6, 6, 35);
    place(s, 'brute', 6, 4, 19);
    const husks = s.units.filter(u => u.classId === 'husk');
    husks[0].x = 6; husks[0].y = 2; husks[0].drawX = 6; husks[0].drawY = 2; husks[0].hp = 14;
    husks[1].x = 8; husks[1].y = 6; husks[1].drawX = 8; husks[1].drawY = 6; husks[1].hp = 20;
    husks[2].alive = false; husks[2].hp = 0;
    const spitters = s.units.filter(u => u.classId === 'spitter');
    spitters[0].x = 9; spitters[0].y = 1; spitters[0].drawX = 9; spitters[0].drawY = 1;
    spitters[1].x = 9; spitters[1].y = 6; spitters[1].drawX = 9; spitters[1].drawY = 6; spitters[1].hp = 11;
    place(s, 'wraith', 7, 0, 18);
    s.kills = 1; s.damageDealt = 47; s.healsDone = 10;
    s.log = [];
    pushLog(s, 'Ser Branna hits Hollow Husk for 8.', 'good');
    pushLog(s, 'Gloam Spitter poisons Cinder!', 'bad');
    pushLog(s, 'Cinder uses Ember Nova! Splash singes the brute.', 'good');
    pushLog(s, '— Round 3 —', 'round');
    const archer = setQueue(s, 'archer');
    archer.cooldown = 0;
    s.hover = { x: 6, y: 4 };
    s.cursor = { x: 6, y: 4 };
    return s;
  }
  if (shot === 'nova') {
    // Mission 2 at the ford: Cinder aims Ember Nova at the bell-hunting brute.
    const s = newBattle(1);
    s.round = 4;
    place(s, 'knight', 4, 3, 29);
    place(s, 'archer', 2, 1, 29);
    place(s, 'mage', 5, 4, 27);
    place(s, 'cleric', 2, 5, 32);
    place(s, 'lancer', 5, 6, 21);
    const brutes = s.units.filter(u => u.classId === 'brute');
    brutes[0].x = 7; brutes[0].y = 4; brutes[0].drawX = 7; brutes[0].drawY = 4; brutes[0].hp = 31;
    brutes[1].hp = 36; brutes[1].x = 9; brutes[1].y = 3; brutes[1].drawX = 9; brutes[1].drawY = 3;
    const husks = s.units.filter(u => u.classId === 'husk');
    husks[0].x = 7; husks[0].y = 3; husks[0].drawX = 7; husks[0].drawY = 3; husks[0].hp = 16;
    husks[1].x = 7; husks[1].y = 5; husks[1].drawX = 7; husks[1].drawY = 5;
    husks[2].x = 8; husks[2].y = 1; husks[2].drawX = 8; husks[2].drawY = 1;
    place(s, 'wraith', 6, 7, 13);
    wound(s, 'bell', 46);
    s.kills = 2; s.damageDealt = 83;
    s.log = [];
    pushLog(s, 'Crag Brute slams the Dawn Bell for 6!', 'bad');
    pushLog(s, 'Pell skewers Hollow Husk for 9.', 'good');
    pushLog(s, 'Mother Sable heals Ser Branna (+10 HP).', 'good');
    pushLog(s, '— Round 4 —', 'round');
    const mage = setQueue(s, 'mage');
    mage.cooldown = 0;
    s.abilityMode = true;
    s.hover = { x: 7, y: 4 };
    s.cursor = { x: 7, y: 4 };
    return s;
  }
  if (shot === 'king') {
    // Mission 3: the Hollow King at half health, heroes closing in.
    const s = newBattle(2);
    s.round = 5;
    place(s, 'knight', 7, 3, 31);
    place(s, 'archer', 4, 2, 22);
    place(s, 'mage', 4, 5, 27);
    place(s, 'cleric', 3, 4, 32);
    place(s, 'lancer', 6, 5, 35);
    place(s, 'king', 8, 3, 29);
    place(s, 'brute', 8, 5, 24);
    const wraiths = s.units.filter(u => u.classId === 'wraith');
    wraiths[0].x = 7; wraiths[0].y = 1; wraiths[0].drawX = 7; wraiths[0].drawY = 1;
    wraiths[1].x = 9; wraiths[1].y = 6; wraiths[1].drawX = 9; wraiths[1].drawY = 6; wraiths[1].hp = 9;
    const husks = s.units.filter(u => u.classId === 'husk');
    husks[0].x = 7; husks[0].y = 4; husks[0].drawX = 7; husks[0].drawY = 4; husks[0].hp = 12;
    husks[1].alive = false; husks[1].hp = 0;
    s.kills = 3; s.damageDealt = 129; s.healsDone = 21;
    s.log = [];
    pushLog(s, 'The Hollow King unleashes a Hollow Nova!', 'bad');
    pushLog(s, 'Wren crits the Hollow King for 14!', 'good');
    pushLog(s, '— Round 5 —', 'round');
    const knight = setQueue(s, 'knight');
    knight.cooldown = 0;
    knight.shield = 1;
    s.hover = { x: 8, y: 3 };
    s.cursor = { x: 8, y: 3 };
    return s;
  }
  if (shot === 'victory') {
    const s = newBattle(0);
    s.round = 5;
    s.kills = 7; s.damageDealt = 148; s.healsDone = 20; s.stars = 3;
    place(s, 'knight', 6, 3, 36);
    place(s, 'archer', 5, 2, 29);
    place(s, 'mage', 5, 5, 23);
    place(s, 'cleric', 4, 4, 32);
    place(s, 'lancer', 7, 4, 35);
    for (const u of s.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    setQueue(s, 'knight');
    s.phase = 'win';
    s.log = [];
    pushLog(s, 'Pell fells the last Hollow Husk!', 'good');
    pushLog(s, 'Victory! The lanterns still burn.', 'good');
    return s;
  }
  return null;
}
