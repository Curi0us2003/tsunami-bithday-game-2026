import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreLevel, DIFFICULTY } from '../../src/core/difficulty.js';
import { makeRng } from '../../src/core/rng.js';
import { loadConfig, MEMORY_COUNT } from '../../src/core/config.js';
import { LEVELS } from '../../src/levels.js';

test('rng is deterministic per seed', () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 50; i++) assert.equal(a.next(), b.next());
  const s = makeRng(7).shuffle([1, 2, 3, 4, 5]);
  assert.deepEqual([...s].sort(), [1, 2, 3, 4, 5]);
});

test('score: a clean fast run outranks a sloppy one, and difficulty multiplies', () => {
  const clean = scoreLevel({ timeTotal: 100, timeLeft: 80, mistakes: 0, hintsUsed: 0, hits: 0, restarts: 0, bonus: { a: { achieved: true } } }, 'hard');
  const messy = scoreLevel({ timeTotal: 100, timeLeft: 5, mistakes: 6, hintsUsed: 2, hits: 3, restarts: 1, bonus: {} }, 'hard');
  assert.equal(clean.rating, 'S');
  assert.ok(['B', 'C'].includes(messy.rating));
  assert.ok(clean.score > messy.score);
  const n = scoreLevel({ timeTotal: 100, timeLeft: 80 }, 'normal'), ins = scoreLevel({ timeTotal: 100, timeLeft: 80 }, 'insane');
  assert.equal(ins.score, n.score * 2);
});

test('difficulty tiers really differ', () => {
  const { normal, hard, insane } = DIFFICULTY;
  assert.ok(normal.hitDamage < hard.hitDamage && hard.hitDamage < insane.hitDamage);
  assert.ok(normal.vision > hard.vision && hard.vision > insane.vision);
  assert.equal(normal.droneChase, false);
  assert.equal(insane.hints, false);
});

test('config fills safe defaults for missing / partial memories', () => {
  globalThis.window = { BIRTHDAY: { herName: 'A', memories: [{ title: 'One', message: 'm1', image: 'a.jpg', gallery: ['b.jpg', 'a.jpg'] }, null, { text: 'old field', photo: 'old.jpg' }] } };
  const cfg = loadConfig();
  assert.equal(cfg.memories.length, MEMORY_COUNT);
  assert.equal(cfg.memories[0].title, 'One');
  assert.equal(cfg.memories[1].title, 'Memory 2');
  assert.equal(cfg.memories[2].message, 'old field');
  assert.deepEqual(cfg.memories[0].photos, ['a.jpg', 'b.jpg'], 'main photo first, gallery after, no duplicates');
  assert.deepEqual(cfg.memories[2].photos, ['old.jpg'], 'old `photo` field still works');
  assert.deepEqual(cfg.memories[1].photos, []);
  assert.equal(cfg.playerRobotName, 'Luna');
  delete globalThis.window;
});

test('9 missions (0-8), each with briefing + objectives; one memory per mission', () => {
  assert.equal(LEVELS.length, 9);
  LEVELS.forEach((l, i) => { assert.equal(l.index, i); assert.ok(l.objective && l.name && l.spawn && l.briefing && l.objectives.length); });
  assert.equal(LEVELS.length, MEMORY_COUNT);
  assert.equal(LEVELS[7].stages.length, 4);
  assert.equal(LEVELS[8].puzzle, 'coreActivation');
  assert.deepEqual(LEVELS.map((l) => l.name.toUpperCase()), ['FIRST CONTACT', 'THE LAST SPARK', 'FRAGMENTS OF YESTERDAY', 'THE SILENT CODE', 'DANCE THROUGH THE STARS', 'LOST IN TRANSMISSION', 'THE GHOST IN THE MACHINE', 'THE HEART OF EVERYTHING', 'FOREVER STARTS HERE']);
});
