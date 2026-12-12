/**
 * One-click light/dark mode toggle.
 *
 * Note:
 * - Style variants are selected at build time via _config.yml.
 * - This module only controls the light/dark color mode.
 * - It does not handle runtime theme switching.
 */

export function modeWatcher() {
  const toggle = document.querySelector('#mode-toggle');

  if (!toggle || !Theme.isToggleable) {
    return;
  }

  toggle.addEventListener('click', () => {
    const nextMode = Theme.isDark
      ? Theme.Mode.LIGHT
      : Theme.Mode.DARK;

    Theme.update(nextMode);
  });
}
