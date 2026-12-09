/* Tokumaru Labs retro theme selector. The window chrome is injected so content/SEO fingerprints remain content-only. */
(function () {
  'use strict';
  const body = document.body;
  if (!body || body.querySelector('.retro-app-window')) return;
  const topbar = body.querySelector('.topbar');
  const hero = body.querySelector('.hero');
  const main = body.querySelector('main');
  const footer = body.querySelector('footer');
  if (!topbar || !hero || !main || !footer) return;

  body.dataset.theme = 'win95';
  const shell = document.createElement('div');
  shell.className = 'retro-app-window';
  shell.id = 'retroAppWindow';

  const windowbar = document.createElement('div');
  windowbar.className = 'retro-windowbar';
  windowbar.setAttribute('aria-hidden', 'true');

  const menubar = document.createElement('div');
  menubar.className = 'retro-menubar';
  menubar.setAttribute('aria-hidden', 'true');

  const statusbar = document.createElement('div');
  statusbar.className = 'retro-statusbar';
  statusbar.dataset.theme = 'win95';
  statusbar.setAttribute('aria-hidden', 'true');

  body.insertBefore(shell, topbar);
  shell.append(windowbar, menubar, topbar, hero, main, footer, statusbar);

  const lang = document.documentElement.lang || 'en';
  const controls = document.createElement('div');
  controls.className = 'retro-theme-controls';

  const group = document.createElement('div');
  group.className = 'retro-theme-switcher';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', lang === 'ja' ? '表示テーマの切り替え' : 'Visual theme selector');

  const groupLabel = document.createElement('span');
  groupLabel.className = 'retro-theme-label';
  groupLabel.textContent = 'THEME';
  group.append(groupLabel);

  const themeNames = ['win95', 'arcade', 'bbs'];
  const buttons = themeNames.map((theme) => {
    const button = document.createElement('button');
    button.className = 'retro-theme-button';
    button.type = 'button';
    button.dataset.themeChoice = theme;
    button.textContent = theme === 'win95' ? 'WIN95' : theme.toUpperCase();
    button.setAttribute('aria-pressed', 'false');
    group.append(button);
    return button;
  });

  const crtToggle = document.createElement('button');
  crtToggle.className = 'retro-crt-toggle';
  crtToggle.id = 'retroCrtToggle';
  crtToggle.type = 'button';
  crtToggle.setAttribute('aria-label', lang === 'ja' ? 'CRT走査線の切り替え' : 'Toggle CRT scanlines');
  crtToggle.setAttribute('aria-pressed', 'true');
  crtToggle.textContent = 'CRT ON';

  controls.append(group, crtToggle);
  const nav = topbar.querySelector('.topnav');
  if (nav) nav.insertAdjacentElement('afterend', controls);
  else topbar.querySelector('.topbar__inner')?.append(controls);

  const themeColors = { win95: '#0b285f', arcade: '#080d2b', bbs: '#020803' };
  function save(key, value) { try { window.localStorage.setItem(key, value); } catch (_) {} }
  function load(key) { try { return window.localStorage.getItem(key); } catch (_) { return null; } }

  function applyTheme(theme, persist) {
    if (!themeNames.includes(theme)) theme = 'win95';
    body.dataset.theme = theme;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme)));
    statusbar.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeColors[theme]);
    if (persist) save('tokumaru-labs-theme', theme);
  }
  function applyCrt(enabled, persist) {
    body.classList.toggle('retro-crt-off', !enabled);
    crtToggle.setAttribute('aria-pressed', String(enabled));
    crtToggle.textContent = enabled ? 'CRT ON' : 'CRT OFF';
    if (persist) save('tokumaru-labs-crt', enabled ? 'on' : 'off');
  }

  buttons.forEach((button) => button.addEventListener('click', () => applyTheme(button.dataset.themeChoice, true)));
  crtToggle.addEventListener('click', () => applyCrt(body.classList.contains('retro-crt-off'), true));

  const storedTheme = load('tokumaru-labs-theme');
  applyTheme(themeNames.includes(storedTheme) ? storedTheme : 'win95', false);
  applyCrt(load('tokumaru-labs-crt') !== 'off', false);
})();