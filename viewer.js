/* ───────────────────────────────────────────────
   LabVault — viewer.js  (GNOME gedit edition)
   Reads from window.SNIPPETS (baked into HTML).
   100% offline — no fetch needed.
─────────────────────────────────────────────── */

const THEME_KEY  = 'labvault_theme';
const ZOOM_KEY   = 'labvault_code_size';
const HLJS_LIGHT = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-light.min.css';
const HLJS_DARK  = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css';

const LANG_DISPLAY = {
  python: 'Python', c: 'C', lex: 'Lex', yacc: 'Yacc', cpp: 'C++', java: 'Java',
  bash: 'Bash / Shell', javascript: 'JavaScript',
  sql: 'SQL', html: 'HTML', other: 'Plain Text',
};
const LANG_COLORS = {
  python: '#3572A5', c: '#555599', lex: '#2e8b57', yacc: '#8e44ad', cpp: '#f34b7d',
  java: '#b07219', bash: '#27ae60', javascript: '#e8c329',
  sql: '#e38c00', html: '#e44b23', other: '#888',
};
const HLJS_LANG = {
  lex: 'c', yacc: 'c', bash: 'bash', other: 'plaintext',
};
const LANG_EXT = {
  python: 'py', c: 'c', lex: 'l', yacc: 'y', cpp: 'cpp', java: 'java',
  bash: 'sh', javascript: 'js', sql: 'sql', html: 'html', other: 'txt',
};

let snippets  = [];
let activeId  = null;
let activeTag = 'All';
let codeSize  = 0.88;

// ── Theme & Zoom ───────────────────────────────
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  const link = document.getElementById('hljs-theme');
  if (link) link.href = dark ? HLJS_DARK : HLJS_LIGHT;

  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = dark ? '☀ Light' : '☽ Dark';
  const popThemeLabel = document.getElementById('popThemeLabel');
  if (popThemeLabel) popThemeLabel.textContent = dark ? 'Switch to Light Theme' : 'Switch to Dark Theme';

  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  const codeEl = document.getElementById('codeDisplay');
  if (codeEl && codeEl.textContent.trim() && typeof hljs !== 'undefined') {
    codeEl.removeAttribute('data-highlighted');
    hljs.highlightElement(codeEl);
  }
}

function applyZoom(rem) {
  codeSize = Math.min(1.26, Math.max(0.68, Math.round(rem * 100) / 100));
  document.documentElement.style.setProperty('--code-size', `${codeSize}rem`);
  const zoomLabel = document.getElementById('zoomLabel');
  if (zoomLabel) zoomLabel.textContent = codeSize.toFixed(2);
  localStorage.setItem(ZOOM_KEY, String(codeSize));
}

// ── Helpers ────────────────────────────────────
function toLinuxLF(str) { return String(str || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n'); }
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function getAllTags() {
  const tags = new Set(['All']);
  snippets.forEach(s => s.tag && tags.add(s.tag));
  return [...tags];
}
function buildGutter(code) {
  const n = (code || '').split('\n').length;
  return Array.from({ length: n }, (_, i) => i + 1).join('\n');
}
function getDownloadFilename(s) {
  const match = (s.name || '').match(/([A-Za-z0-9_.-]+\.[A-Za-z0-9]+)\s*$/);
  if (match) return match[1];
  const ext = LANG_EXT[s.lang] || 'txt';
  const slug = (s.name || 'snippet')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'snippet';
  return `${slug}.${ext}`;
}
function getFilteredSnippets() {
  const searchEl = document.getElementById('searchInput');
  const search = (searchEl ? searchEl.value : '').trim().toLowerCase();
  return snippets.filter(s => {
    const matchTag  = activeTag === 'All' || s.tag === activeTag;
    const matchText = !search ||
      (s.name || '').toLowerCase().includes(search) ||
      (s.tag  || '').toLowerCase().includes(search) ||
      (s.lang || '').toLowerCase().includes(search) ||
      (s.desc || '').toLowerCase().includes(search) ||
      (s.code || '').toLowerCase().includes(search);
    return matchTag && matchText;
  });
}

// ── Toast ──────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = 'ok') {
  const toast = document.getElementById('toast');
  toast.className = `toast show ${type}`;
  document.getElementById('toast-icon').textContent = type === 'err' ? '✕' : '✓';
  document.getElementById('toast-msg').textContent  = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

// ── Copy & Download ────────────────────────────
function copyCode(code) {
  const clean = toLinuxLF(code);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(clean)
      .then(() => showToast('Copied — ready to paste in Linux'))
      .catch(() => fallbackCopy(clean));
  } else { fallbackCopy(clean); }
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
  document.body.appendChild(ta); ta.focus(); ta.select();
  try { document.execCommand('copy'); showToast('Copied — ready to paste in Linux'); }
  catch { showToast('Copy failed — select & copy manually', 'err'); }
  document.body.removeChild(ta);
}
function downloadSnippet(s) {
  const clean = toLinuxLF(s.code) + (s.code && !s.code.endsWith('\n') ? '\n' : '');
  const filename = getDownloadFilename(s);
  const blob = new Blob([clean], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Saved ${filename}`);
}

// ── Popover, Modals & Sidebar ──────────────────
function closePopover() {
  const pop = document.getElementById('geditPopover');
  const btn = document.getElementById('menuBtn');
  if (pop) pop.classList.remove('open');
  if (btn) {
    btn.classList.remove('active');
    btn.setAttribute('aria-expanded', 'false');
  }
}

function openModalById(id) {
  closePopover();
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar) sidebar.classList.remove('mobile-open');
  if (backdrop) backdrop.classList.remove('visible');
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const SIDEBAR_STATE_KEY = 'labvault_sidebar_collapsed';
  if (!sidebar) return;
  if (window.innerWidth <= 720) {
    closeMobileSidebar();
  } else if (!sidebar.classList.contains('collapsed')) {
    sidebar.classList.add('collapsed');
    localStorage.setItem(SIDEBAR_STATE_KEY, 'true');
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const SIDEBAR_STATE_KEY = 'labvault_sidebar_collapsed';
  if (!sidebar) return;
  if (window.innerWidth <= 720) {
    const open = sidebar.classList.toggle('mobile-open');
    if (backdrop) backdrop.classList.toggle('visible', open);
  } else {
    sidebar.classList.toggle('collapsed');
    localStorage.setItem(SIDEBAR_STATE_KEY, sidebar.classList.contains('collapsed'));
  }
}

function scrollToLine(lineNum) {
  const s = snippets.find(x => x.id === activeId);
  if (!s) return;
  const totalLines = (s.code || '').split('\n').length;
  const target = Math.min(Math.max(1, lineNum), totalLines);
  const codeScroll = document.querySelector('.code-scroll');
  const codeEl = document.getElementById('codeDisplay');
  const gutter = document.getElementById('lineGutter');
  if (!codeScroll || !codeEl) return;
  const lineH = parseFloat(getComputedStyle(codeEl).lineHeight) || 22;
  const y = Math.max(0, (target - 1) * lineH);
  codeScroll.scrollTo({ top: y, behavior: 'smooth' });
  if (gutter) gutter.scrollTop = y;
  document.getElementById('sbLines').textContent = `Ln ${target}, Col 1 (${totalLines} lines)`;
}

// ── Filter chips ───────────────────────────────
function renderFilterTags() {
  const wrap = document.getElementById('filterTags');
  if (!wrap) return;
  wrap.innerHTML = '';
  const tags = getAllTags();
  if (tags.length <= 1) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'flex';
  tags.forEach(tag => {
    const chip = document.createElement('span');
    chip.className = 'filter-chip' + (tag === activeTag ? ' active' : '');
    chip.textContent = tag;
    chip.addEventListener('click', () => {
      activeTag = tag;
      renderFilterTags();
      renderList();
    });
    wrap.appendChild(chip);
  });
}

// ── Sidebar list ───────────────────────────────
function renderList() {
  const list = document.getElementById('snippetList');
  const searchEl = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClear');
  if (clearBtn && searchEl) {
    clearBtn.classList.toggle('visible', searchEl.value.length > 0);
  }

  const filtered = getFilteredSnippets();
  list.innerHTML = '';
  if (!filtered.length) {
    list.innerHTML = '<li class="empty-list-item">No matching snippets</li>';
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach(s => {
    const li = document.createElement('li');
    li.className = 'snippet-item' + (s.id === activeId ? ' active' : '');
    li.title = s.name;
    li.innerHTML = `
      <div class="snippet-lang-dot" style="background:${LANG_COLORS[s.lang] || LANG_COLORS.other}"></div>
      <div class="snippet-info">
        <div class="snippet-item-name">${escHtml(s.name)}</div>
        <div class="snippet-item-tag">${escHtml(s.tag || LANG_DISPLAY[s.lang] || s.lang || '')}</div>
      </div>
      <button class="item-copy-btn" title="Copy code">⎘ Copy</button>`;
    li.addEventListener('click', () => {
      selectSnippet(s.id);
      closeMobileSidebar();
    });

    const sBtn = li.querySelector('.item-copy-btn');
    sBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const snip = snippets.find(x => x.id === s.id);
      if (snip) {
        copyCode(snip.code);
        sBtn.classList.add('copied');
        sBtn.textContent = '✓';
        setTimeout(() => {
          sBtn.classList.remove('copied');
          sBtn.textContent = '⎘ Copy';
        }, 1800);
      }
    });

    fragment.appendChild(li);
  });
  list.appendChild(fragment);
}

// ── Select + display snippet ───────────────────
function selectSnippet(id) {
  activeId = id;
  const s = snippets.find(x => x.id === id);
  if (!s) return;

  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('snippetView').style.display  = 'flex';

  const viewTitle = document.getElementById('viewTitle');
  if (viewTitle) viewTitle.textContent = s.name;
  const viewLang = document.getElementById('viewLang');
  if (viewLang) viewLang.textContent = (LANG_DISPLAY[s.lang] || 'Plain Text').toUpperCase();

  const tagEl = document.getElementById('viewTag');
  if (tagEl) {
    tagEl.textContent = s.tag || '';
    tagEl.style.display = s.tag ? '' : 'none';
  }

  const descEl = document.getElementById('viewDesc');
  if (descEl) {
    descEl.textContent = s.desc || '';
    descEl.style.display = s.desc ? '' : 'none';
  }

  const codeEl = document.getElementById('codeDisplay');
  const hlLang = HLJS_LANG[s.lang] || s.lang || 'plaintext';
  codeEl.className = `code-content language-${hlLang}`;
  codeEl.removeAttribute('data-highlighted');
  codeEl.textContent = s.code || '';
  if (typeof hljs !== 'undefined') hljs.highlightElement(codeEl);

  const gutter = document.getElementById('lineGutter');
  gutter.textContent = buildGutter(s.code);

  const codeScroll = document.querySelector('.code-scroll');
  if (codeScroll) {
    codeScroll.scrollTop = 0;
    codeScroll.scrollLeft = 0;
    gutter.scrollTop = 0;
  }

  const lineCount = (s.code || '').split('\n').length;
  document.getElementById('sbFileType').textContent     = `${LANG_DISPLAY[s.lang] || 'Plain Text'} ▾`;
  document.getElementById('sbLines').textContent        = `Ln 1, Col 1 (${lineCount} lines)`;
  document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length !== 1 ? 's' : ''}`;
  document.getElementById('tbDocTitle').textContent     = s.name;

  if (history.replaceState) {
    history.replaceState(null, '', '#' + encodeURIComponent(id));
  }
  renderList();
}

// ── Init ───────────────────────────────────────
function init() {
  // Default to gedit dark theme unless user explicitly chose light
  applyTheme(localStorage.getItem(THEME_KEY) !== 'light');

  const savedZoom = parseFloat(localStorage.getItem(ZOOM_KEY));
  if (!Number.isNaN(savedZoom)) applyZoom(savedZoom);
  else applyZoom(0.88);

  const toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme !== 'dark');
    });
  }

  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  if (zoomInBtn) zoomInBtn.addEventListener('click', () => applyZoom(codeSize + 0.06));
  if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => applyZoom(codeSize - 0.06));

  // Search
  const search = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  if (search) search.addEventListener('input', renderList);
  if (searchClear && search) {
    searchClear.addEventListener('click', () => {
      search.value = '';
      renderList();
      search.focus();
    });
  }

  // Sync line gutter scroll with code scroll
  const codeScroll = document.querySelector('.code-scroll');
  const lineGutter = document.getElementById('lineGutter');
  if (codeScroll && lineGutter) {
    codeScroll.addEventListener('scroll', () => {
      lineGutter.scrollTop = codeScroll.scrollTop;
    });
  }

  // Copy & Download actions
  const copyBtn = document.getElementById('copyBtn');
  const triggerCopy = () => {
    const s = snippets.find(x => x.id === activeId);
    if (!s) return;
    copyCode(s.code);
    if (copyBtn) {
      copyBtn.classList.add('copied');
      copyBtn.textContent = '✓ Copied';
      setTimeout(() => {
        copyBtn.classList.remove('copied');
        copyBtn.textContent = '⎘ Copy';
      }, 1800);
    }
  };
  if (copyBtn) copyBtn.addEventListener('click', triggerCopy);

  const downloadBtn = document.getElementById('downloadBtn');
  const triggerDownload = () => {
    const s = snippets.find(x => x.id === activeId);
    if (s) downloadSnippet(s);
  };
  if (downloadBtn) downloadBtn.addEventListener('click', triggerDownload);

  const headerSaveBtn = document.getElementById('headerSaveBtn');
  if (headerSaveBtn) headerSaveBtn.addEventListener('click', triggerDownload);

  const newTabBtn = document.getElementById('newTabBtn');
  if (newTabBtn) newTabBtn.addEventListener('click', triggerCopy);

  // Headerbar popover menu
  const menuBtn = document.getElementById('menuBtn');
  const popover = document.getElementById('geditPopover');
  if (menuBtn && popover) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = popover.classList.toggle('open');
      menuBtn.classList.toggle('active', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!popover.contains(e.target) && e.target !== menuBtn) closePopover();
    });
  }

  const bindPop = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => { closePopover(); fn(); });
  };
  bindPop('popReload', () => { if (activeId) selectSnippet(activeId); showToast('View reloaded'); });
  bindPop('popDownload', triggerDownload);
  bindPop('popSaveAs', triggerDownload);
  bindPop('popCopy', triggerCopy);
  bindPop('popFullscreen', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  bindPop('popFind', () => {
    const sidebar = document.getElementById('sidebar');
    if (sidebar && sidebar.classList.contains('collapsed') && window.innerWidth > 720) toggleSidebar();
    if (window.innerWidth <= 720 && sidebar && !sidebar.classList.contains('mobile-open')) toggleSidebar();
    if (search) { search.focus(); search.select(); }
  });
  bindPop('popGoto', () => openGotoModal());
  bindPop('popTheme', () => applyTheme(document.documentElement.dataset.theme !== 'dark'));
  bindPop('popZoomIn', () => applyZoom(codeSize + 0.06));
  bindPop('popZoomOut', () => applyZoom(codeSize - 0.06));
  bindPop('popPrefs', () => openModalById('prefsOverlay'));
  bindPop('popShortcuts', () => openModalById('shortcutsOverlay'));
  bindPop('popAbout', () => openModalById('aboutOverlay'));

  // Window control buttons
  const winMinBtn = document.getElementById('winMinBtn');
  const winMaxBtn = document.getElementById('winMaxBtn');
  const winCloseBtn = document.getElementById('winCloseBtn');
  if (winMinBtn) winMinBtn.addEventListener('click', toggleSidebar);
  if (winMaxBtn) winMaxBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  if (winCloseBtn) winCloseBtn.addEventListener('click', () => {
    if (search && search.value) { search.value = ''; renderList(); }
    closePopover();
    closeAllModals();
  });

  // Go to line modal
  const gotoInput = document.getElementById('gotoLineInput');
  const gotoConfirm = document.getElementById('gotoConfirmBtn');
  const sbLinesBtn = document.getElementById('sbLinesBtn');
  function openGotoModal() {
    openModalById('gotoOverlay');
    if (gotoInput) {
      gotoInput.value = '';
      setTimeout(() => gotoInput.focus(), 60);
    }
  }
  if (sbLinesBtn) sbLinesBtn.addEventListener('click', openGotoModal);
  if (gotoConfirm && gotoInput) {
    gotoConfirm.addEventListener('click', () => {
      const n = parseInt(gotoInput.value, 10);
      if (!Number.isNaN(n) && n > 0) scrollToLine(n);
      closeAllModals();
    });
    gotoInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') gotoConfirm.click();
    });
  }

  // Modal close buttons & backdrop click
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-close-modal'));
      if (target) target.classList.remove('open');
    });
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (search) { search.focus(); search.select(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      triggerDownload();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
      e.preventDefault();
      openGotoModal();
      return;
    }
    if (e.key === 'F9') {
      e.preventDefault();
      toggleSidebar();
      return;
    }
    if (e.key === '/' && !inField) {
      e.preventDefault();
      if (search) search.focus();
      return;
    }
    if (e.key === 'Escape') {
      closePopover();
      closeAllModals();
      if (document.activeElement === search && search.value) {
        search.value = '';
        renderList();
      } else {
        closeMobileSidebar();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && activeId && !inField) {
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (!sel) {
        e.preventDefault();
        triggerCopy();
      }
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !inField) {
      const filtered = getFilteredSnippets();
      if (!filtered.length) return;
      e.preventDefault();
      const idx = filtered.findIndex(x => x.id === activeId);
      const nextIdx = e.key === 'ArrowDown'
        ? (idx + 1) % filtered.length
        : (idx - 1 + filtered.length) % filtered.length;
      selectSnippet(filtered[nextIdx].id);
    }
  });

  // ── Sidebar Toggle ──
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('sidebarToggle');
  const backdrop = document.getElementById('sidebarBackdrop');
  const SIDEBAR_STATE_KEY = 'labvault_sidebar_collapsed';

  if (toggleBtn && sidebar) {
    if (localStorage.getItem(SIDEBAR_STATE_KEY) === 'true') {
      sidebar.classList.add('collapsed');
    }
    toggleBtn.addEventListener('click', toggleSidebar);
  }
  if (backdrop) backdrop.addEventListener('click', closeMobileSidebar);

  // Auto-close sidebar when clicking on the right-hand editor area
  const editorArea = document.getElementById('editorArea');
  if (editorArea) {
    editorArea.addEventListener('click', () => {
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (!sel) closeSidebar();
    });
  }

  // ── Load data from embedded window.SNIPPETS ──
  if (window.SNIPPETS && Array.isArray(window.SNIPPETS) && window.SNIPPETS.length > 0) {
    snippets = window.SNIPPETS;
    document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length !== 1 ? 's' : ''}`;
    renderFilterTags();
    renderList();

    const hashId = decodeURIComponent((location.hash || '').replace(/^#/, ''));
    const initial = snippets.find(x => x.id === hashId) || snippets[0];
    selectSnippet(initial.id);
  } else {
    renderFilterTags();
    const list = document.getElementById('snippetList');
    if (list) list.innerHTML = '<li class="empty-list-item">No snippets yet</li>';
    const msgEl    = document.getElementById('loadingMsg');
    const subMsgEl = document.getElementById('loadingSubMsg');
    if (msgEl) msgEl.textContent = 'Untitled Document 1';
    if (subMsgEl) subMsgEl.innerHTML = 'Open <a href="admin.html" style="color:var(--btn-prim);font-weight:600">admin.html</a> → add snippets → click <strong>🚀 Publish index.html</strong>.';
    const countEl = document.getElementById('sbSnippetCount');
    if (countEl) countEl.textContent = '0 snippets';
  }
}

document.addEventListener('DOMContentLoaded', init);
