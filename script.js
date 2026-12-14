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

  function setMenu(open) {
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
      toggle.focus();
    }
  });

  /* ---------- Manifesto: wrap every word so it can light up ---------- */
  const manifesto = document.querySelector('.manifesto');
  const words = [];
  if (manifesto) {
    const text = manifesto.querySelector('.manifesto-text');
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const span = document.createElement('span');
        span.className = 'w';
        span.textContent = part;
        frag.append(span);
        words.push(span);
      });
      node.replaceWith(frag);
    });
  }

  // How many words are lit for a given scroll progress through the pinned manifesto.
  // progress: 0 when the section reaches the top of the screen, 1 when it is about to leave.
  // total: number of words. The caller rounds and clamps the result.
  function litWordCount(progress, total) {
    // Finish at 80% so the whole sentence stays readable before the section scrolls away.
    const t = clamp((progress - .05) / .75, 0, 1);
    return (1 - (1 - t) * (1 - t)) * total; // ease-out: fast start, slower toward the last words
  }

  function lightWords() {
    if (!manifesto || !words.length) return;
    let count = words.length;
    if (!reduceMotion.matches) {
      const r = manifesto.getBoundingClientRect();
      const travel = r.height - window.innerHeight;
      const progress = travel > 0 ? clamp(-r.top / travel, 0, 1) : 1;
      count = clamp(Math.round(litWordCount(progress, words.length)), 0, words.length);
    }
    words.forEach((w, i) => w.classList.toggle('is-lit', i < count));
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

  /* ---------- Scroll: progress bar, photo drift, manifesto ---------- */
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
    lightWords();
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
