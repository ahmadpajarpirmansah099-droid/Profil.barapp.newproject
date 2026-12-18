// The page's sections as cards over the 3D room (room.js). The URL hash names the open card (#tentang … #kontak),
// so links, Back and Forward work: opening one adds a single history entry, switching cards replaces it, and
// closing goes back. room.js asks for a card (go), lets its thing in the room react, then shows it (reveal).
import { CARDS, cardFromHash } from './room-logic.js?v=3';

export function mountCards({ onChange }) {
  const root = document.documentElement, section = id => document.getElementById(id);
  let id = null, shown = null, opener = null; // the card asked for, the one on screen, what had focus when it was asked for

  const visible = el => el?.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  // The card asked for changes. With none left, focus goes back where it came from (or to its hotspot).
  function set(next) {
    if (next === id) return;
    if (shown) section(shown).classList.remove('is-card');
    root.classList.remove('has-card');
    const was = id;
    id = next;
    shown = null;
    if (!id) {
      (visible(opener) ? opener : document.querySelector(`.spot[data-spot="${was}"]`))?.focus({ preventScroll: true });
      opener = null;
    }
    onChange(id);
  }
  function go(next) {
    if (next === id) return;
    const a = document.activeElement;
    opener = a && a !== document.body ? a : null;
    if (id) history.replaceState(history.state, '', '#' + next);
    else history.pushState({ card: true }, '', '#' + next);
    set(next);
  }
  function close() {
    if (!id) return;
    if (history.state?.card) history.back(); // hashchange → sync
    else { history.replaceState(null, '', location.pathname + location.search); set(null); }
  }
  function reveal(next) {
    if (next !== id || shown === id) return;
    shown = id;
    const s = section(id);
    s.classList.add('is-card');
    root.classList.add('has-card');
    s.tabIndex = -1;
    s.focus({ preventScroll: true });
  }
  const sync = () => set(cardFromHash(location.hash));
  addEventListener('hashchange', sync);

  // Links to a card open it here instead of jumping (capture: before the menu's own click handler closes the menu).
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]'), next = a && cardFromHash(a.getAttribute('href'));
    if (!next || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(next);
  }, true);
  // Esc closes the card, but not while the menu covers it: capture, so this runs before script.js closes the menu.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && id && !document.body.classList.contains('menu-open')) close();
  }, true);
  for (const c of CARDS) {
    const b = document.createElement('button');
    Object.assign(b, { className: 'card-close', type: 'button', innerHTML: '<i></i><i></i>' });
    b.setAttribute('aria-label', 'Tutup');
    b.addEventListener('click', close);
    section(c)?.prepend(b);
  }
  return { go, close, reveal, sync, current: () => id };
}
