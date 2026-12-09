/* Tokumaru Labs retro UI: theme selector and accessible desktop-style menus. */
(function () {
  'use strict';

  const body = document.body;
  if (!body || body.querySelector('.retro-app-window')) return;

  const topbar = body.querySelector('.topbar');
  const hero = body.querySelector('.hero');
  const main = body.querySelector('main');
  const footer = body.querySelector('footer');
  if (!topbar || !hero || !main || !footer) return;

  const lang = document.documentElement.lang || 'en';
  const isJa = lang === 'ja';
  const labels = isJa ? {
    menu: ['ファイル', '編集', '表示', '製品', 'ヘルプ'],
    menuLabel: 'アプリケーションメニュー',
    home: 'ホーム',
    language: 'English',
    print: '印刷 / PDFとして保存',
    copyUrl: 'ページURLをコピー',
    copySelection: '選択したテキストをコピー',
    theme: 'テーマ',
    classic: 'CLASSIC',
    arcade: 'ARCADE',
    bbs: 'BBS',
    crt: 'CRT走査線',
    about: 'Tokumaru Labsについて',
    github: 'GitHub Organization',
    support: 'お問い合わせ・不具合報告',
    copiedUrl: 'ページURLをコピーしました。',
    copiedText: '選択したテキストをコピーしました。',
    copyFailed: 'コピーできませんでした。ブラウザの権限を確認してください。',
    noSelection: 'コピーするテキストを選択してください。',
    printStarted: '印刷ダイアログを開きます。',
    statusReady: '準備完了',
    categories: ['カテゴリ', '製品ページ'],
    toggleCrt: 'CRT走査線を切り替え'
  } : {
    menu: ['FILE', 'EDIT', 'VIEW', 'PRODUCTS', 'HELP'],
    menuLabel: 'Application menus',
    home: 'Home',
    language: '日本語',
    print: 'Print / Save as PDF',
    copyUrl: 'Copy page URL',
    copySelection: 'Copy selected text',
    theme: 'Theme',
    classic: 'CLASSIC',
    arcade: 'ARCADE',
    bbs: 'BBS',
    crt: 'CRT scanlines',
    about: 'About Tokumaru Labs',
    github: 'GitHub Organization',
    support: 'Support / Issues',
    copiedUrl: 'Page URL copied.',
    copiedText: 'Selected text copied.',
    copyFailed: 'Could not copy. Check your browser permissions.',
    noSelection: 'Select some text to copy.',
    printStarted: 'Opening the print dialog.',
    statusReady: 'READY',
    categories: ['CATEGORIES', 'PRODUCT PAGES'],
    toggleCrt: 'Toggle CRT scanlines'
  };

  const themeNames = ['win95', 'arcade', 'bbs'];
  const themeLabels = { win95: labels.classic, arcade: labels.arcade, bbs: labels.bbs };
  const themeColors = { win95: '#0b285f', arcade: '#080d2b', bbs: '#020803' };

  function save(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) {}
  }
  function load(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }
  function announce(message) {
    if (liveRegion) liveRegion.textContent = message;
  }

  const shell = document.createElement('div');
  shell.className = 'retro-app-window';
  shell.id = 'retroAppWindow';

  const windowbar = document.createElement('div');
  windowbar.className = 'retro-windowbar';
  windowbar.setAttribute('aria-hidden', 'true');

  const menubar = document.createElement('nav');
  menubar.className = 'retro-menubar';
  menubar.setAttribute('role', 'menubar');
  menubar.setAttribute('aria-label', labels.menuLabel);

  const statusbar = document.createElement('div');
  statusbar.className = 'retro-statusbar';
  statusbar.dataset.theme = 'win95';
  statusbar.dataset.themeLabel = labels.classic;
  statusbar.setAttribute('aria-hidden', 'true');

  const liveRegion = document.createElement('div');
  liveRegion.className = 'retro-sr-only';
  liveRegion.setAttribute('role', 'status');
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');

  body.insertBefore(shell, topbar);
  shell.append(windowbar, menubar, topbar, hero, main, footer, statusbar, liveRegion);

  const controls = document.createElement('div');
  controls.className = 'retro-theme-controls';

  const themeGroup = document.createElement('div');
  themeGroup.className = 'retro-theme-switcher';
  themeGroup.setAttribute('role', 'group');
  themeGroup.setAttribute('aria-label', isJa ? '表示テーマの切り替え' : 'Visual theme selector');

  const groupLabel = document.createElement('span');
  groupLabel.className = 'retro-theme-label';
  groupLabel.textContent = 'THEME';
  themeGroup.append(groupLabel);

  const headerThemeButtons = themeNames.map((theme) => {
    const button = document.createElement('button');
    button.className = 'retro-theme-button';
    button.type = 'button';
    button.dataset.themeChoice = theme;
    button.textContent = themeLabels[theme];
    button.title = theme === 'win95' ? (isJa ? '90年代のクラシックなデスクトップ風テーマ' : 'Classic 1990s desktop-inspired theme') : themeLabels[theme];
    button.setAttribute('aria-pressed', 'false');
    themeGroup.append(button);
    return button;
  });

  const headerCrtToggle = document.createElement('button');
  headerCrtToggle.className = 'retro-crt-toggle';
  headerCrtToggle.type = 'button';
  headerCrtToggle.dataset.retroCrtToggle = 'true';
  headerCrtToggle.setAttribute('aria-label', labels.toggleCrt);
  headerCrtToggle.setAttribute('aria-pressed', 'true');
  headerCrtToggle.textContent = 'CRT ON';

  controls.append(themeGroup, headerCrtToggle);
  const topnav = topbar.querySelector('.topnav');
  if (topnav) topnav.insertAdjacentElement('afterend', controls);
  else topbar.querySelector('.topbar__inner')?.append(controls);

  const menuGroups = [];
  let activeMenu = null;

  function createMenuItem(menu, spec) {
    if (spec.type === 'separator') {
      const separator = document.createElement('div');
      separator.className = 'retro-menu-separator';
      separator.setAttribute('role', 'separator');
      menu.append(separator);
      return null;
    }

    const isLink = spec.type === 'link';
    const item = document.createElement(isLink ? 'a' : 'button');
    item.className = 'retro-menu-item';
    if (isLink) {
      item.href = spec.href;
      if (spec.external) {
        item.target = '_blank';
        item.rel = 'noopener noreferrer';
      }
      item.setAttribute('role', 'menuitem');
    } else {
      item.type = 'button';
      item.setAttribute('role', spec.type === 'theme' ? 'menuitemradio' : spec.type === 'toggle' ? 'menuitemcheckbox' : 'menuitem');
    }
    item.tabIndex = -1;
    item.textContent = spec.label;
    if (spec.action) item.dataset.retroAction = spec.action;
    if (spec.type === 'theme') {
      item.title = spec.theme === 'win95' ? (isJa ? '90年代のクラシックなデスクトップ風テーマ' : 'Classic 1990s desktop-inspired theme') : spec.label;
      item.dataset.themeChoice = spec.theme;
      item.dataset.retroThemeMenuItem = 'true';
      item.setAttribute('aria-checked', 'false');
    }
    if (spec.type === 'toggle') {
      item.dataset.retroCrtToggle = 'true';
      item.setAttribute('aria-checked', 'true');
    }
    if (spec.disabled) item.disabled = true;

    if (spec.type === 'action') {
      item.addEventListener('click', async () => {
        if (item.disabled) return;
        closeMenu(true);
        await runAction(spec.action);
      });
    } else if (isLink) {
      item.addEventListener('click', () => closeMenu(false));
    } else if (spec.type === 'theme') {
      item.addEventListener('click', () => {
        applyTheme(spec.theme, true);
        closeMenu(true);
      });
    } else if (spec.type === 'toggle') {
      item.addEventListener('click', () => {
        applyCrt(!body.classList.contains('retro-crt-off'), true);
        closeMenu(true);
      });
    }

    menu.append(item);
    return item;
  }

  function addMenu(id, title, specs) {
    const group = document.createElement('div');
    group.className = 'retro-menu-group';
    group.dataset.retroMenuGroup = id;

    const trigger = document.createElement('button');
    trigger.className = 'retro-menu-trigger';
    trigger.type = 'button';
    trigger.id = 'retro-menu-' + id + '-trigger';
    trigger.textContent = title;
    trigger.setAttribute('role', 'menuitem');
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'retro-menu-' + id);
    trigger.dataset.retroMenuTrigger = id;

    const popup = document.createElement('div');
    popup.className = 'retro-menu-popup';
    popup.id = 'retro-menu-' + id;
    popup.dataset.retroMenu = id;
    popup.setAttribute('role', 'menu');
    popup.setAttribute('aria-labelledby', trigger.id);
    popup.hidden = true;

    specs.forEach((spec) => createMenuItem(popup, spec));
    group.append(trigger, popup);
    menubar.append(group);
    const entry = { id, group, trigger, popup };
    menuGroups.push(entry);
    trigger.addEventListener('click', () => {
      if (activeMenu === entry) closeMenu(false);
      else openMenu(entry, true);
    });
    return entry;
  }

  const homePath = isJa ? '/ja/' : '/';
  const languagePath = isJa ? '/' : '/ja/';
  const languageLabel = isJa ? 'English' : '日本語';
  addMenu('file', labels.menu[0], [
    { type: 'link', label: labels.home, href: homePath },
    { type: 'link', label: languageLabel, href: languagePath },
    { type: 'separator' },
    { type: 'action', label: labels.print, action: 'print' }
  ]);

  const copySelectionItem = { type: 'action', label: labels.copySelection, action: 'copy-selection', disabled: true };
  addMenu('edit', labels.menu[1], [
    { type: 'action', label: labels.copyUrl, action: 'copy-url' },
    copySelectionItem
  ]);

  addMenu('view', labels.menu[2], [
    { type: 'theme', theme: 'win95', label: labels.classic },
    { type: 'theme', theme: 'arcade', label: labels.arcade },
    { type: 'theme', theme: 'bbs', label: labels.bbs },
    { type: 'separator' },
    { type: 'toggle', label: labels.crt }
  ]);

  const categoryLinks = Array.from(document.querySelectorAll('.category-nav .category-link'));
  const productLinks = Array.from(document.querySelectorAll('.pcard__title a'));
  const productSpecs = [];
  if (categoryLinks.length) {
    productSpecs.push({ type: 'heading', label: labels.categories[0] });
    categoryLinks.forEach((link) => {
      const name = link.querySelector('.category-link__text strong')?.textContent.trim() || link.textContent.trim();
      productSpecs.push({ type: 'link', label: name, href: link.getAttribute('href') });
    });
  }
  if (productLinks.length) {
    productSpecs.push({ type: 'separator' });
    productSpecs.push({ type: 'heading', label: labels.categories[1] });
    productLinks.forEach((link) => productSpecs.push({
      type: 'link',
      label: link.textContent.trim(),
      href: link.getAttribute('href')
    }));
  }
  addMenu('products', labels.menu[3], productSpecs);

  addMenu('help', labels.menu[4], [
    { type: 'link', label: labels.about, href: '#about' },
    { type: 'separator' },
    { type: 'link', label: labels.github, href: 'https://github.com/tokumaru-labs', external: true },
    { type: 'link', label: labels.support, href: 'https://github.com/tokumaru-labs/tokumaru-labs.github.io/issues', external: true }
  ]);

  function menuItems(entry) {
    return Array.from(entry.popup.querySelectorAll('[role^="menuitem"]')).filter((item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true');
  }

  function closeMenu(restoreFocus) {
    if (!activeMenu) return;
    const previous = activeMenu;
    previous.popup.hidden = true;
    previous.trigger.setAttribute('aria-expanded', 'false');
    previous.group.classList.remove('is-open', 'is-right');
    activeMenu = null;
    if (restoreFocus) previous.trigger.focus();
  }

  function openMenu(entry, focusFirst) {
    if (activeMenu && activeMenu !== entry) closeMenu(false);
    if (activeMenu === entry && !entry.popup.hidden) return;
    activeMenu = entry;
    entry.popup.hidden = false;
    entry.trigger.setAttribute('aria-expanded', 'true');
    entry.group.classList.add('is-open');
    entry.group.classList.remove('is-right');
    const rect = entry.trigger.getBoundingClientRect();
    const popupWidth = entry.popup.getBoundingClientRect().width;
    if (rect.left + popupWidth > window.innerWidth - 8) entry.group.classList.add('is-right');
    if (focusFirst) menuItems(entry)[0]?.focus();
  }

  function focusTopMenu(index) {
    const next = (index + menuGroups.length) % menuGroups.length;
    menuGroups.forEach((entry, i) => { entry.trigger.tabIndex = i === next ? 0 : -1; });
    menuGroups[next].trigger.focus();
  }

  menubar.addEventListener('keydown', (event) => {
    const trigger = event.target.closest('[data-retro-menu-trigger]');
    const popup = event.target.closest('[data-retro-menu]');
    if (trigger) {
      const index = menuGroups.findIndex((entry) => entry.trigger === trigger);
      if (event.key === 'ArrowRight') { event.preventDefault(); focusTopMenu(index + 1); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); focusTopMenu(index - 1); }
      else if (event.key === 'Home') { event.preventDefault(); focusTopMenu(0); }
      else if (event.key === 'End') { event.preventDefault(); focusTopMenu(menuGroups.length - 1); }
      else if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const entry = menuGroups[index];
        if (activeMenu === entry && !entry.popup.hidden) menuItems(entry)[0]?.focus();
        else openMenu(entry, true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
      return;
    }
    if (popup) {
      const entry = menuGroups.find((item) => item.popup === popup);
      if (!entry) return;
      const items = menuItems(entry);
      const index = items.indexOf(event.target);
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(index + 1 + items.length) % items.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(index - 1 + items.length) % items.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1]?.focus();
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        closeMenu(false);
        focusTopMenu(menuGroups.indexOf(entry) + (event.key === 'ArrowRight' ? 1 : -1));
      } else if (event.key === 'Tab') {
        closeMenu(false);
      }
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (activeMenu && !menubar.contains(event.target)) closeMenu(true);
  });
  document.addEventListener('selectionchange', updateSelectionCopyState);
  document.addEventListener('focusin', updateSelectionCopyState);

  function updateSelectionCopyState() {
    const item = document.querySelector('[data-retro-action="copy-selection"]');
    if (!item) return;
    const selected = Boolean(window.getSelection()?.toString().trim());
    item.disabled = !selected;
    item.setAttribute('aria-disabled', String(!selected));
  }

  async function copyText(value) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (_) {}
    const temporary = document.createElement('textarea');
    temporary.value = value;
    temporary.setAttribute('readonly', '');
    temporary.style.position = 'fixed';
    temporary.style.opacity = '0';
    temporary.style.pointerEvents = 'none';
    shell.append(temporary);
    temporary.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) {}
    temporary.remove();
    return copied;
  }

  async function runAction(action) {
    if (action === 'print') {
      announce(labels.printStarted);
      window.print();
      return;
    }
    if (action === 'copy-url') {
      const ok = await copyText(window.location.href);
      announce(ok ? labels.copiedUrl : labels.copyFailed);
      return;
    }
    if (action === 'copy-selection') {
      const selected = window.getSelection()?.toString().trim() || '';
      if (!selected) {
        announce(labels.noSelection);
        updateSelectionCopyState();
        return;
      }
      const ok = await copyText(selected);
      announce(ok ? labels.copiedText : labels.copyFailed);
      updateSelectionCopyState();
    }
  }

  function applyTheme(theme, persist) {
    if (theme === 'classic') theme = 'win95';
    if (!themeNames.includes(theme)) theme = 'win95';
    body.dataset.theme = theme;
    document.querySelectorAll('[data-theme-choice]').forEach((button) => {
      if (button.hasAttribute('data-retro-theme-menu-item')) {
        button.setAttribute('aria-checked', String(button.dataset.themeChoice === theme));
      } else {
        button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme));
      }
    });
    statusbar.dataset.theme = theme;
    statusbar.dataset.themeLabel = themeLabels[theme];
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeColors[theme]);
    if (persist) save('tokumaru-labs-theme', theme);
  }

  function applyCrt(enabled, persist) {
    body.classList.toggle('retro-crt-off', !enabled);
    document.querySelectorAll('[data-retro-crt-toggle]').forEach((button) => {
      if (button.classList.contains('retro-crt-toggle')) {
        button.setAttribute('aria-pressed', String(enabled));
        button.textContent = enabled ? 'CRT ON' : 'CRT OFF';
      } else {
        button.setAttribute('aria-checked', String(enabled));
      }
    });
    if (persist) save('tokumaru-labs-crt', enabled ? 'on' : 'off');
  }

  headerThemeButtons.forEach((button) => button.addEventListener('click', () => applyTheme(button.dataset.themeChoice, true)));
  headerCrtToggle.addEventListener('click', () => applyCrt(body.classList.contains('retro-crt-off'), true));

  const storedTheme = load('tokumaru-labs-theme');
  applyTheme(themeNames.includes(storedTheme) ? storedTheme : storedTheme === 'classic' ? 'win95' : 'win95', false);
  applyCrt(load('tokumaru-labs-crt') !== 'off', false);
  updateSelectionCopyState();
})();