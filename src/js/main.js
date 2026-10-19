// Site behavior. Vanilla ES module, no dependencies.
//   Theme toggle · header states · menu panel · dialogs + forms
//   card parallax · hero slideshow · disciplines slider · reveal on scroll · image fade-in · loading bar + page fades

const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const desktop = window.matchMedia('(min-width: 1024px)');

const onScroll = (fn) => {
  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fn(); });
  }, { passive: true });
  window.addEventListener('resize', fn);
  fn();
};

// ---------- Scroll lock (menu, dialogs, disciplines slider) ----------
const locks = new Set();
function lockScroll(key, on) {
  on ? locks.add(key) : locks.delete(key);
  root.classList.toggle('is-locked', locks.size > 0);
}

// ---------- Color helpers ----------
// Accepts #rgb, #rrggbb or rgb()/rgba(); returns [r, g, b] or the fallback.
function parseColor(value, fallback) {
  const v = value.trim();
  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }
  m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  return m ? m.slice(1, 4).map(Number) : fallback;
}
const mixColor = (a, b, t) => `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * t)).join(',')})`;

// ---------- Theme toggle ----------
// Light is the default; dark is remembered in localStorage (applied before paint
// by the inline script in base.njk). Fires 'themechange' on <html> when switched.
function initTheme() {
  const buttons = document.querySelectorAll('[data-theme-toggle]');
  const sync = () => {
    const dark = root.dataset.theme === 'dark';
    buttons.forEach((b) => b.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`));
  };
  buttons.forEach((b) => b.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    // Switch with transitions off so everything (e.g. the header's color fade) changes at once.
    root.classList.add('theme-switching');
    if (dark) root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    void document.body.offsetHeight; // apply the new colors before transitions come back
    root.classList.remove('theme-switching');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
    sync();
    root.dispatchEvent(new Event('themechange'));
  }));
  sync();
}

// ---------- Header ----------
function initHeader() {
  const header = document.querySelector('[data-header]');
  if (!header) return;
  const hero = document.querySelector('[data-hero]');
  const pageHero = document.querySelector('[data-page-hero]');
  const tokens = getComputedStyle(document.documentElement);
  const fromColor = parseColor(tokens.getPropertyValue('--color-on-media'), [255, 255, 255]);
  let toColor = parseColor(tokens.getPropertyValue('--color-ink'), [19, 19, 15]);
  let lastY = window.scrollY;
  let travel = 0; // distance scrolled in the current direction (+ down, - up)

  const update = () => {
    const y = window.scrollY;
    const h = header.offsetHeight;

    if (hero && desktop.matches) {
      // Desktop homepage: progress through the hero drives position and color
      // continuously; the background fills in once the hero is fully past.
      const progress = Math.max(0, Math.min(1, y / hero.offsetHeight));
      header.style.setProperty('--header-offset', progress.toFixed(4));
      header.style.setProperty('--header-color', mixColor(fromColor, toColor, progress));
      header.toggleAttribute('data-solid', progress >= 1);
    } else if (hero) {
      // Smaller screens: header is fixed at the top; solid once the hero is behind it.
      header.style.removeProperty('--header-offset');
      header.style.removeProperty('--header-color');
      const solid = y >= hero.offsetHeight - h * 1.5 - 1;
      header.toggleAttribute('data-solid', solid);
    } else if (!locks.size) {
      // Inner pages: tuck away while scrolling down, return on scroll up.
      // Over a product hero the header stays transparent until the hero is past.
      // A hero can say it's gone sooner than its height (data-hero-scroll, e.g. in the Disciplines slider).
      if (pageHero) header.toggleAttribute('data-solid', y >= (Number(pageHero.dataset.heroScroll) || pageHero.offsetHeight) - h);
      // Waits for a deliberate scroll in one direction, so small wobbles don't flick it.
      const delta = y - lastY;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (y <= h) header.removeAttribute('data-collapsed');
      else if (travel > 12) header.setAttribute('data-collapsed', '');
      else if (travel < -24) header.removeAttribute('data-collapsed');
      // Lets sticky elements below the header (e.g. the Work subnav) follow it.
      root.classList.toggle('header-collapsed', header.hasAttribute('data-collapsed'));
    }
    lastY = y;
  };
  onScroll(update);
  // The homepage header blends toward the ink color, which differs per theme.
  root.addEventListener('themechange', () => {
    toColor = parseColor(getComputedStyle(root).getPropertyValue('--color-ink'), toColor);
    update();
  });
}

// ---------- Focus trap ----------
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])';
function trapFocus(container, event) {
  if (event.key !== 'Tab') return;
  const items = [...container.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
  else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
}

// ---------- Menu panel ----------
function initNav() {
  const nav = document.querySelector('[data-nav]');
  const opener = document.querySelector('[data-nav-open]');
  if (!nav || !opener) return;
  const panel = nav.querySelector('.nav__panel');

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    nav.setAttribute('aria-hidden', String(!open));
    opener.setAttribute('aria-expanded', String(open));
    lockScroll('nav', open);
    if (open) setTimeout(() => nav.querySelector('.nav__close')?.focus({ preventScroll: true }), 50);
    else opener.focus({ preventScroll: true });
  };

  opener.addEventListener('click', () => setOpen(true));
  nav.querySelectorAll('[data-nav-close]').forEach((el) => el.addEventListener('click', () => setOpen(false)));
  nav.addEventListener('keydown', (e) => (e.key === 'Escape' ? setOpen(false) : trapFocus(panel, e)));
  // Opening a dialog from the menu closes the menu first.
  nav.addEventListener('click', (e) => { if (e.target.closest('[data-dialog-open]')) setOpen(false); });
}

// ---------- Dialogs + forms ----------
function initDialogs() {
  const dialogs = document.querySelectorAll('[data-dialog]');

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-dialog-open]');
    if (!trigger) return;
    const dialog = document.querySelector(`[data-dialog="${trigger.dataset.dialogOpen}"]`);
    if (!dialog || dialog.open) return;
    dialog.showModal();
    lockScroll('dialog', true);
  });

  dialogs.forEach((dialog) => {
    dialog.addEventListener('close', () => {
      lockScroll('dialog', false);
      // Reset a sent form so it's fresh next time.
      const form = dialog.querySelector('[data-form]');
      if (form?.classList.contains('is-sent')) { form.reset(); form.classList.remove('is-sent'); }
      const error = dialog.querySelector('[data-form-error]');
      if (error) error.hidden = true;
    });
    dialog.querySelector('[data-dialog-close]')?.addEventListener('click', () => dialog.close());
    // Click outside the box closes.
    dialog.addEventListener('click', (e) => { if (!e.target.closest('.dialog__box')) dialog.close(); });
  });

  // Front-end validation, then posts to Netlify Forms (form-encoded, to the site
  // root) and shows the success message. A failed send shows the error line and
  // keeps what was typed.
  document.querySelectorAll('[data-form]').forEach((form) => {
    const submit = form.querySelector('[type="submit"]');
    const error = form.querySelector('[data-form-error]');
    form.addEventListener('input', (e) => e.target.closest('.field')?.classList.remove('has-error'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let firstInvalid = null;
      form.querySelectorAll('.field__input').forEach((input) => {
        const bad = !input.checkValidity();
        input.closest('.field').classList.toggle('has-error', bad);
        if (bad && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) { firstInvalid.focus(); return; }

      submit.disabled = true;
      error.hidden = true;
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
        });
        if (!res.ok) throw new Error(`Form post failed: ${res.status}`);
        form.classList.add('is-sent');
      } catch {
        error.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });
  });
}

// ---------- Parallax ----------
// Sets --p on each [data-parallax] container from its top edge's position:
// 1 when the top is a full viewport below the top of the screen, 0 at the top
// edge, -1 a viewport above it. CSS turns --p into a small translateY on the
// card inside, so the container itself never moves and measurements stay stable.
function initParallax() {
  const targets = [...document.querySelectorAll('[data-parallax]')];
  if (!targets.length) return;
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => (en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
  }, { rootMargin: '50% 0px' });
  targets.forEach((el) => io.observe(el));

  const update = () => {
    // Runs regardless of Reduce Motion (client decision).
    const vh = window.innerHeight;
    visible.forEach((el) => {
      const p = Math.max(-1, Math.min(1, el.getBoundingClientRect().top / vh));
      el.style.setProperty('--p', p.toFixed(4));
    });
  };
  onScroll(update);
}

// ---------- Hero slideshow ----------
// Fades the first slide in once loaded, then crossfades to the next every
// data-slide-seconds. Pauses while the hero is off-screen or the tab is hidden,
// and never shows a slide before its image has loaded and decoded.
function initHeroSlideshow() {
  const hero = document.querySelector('[data-hero]');
  const slides = hero ? [...hero.querySelectorAll('.home-hero__slide')] : [];
  if (!slides.length) return;

  const holdMs = (Number(hero.dataset.slideSeconds) || 7) * 1000;
  const loaded = (img) => (img.complete && img.naturalWidth)
    ? Promise.resolve()
    : new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
  // Download *and* decode before showing, so the crossfade's first frame isn't a stall.
  const ready = (img) => loaded(img).then(() => img.decode?.()).catch(() => {});
  const fadeMs = () => parseFloat(getComputedStyle(slides[0]).transitionDuration) * 1000 || 0;

  let current = 0;
  let inView = true;
  const show = (i) => {
    slides.forEach((s, k) => s.setAttribute('aria-hidden', String(k !== i)));
    // Restart the slow zoom/pan from its first frame.
    slides[i].classList.remove('is-moving');
    void slides[i].offsetWidth;
    slides[i].classList.add('is-moving', 'is-active');
  };

  ready(slides[0]).then(() => {
    // A slide is on screen for holdMs + one fade; one more fade of slack means the
    // drift never reaches its end and stops while the slide is still visible.
    hero.style.setProperty('--hero-move-duration', `${(holdMs + 2 * fadeMs()) / 1000}s`);
    show(0);
    if (slides.length < 2) return;

    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(hero);

    const advance = async () => {
      if (document.hidden || !inView) { setTimeout(advance, 1000); return; }
      const next = (current + 1) % slides.length;
      await ready(slides[next]);
      const prev = slides[current];
      // Keep the outgoing slide fully visible underneath until the new one has faded in.
      prev.classList.remove('is-active');
      prev.classList.add('is-prev');
      show(next);
      current = next;
      // Once the new slide fully covers it, the old one can stop moving and hide.
      setTimeout(() => prev.classList.remove('is-prev', 'is-moving'), fadeMs());
      setTimeout(advance, holdMs);
    };
    setTimeout(advance, holdMs);
  });
}

// ---------- Disciplines slider ----------
// Desktop only (≥1024px): the stage is pinned (CSS sticky) while the page scrolls past it,
// and the scroll position picks the active slide, half a screen per slide. CSS does the
// motion from .is-active / .is-past. The dot pager and the hero's down arrow scroll to a
// slide's position. Below 1024px the sections simply stack and none of this runs.
function initDisciplines() {
  const box = document.querySelector('[data-disciplines]');
  if (!box) return;
  const slides = [...box.querySelectorAll('[data-slide]')];
  const links = [...box.querySelectorAll('[data-slide-link]')];
  const pager = box.querySelector('.disciplines__pager');
  const hero = slides[0];
  let active = -1;

  const step = () => window.innerHeight / 2;
  const slideTop = (i) => box.getBoundingClientRect().top + window.scrollY + i * step();
  // Where slide i sits when resting: the start of its half-screen for the hero, the
  // middle for the others, the very end for the last one (as on Walker Warner's site).
  const restTop = (i) => slideTop(i) + (i <= 0 ? 0 : i === slides.length - 1 ? step() - 1 : step() / 2);
  // Each change of slide holds the page still while it plays (600 ms for the hero,
  // 1300 ms for a discipline), so a hard scroll or a trackpad's momentum can't skip
  // past slides. The page then settles on that slide's resting place, except on
  // phones and tablets, whose native scrolling would fight the jump.
  const touchOS = /iPad|iPhone|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let locked = null;
  const hold = () => {
    clearTimeout(locked);
    lockScroll('disciplines', true);
    locked = setTimeout(() => {
      if (!touchOS) window.scrollTo({ top: restTop(active), behavior: 'instant' });
      // Unlocks after that scroll has been handled, so the header doesn't read the jump as a scroll.
      requestAnimationFrame(() => requestAnimationFrame(() => { locked = null; lockScroll('disciplines', false); }));
    }, active === 0 ? 600 : 1300);
  };
  const show = (i) => {
    if (i === active) return;
    if (active >= 0) hold();
    active = i;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === i);
      s.classList.toggle('is-past', k < i);
      s.toggleAttribute('inert', k !== i);
    });
    links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
    pager.classList.toggle('is-light', i === 0);
  };

  const update = () => {
    const on = desktop.matches;
    if (on !== box.classList.contains('is-slider')) {
      // Switching layouts (page load, or resizing across 1024px) jumps straight to the
      // right state: no transitions until the frame after, so slides don't visibly fade away.
      box.classList.add('is-settling');
      requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('is-settling')));
      box.classList.toggle('is-slider', on);
      active = -1;
      if (locked) { clearTimeout(locked); locked = null; lockScroll('disciplines', false); }
      if (!on) slides.forEach((s) => { s.classList.remove('is-active', 'is-past'); s.removeAttribute('inert'); });
    }
    if (!on) { delete hero.dataset.heroScroll; return; }
    // The header turns solid once the first discipline takes over.
    hero.dataset.heroScroll = String(Math.round(step()));
    const i = Math.floor(-box.getBoundingClientRect().top / step());
    show(Math.max(0, Math.min(slides.length - 1, i)));
  };

  // In-page links to a slide (pager dots, hero arrow) jump to its resting place; the slide
  // transition is the animation. Ignored while a slide is still playing.
  box.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const i = a ? slides.findIndex((s) => `#${s.id}` === a.getAttribute('href')) : -1;
    if (i < 0 || !box.classList.contains('is-slider')) return;
    e.preventDefault();
    if (!locked) window.scrollTo({ top: restTop(i), behavior: 'instant' });
  });
  onScroll(update);
  // Arriving at /disciplines/#<section> opens straight on that section, without playing
  // the change from the hero.
  const linked = slides.findIndex((s) => `#${s.id}` === location.hash);
  if (linked > 0 && box.classList.contains('is-slider')) {
    window.scrollTo({ top: restTop(linked), behavior: 'instant' });
    active = -1;
    update();
  }
}

// ---------- Reveal on scroll ----------
// Elements marked [data-reveal] (Work cards) fade in and rise as they enter the viewport, once.
function initReveal() {
  const items = [...document.querySelectorAll('[data-reveal]')];
  if (!items.length) return;
  const reveal = (el) => el.classList.add('is-revealed');
  if (!('IntersectionObserver' in window)) { items.forEach(reveal); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);
      reveal(entry.target);
    });
  }, { rootMargin: '0px 0px -5% 0px' });
  items.forEach((el) => io.observe(el));
}

// ---------- Image fade-in ----------
// Each photo fades in over its placeholder once it has loaded and scrolled into view.
function initImageReveal() {
  const images = [...document.querySelectorAll('.media img')];
  if (!images.length) return;
  const show = (img) => img.classList.add('is-shown');
  // The fade runs even with Reduce Motion on: it changes opacity only, nothing moves.
  if (!('IntersectionObserver' in window)) { images.forEach(show); return; }

  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target: img }) => {
      if (!isIntersecting) return;
      io.unobserve(img);
      if (img.complete && img.naturalWidth) show(img);
      else {
        img.addEventListener('load', () => show(img), { once: true });
        img.addEventListener('error', () => show(img), { once: true });
      }
    });
  }, { rootMargin: '0px 0px -5% 0px' });
  images.forEach((img) => io.observe(img));
}

// ---------- Product videos ----------
// Videos below a product's hero load only as they come within a screen of view (their
// src and poster wait in data- attributes), so they don't compete with the hero and
// fonts on arrival. Each plays while on screen and pauses when it leaves.
function initLazyVideos() {
  const videos = [...document.querySelectorAll('video[data-lazy-video]')];
  if (!videos.length) return;
  const load = (video) => {
    if (!video.dataset.src) return;
    video.poster = video.dataset.poster || '';
    video.src = video.dataset.src;
    delete video.dataset.src;
  };
  const play = (video) => video.play().catch(() => {});
  if (!('IntersectionObserver' in window)) { videos.forEach((v) => { load(v); play(v); }); return; }

  const near = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      near.unobserve(target);
      load(target);
    });
  }, { rootMargin: '100% 0px' });
  const onScreen = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) { load(target); play(target); } else target.pause();
    });
  });
  videos.forEach((v) => { near.observe(v); onScreen.observe(v); });
}

// ---------- Loading bar + page fade between internal pages ----------
function initPageTransitions() {
  const bar = document.querySelector('[data-loading-bar]');
  const isInternal = (a) =>
    a && a.origin === location.origin && !a.target && !a.hasAttribute('download') &&
    !(a.pathname === location.pathname && a.hash);

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!isInternal(a) || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (reducedMotion.matches) return;
    e.preventDefault();
    root.classList.add('is-leaving');
    if (bar) {
      bar.classList.add('is-active');
      requestAnimationFrame(() => bar.style.setProperty('--progress', '.7'));
    }
    setTimeout(() => { location.href = a.href; }, 400);
  });

  // Coming back via the browser's back/forward cache: undo the fade.
  window.addEventListener('pageshow', () => {
    root.classList.remove('is-leaving');
    bar?.classList.remove('is-active');
    bar?.style.setProperty('--progress', '0');
  });
}

// --vh fallback for browsers without svh units.
if (!CSS.supports('height', '100svh')) {
  const setVh = () => document.body.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
  setVh();
  window.addEventListener('resize', setVh);
}

initTheme();
initHeader();
initNav();
initDialogs();
initParallax();
initHeroSlideshow();
initDisciplines();
initReveal();
initImageReveal();
initLazyVideos();
initPageTransitions();
