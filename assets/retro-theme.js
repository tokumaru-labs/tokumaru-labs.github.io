/* Tokumaru Labs retro theme selector. Preference stays in this browser only. */
(function () {
  'use strict';
  const body = document.body;
  if (!body || !body.hasAttribute('data-theme')) return;
  const buttons = Array.from(document.querySelectorAll('[data-theme-choice]'));
  const crtToggle = document.getElementById('retroCrtToggle');
  const statusBar = document.querySelector('.retro-statusbar');
  const themeColors = { win95: '#0b285f', arcade: '#080d2b', bbs: '#020803' };
  const allowed = Object.keys(themeColors);
  function save(key, value) { try { window.localStorage.setItem(key, value); } catch (_) {} }
  function load(key) { try { return window.localStorage.getItem(key); } catch (_) { return null; } }
  function applyTheme(theme, persist) {
    if (!allowed.includes(theme)) theme = 'win95';
    body.dataset.theme = theme;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme)));
    if (statusBar) statusBar.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeColors[theme]);
    if (persist) save('tokumaru-labs-theme', theme);
  }
  function applyCrt(enabled, persist) {
    body.classList.toggle('retro-crt-off', !enabled);
    if (crtToggle) {
      crtToggle.setAttribute('aria-pressed', String(enabled));
      crtToggle.textContent = enabled ? 'CRT ON' : 'CRT OFF';
    }
    if (persist) save('tokumaru-labs-crt', enabled ? 'on' : 'off');
  }
  buttons.forEach((button) => button.addEventListener('click', () => applyTheme(button.dataset.themeChoice, true)));
  const storedTheme = load('tokumaru-labs-theme');
  applyTheme(allowed.includes(storedTheme) ? storedTheme : body.dataset.theme, false);
  const storedCrt = load('tokumaru-labs-crt');
  applyCrt(storedCrt === 'off' ? false : true, false);
  if (crtToggle) crtToggle.addEventListener('click', () => applyCrt(body.classList.contains('retro-crt-off'), true));
})();