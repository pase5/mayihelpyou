/* ───────────────────────────────────────────────
   LabVault — admin.js
   Admin-only CRUD. Saves to localStorage.
   "🚀 Publish index.html" bakes snippets into HTML
   so it works on GitHub Pages, file://, anywhere.
─────────────────────────────────────────────── */

const STORAGE_KEY = 'labvault_snippets';
const THEME_KEY   = 'labvault_theme';
const HLJS_LIGHT  = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-light.min.css';
const HLJS_DARK   = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css';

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

// ── State ──────────────────────────────────────
let snippets  = [];
let activeId  = null;
let editingId = null;
let activeTag = 'All';

// ── Theme ──────────────────────────────────────
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  document.getElementById('hljs-theme').href = dark ? HLJS_DARK : HLJS_LIGHT;
  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = dark ? '☀ Light' : '☽ Dark';
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  const codeEl = document.getElementById('codeDisplay');
  if (codeEl && codeEl.textContent.trim() && typeof hljs !== 'undefined') {
    codeEl.removeAttribute('data-highlighted');
    hljs.highlightElement(codeEl);
  }
}

// ── Helpers ────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function toLinuxLF(str) {
  return String(str || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}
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

// ── Persist ─────────────────────────────────────
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    snippets = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(snippets)) snippets = [];
  } catch { snippets = []; }
}
function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
  updateUnsavedBadge();
}

function updateUnsavedBadge() {
  const btn = document.getElementById('exportBtn');
  if (btn && !btn.textContent.includes('*')) {
    btn.textContent = '🚀 Publish index.html *';
  }
}
function clearUnsavedBadge() {
  const btn = document.getElementById('exportBtn');
  if (btn) btn.textContent = '🚀 Publish index.html';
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

// ── Copy code ──────────────────────────────────
function copyCode(code) {
  const clean = toLinuxLF(code);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(clean)
      .then(() => showToast('Copied — ready to paste in Linux'))
      .catch(() => fallbackCopy(clean));
  } else {
    fallbackCopy(clean);
  }
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try { document.execCommand('copy'); showToast('Copied'); }
  catch { showToast('Copy failed', 'err'); }
  document.body.removeChild(ta);
}

// ── Publish: generate self-contained index.html ─
function publishHtml() {
  const jsonData = JSON.stringify(snippets, null, 2).replace(/<\//g, '<\\/');

  const html = `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LabVault — Text Editor</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Cantarell:wght@400;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <link id="hljs-theme" rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css" />
  <link rel="stylesheet" href="style.css" />
  <script>
    window.SNIPPETS = ${jsonData};
  <\/script>
</head>
<body>
  <div id="toast" class="toast"><span id="toast-icon">✓</span><span id="toast-msg">Copied!</span></div>
  <header class="titlebar">
    <div class="tb-left">
      <button class="gtk-btn" id="sidebarToggle" title="Toggle Side Panel (F9)"><span>Open</span><span class="gtk-caret">▾</span></button>
      <button class="gtk-btn gtk-icon-btn" id="newTabBtn" title="Copy Current Code (Ctrl+C)">+</button>
    </div>
    <div class="tb-doc-title" id="tbDocTitle">Untitled Document 1</div>
    <div class="tb-right">
      <button class="gtk-btn" id="headerSaveBtn" title="Save / Download File (Ctrl+S)">Save</button>
      <div class="popover-wrap">
        <button class="gtk-btn gtk-icon-btn" id="menuBtn" title="Menu" aria-expanded="false">☰</button>
        <div class="gtk-popover" id="geditPopover" role="menu">
          <div class="popover-arrow"></div>
          <div class="popover-btn-group">
            <button class="popover-seg-btn" id="popReload" title="Reload / Reset View">↻</button>
            <button class="popover-seg-btn" id="popDownload" title="Download File">⬇</button>
            <button class="popover-seg-btn" id="popFullscreen" title="Toggle Fullscreen">⛶</button>
          </div>
          <button class="popover-item" id="popCopy"><span>Copy All Code</span><span class="popover-shortcut">Ctrl+C</span></button>
          <button class="popover-item" id="popSaveAs"><span>Save As…</span><span class="popover-shortcut">Ctrl+S</span></button>
          <a href="admin.html" class="popover-item"><span>Manage Snippets (Admin)</span><span class="popover-shortcut">⚙</span></a>
          <div class="popover-sep"></div>
          <button class="popover-item" id="popFind"><span>Find…</span><span class="popover-shortcut">/</span></button>
          <button class="popover-item" id="popGoto"><span>Go to Line…</span><span class="popover-shortcut">Ctrl+G</span></button>
          <div class="popover-sep"></div>
          <button class="popover-item" id="popTheme"><span id="popThemeLabel">Switch to Light Theme</span><span class="popover-shortcut">☀</span></button>
          <button class="popover-item" id="popZoomIn"><span>Zoom In</span><span class="popover-shortcut">A+</span></button>
          <button class="popover-item" id="popZoomOut"><span>Zoom Out</span><span class="popover-shortcut">A-</span></button>
          <div class="popover-sep"></div>
          <button class="popover-item" id="popPrefs"><span>Preferences</span></button>
          <button class="popover-item" id="popShortcuts"><span>Keyboard Shortcuts</span></button>
          <button class="popover-item" id="popAbout"><span>About Text Editor</span></button>
        </div>
      </div>
      <div class="tb-win-controls tb-win-dots">
        <button class="win-btn win-min" id="winMinBtn" title="Toggle Side Panel">−</button>
        <button class="win-btn win-max" id="winMaxBtn" title="Toggle Fullscreen">□</button>
        <button class="win-btn win-close" id="winCloseBtn" title="Clear Selection">×</button>
      </div>
    </div>
  </header>
  <div class="app-body">
    <div class="sidebar-backdrop" id="sidebarBackdrop"></div>
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-top">
        <div class="search-wrap">
          <span class="search-icon">⌕</span>
          <input type="text" id="searchInput" placeholder="Search snippets… (/ or Ctrl+K)" />
          <button class="search-clear" id="searchClear" title="Clear search">✕</button>
        </div>
      </div>
      <div class="filter-tags" id="filterTags"></div>
      <ul class="snippet-list" id="snippetList"><li class="loading-item">Loading snippets…</li></ul>
    </aside>
    <div class="editor-area" id="editorArea">
      <div class="empty-state" id="loadingState">
        <div class="empty-icon">{ }</div>
        <h2 id="loadingMsg">No snippets yet</h2>
        <p id="loadingSubMsg"></p>
      </div>
      <div class="snippet-view" id="snippetView" style="display:none;flex:1;flex-direction:column;overflow:hidden;">
        <div class="editor-toolbar">
          <div class="editor-title-block">
            <div class="editor-title" id="viewTitle"></div>
            <div class="editor-badges">
              <span class="badge" id="viewLang"></span>
              <span class="badge" id="viewTag" style="display:none"></span>
            </div>
          </div>
          <div class="toolbar-btns">
            <button class="action-btn" id="downloadBtn" title="Download file (LF)">⬇ Download</button>
            <button class="action-btn copy-btn" id="copyBtn" title="Copy code (Ctrl+C)">⎘ Copy</button>
          </div>
        </div>
        <div class="snippet-desc-bar" id="viewDesc" style="display:none"></div>
        <div class="gedit-editor">
          <div class="line-gutter" id="lineGutter"></div>
          <div class="code-scroll"><pre><code id="codeDisplay" class="code-content"></code></pre></div>
        </div>
      </div>
    </div>
  </div>
  <div class="statusbar">
    <span class="statusbar-item" id="sbSnippetCount">0 snippets</span>
    <span class="statusbar-sep statusbar-hide-sm">|</span>
    <a href="admin.html" class="statusbar-item statusbar-hide-sm" style="color:inherit;text-decoration:none;opacity:.8;">⚙ Admin</a>
    <div class="statusbar-right">
      <span class="statusbar-item" id="sbFileType">Plain Text ▾</span>
      <span class="statusbar-item statusbar-hide-sm">Tab Width: 4 ▾</span>
      <button class="statusbar-btn" id="sbLinesBtn" title="Go to Line (Ctrl+G)"><span id="sbLines">Ln 1, Col 1</span><span class="gtk-caret">▾</span></button>
      <span class="statusbar-item statusbar-hide-sm">INS</span>
    </div>
  </div>
  <div class="modal-overlay" id="prefsOverlay"><div class="modal modal-sm"><div class="modal-header"><h2>Preferences</h2><button class="close-btn" data-close-modal="prefsOverlay">×</button></div><div class="modal-body"><div class="pref-row"><div><div class="pref-title">Color Scheme</div><div class="pref-sub">Switch between gedit Dark and Light themes</div></div><button class="action-btn" id="themeToggle">☀ Light</button></div><div class="pref-row"><div><div class="pref-title">Editor Font Size</div><div class="pref-sub">Adjust monospace code &amp; line number size</div></div><div style="display:flex;gap:6px;align-items:center;"><button class="action-btn" id="zoomOutBtn">A-</button><span id="zoomLabel" style="font-size:0.8rem;min-width:42px;text-align:center;">0.88</span><button class="action-btn" id="zoomInBtn">A+</button></div></div></div></div></div>
  <div class="modal-overlay" id="shortcutsOverlay"><div class="modal modal-sm"><div class="modal-header"><h2>Keyboard Shortcuts</h2><button class="close-btn" data-close-modal="shortcutsOverlay">×</button></div><div class="modal-body"><div class="shortcut-grid"><span>Search snippets</span><span class="kbd">/ or Ctrl+K</span><span>Copy active program</span><span class="kbd">Ctrl+C</span><span>Download active file</span><span class="kbd">Ctrl+S</span><span>Go to line number</span><span class="kbd">Ctrl+G</span><span>Next / previous snippet</span><span class="kbd">↑ / ↓</span><span>Toggle side panel</span><span class="kbd">F9</span></div></div></div></div>
  <div class="modal-overlay" id="gotoOverlay"><div class="modal modal-sm"><div class="modal-header"><h2>Go to Line</h2><button class="close-btn" data-close-modal="gotoOverlay">×</button></div><div class="modal-body"><div class="field-group"><label for="gotoLineInput">Line number</label><input type="number" id="gotoLineInput" min="1" placeholder="e.g. 25" /></div></div><div class="modal-footer"><button class="cancel-btn" data-close-modal="gotoOverlay">Cancel</button><button class="save-btn" id="gotoConfirmBtn">Go</button></div></div></div>
  <div class="modal-overlay" id="aboutOverlay"><div class="modal modal-sm"><div class="modal-header"><h2>About Text Editor</h2><button class="close-btn" data-close-modal="aboutOverlay">×</button></div><div class="modal-body" style="text-align:center;padding:24px 18px;"><div style="font-size:2.4rem;margin-bottom:4px;">⌬</div><div style="font-size:1.05rem;font-weight:700;">LabVault Text Editor</div><div style="font-size:0.82rem;color:var(--muted-text);margin-top:4px;">GNOME gedit-inspired offline code viewer with UNIX LF copy &amp; download support.</div></div></div></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"><\/script>
  <script src="viewer.js"><\/script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = 'index.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  clearUnsavedBadge();
  showToast('index.html downloaded — replace & git push!');
  document.getElementById('deployPanel').style.display = 'block';
}

// ── Copy raw JSON ──────────────────────────────
function copyJson() {
  const json = JSON.stringify(snippets, null, 2);
  const clean = json.replace(/\r\n/g, '\n');
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(clean).then(() => showToast('JSON copied'));
  } else {
    fallbackCopy(clean);
  }
}

// ── Import JSON ────────────────────────────────
function importSnippetsData(parsed) {
  if (!Array.isArray(parsed)) {
    showToast('Invalid JSON: expected an array of snippets', 'err');
    return;
  }
  snippets = parsed.map(item => ({
    id:      item.id || uid(),
    name:    String(item.name || 'Untitled'),
    lang:    String(item.lang || 'other'),
    tag:     String(item.tag || ''),
    desc:    String(item.desc || ''),
    code:    toLinuxLF(item.code || ''),
    created: item.created || Date.now(),
  }));
  activeTag = 'All';
  saveToStorage();
  renderFilterTags();
  renderList();
  if (snippets.length > 0) selectSnippet(snippets[0].id);
  else clearView();
  showToast(`Imported ${snippets.length} snippet${snippets.length !== 1 ? 's' : ''}`);
}

// ── Filter chips ───────────────────────────────
function renderFilterTags() {
  const wrap = document.getElementById('filterTags');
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
  const list   = document.getElementById('snippetList');
  const searchEl = document.getElementById('searchInput');
  const clearBtn = document.getElementById('searchClear');
  if (clearBtn && searchEl) {
    clearBtn.classList.toggle('visible', searchEl.value.length > 0);
  }

  const search = (searchEl ? searchEl.value : '').trim().toLowerCase();
  const filtered = snippets.filter(s => {
    const matchTag  = activeTag === 'All' || s.tag === activeTag;
    const matchText = !search ||
      (s.name || '').toLowerCase().includes(search) ||
      (s.tag  || '').toLowerCase().includes(search) ||
      (s.lang || '').toLowerCase().includes(search) ||
      (s.desc || '').toLowerCase().includes(search);
    return matchTag && matchText;
  });

  list.innerHTML = '';
  if (!filtered.length) {
    list.innerHTML = '<li class="empty-list-item">No snippets found</li>';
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
      <button class="item-copy-btn">⎘ Copy</button>`;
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

// ── Statusbar ──────────────────────────────────
function updateStatusbar(snippet) {
  document.getElementById('sbFileType').textContent     = snippet ? (LANG_DISPLAY[snippet.lang] || 'Plain Text') : 'Plain Text';
  document.getElementById('sbLines').textContent        = snippet ? `Ln ${(snippet.code || '').split('\n').length}` : 'Ln 1';
  document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length !== 1 ? 's' : ''}`;
  document.getElementById('tbDocTitle').textContent     = snippet
    ? snippet.name + (snippet.tag ? ` — ${snippet.tag}` : '')
    : 'LabVault — Admin Panel';
}

// ── Select / display snippet ───────────────────
function selectSnippet(id) {
  activeId = id;
  const s = snippets.find(x => x.id === id);
  if (!s) return;

  document.getElementById('emptyState').style.display  = 'none';
  document.getElementById('snippetView').style.display = 'flex';

  document.getElementById('viewTitle').textContent = s.name;
  document.getElementById('viewLang').textContent  = (LANG_DISPLAY[s.lang] || 'Plain Text').toUpperCase();

  const tagEl = document.getElementById('viewTag');
  tagEl.textContent   = s.tag || '';
  tagEl.style.display = s.tag ? '' : 'none';

  const descEl = document.getElementById('viewDesc');
  descEl.textContent   = s.desc || '';
  descEl.style.display = s.desc ? '' : 'none';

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

  updateStatusbar(s);
  renderList();
}

function clearView() {
  activeId = null;
  document.getElementById('emptyState').style.display  = 'flex';
  document.getElementById('snippetView').style.display = 'none';
  updateStatusbar(null);
}

// ── CRUD Modal ─────────────────────────────────
function openModal(id = null) {
  editingId = id;
  document.getElementById('modalTitle').textContent = id ? 'Edit Snippet' : 'New Snippet';
  if (id) {
    const s = snippets.find(x => x.id === id);
    document.getElementById('snippetName').value = s.name || '';
    document.getElementById('snippetLang').value = s.lang || 'c';
    document.getElementById('snippetTag').value  = s.tag  || '';
    document.getElementById('snippetDesc').value = s.desc || '';
    document.getElementById('snippetCode').value = s.code || '';
  } else {
    document.getElementById('snippetName').value = '';
    document.getElementById('snippetLang').value = 'c';
    document.getElementById('snippetTag').value  = '';
    document.getElementById('snippetDesc').value = '';
    document.getElementById('snippetCode').value = '';
  }
  document.getElementById('modalOverlay').classList.add('open');
  setTimeout(() => document.getElementById('snippetName').focus(), 100);
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  editingId = null;
}

function saveSnippet() {
  const name = document.getElementById('snippetName').value.trim();
  const code = document.getElementById('snippetCode').value;
  if (!name) { showToast('Please give the snippet a title', 'err'); return; }
  if (!code.trim()) { showToast('Please paste some code', 'err'); return; }

  const entry = {
    id:      editingId || uid(),
    name,
    lang:    document.getElementById('snippetLang').value,
    tag:     document.getElementById('snippetTag').value.trim(),
    desc:    document.getElementById('snippetDesc').value.trim(),
    code:    toLinuxLF(code),
    created: Date.now(),
  };

  if (editingId) {
    const idx = snippets.findIndex(x => x.id === editingId);
    if (idx > -1) snippets[idx] = entry;
  } else {
    snippets.unshift(entry);
  }

  saveToStorage();
  renderFilterTags();
  renderList();
  closeModal();
  selectSnippet(entry.id);
  showToast(editingId ? 'Snippet updated ✓ — remember to Publish' : 'Snippet saved ✓ — remember to Publish');
}

function deleteSnippet(id) {
  if (!confirm('Delete this snippet?')) return;
  snippets = snippets.filter(s => s.id !== id);
  saveToStorage();
  renderFilterTags();
  if (snippets.length > 0) {
    selectSnippet(snippets[0].id);
  } else {
    clearView();
    renderList();
  }
  showToast('Snippet deleted — remember to Publish');
}

// ── Init ───────────────────────────────────────
async function init() {
  applyTheme(localStorage.getItem(THEME_KEY) !== 'light');
  document.getElementById('themeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme !== 'dark');
  });

  loadFromStorage();

  // If localStorage is empty and served over HTTP(S), try loading snippets.json automatically
  if (snippets.length === 0 && location.protocol.startsWith('http')) {
    try {
      const res = await fetch('snippets.json');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          snippets = data;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
        }
      }
    } catch { /* offline / file:// fallback */ }
  }

  document.getElementById('newSnippetBtn').addEventListener('click', () => openModal());
  document.getElementById('emptyNewBtn').addEventListener('click', () => openModal());
  const tbNewBtn = document.getElementById('tbNewBtn');
  if (tbNewBtn) tbNewBtn.addEventListener('click', () => openModal());

  document.getElementById('tbSaveBtn').addEventListener('click', () => {
    if (activeId) openModal(activeId);
    else openModal();
  });

  document.getElementById('editBtn').addEventListener('click', () => { if (activeId) openModal(activeId); });
  document.getElementById('deleteBtn').addEventListener('click', () => { if (activeId) deleteSnippet(activeId); });

  const copyBtn = document.getElementById('copyBtn');
  copyBtn.addEventListener('click', () => {
    const s = snippets.find(x => x.id === activeId);
    if (!s) return;
    copyCode(s.code);
    copyBtn.classList.add('copied');
    copyBtn.textContent = '✓ Copied';
    setTimeout(() => { copyBtn.classList.remove('copied'); copyBtn.textContent = '⎘ Copy'; }, 1800);
  });

  // Sync line gutter scroll with code scroll
  const codeScroll = document.querySelector('.code-scroll');
  const lineGutter = document.getElementById('lineGutter');
  if (codeScroll && lineGutter) {
    codeScroll.addEventListener('scroll', () => {
      lineGutter.scrollTop = codeScroll.scrollTop;
    });
  }

  // Modal & Tab support in textarea
  document.getElementById('closeModal').addEventListener('click', closeModal);
  document.getElementById('cancelModal').addEventListener('click', closeModal);
  document.getElementById('saveSnippet').addEventListener('click', saveSnippet);
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  });

  const codeInput = document.getElementById('snippetCode');
  if (codeInput) {
    codeInput.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = codeInput.selectionStart;
        const end = codeInput.selectionEnd;
        codeInput.value = codeInput.value.substring(0, start) + '    ' + codeInput.value.substring(end);
        codeInput.selectionStart = codeInput.selectionEnd = start + 4;
      }
    });
  }

  // Export (Publish) + Copy JSON + Import JSON
  document.getElementById('exportBtn').addEventListener('click', publishHtml);
  document.getElementById('copyJsonBtn').addEventListener('click', copyJson);

  const importInput = document.getElementById('importJsonFile');
  const triggerImport = () => importInput && importInput.click();
  const importBtn = document.getElementById('importJsonBtn');
  const emptyImportBtn = document.getElementById('emptyImportBtn');
  if (importBtn) importBtn.addEventListener('click', triggerImport);
  if (emptyImportBtn) emptyImportBtn.addEventListener('click', triggerImport);
  if (importInput) {
    importInput.addEventListener('change', () => {
      const file = importInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          importSnippetsData(JSON.parse(reader.result));
        } catch {
          showToast('Invalid JSON file', 'err');
        }
        importInput.value = '';
      };
      reader.readAsText(file);
    });
  }

  document.getElementById('deployClose').addEventListener('click', () => {
    document.getElementById('deployPanel').style.display = 'none';
  });

  // Search
  const search = document.getElementById('searchInput');
  const searchClear = document.getElementById('searchClear');
  search.addEventListener('input', renderList);
  if (searchClear) {
    searchClear.addEventListener('click', () => {
      search.value = '';
      renderList();
      search.focus();
    });
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); publishHtml(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && activeId && !inField) {
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (!sel) {
        e.preventDefault();
        copyBtn.click();
      }
    }
    if (e.key === 'Escape') {
      closeModal();
      closeMobileSidebar();
    }
    if ((e.key === 'n' || e.key === 'N') && !inField) openModal();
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
    toggleBtn.addEventListener('click', () => {
      if (window.innerWidth <= 720) {
        const open = sidebar.classList.toggle('mobile-open');
        if (backdrop) backdrop.classList.toggle('visible', open);
      } else {
        sidebar.classList.toggle('collapsed');
        localStorage.setItem(SIDEBAR_STATE_KEY, sidebar.classList.contains('collapsed'));
      }
    });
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

  // Initial render
  renderFilterTags();
  renderList();
  updateStatusbar(null);

  if (snippets.length > 0) selectSnippet(snippets[0].id);
}

document.addEventListener('DOMContentLoaded', init);
