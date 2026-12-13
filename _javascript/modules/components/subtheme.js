/**
 * Runtime style switcher: default / MaterialDesign3 / EndField (placeholder).
 *
 * Manages only `data-subtheme` and the localStorage key 'subtheme'.
 * Light/dark mode remains owned by theme.js and mode-toggle.js.
 */

const KEY = 'subtheme';
const SUPPORTED_VALUES = ['default', 'MaterialDesign3'];
const LEGACY_VALUES = { 'md3-default': 'MaterialDesign3' };

const initializedRoots = new WeakSet();

export function subthemeWatcher() {
  const toggle = document.querySelector('#subtheme-toggle');
  const menu = document.querySelector('#subtheme-menu');

  if (!toggle || !menu) {
    return;
  }

  const root = document.documentElement;
  if (initializedRoots.has(root)) {
    return;
  }
  initializedRoots.add(root);
  const items = [...menu.querySelectorAll('button[data-subtheme-value]')];
  const enabledItems = items.filter((item) => !item.disabled);

  const apply = (name) => {
    if (enabledItems.length === 0) {
      return;
    }

    if (name === 'default') {
      delete root.dataset.subtheme;
    } else {
      root.dataset.subtheme = name;
    }

    items.forEach((item) => {
      const active = item.dataset.subthemeValue === name;
      item.classList.toggle('active', active);
      item.setAttribute('aria-checked', String(active));
    });
  };

  const close = (restoreFocus = false) => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      toggle.focus();
    }
  };

  try {
    const saved = localStorage.getItem(KEY) || 'default';
    const name = LEGACY_VALUES[saved] || saved;
    apply(SUPPORTED_VALUES.includes(name) ? name : 'default');
  } catch {
    apply('default');
  }

  const open = (direction) => {
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    const active = enabledItems.find((item) => item.classList.contains('active')) || enabledItems[0];
    const target = direction === 'ArrowDown' ? enabledItems[0]
      : direction === 'ArrowUp' ? enabledItems[enabledItems.length - 1] : active;
    target?.focus();
  };

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu.hidden) {
      open();
    } else {
      close();
    }
  });

  toggle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open(e.key);
    }
  });

  menu.addEventListener('keydown', (e) => {
    if (enabledItems.length === 0) {
      return;
    }

    const index = enabledItems.indexOf(document.activeElement);
    let next;

    switch (e.key) {
      case 'ArrowDown':
        next = index < 0 ? 0 : (index + 1) % enabledItems.length;
        break;
      case 'ArrowUp':
        next = index < 0 ? enabledItems.length - 1 : (index - 1 + enabledItems.length) % enabledItems.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = enabledItems.length - 1;
        break;
      case 'Escape':
        e.preventDefault();
        close(true);
        return;
      default:
        return;
    }

    e.preventDefault();
    enabledItems[next].focus();
  });

  menu.addEventListener('click', (e) => {
    e.stopPropagation();

    const item = e.target.closest('button[data-subtheme-value]');
    if (!item || item.disabled) {
      return;
    }

    const name = item.dataset.subthemeValue;
    apply(name);
    try {
      localStorage.setItem(KEY, name);
    } catch {
      // Storage may be unavailable; the in-memory selection still works.
    }
    close(true);
  });

  document.addEventListener('click', () => close());
}
