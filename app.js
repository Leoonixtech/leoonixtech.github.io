(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ───────── Icon font ready (avoid ligature-text flash) ───────── */
  const iconsReady = () => root.classList.add('icons-ready');
  if (document.fonts && document.fonts.load) {
    document.fonts.load('24px "Material Symbols Rounded"').then(iconsReady, iconsReady);
    setTimeout(iconsReady, 2500);
  } else iconsReady();

  const nameEl = $('#siteName');

  /* ───────── Section navigation with smooth transitions ───────── */
  const order = ['about', 'projects', 'daily'];
  const tabs = Object.fromEntries($$('.menu a').map(a => [a.dataset.target, a]));
  const panels = Object.fromEntries(order.map(id => [id, $('#panel-' + id)]));
  const indicator = $('#indicator');
  let current = null;
  let cleanup = null;
  let resizeTimer = null;

  function moveIndicator(id, animate = true) {
    const a = tabs[id];
    if (!a) return;
    indicator.classList.toggle('no-anim', !animate);
    indicator.style.width = a.offsetWidth + 'px';
    indicator.style.height = a.offsetHeight + 'px';
    indicator.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    if (!animate) { indicator.offsetWidth; indicator.classList.remove('no-anim'); }
  }

  function show(id, first = false) {
    if (!panels[id]) id = 'about';
    if (id === current) return;

    const prev = current;
    const dir = prev ? Math.sign(order.indexOf(id) - order.indexOf(prev)) : 1;
    const next = panels[id];
    const stage = $('.stage');
    const h0 = stage.offsetHeight;
    clearTimeout(resizeTimer);
    stage.classList.remove('is-resizing');
    stage.style.height = '';
    clearTimeout(cleanup);
    // reset any stale animation state
    order.forEach(k => {
      if (k !== id && k !== prev) panels[k].classList.remove('is-active', 'is-entering', 'is-leaving');
    });

    if (prev) {
      const old = panels[prev];
      old.style.setProperty('--dx', dir * 64 + 'px');
      old.classList.remove('is-active', 'is-entering');
      old.classList.add('is-leaving');
    }

    next.style.setProperty('--dx', dir * 64 + 'px');
    next.classList.remove('is-leaving');
    // restart the entering animation even when re-activating a panel
    next.classList.remove('is-entering');
    void next.offsetWidth;
    next.classList.add('is-active', 'is-entering');

    // smoothly animate the card height between pages (no wasted space)
    if (prev && !reduceMotion) {
      const h1 = stage.offsetHeight;
      if (h0 !== h1) {
        stage.style.height = h0 + 'px';
        void stage.offsetHeight;
        stage.classList.add('is-resizing');
        stage.style.height = h1 + 'px';
        resizeTimer = setTimeout(() => {
          stage.classList.remove('is-resizing');
          stage.style.height = '';
        }, 650);
      }
    }
    cleanup = setTimeout(() => {
      order.forEach(k => panels[k].classList.remove('is-leaving'));
      next.classList.remove('is-entering');
    }, 1400);

    order.forEach(k => {
      const sel = k === id;
      tabs[k].setAttribute('aria-selected', sel);
      tabs[k].tabIndex = sel ? 0 : -1;
    });
    moveIndicator(id, !first && !reduceMotion);

    // phones: bring the new page into view if the user was scrolled down
    if (!first && matchMedia('(max-width: 800px)').matches) {
      const top = stage.getBoundingClientRect().top + scrollY - 10;
      if (scrollY > top) scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    document.title = `${panels[id].dataset.title} · ${nameEl.textContent.trim()}`;
    current = id;
  }

  const fromHash = () => (location.hash || '#about').slice(1);
  addEventListener('hashchange', () => show(fromHash()));
  addEventListener('resize', () => moveIndicator(current, false));
  document.fonts && document.fonts.ready.then(() => moveIndicator(current, false));

  // Arrow-key navigation inside the tab list
  $('#menu').addEventListener('keydown', e => {
    const i = order.indexOf(current);
    let n = null;
    if (['ArrowDown', 'ArrowRight'].includes(e.key)) n = (i + 1) % order.length;
    if (['ArrowUp', 'ArrowLeft'].includes(e.key)) n = (i - 1 + order.length) % order.length;
    if (n === null) return;
    e.preventDefault();
    location.hash = order[n];
    tabs[order[n]].focus();
  });

  show(fromHash(), true);

  /* ───────── Theme menu (mode + colour) ───────── */
  const metaTheme = $('meta[name="theme-color"]');
  function syncControls() {
    $$('[data-setting]').forEach(group => {
      const key = group.dataset.setting;
      $$('[role="radio"]', group).forEach(b => {
        const on = b.dataset.value === root.dataset[key];
        b.setAttribute('aria-checked', on);
        b.tabIndex = on ? 0 : -1;
      });
    });
    metaTheme.content = getComputedStyle(document.body).backgroundColor;
  }

  function setTheme(key, value) {
    if (root.dataset[key] === value) return;
    const apply = () => {
      root.dataset[key] = value;
      try { localStorage.setItem('bio-' + key, value); } catch (e) {}
      syncControls();
    };
    if (document.startViewTransition && !reduceMotion) document.startViewTransition(apply);
    else apply();
  }

  $$('[data-setting]').forEach(group => {
    group.addEventListener('click', e => {
      const b = e.target.closest('[role="radio"]');
      if (b) setTheme(group.dataset.setting, b.dataset.value);
    });
  });
  syncControls();
  // keep the indicator tint in sync after theme swap
  new MutationObserver(() => moveIndicator(current, false)).observe(root, { attributes: true });

  /* ───────── Clock + status bar ───────── */
  const hh = $('#hh'), mm = $('#mm'), ss = $('#ss'), sb = $('#sbTime'), clockCard = $('.clock-card');
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    const d = new Date();
    sb.textContent = `${d.getHours()}:${pad(d.getMinutes())}`;
    if (!clockCard.offsetParent) return;          // clock is desktop-only, skip work when hidden
    hh.textContent = pad(d.getHours());
    mm.textContent = pad(d.getMinutes());
    ss.textContent = pad(d.getSeconds());
  }
  tick();
  setInterval(tick, 1000);
})();
