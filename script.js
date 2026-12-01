(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const revealItems = document.querySelectorAll('.reveal');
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
    revealItems.forEach(el => el.classList.add('is-visible'));
  }

  const progress = document.getElementById('progressBar');
  const portrait = document.querySelector('[data-parallax]');
  const backdrop = document.querySelector('.hero-backdrop');
  const chapters = [...document.querySelectorAll('[data-chapter]')];
  const brand = document.querySelector('.brand-mascot');

  /* ---------- Mascot: flies between random empty spots and leaves a fading dashed trail ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const LIME = '#9cc835';
  const TRAIL_LIFE = 1000;   // ms until a piece of trail is fully gone
  const OBSTACLES = 'h1,h2,h3,h4,p,img,figure,li,a,span,strong,em,b,small,i,button,.note-card,.journey-media,.visual-large,.visual-side > div,.project-stage,.skill-item,.journey-details,.lazy-gallery,.sejoli-gallery,.closing-photo';

  const trailLayer = document.createElementNS(NS, 'svg');
  trailLayer.setAttribute('class', 'mascot-trail-layer');
  trailLayer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(trailLayer);

  const flyer = document.createElement('div');
  flyer.className = 'mascot-flyer';
  flyer.setAttribute('aria-hidden', 'true');
  flyer.innerHTML = '<img src="assets/mascot-jump-body.webp" alt="">';
  document.body.appendChild(flyer);

  // One resting spot per chapter. The hero has none: there the mascot sits in the header logo.
  const landings = chapters.map((section, index) => {
    if (index === 0) return null;
    const landing = document.createElement('div');
    landing.className = 'mascot-landing';
    landing.setAttribute('aria-hidden', 'true');
    landing.innerHTML = '<img src="assets/mascot-rest-body.webp" alt="">';
    section.appendChild(landing);
    return landing;
  });

  const pageX = (r) => r.left + window.scrollX;
  const pageY = (r) => r.top + window.scrollY;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  // The mascot faces right by default; on the right half of the page it faces left.
  const flipFor = (x) => (x > document.documentElement.clientWidth / 2 ? -1 : 1);

  function brandCenter() {
    if (!brand) return { x: 0, y: 0 };
    const r = brand.getBoundingClientRect();
    return { x: pageX(r) + r.width / 2, y: pageY(r) + r.height / 2 };
  }

  // Rectangles of everything that is text or a photo inside a section (page coordinates).
  function obstaclesIn(section) {
    const list = [];
    section.querySelectorAll(OBSTACLES).forEach((el) => {
      if (el.closest('.mascot-landing')) return;
      const r = el.getBoundingClientRect();
      if (r.width && r.height) {
        list.push({ l: pageX(r), t: pageY(r), r: pageX(r) + r.width, b: pageY(r) + r.height });
      }
    });
    return list;
  }

  // Random spot that touches no text or photo. Prefers what is on screen so the flight stays visible.
  function findSpot(section, w, h, obstacles) {
    const s = section.getBoundingClientRect();
    const left = pageX(s);
    const top = pageY(s);
    const bottom = top + s.height;
    const m = 12;
    const viewTop = Math.max(top, window.scrollY + 90);
    const viewBottom = Math.min(bottom, window.scrollY + window.innerHeight - 40);
    const useView = viewBottom - viewTop > h + m * 4;
    const yLo = (useView ? viewTop : top) + m;
    const yHi = (useView ? viewBottom : bottom) - h - m;
    const xLo = left + m;
    const xHi = left + s.width - w - m;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < 500; i++) {
      const x = xLo + Math.random() * Math.max(0, xHi - xLo);
      const y = yLo + Math.random() * Math.max(0, yHi - yLo);
      let score = 0;
      for (const o of obstacles) {
        const ox = Math.min(x + w + m, o.r) - Math.max(x - m, o.l);
        const oy = Math.min(y + h + m, o.b) - Math.max(y - m, o.t);
        if (ox > 0 && oy > 0) score += ox * oy;
      }
      if (score === 0) return { x, y };
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
    return best || { x: xLo, y: yLo };
  }

  // Puts a resting landing on a random empty spot. Returns its center in page coordinates.
  function placeOn(landing, section, obstacles) {
    const w = landing.offsetWidth;
    const h = landing.offsetHeight;
    const spot = findSpot(section, w, h, obstacles || obstaclesIn(section));
    const s = section.getBoundingClientRect();
    landing.style.right = 'auto';
    landing.style.left = (spot.x - pageX(s)) + 'px';
    landing.style.top = (spot.y - pageY(s)) + 'px';
    landing.style.setProperty('--tilt', (Math.random() * 16 - 8).toFixed(1) + 'deg');
    landing.style.setProperty('--flip', flipFor(spot.x + w / 2));
    return { x: spot.x + w / 2, y: spot.y + h / 2 };
  }

  function bezier(a, c, b, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y
    };
  }

  // A random bend so every flight takes a slightly different arc.
  function arcControl(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(200, len * (.2 + Math.random() * .15)) * (Math.random() < .5 ? -1 : 1);
    return { x: (a.x + b.x) / 2 - (dy / len) * bend, y: (a.y + b.y) / 2 + (dx / len) * bend };
  }

  let activeChapter = 0;
  let activeLanding = null;   // the landing the mascot is resting on right now
  let mascotAt = null;        // where the mascot rests (page coordinates)
  let flight = null;          // the flight in progress, if any
  const trail = [];           // dashed pieces; each one fades with its age
  let trailLength = 0;        // keeps the dashes continuous from piece to piece
  let loopRunning = false;
  let ticking = false;

  function syncTrailSize() {
    trailLayer.setAttribute('width', document.documentElement.scrollWidth);
    trailLayer.setAttribute('height', document.documentElement.scrollHeight);
  }

  function startLoop() {
    if (loopRunning) return;
    loopRunning = true;
    requestAnimationFrame(tick);
  }

  function moveTo(index, instant) {
    const section = chapters[index];
    const landing = landings[index];

    if (activeLanding) activeLanding.classList.remove('is-active', 'is-touchdown');
    activeLanding = null;

    if (instant || reduceMotion.matches) {
      flight = null;
      flyer.style.opacity = 0;
      if (landing) {
        mascotAt = placeOn(landing, section);
        activeLanding = landing;
        landing.classList.add('is-active');
      } else {
        mascotAt = brandCenter();
      }
      return;
    }

    const from = flight ? flight.at : (mascotAt || brandCenter());
    const to = landing ? placeOn(landing, section) : brandCenter();
    const dist = Math.hypot(to.x - from.x, to.y - from.y);

    syncTrailSize();
    flyer.style.opacity = 1;
    flight = {
      from,
      to,
      target: landing || null,
      control: arcControl(from, to),
      at: from,
      last: null,
      w: flyer.offsetWidth,
      h: flyer.offsetHeight,
      t0: performance.now(),
      duration: clamp(450 + dist * .25, 450, 800)
    };
    startLoop();
  }

  function addTrail(a, b, now) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < .5) return;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', a.x.toFixed(2));
    line.setAttribute('y1', a.y.toFixed(2));
    line.setAttribute('x2', b.x.toFixed(2));
    line.setAttribute('y2', b.y.toFixed(2));
    line.setAttribute('stroke', LIME);
    line.setAttribute('stroke-width', window.innerWidth <= 720 ? 2.5 : 3.5);
    line.setAttribute('stroke-dasharray', '7 9');
    line.setAttribute('stroke-dashoffset', trailLength.toFixed(2));
    trailLayer.appendChild(line);
    trail.push({ el: line, born: now });
    trailLength += len;
  }

  function fadeTrail(now) {
    for (let i = 0; i < trail.length;) {
      const age = now - trail[i].born;
      if (age >= TRAIL_LIFE) {
        trail[i].el.remove();
        trail.splice(i, 1);
      } else {
        trail[i].el.setAttribute('stroke-opacity', (1 - age / TRAIL_LIFE).toFixed(3));
        i++;
      }
    }
  }

  function land(f) {
    flight = null;
    flyer.style.opacity = 0;
    mascotAt = f.to;
    if (f.target) {
      activeLanding = f.target;
      f.target.classList.remove('is-touchdown');
      void f.target.offsetWidth; // restart the squish animation
      f.target.classList.add('is-active', 'is-touchdown');
    }
  }

  function tick(now) {
    if (flight) {
      const f = flight;
      const raw = clamp((now - f.t0) / f.duration, 0, 1);
      const pt = bezier(f.from, f.control, f.to, easeOut(raw));
      if (f.last) addTrail(f.last, pt, now);
      const dx = f.last ? pt.x - f.last.x : 0;
      f.last = pt;
      f.at = pt;
      const lean = clamp(dx * 1.2, -16, 16) + Math.sin(raw * Math.PI * 6) * 4;
      flyer.style.transform = `translate(${(pt.x - f.w / 2).toFixed(1)}px, ${(pt.y - f.h / 2).toFixed(1)}px) rotate(${lean.toFixed(1)}deg) scaleX(${flipFor(pt.x)})`;
      if (raw >= 1) land(f);
    }
    fadeTrail(now);
    if (flight || trail.length) requestAnimationFrame(tick);
    else loopRunning = false;
  }

  // If the page layout changed under a resting mascot, move it to a new empty spot.
  function keepMascotClear() {
    if (flight || !activeLanding) return;
    const section = chapters[activeChapter];
    const obstacles = obstaclesIn(section);
    const r = activeLanding.getBoundingClientRect();
    const l = pageX(r);
    const t = pageY(r);
    const rr = l + r.width;
    const b = t + r.height;
    const m = 10;
    const covered = obstacles.some(o =>
      Math.min(rr + m, o.r) - Math.max(l - m, o.l) > 0 &&
      Math.min(b + m, o.b) - Math.max(t - m, o.t) > 0);
    mascotAt = covered ? placeOn(activeLanding, section, obstacles) : { x: l + r.width / 2, y: t + r.height / 2 };
  }

  /* ---------- Scroll: progress bar, parallax, and chapter changes ---------- */
  function updateScroll(initial = false) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    if (backdrop && !reduceMotion.matches) {
      backdrop.style.setProperty('--hero-drift', `${Math.min(105, window.scrollY * .12)}px`);
    }
    if (portrait && !reduceMotion.matches && window.innerWidth > 720) {
      const scene = portrait.parentElement.getBoundingClientRect();
      if (scene.bottom > 0 && scene.top < window.innerHeight) {
        const offset = Math.max(-42, Math.min(42, -scene.top * Number(portrait.dataset.parallax)));
        portrait.style.setProperty('--parallax-y', `${offset}px`);
      }
    }
    const chapterLine = window.innerHeight * .7;
    let nextChapter = 0;
    chapters.forEach((chapter, index) => {
      if (chapter.getBoundingClientRect().top <= chapterLine) nextChapter = index;
    });
    if (initial) {
      activeChapter = nextChapter;
      moveTo(nextChapter, true);
    } else if (nextChapter !== activeChapter) {
      activeChapter = nextChapter;
      moveTo(nextChapter, false);
    }
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(() => updateScroll()); ticking = true; }
  }, { passive: true });

  let resizeTimer;
  window.addEventListener('resize', () => {
    updateScroll();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(keepMascotClear, 250);
  }, { passive: true });

  reduceMotion.addEventListener?.('change', () => {
    revealItems.forEach(el => el.classList.add('is-visible'));
    if (reduceMotion.matches && portrait) portrait.style.setProperty('--parallax-y', '0px');
    if (reduceMotion.matches && backdrop) backdrop.style.setProperty('--hero-drift', '0px');
  });

  /* ---------- Hero background: self-contained canvas net ---------- */
  const heroNet = document.querySelector('.hero-vanta');
  let netEffect = null;
  if (heroNet && !reduceMotion.matches && window.VANTA && window.VANTA.NET) {
    try {
      netEffect = window.VANTA.NET({
        el: heroNet,
        color: 0x71972f,
        backgroundAlpha: 0,
        points: window.innerWidth <= 720 ? 9 : 11,
        maxDistance: 20,
        spacing: window.innerWidth <= 720 ? 21 : 18,
        mouseControls: true,
        touchControls: false,
        gyroControls: false
      });
      reduceMotion.addEventListener?.('change', () => {
        if (reduceMotion.matches && netEffect) {
          netEffect.destroy();
          netEffect = null;
        }
      });
    } catch (error) {
      heroNet.replaceChildren();
    }
  }
  if (heroNet && !reduceMotion.matches && !netEffect) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none';
    heroNet.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, nodes = [], frame = 0;
    const pointer = {x:-9999,y:-9999};
    function sizeNet() {
      const r = heroNet.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = r.width; height = r.height;
      canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const count = Math.min(78, Math.max(25, Math.round(width*height/17000)));
      nodes = Array.from({length:count}, () => ({x:Math.random()*width,y:Math.random()*height,dx:(Math.random()-.5)*.22,dy:(Math.random()-.5)*.22}));
    }
    sizeNet();
    window.addEventListener('resize', sizeNet, {passive:true});
    heroNet.parentElement.addEventListener('pointermove', e => {
      const r = heroNet.getBoundingClientRect(); pointer.x=e.clientX-r.left; pointer.y=e.clientY-r.top;
    }, {passive:true});
    heroNet.parentElement.addEventListener('pointerleave', () => {pointer.x=-9999;pointer.y=-9999});
    function drawNet() {
      frame = requestAnimationFrame(drawNet);
      if (document.hidden || heroNet.getBoundingClientRect().bottom < 0) return;
      ctx.clearRect(0,0,width,height);
      for (const n of nodes) {
        n.x += n.dx; n.y += n.dy;
        if (n.x<0 || n.x>width) n.dx *= -1;
        if (n.y<0 || n.y>height) n.dy *= -1;
        const ox=pointer.x-n.x, oy=pointer.y-n.y;
        if (ox*ox+oy*oy < 10000) {n.x-=ox*.0008;n.y-=oy*.0008;}
      }
      for (let i=0;i<nodes.length;i++) {
        const a=nodes[i];
        for (let j=i+1;j<nodes.length;j++) {
          const b=nodes[j], dx=a.x-b.x, dy=a.y-b.y, d2=dx*dx+dy*dy;
          if (d2<18000) {
            ctx.strokeStyle='rgba(129,163,49,'+((1-Math.sqrt(d2)/134)*.21).toFixed(3)+')';
            ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
          }
        }
        ctx.fillStyle='rgba(145,184,55,.28)';ctx.beginPath();ctx.arc(a.x,a.y,1.4,0,Math.PI*2);ctx.fill();
      }
    }
    drawNet();
    reduceMotion.addEventListener?.('change', () => {if(reduceMotion.matches){cancelAnimationFrame(frame);heroNet.remove();}});
  } else if (heroNet && !netEffect) heroNet.remove();

  updateScroll(true);
})();

