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
  python:'Python', c:'C', cpp:'C++', java:'Java',
  bash:'Bash / Shell', javascript:'JavaScript',
  sql:'SQL', html:'HTML', other:'Plain Text',
};
const LANG_COLORS = {
  python:'#3572A5', c:'#555599', cpp:'#f34b7d',
  java:'#b07219', bash:'#27ae60', javascript:'#e8c329',
  sql:'#e38c00', html:'#e44b23', other:'#888',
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
  if (codeEl && codeEl.textContent.trim()) {
    codeEl.removeAttribute('data-highlighted');
    hljs.highlightElement(codeEl);
  }
}

// ── Helpers ────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function toLinuxLF(str) {
  return str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}
function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function getAllTags() {
  const tags = new Set(['All']);
  snippets.forEach(s => s.tag && tags.add(s.tag));
  return [...tags];
}
function buildGutter(code) {
  const n = (code || '').split('\n').length;
  return Array.from({length:n}, (_,i) => i+1).join('\n');
}

// ── Persist ─────────────────────────────────────
function loadFromStorage() {
  try { snippets = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { snippets = []; }
}
function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
  updateUnsavedBadge();
}

// Tracks whether local storage differs from what's been exported
let unsavedExport = false;
function updateUnsavedBadge() {
  unsavedExport = true;
  const btn = document.getElementById('exportBtn');
  if (btn && !btn.textContent.includes('*'))
    btn.textContent = '🚀 Publish index.html *';
}
function clearUnsavedBadge() {
  unsavedExport = false;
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
  const jsonData = JSON.stringify(snippets, null, 2);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LabVault — Lab Code Viewer</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Cantarell:wght@400;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <link id="hljs-theme" rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-light.min.css" />
  <link rel="stylesheet" href="style.css" />
  <script>window.SNIPPETS = ${jsonData};<\/script>
</head>
<body>
  <div id="toast" class="toast"><span id="toast-icon">✓</span><span id="toast-msg">Copied!</span></div>
  <header class="titlebar">
    <div class="tb-app-name">
      <button class="sidebar-toggle-btn" id="sidebarToggle" title="Toggle Sidebar">≡</button>
      <span>⌬ LabVault</span>
    </div>
    <button class="theme-toggle" id="themeToggle">☽ Dark</button>
    <div class="tb-doc-title" id="tbDocTitle">Lab Code Viewer</div>
    <div class="tb-win-controls">
      <a href="admin.html" class="admin-link" title="Go to Admin page">⚙ Admin</a>
    </div>
    <div class="tb-win-controls" style="margin-left:4px">
      <button class="win-btn win-close"></button>
      <button class="win-btn win-min"></button>
      <button class="win-btn win-max"></button>
    </div>
  </header>
  <div class="app-body">
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-top">
        <div class="search-wrap">
          <span class="search-icon">⌕</span>
          <input type="text" id="searchInput" placeholder="Search snippets…" />
        </div>
      </div>
      <div class="filter-tags" id="filterTags"></div>
      <ul class="snippet-list" id="snippetList"></ul>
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
            <button class="action-btn copy-btn" id="copyBtn">⎘ Copy</button>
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
    <span class="statusbar-item" id="sbFileType">Plain Text</span>
    <span class="statusbar-sep">|</span>
    <span class="statusbar-item">Tab Width: 4</span>
    <span class="statusbar-sep">|</span>
    <span class="statusbar-item">UTF-8</span>
    <div class="statusbar-right">
      <span class="statusbar-item" id="sbLines">Ln 1</span>
      <span class="statusbar-sep">|</span>
      <span class="statusbar-item" id="sbSnippetCount">0 snippets</span>
    </div>
  </div>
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
  const clean = json.replace(/\r\n/g,'\n');
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(clean).then(()=>showToast('JSON copied'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = clean;
    ta.style.cssText='position:fixed;top:-9999px;opacity:0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('JSON copied');
  }
}


// ── Filter chips ───────────────────────────────
function renderFilterTags() {
  const wrap = document.getElementById('filterTags');
  wrap.innerHTML = '';
  getAllTags().forEach(tag => {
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
  const search = (document.getElementById('searchInput').value || '').toLowerCase();
  const filtered = snippets.filter(s => {
    const matchTag  = activeTag === 'All' || s.tag === activeTag;
    const matchText = !search ||
      s.name.toLowerCase().includes(search) ||
      (s.tag  || '').toLowerCase().includes(search) ||
      (s.lang || '').toLowerCase().includes(search);
    return matchTag && matchText;
  });

  list.innerHTML = '';
  if (!filtered.length) {
    list.innerHTML = '<li style="padding:14px 10px;color:#aaa;font-size:.8rem;">No snippets found</li>';
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach(s => {
    const li = document.createElement('li');
    li.className = 'snippet-item' + (s.id === activeId ? ' active' : '');
    li.innerHTML = `
      <div class="snippet-lang-dot" style="background:${LANG_COLORS[s.lang]||LANG_COLORS.other}"></div>
      <div class="snippet-info">
        <div class="snippet-item-name">${escHtml(s.name)}</div>
        <div class="snippet-item-tag">${escHtml(s.tag || s.lang || '')}</div>
      </div>
      <button class="item-copy-btn">⎘ Copy</button>`;
    li.addEventListener('click', () => selectSnippet(s.id));

    // Sidebar copy button click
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
  document.getElementById('sbFileType').textContent    = snippet ? (LANG_DISPLAY[snippet.lang] || 'Plain Text') : 'Plain Text';
  document.getElementById('sbLines').textContent       = snippet ? `Ln ${(snippet.code||'').split('\n').length}` : 'Ln 1';
  document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length!==1?'s':''}`;
  document.getElementById('tbDocTitle').textContent    = snippet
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
  tagEl.textContent  = s.tag || '';
  tagEl.style.display = s.tag ? '' : 'none';

  const descEl = document.getElementById('viewDesc');
  descEl.textContent   = s.desc || '';
  descEl.style.display = s.desc ? '' : 'none';

  const codeEl = document.getElementById('codeDisplay');
  codeEl.className    = `code-content language-${s.lang || 'plaintext'}`;
  codeEl.textContent  = s.code || '';
  hljs.highlightElement(codeEl);

  document.getElementById('lineGutter').textContent = buildGutter(s.code);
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
    document.getElementById('snippetName').value = s.name  || '';
    document.getElementById('snippetLang').value = s.lang  || 'python';
    document.getElementById('snippetTag').value  = s.tag   || '';
    document.getElementById('snippetDesc').value = s.desc  || '';
    document.getElementById('snippetCode').value = s.code  || '';
  } else {
    document.getElementById('snippetName').value = '';
    document.getElementById('snippetLang').value = 'python';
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
  showToast(editingId ? 'Snippet updated ✓ — remember to Export + push' : 'Snippet saved ✓ — remember to Export + push');
}

function deleteSnippet(id) {
  if (!confirm('Delete this snippet?')) return;
  snippets = snippets.filter(s => s.id !== id);
  saveToStorage();
  renderFilterTags();
  clearView();
  renderList();
  showToast('Snippet deleted — remember to Export + push');
}

// ── Init ───────────────────────────────────────
function init() {
  // Theme
  applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
  document.getElementById('themeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme !== 'dark');
  });

  // Load snippets from localStorage
  loadFromStorage();

  // New snippet buttons
  document.getElementById('newSnippetBtn').addEventListener('click', () => openModal());
  document.getElementById('emptyNewBtn').addEventListener('click', () => openModal());

  // Titlebar Save → edit current
  document.getElementById('tbSaveBtn').addEventListener('click', () => {
    if (activeId) openModal(activeId);
    else openModal();
  });

  // Edit / Delete
  document.getElementById('editBtn').addEventListener('click', () => { if (activeId) openModal(activeId); });
  document.getElementById('deleteBtn').addEventListener('click', () => { if (activeId) deleteSnippet(activeId); });

  // Copy
  const copyBtn = document.getElementById('copyBtn');
  copyBtn.addEventListener('click', () => {
    const s = snippets.find(x => x.id === activeId);
    if (!s) return;
    copyCode(s.code);
    copyBtn.classList.add('copied');
    copyBtn.textContent = '✓ Copied';
    setTimeout(() => { copyBtn.classList.remove('copied'); copyBtn.textContent = '⎘ Copy'; }, 1800);
  });

  // Modal
  document.getElementById('closeModal').addEventListener('click', closeModal);
  document.getElementById('cancelModal').addEventListener('click', closeModal);
  document.getElementById('saveSnippet').addEventListener('click', saveSnippet);
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  });

  // Export (Publish) + Copy JSON (statusbar)
  document.getElementById('exportBtn').addEventListener('click', publishHtml);
  document.getElementById('copyJsonBtn').addEventListener('click', copyJson);

  // Deploy panel close
  document.getElementById('deployClose').addEventListener('click', () => {
    document.getElementById('deployPanel').style.display = 'none';
  });

  // Search
  document.getElementById('searchInput').addEventListener('input', renderList);

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    const inField = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName);
    if ((e.ctrlKey||e.metaKey) && e.key === 's') { e.preventDefault(); publishHtml(); }
    if ((e.ctrlKey||e.metaKey) && e.key === 'c' && activeId && !inField) {
      e.preventDefault(); document.getElementById('copyBtn').click();
    }
    if (e.key === 'Escape') closeModal();
    if ((e.key === 'n' || e.key === 'N') && !inField) openModal();
  });

  // ── Sidebar Toggle ──
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('sidebarToggle');
  const SIDEBAR_STATE_KEY = 'labvault_sidebar_collapsed';

  if (toggleBtn && sidebar) {
    if (localStorage.getItem(SIDEBAR_STATE_KEY) === 'true') {
      sidebar.classList.add('collapsed');
    }
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      localStorage.setItem(SIDEBAR_STATE_KEY, sidebar.classList.contains('collapsed'));
    });
  }

  // Initial render
  renderFilterTags();
  renderList();
  updateStatusbar(null);

  if (snippets.length > 0) selectSnippet(snippets[0].id);
}

document.addEventListener('DOMContentLoaded', init);
