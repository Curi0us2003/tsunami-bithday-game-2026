// Mission results, the photograph memory reveal, the holographic memory card, and the Memory Archive room.
import { el, esc, wait } from './dom.js';
import { photoFrame, openViewer, loadImages } from './photos.js';
import { drawLuna, drawBolt, heart, lunaThruster } from '../entities/sprites.js';
import { audio } from '../core/audio.js';
import { LEVELS, levelForMemory } from '../levels.js';
import { ACHIEVEMENTS } from '../achievements.js';

const TAU = Math.PI * 2;
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pad = (n) => String(n).padStart(2, '0');
export const missionNameFor = (i, m) => (m?.mission || LEVELS[levelForMemory(i)]?.name || '').toUpperCase();

function overlay(root, cls, html) {
  const n = el(`<div class="screen ${cls}"><div class="screen-panel">${html}</div></div>`);
  root.appendChild(n);
  requestAnimationFrame(() => n.classList.add('in'));
  return n;
}
const close = (n) => { n.classList.remove('in'); n.classList.add('out'); setTimeout(() => n.remove(), 300); };

// ------------------------------------------------------------------ results
export function resultsScreen(root, level, r, total) {
  return new Promise((res) => {
    const bonus = Object.values(r.bonus || {});
    const n = overlay(root, 'results', `
      <div class="res-head"><span>MISSION ${pad(level.index)} · COMPLETE</span><b>${esc(level.name.toUpperCase())}</b></div>
      <div class="res-body">
        <div class="res-rank rank-${r.rating}"><span>RATING</span><b>${r.rating}</b></div>
        <table class="res-table">
          <tr><th>Time</th><td>${fmt(r.seconds)}</td></tr>
          <tr><th>Errors</th><td>${r.mistakes}</td></tr>
          <tr><th>Hints used</th><td>${r.hintsUsed}</td></tr>
          <tr><th>Drone hits</th><td>${r.hits}</td></tr>
          <tr><th>Reboots</th><td>${r.restarts}</td></tr>
          ${bonus.map((b) => `<tr class="bonus ${b.achieved ? 'ok' : ''}"><th>★ ${esc(b.label)}</th><td>${b.achieved ? '✓ +200' : '—'}</td></tr>`).join('')}
          <tr class="score"><th>Score</th><td>${r.score.toLocaleString()}</td></tr>
          <tr class="total"><th>Journey total</th><td>${total.toLocaleString()}</td></tr>
        </table>
      </div>
      <button class="menu-btn primary">Restore the memory ▸</button>`);
    audio.sfx('success');
    const b = n.querySelector('button'); setTimeout(() => b.focus(), 300);
    b.addEventListener('click', () => { audio.sfx('click'); close(n); res(); });
  });
}

// ------------------------------------------------------------------ the reveal
/** Celebration → glowing fragment → it becomes the photograph → the memory card. */
export function memoryReveal(root, { index, memory, unlockedCount, total, accent, part = null }) {
  return new Promise((res) => {
    const n = el(`<div class="mreveal">
      <canvas class="mr-canvas"></canvas>
      <div class="mr-head"><span>MISSION COMPLETE · ${esc(missionNameFor(index, memory))}</span><b>MEMORY FRAGMENT ${pad(index + 1)}${part ? ` <small>· ${part[0]} OF ${part[1]}</small>` : ''}</b><em>${unlockedCount} / ${total} RESTORED</em></div>
      <div class="mr-fragment" aria-hidden="true"></div>
      <div class="mr-tap">TAP TO RESTORE THE MEMORY</div>
    </div>`);
    root.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    audio.sfx('unlock');
    const stopScene = celebrationScene(n.querySelector('.mr-canvas'), accent);
    const frag = n.querySelector('.mr-fragment');
    let done = false;
    const go = async () => {
      if (done) return; done = true;
      n.querySelector('.mr-tap').remove();
      audio.sfx('whoosh');
      frag.classList.add('morph');
      await wait(1050);
      const src = memory.photos[0];
      if (src) {
        const f = photoFrame(src, { alt: memory.title });
        f.style.cssText = 'position:absolute;inset:6px;opacity:0;transition:opacity .8s';
        frag.appendChild(f);
        requestAnimationFrame(() => { f.style.opacity = '1'; });
        audio.sfx('good');
        await wait(1500);
      } else await wait(300);
      stopScene();
      close(n);
      await memoryView(root, index, memory, { fresh: true });
      res();
    };
    n.addEventListener('click', go);
    const key = (e) => { if (['Enter', ' ', 'e', 'E'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', key, true); go(); } };
    addEventListener('keydown', key, true);
    setTimeout(() => { removeEventListener('keydown', key, true); go(); }, 3600);
  });
}

/** Luna + Bolt celebrating under drifting sparks. Returns stop(). */
function celebrationScene(canvas, accent) {
  let stopped = false;
  const t0 = performance.now();
  const sparks = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.06, s: 0.6 + Math.random() * 1.6, h: Math.random() < 0.3 }));
  const frame = (now) => {
    if (stopped || !canvas.isConnected) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (now - t0) / 1000;
    const bg = g.createRadialGradient(W / 2, H * 0.5, 10, W / 2, H * 0.5, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#1a0f2a'); bg.addColorStop(1, '#020309');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const p of sparks) {
      p.y -= p.v / 60; if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      g.globalAlpha = 0.5 + Math.sin(t * 3 + p.x * 20) * 0.3;
      if (p.h) heart(g, p.x * W, p.y * H, p.s, '#ff6fb5'); else { g.fillStyle = '#9fe9ff'; g.fillRect(p.x * W, p.y * H, p.s * 1.4, p.s * 1.4); }
    }
    g.globalAlpha = 1;
    const sc = Math.max(1.8, Math.min(3.2, H / 260)), floor = H * 0.86;
    const hop = Math.abs(Math.sin(t * 6)) * 14;
    g.fillStyle = 'rgba(255,111,181,.25)'; g.fillRect(0, floor + 20 * sc, W, 2);
    g.save(); g.globalCompositeOperation = 'lighter'; lunaThruster(g, W / 2 - 52 * sc, floor - hop, { t, moving: true }); g.restore();
    drawLuna(g, W / 2 - 52 * sc, floor - hop, { t, scale: sc, mood: 'happy', color: accent, tilt: Math.sin(t * 9) * 0.6 });
    drawBolt(g, W / 2 + 48 * sc, floor + 4 * sc, { t, scale: sc, face: -1, mood: t % 3 > 1.8 ? 'love' : 'happy', wave: true });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => { stopped = true; };
}

// ------------------------------------------------------------------ memory card
export function memoryView(root, index, m, { fresh = false, rating = null } = {}) {
  return new Promise((res) => {
    const photos = m.photos;
    const n = el(`<div class="memory" role="dialog" aria-modal="true" aria-label="${esc(m.title)}">
      <article class="mem-holo">
        <div class="mem-media"></div>
        <div class="mem-text">
          <div class="mem-num">MEMORY ${pad(index + 1)} ${fresh ? '<em>NEW</em>' : ''} ${rating ? `<span class="rank-${rating}">RATING ${rating}</span>` : ''}</div>
          <div class="mem-mission">Mission ${pad(levelForMemory(index))} · ${esc(missionNameFor(index, m))}</div>
          <h2 class="mem-title">${esc(m.title)}</h2>
          ${m.date ? `<div class="mem-date">${esc(m.date)}</div>` : ''}
          ${m.caption ? `<div class="mem-caption">${esc(m.caption)}</div>` : ''}
          <p class="mem-msg">${esc(m.message)}</p>
          <div class="mem-actions">
            ${photos.length ? `<button class="menu-btn mem-open">View photo${photos.length > 1 ? `s (${photos.length})` : ''}</button>` : ''}
            <button class="menu-btn primary mem-done">${fresh ? 'Add to the Memory Archive' : 'Close'}</button>
          </div>
        </div>
      </article>
    </div>`);
    const media = n.querySelector('.mem-media');
    let cur = 0;
    const renderMain = () => {
      media.querySelector('.mem-main')?.remove();
      const main = photos.length
        ? photoFrame(photos[cur], { alt: m.caption || m.title, photos, index: cur, title: m.title, cls: 'mem-main' })
        : el('<div class="mem-main mem-noimg">NO PHOTO</div>');
      media.prepend(main);
      media.querySelectorAll('.mem-thumbs .holo-photo').forEach((t, k) => t.classList.toggle('sel', k === cur));
      const pos = media.querySelector('.mem-pos'); if (pos) pos.textContent = `${cur + 1} / ${photos.length}`;
    };
    // carousel: arrows, ←/→, swipe, and a gentle auto-advance until she takes over
    let auto = null;
    const step = (d, user = true) => {
      if (photos.length < 2) return;
      if (user) { clearInterval(auto); auto = null; }
      cur = (cur + d + photos.length) % photos.length; renderMain(); audio.sfx('hover');
    };
    if (photos.length > 1) {
      const thumbs = el('<div class="mem-thumbs" aria-label="More photos"></div>');
      photos.forEach((p, k) => {
        const t = photoFrame(p, { alt: `${m.title} ${k + 1}` });
        t.tabIndex = 0; t.setAttribute('role', 'button'); t.setAttribute('aria-label', `Show photo ${k + 1}`);
        const pick = () => { cur = k; renderMain(); audio.sfx('hover'); };
        t.addEventListener('click', pick);
        t.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
        thumbs.appendChild(t);
      });
      media.appendChild(thumbs);
      const nav = el(`<div class="mem-nav"><button class="vw-btn mem-prev" aria-label="Previous photo">◂</button><span class="mem-pos"></span><button class="vw-btn mem-next" aria-label="Next photo">▸</button></div>`);
      nav.querySelector('.mem-prev').addEventListener('click', () => step(-1));
      nav.querySelector('.mem-next').addEventListener('click', () => step(1));
      media.appendChild(nav);
      let sx = null;
      media.addEventListener('pointerdown', (e) => { sx = e.clientX; });
      media.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 45) step(e.clientX < sx ? 1 : -1); sx = null; });
      auto = setInterval(() => { if (!document.querySelector('.viewer')) step(1, false); }, 4500);
    }
    renderMain();
    root.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    if (fresh) audio.sfx('good');
    n.querySelector('.mem-open')?.addEventListener('click', () => openViewer(photos, cur, m.title));
    const finish = () => { clearInterval(auto); removeEventListener('keydown', key, true); audio.sfx('click'); close(n); res(); };
    const key = (e) => {
      if (document.querySelector('.viewer')) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); step(e.key === 'ArrowRight' ? 1 : -1); }
    };
    addEventListener('keydown', key, true);
    const done = n.querySelector('.mem-done');
    done.addEventListener('click', finish);
    setTimeout(() => done.focus(), 250);
  });
}

// ------------------------------------------------------------------ the Memory Archive room
export function archiveRoom(root, game) {
  return new Promise(async (res) => {
    const s = game.save || { memories: [], achievements: {}, completed: {} };
    const cfg = game.cfg;
    const unlocked = new Set(s.memories);
    const total = Object.values(s.completed || {}).reduce((a, r) => a + (r.score || 0), 0);
    const n = el(`<div class="arcroom" role="dialog" aria-modal="true" aria-label="The Memory Archive">
      <canvas class="ar-canvas"></canvas>
      <div class="ar-ui">
        <header class="ar-head"><span>${esc(cfg.shipName)} · RESTRICTED · HEART CLEARANCE</span><h2>THE MEMORY ARCHIVE</h2>
          <p>${unlocked.size} of ${cfg.memories.length} memories restored · journey score ${total.toLocaleString()}</p></header>
        <div class="ar-tabs" role="tablist">
          <button class="menu-btn" role="tab" aria-selected="true" data-tab="mem">Memories</button>
          <button class="menu-btn" role="tab" aria-selected="false" data-tab="gal">Through My Eyes</button>
          <button class="menu-btn" role="tab" aria-selected="false" data-tab="ach">Achievements</button>
        </div>
        <section class="ar-grid" data-pane="mem"></section>
        <section class="ar-gal hidden" data-pane="gal"></section>
        <section class="ar-ach ach-grid hidden" data-pane="ach"></section>
      </div>
      <button class="menu-btn primary ar-close">Leave the Archive</button>
    </div>`);
    root.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    const grid = n.querySelector('.ar-grid');
    cfg.memories.forEach((m, i) => {
      const lv = levelForMemory(i), done = s.completed?.[lv];
      if (unlocked.has(i)) {
        const p = el(`<button class="ar-panel" style="--i:${i}" data-i="${i}">
          <div class="ar-meta"><span>Memory ${pad(i + 1)}</span>${done?.rating ? `<em class="rank-${done.rating}">${done.rating}</em>` : ''}</div>
          <b>${esc(m.title)}</b>
          <div class="ar-meta"><span>${esc(missionNameFor(i, m))}</span></div>
          ${m.photos.length > 1 ? `<span class="ar-count">${m.photos.length} PHOTOS</span>` : ''}
        </button>`);
        p.insertBefore(m.photos.length ? photoFrame(m.photos[0], { alt: m.title }) : el('<div class="ar-sil"><i></i></div>'), p.children[1]);
        p.addEventListener('click', async () => { audio.sfx('click'); await memoryView(root, i, m, { rating: done?.rating }); });
        grid.appendChild(p);
      } else {
        grid.appendChild(el(`<div class="ar-panel locked" style="--i:${i}">
          <div class="ar-meta"><span>Memory ${pad(i + 1)}</span><span>LOCKED</span></div>
          <div class="ar-sil"><i></i></div>
          <b>? ? ?</b>
          <div class="ar-meta"><span>Complete mission ${pad(lv)}: ${esc(LEVELS[lv].name)}</span></div>
        </div>`));
      }
    });
    if (s.finished) {
      const L = el(`<button class="ar-panel letter" style="--i:${cfg.memories.length}"><div class="ar-meta"><span>Final memory</span><em>♥</em></div><div class="ar-sil"><i style="background:rgba(255,210,74,.5)"></i></div><b>The Birthday Letter</b><div class="ar-meta"><span>Forever starts here</span></div></button>`);
      L.addEventListener('click', () => finish('letter'));
      grid.appendChild(L);
    }
    const gal = n.querySelector('.ar-gal');
    if (!s.finished) gal.innerHTML = '<p class="gal-locked">🔒 This gallery opens when the journey is complete.</p>';
    else if (!cfg.herGallery.length) gal.innerHTML = '<p class="gal-locked">No photos yet.</p>';
    else {
      gal.appendChild(el(`<p class="gal-intro">Every one of these, I clicked. You, through my eyes.</p>`));
      const wall = el('<div class="gal-wall"></div>');
      cfg.herGallery.forEach((p, k) => {
        const card = el(`<figure class="gal-item" style="--i:${k}"></figure>`);
        card.appendChild(photoFrame(p.src, { alt: p.caption || `Photo ${k + 1}`, photos: cfg.herGallery, index: k, title: 'Through My Eyes' }));
        if (p.caption) card.appendChild(el(`<figcaption>${esc(p.caption)}</figcaption>`));
        wall.appendChild(card);
      });
      gal.appendChild(wall);
    }
    n.querySelector('.ar-ach').innerHTML = Object.entries(ACHIEVEMENTS).map(([id, a]) => {
      const got = s.achievements?.[id];
      const hidden = a.hidden && !got;
      return `<div class="ach ${got ? 'got' : ''}"><b>${hidden ? '???' : esc(a.name)}</b><small>${hidden ? 'Hidden achievement' : esc(a.desc)}</small></div>`;
    }).join('');
    n.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      n.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      n.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== b.dataset.tab));
      audio.sfx('click');
    }));
    const imgs = (await loadImages(cfg.memories.filter((_, i) => unlocked.has(i)).map((m) => m.photos[0]))).filter(Boolean);
    const stopScene = archiveScene(n.querySelector('.ar-canvas'), imgs, cfg.playerAccentColor);
    const finish = (r) => { stopScene(); removeEventListener('keydown', key, true); close(n); res(r); };
    const key = (e) => {
      if (document.querySelector('.memory, .viewer')) return;
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); audio.sfx('click'); finish(); }
    };
    addEventListener('keydown', key, true);
    const cb = n.querySelector('.ar-close');
    cb.addEventListener('click', () => { audio.sfx('click'); finish(); });
    cb.focus();
  });
}

/** Background of the archive room: floating holographic photos, memory fragments, the two robots. */
function archiveScene(canvas, imgs, accent) {
  let stopped = false;
  const t0 = performance.now();
  const holos = imgs.map((img, i) => ({ img, a: (i / Math.max(1, imgs.length)) * TAU, r: 0.32 + (i % 3) * 0.06, y: 0.25 + ((i * 37) % 40) / 100, s: 0.7 + (i % 2) * 0.25 }));
  const frags = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: 0.004 + Math.random() * 0.01, s: 4 + Math.random() * 6, p: Math.random() * TAU }));
  const frame = (now) => {
    if (stopped || !canvas.isConnected) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (now - t0) / 1000;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#05030e'); bg.addColorStop(1, '#0d0a1e');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // perspective floor grid
    g.strokeStyle = 'rgba(54,226,255,.08)'; g.lineWidth = 1;
    const hz = H * 0.62;
    for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * 30, hz); g.lineTo(W / 2 + i * 180, H); g.stroke(); }
    for (let k = 0; k < 10; k++) { const y = hz + Math.pow(k / 10, 1.8) * (H - hz); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // floating holograms (dim, behind the UI)
    for (const h of holos) {
      const a = h.a + t * 0.12, x = W / 2 + Math.cos(a) * W * h.r, y = H * h.y + Math.sin(t * 0.6 + h.a) * 14;
      const depth = (Math.sin(a) + 1) / 2;
      const w = 130 * h.s * (0.7 + depth * 0.5), ratio = h.img.naturalHeight / h.img.naturalWidth || 0.75, hh = w * ratio;
      g.save(); g.globalAlpha = 0.12 + depth * 0.2; g.translate(x, y); g.transform(1, 0, Math.cos(a) * 0.15, 1, 0, 0);
      g.drawImage(h.img, -w / 2, -hh / 2, w, hh);
      g.strokeStyle = 'rgba(54,226,255,.8)'; g.lineWidth = 1.5; g.strokeRect(-w / 2, -hh / 2, w, hh);
      g.restore();
    }
    for (const f of frags) {
      f.y -= f.v / 6; if (f.y < -0.05) { f.y = 1.05; f.x = Math.random(); }
      g.save(); g.translate(f.x * W, f.y * H); g.rotate(t * 0.5 + f.p); g.globalAlpha = 0.25 + Math.sin(t * 2 + f.p) * 0.15;
      g.fillStyle = '#ff6fb5'; g.beginPath(); g.moveTo(0, -f.s); g.lineTo(f.s * 0.6, -f.s * 0.2); g.lineTo(f.s * 0.4, f.s); g.lineTo(-f.s * 0.4, f.s); g.lineTo(-f.s * 0.6, -f.s * 0.2); g.closePath(); g.fill();
      g.restore();
    }
    // Luna & Bolt browsing the archive (bottom-left, behind the close button)
    const sc = Math.max(1.4, Math.min(2.2, H / 380));
    drawLuna(g, 70 * sc, H - 46 * sc, { t, scale: sc, face: 1, mood: Math.sin(t * 0.7) > 0.7 ? 'love' : 'normal', color: accent });
    drawBolt(g, 120 * sc, H - 40 * sc, { t, scale: sc, face: 1, mood: Math.sin(t * 0.5 + 1) > 0.6 ? 'happy' : 'think' });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => { stopped = true; };
}
