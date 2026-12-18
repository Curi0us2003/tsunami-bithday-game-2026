// Her birthday, every year: party mode all day, a countdown on the eve, and a celebration at
// 12:00 AM. Uses the device's local time. The day comes from `birthdayDate` in the config
// ("27th December" → 27 / 12).
//
// Testing: ?bday=1 → it's the birthday now · ?bday=soon → midnight arrives in 15 seconds.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "27th December" / "27 Dec 2027" / "27/12" → { day: 27, month: 12 } (defaults to 27 December) */
export function parseBirthday(text) {
  const s = String(text || '').toLowerCase();
  const num = s.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})/);
  if (num) return { day: +num[1], month: +num[2] };
  const day = s.match(/(\d{1,2})(st|nd|rd|th)?/);
  const mi = MONTHS.findIndex((m) => s.includes(m));
  if (day && mi >= 0) return { day: +day[1], month: mi + 1 };
  return { day: 27, month: 12 };
}

export const isBirthday = (date, bd) => date.getDate() === bd.day && date.getMonth() + 1 === bd.month;

/** the next 12:00 AM that starts her birthday (today's if it is still ahead) */
export function nextBirthdayMidnight(now, bd) {
  let d = new Date(now.getFullYear(), bd.month - 1, bd.day, 0, 0, 0, 0);
  if (d.getTime() <= now.getTime()) d = new Date(now.getFullYear() + 1, bd.month - 1, bd.day, 0, 0, 0, 0);
  return d;
}

/**
 * Watches the clock. Callbacks:
 *   onCountdown(secondsLeft) — during the last hour before midnight (every second)
 *   onMidnight()            — the moment her birthday begins
 *   onParty(on)             — whenever party mode switches on / off
 */
export class BirthdayClock {
  constructor(cfg, { onCountdown, onMidnight, onParty } = {}) {
    this.bd = parseBirthday(cfg.birthdayDate);
    this.cb = { onCountdown, onMidnight, onParty };
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('bday') : null;
    this.offset = 0;   // ms added to the real clock (tests only)
    if (q === '1') {   // pretend it's 10:00 AM on her birthday
      const n = new Date(), b = new Date(n.getFullYear(), this.bd.month - 1, this.bd.day, 10, 0, 0);
      this.offset = b.getTime() - n.getTime();
    } else if (q === 'soon') {   // pretend midnight is 15 seconds away
      const n = new Date(), m = nextBirthdayMidnight(n, this.bd);
      this.offset = m.getTime() - 15000 - n.getTime();
    }
    this.party = isBirthday(this.now(), this.bd);
    this.lastLeft = null;
  }
  now() { return new Date(Date.now() + this.offset); }
  get year() { return this.now().getFullYear(); }
  start() {
    this.tick();
    this.timer = setInterval(() => this.tick(), 250);
  }
  tick() {
    const now = this.now();
    const party = isBirthday(now, this.bd);
    if (party !== this.party) { this.party = party; this.cb.onParty?.(party); }
    const left = Math.ceil((nextBirthdayMidnight(now, this.bd).getTime() - now.getTime()) / 1000);
    if (left <= 3600 && left !== this.lastLeft) this.cb.onCountdown?.(left);
    // crossing midnight: yesterday we were counting down, now it's the day
    if (this.lastLeft != null && this.lastLeft <= 90 && party && left > 3600) this.cb.onMidnight?.();
    this.lastLeft = left;
  }
}

// ---- "seen this year" (the big celebration plays once per birthday)
const KEY = 'echoes-birthday-seen';
export function celebratedThisYear(year) { try { return localStorage.getItem(KEY) === String(year); } catch { return false; } }
export function markCelebrated(year) { try { localStorage.setItem(KEY, String(year)); } catch { /* fine */ } }
