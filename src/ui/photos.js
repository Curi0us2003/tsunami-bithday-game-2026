// Photographs: holographic frames, graceful fallbacks for missing files, and a
// fullscreen cinematic viewer with keyboard / swipe navigation. Aspect ratios are preserved.
import { el, esc } from './dom.js';
import { audio } from '../core/audio.js';

/** A framed photo that never shows a broken image. Click opens the viewer (when `photos` given). */
export function photoFrame(src, { alt = '', photos = null, index = 0, title = '', cls = '' } = {}) {
  const fig = el(`<figure class="holo-photo ${cls} loading">
    <span class="hp-corner a"></span><span class="hp-corner b"></span><span class="hp-corner c"></span><span class="hp-corner d"></span>
    <div class="hp-missing"><b>PHOTO NOT FOUND</b><small>${esc(src || 'no file set')}</small></div>
  </figure>`);
  if (!src) { fig.classList.replace('loading', 'missing'); return fig; }
  const img = new Image();
  img.alt = alt;
  img.decoding = 'async';
  img.onload = () => {
    fig.classList.remove('loading');
    fig.classList.add(img.naturalHeight > img.naturalWidth * 1.08 ? 'portrait' : 'landscape');
  };
  img.onerror = () => { fig.classList.replace('loading', 'missing'); img.remove(); };
  img.src = src;
  fig.prepend(img);
  if (photos?.length) {
    fig.tabIndex = 0;
    fig.setAttribute('role', 'button');
    fig.setAttribute('aria-label', `Open photo ${index + 1} of ${photos.length}`);
    const open = () => openViewer(photos, index, title);
    fig.addEventListener('click', open);
    fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  }
  return fig;
}

/** Fullscreen viewer. `photos` = urls or { src, caption }. Resolves when closed. */
export function openViewer(photos, start = 0, title = '', { autoplay = 0 } = {}) {
  return new Promise((res) => {
    let i = start;
    const n = el(`<div class="viewer" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div class="vw-stage"></div>
      <div class="vw-bar"><span class="vw-title">${esc(title)}</span><span class="vw-pos"></span></div>
      <p class="vw-cap" hidden></p>
      <button class="vw-btn vw-prev" aria-label="Previous photo">◂</button>
      <button class="vw-btn vw-next" aria-label="Next photo">▸</button>
      <button class="vw-btn vw-close" aria-label="Close viewer">✕</button>
    </div>`);
    document.body.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    const stage = n.querySelector('.vw-stage');
    const multi = photos.length > 1;
    n.querySelector('.vw-prev').hidden = !multi;
    n.querySelector('.vw-next').hidden = !multi;
    const show = (dir = 0) => {
      stage.innerHTML = '';
      const p = photos[i], src = typeof p === 'string' ? p : p.src, cap = typeof p === 'string' ? '' : p.caption || '';
      const f = photoFrame(src, { alt: cap || `${title} — photo ${i + 1}`, cls: 'vw-photo' });
      const capEl = n.querySelector('.vw-cap');
      capEl.textContent = cap; capEl.hidden = !cap;
      if (dir) f.classList.add(dir > 0 ? 'from-right' : 'from-left');
      stage.appendChild(f);
      n.querySelector('.vw-pos').textContent = multi ? `${i + 1} / ${photos.length}` : '';
    };
    const go = (d) => { if (!multi) return; i = (i + d + photos.length) % photos.length; audio.sfx('hover'); show(d); };
    const timer = autoplay && multi ? setInterval(() => go(1), autoplay) : null;
    const close = () => {
      clearInterval(timer);
      removeEventListener('keydown', key, true);
      n.classList.remove('in'); n.classList.add('out');
      setTimeout(() => n.remove(), 250);
      res();
    };
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      else if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); go(1); }
      else if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); go(-1); }
    };
    addEventListener('keydown', key, true);
    n.querySelector('.vw-prev').onclick = () => go(-1);
    n.querySelector('.vw-next').onclick = () => go(1);
    n.querySelector('.vw-close').onclick = close;
    n.addEventListener('click', (e) => { if (e.target === n || e.target === stage) close(); });
    let sx = null;
    stage.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    stage.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 45) go(e.clientX < sx ? 1 : -1); sx = null; });
    show();
    audio.sfx('whoosh');
    n.querySelector('.vw-close').focus();
  });
}

/** Preload images (for the finale holograms). Resolves to HTMLImageElements; missing ones are skipped. */
export function loadImages(urls) {
  return Promise.all(urls.map((u) => new Promise((r) => {
    if (!u) return r(null);
    const img = new Image();
    img.onload = () => r(img);
    img.onerror = () => r(null);
    img.src = u;
  })));
}
