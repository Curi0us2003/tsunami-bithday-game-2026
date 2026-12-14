import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import {
  PARAMS, ROOMS, prepare, solveCase, candidatesFor, genuineItems, misleadingItems, sabHint, readCase, fits,
} from '../../src/missions/puzzles/saboteur.logic.js';

const N = 300;
const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3);

for (const diff of ['normal', 'hard', 'insane']) {
  test(`${diff}: genuine evidence leaves exactly the culprit; no single item suffices`, () => {
    for (let s = 1; s <= N; s++) {
      const p = prepare(diff, makeRng(s * 2654435761 + 1));
      assert.equal(p.suspects.length, PARAMS[diff].suspects);
      assert.deepEqual(solveCase(p), [p.culprit], `seed ${s}`);
      const gen = genuineItems(p);
      for (const e of gen) {
        const c = candidatesFor(p, [e]);
        assert.ok(c.length >= 2, `seed ${s}: ${e.text} alone identifies`);
        assert.ok(c.includes(p.culprit));
      }
      // minimal: every genuine item is needed
      for (const e of gen) assert.ok(candidatesFor(p, gen.filter((x) => x !== e)).length > 1, `seed ${s}: redundant ${e.id}`);
    }
  });

  test(`${diff}: misleading evidence is detectably unreliable and points at an innocent`, () => {
    for (let s = 1; s <= N; s++) {
      const p = prepare(diff, makeRng(s * 40503 + 11));
      const mis = misleadingItems(p);
      assert.equal(mis.length, PARAMS[diff].misleading);
      const c = candidatesFor(p, mis);
      assert.ok(!c.includes(p.culprit), `seed ${s}: misleading set does not exclude culprit`);
      assert.ok(c.includes(p.decoy), `seed ${s}: decoy not consistent`);
      assert.notEqual(p.decoy, p.culprit);
      // a naive reading of everything never yields the culprit
      assert.ok(!candidatesFor(p, p.evidence).includes(p.culprit));
      for (const e of mis) {
        const t = toMin(e.time);
        if (e.flaw === 'time') assert.ok(t < p.window.start || t > p.window.end);
        else {
          assert.ok(t >= p.window.start && t <= p.window.end);
          const name = e.flaw === 'camera' ? p.faulty.camera : p.faulty.kit;
          assert.ok(e.text.includes(name));
          // the fault must be documented somewhere the player can read
          const docs = p.rules.join(' ') + ' ' + p.evidence.filter((x) => x.meta).map((x) => x.text).join(' ');
          assert.ok(docs.includes(name), `seed ${s}: fault ${name} undocumented`);
        }
      }
      for (const e of genuineItems(p)) {
        const t = toMin(e.time);
        assert.ok(t >= p.window.start && t <= p.window.end);
        assert.ok(!e.text.includes(p.faulty.camera) && !e.text.includes(p.faulty.kit));
      }
    }
  });

  test(`${diff}: collectibles follow the contract`, () => {
    for (let s = 1; s <= 60; s++) {
      const p = prepare(diff, makeRng(s + 77));
      assert.ok(p.collectibles.length >= 5 && p.collectibles.length <= 8);
      assert.ok(new Set(p.collectibles.map((c) => c.room)).size >= 3);
      for (const c of p.collectibles) { assert.ok(ROOMS.includes(c.room)); assert.ok(c.id && c.title && c.text); }
      assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
      const text = JSON.stringify(p).toLowerCase();
      assert.ok(!text.includes('impostor') && !text.includes('crewmate'));
    }
  });
}

test('hints: explain unreliable items, clear suspects, never clear the culprit', () => {
  for (let s = 1; s <= 50; s++) {
    const p = prepare('hard', makeRng(s * 13));
    const all = p.evidence.map((e) => e.id);
    const hinted = new Set(); const cleared = new Set();
    for (let k = 0; k < 30; k++) {
      const h = sabHint(p, all, { cleared, hinted });
      if (h.key === 'done') break;
      hinted.add(h.key);
      const m = /clears (\w+):/.exec(h.text);
      if (m) {
        const sus = p.suspects.find((x) => x.name === m[1]);
        assert.notEqual(sus.id, p.culprit);
        cleared.add(sus.id);
      }
    }
    // following hints clears every innocent
    assert.equal(cleared.size, p.suspects.length - 1, `seed ${s}`);
    assert.ok(!cleared.has(p.culprit));
    assert.match(sabHint(p, all, { cleared: new Set([p.culprit]), hinted }).text, /Re-check/);
  }
});

test('readCase handles partial collection', () => {
  const p = prepare('normal', makeRng(3));
  const r = readCase({ prepared: p, collected: [p.evidence[0].id] }, () => { throw new Error(); });
  assert.equal(r.have.length, 1);
  assert.ok(r.isHave(p.evidence[0]) && !r.isHave(p.evidence[1]));
  const h = sabHint(p, [], { cleared: new Set(), hinted: new Set() });
  assert.equal(h.key, 'missing');
  assert.equal(readCase(undefined, () => p).have.length, p.evidence.length);
  assert.ok(fits({ k: 'acc', min: 2 }, { access: 3 }));
  assert.ok(!fits({ k: 'clear', who: 'dot' }, { id: 'dot' }));
});
