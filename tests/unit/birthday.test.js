import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBirthday, isBirthday, nextBirthdayMidnight, BirthdayClock } from '../../src/core/birthday.js';
import { HAPPY_BIRTHDAY } from '../../src/entities/party.js';

test('birthday date comes from the config text', () => {
  assert.deepEqual(parseBirthday('27th December'), { day: 27, month: 12 });
  assert.deepEqual(parseBirthday('27 Dec 2027'), { day: 27, month: 12 });
  assert.deepEqual(parseBirthday('27/12'), { day: 27, month: 12 });
  assert.deepEqual(parseBirthday('3rd March'), { day: 3, month: 3 });
  assert.deepEqual(parseBirthday(''), { day: 27, month: 12 }, 'falls back to 27 December');
});

test('party mode is the whole of 27 December, every year', () => {
  const bd = { day: 27, month: 12 };
  assert.ok(isBirthday(new Date(2026, 11, 27, 0, 0, 0), bd));
  assert.ok(isBirthday(new Date(2026, 11, 27, 23, 59, 59), bd));
  assert.ok(isBirthday(new Date(2031, 11, 27, 12, 0, 0), bd));
  assert.ok(!isBirthday(new Date(2026, 11, 26, 23, 59, 59), bd));
  assert.ok(!isBirthday(new Date(2026, 11, 28, 0, 0, 0), bd));
});

test('next midnight: tonight on the eve, next year once the day has started', () => {
  const bd = { day: 27, month: 12 };
  assert.equal(nextBirthdayMidnight(new Date(2026, 11, 26, 23, 0), bd).getTime(), new Date(2026, 11, 27).getTime());
  assert.equal(nextBirthdayMidnight(new Date(2026, 11, 27, 9, 0), bd).getTime(), new Date(2027, 11, 27).getTime());
});

function clockAt(date, cb) {
  const c = new BirthdayClock({ birthdayDate: '27th December' }, cb);
  const set = (d) => { c.offset = d.getTime() - Date.now(); };
  set(date);
  c.party = isBirthday(c.now(), c.bd);
  return { c, set };
}

test('countdown in the last hour, then the celebration exactly once at 12:00 AM', () => {
  const ev = { counts: [], midnight: 0, party: [] };
  const { c, set } = clockAt(new Date(2026, 11, 26, 23, 59, 50), { onCountdown: (s) => ev.counts.push(s), onMidnight: () => ev.midnight++, onParty: (on) => ev.party.push(on) });
  for (let s = 0; s <= 14; s++) { set(new Date(2026, 11, 26, 23, 59, 50 + s)); c.tick(); }
  assert.ok(ev.counts.includes(10) && ev.counts.includes(1), 'counts down');
  assert.equal(ev.midnight, 1, 'celebrates once');
  assert.deepEqual(ev.party, [true], 'party mode switches on at midnight');
  set(new Date(2026, 11, 28, 0, 0, 1)); c.tick();
  assert.deepEqual(ev.party, [true, false], 'and off the day after');
});

test('a sleepy (throttled) tab still catches midnight', () => {
  let midnight = 0;
  const { c, set } = clockAt(new Date(2026, 11, 26, 23, 59, 20), { onMidnight: () => midnight++ });
  c.tick();
  set(new Date(2026, 11, 27, 0, 0, 15)); c.tick();   // a minute-long gap
  assert.equal(midnight, 1);
});

test('the Happy Birthday tune is complete (25 notes)', () => {
  assert.equal(HAPPY_BIRTHDAY.length, 25);
});
