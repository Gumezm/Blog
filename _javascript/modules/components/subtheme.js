/**
 * Style subtheme switcher: original / md3-default / md3-custom (placeholder).
 *
 * Note:
 * - Manages the `data-subtheme` attribute and localStorage key 'subtheme'.
 * - Orthogonal to the light/dark logic in theme.js and mode-toggle.js.
 * - 'md3-custom' stays disabled until the runtime color engine lands next time.
 */

const KEY = 'subtheme';

/* Legacy values saved before the theme was renamed. */
const LEGACY_VALUES = { 'md3-default': 'MaterialDesign3' };

export function subthemeWatcher() {
  const toggle = document.querySelector('#subtheme-toggle');
  const menu = document.querySelector('#subtheme-menu');

  if (!toggle || !menu) {
    return;
  }

  const root = document.documentElement;

  const apply = (name) => {
    if (name === 'default') {
      delete root.dataset.subtheme;
    } else {
      root.dataset.subtheme = name;
    }

    menu.querySelectorAll('button[data-subtheme-value]').forEach((item) => {
      item.classList.toggle('active', item.dataset.subthemeValue === name);
    });
  };

  const saved = localStorage.getItem(KEY) || 'default';
  apply(LEGACY_VALUES[saved] || saved);

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
  });

  document.addEventListener('click', () => {
    menu.hidden = true;
  });

  menu.addEventListener('click', (e) => {
    e.stopPropagation();

    const item = e.target.closest('button[data-subtheme-value]');
    if (!item || item.disabled) {
      return;
    }

    apply(item.dataset.subthemeValue);
    localStorage.setItem(KEY, item.dataset.subthemeValue);
    menu.hidden = true;
  });
}
