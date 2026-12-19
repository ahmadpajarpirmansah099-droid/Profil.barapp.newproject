(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ---------- Reveal on scroll ---------- */
  const revealItems = document.querySelectorAll('.reveal');
  const revealAll = () => revealItems.forEach(el => el.classList.add('is-visible'));
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .08, rootMargin: '0px 0px 40px 0px' });
    revealItems.forEach(el => observer.observe(el));
  } else {
    revealAll();
  }

  /* ---------- Fullscreen menu ---------- */
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('menu');
  const behindMenu = [document.getElementById('main'), document.querySelector('.site-footer')];

  let opener = null; // what had focus when the menu opened (the header button, or the room's Menu spot)
  function setMenu(open) {
    if (open && !menu.classList.contains('is-open')) opener = document.activeElement === document.body ? null : document.activeElement;
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr-only').textContent = open ? 'Tutup menu' : 'Buka menu';
    behindMenu.forEach(el => { if (el) el.inert = open; });
    if (open) menu.querySelector('a').focus();
  }
  toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) {
      setMenu(false);
      // Back to what opened it. The room's Menu spot stays hidden for a moment while the camera leaves the board,
      // so keep trying for up to a second; nothing focusable (a click on the room) means the header button.
      const t0 = performance.now(), back = () => {
        if (!opener) { toggle.focus(); return; }
        opener.focus();
        if (document.activeElement === opener) return;
        if (performance.now() - t0 < 1000) requestAnimationFrame(back); else toggle.focus();
      };
      back();
    }
  });

  /* ---------- 3D room intro: room.js shows a closed cube and opens the room when it is clicked ---------- */
  if (document.querySelector('.room-intro')) {
    // No WebGL or the CDN is down: .no-3d turns the page back into a title screen and stacked sections.
    import('./room.js?v=6')
      .then(m => m.mountRoom({ reduceMotion, menu: { set: setMenu, isOpen: () => menu.classList.contains('is-open') } }))
      .catch(() => document.documentElement.classList.add('no-3d'));
  }

  /* ---------- 3D tilt: photos and cards lean toward the pointer (mouse only) ---------- */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      if (!finePointer.matches || reduceMotion.matches) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5;
      const y = (e.clientY - r.top) / r.height - .5;
      el.style.setProperty('--ry', (x * 12).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (y * -12).toFixed(2) + 'deg');
      el.style.setProperty('--gx', ((x + .5) * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', ((y + .5) * 100).toFixed(1) + '%');
      el.classList.add('is-tilting');
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-tilting');
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    });
  });

  /* ---------- Scroll: progress bar, photo drift ---------- */
  const progressBar = document.getElementById('progressBar');
  const drifters = [...document.querySelectorAll('[data-drift]')];
  const shiftScene = document.querySelector('.shift-scene');
  let ticking = false;

  function updateScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    if (!reduceMotion.matches) {
      const distance = window.innerWidth <= 760 ? 16 : 32;
      drifters.forEach((img) => {
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        const p = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height), 0, 1);
        img.style.setProperty('--drift', ((p - .5) * distance).toFixed(1) + 'px');
      });
    }
    // Change pose as the illustration passes the middle of the screen on the way to Barapp.
    if (shiftScene && !reduceMotion.matches) {
      const r = shiftScene.getBoundingClientRect();
      shiftScene.classList.toggle('at-laptop', r.top + r.height / 2 < window.innerHeight * .53);
    } else {
      shiftScene?.classList.remove('at-laptop');
    }
    ticking = false;
  }

  const requestUpdate = () => {
    if (!ticking) { requestAnimationFrame(updateScroll); ticking = true; }
  };
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate, { passive: true });

  reduceMotion.addEventListener?.('change', () => {
    revealAll();
    if (reduceMotion.matches) drifters.forEach(img => img.style.removeProperty('--drift'));
    updateScroll();
  });

  updateScroll();
})();
