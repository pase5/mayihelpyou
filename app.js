/* ───────────────────────────────────────────────
   LabVault — app.js  (gedit edition)
   All data stored in localStorage.
   Copy always produces UNIX line endings (LF) so
   pasting into a Linux text file works perfectly.
─────────────────────────────────────────────── */

const STORAGE_KEY  = 'labvault_snippets';
const THEME_KEY    = 'labvault_theme';

const HLJS_LIGHT = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-light.min.css';
const HLJS_DARK  = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css';

// ── Theme ──────────────────────────────────────
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  document.getElementById('hljs-theme').href = dark ? HLJS_DARK : HLJS_LIGHT;
  const btn = document.getElementById('themeToggle');
  btn.textContent = dark ? '☀ Light' : '☽ Dark';
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');

  // Re-highlight the current snippet with new theme colours
  const codeEl = document.getElementById('codeDisplay');
  if (codeEl && codeEl.textContent.trim()) {
    // Strip old highlight classes and re-run highlight
    codeEl.removeAttribute('data-highlighted');
    hljs.highlightElement(codeEl);
  }
}

// ── State ──────────────────────────────────────
let snippets = [];
let activeId  = null;
let editingId = null;
let activeTag = 'All';

// ── Language display names ─────────────────────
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

// ── Helpers ────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function toLinuxLF(str) {
  return str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function load() {
  try { snippets = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { snippets = []; }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
}
function getAllTags() {
  const tags = new Set(['All']);
  snippets.forEach(s => s.tag && tags.add(s.tag));
  return [...tags];
}

// ── Line gutter ────────────────────────────────
function buildGutter(code) {
  const lines = (code || '').split('\n').length;
  return Array.from({ length: lines }, (_, i) => i + 1).join('\n');
}

// ── Statusbar ──────────────────────────────────
function updateStatusbar(snippet) {
  const lang = snippet
    ? (LANG_DISPLAY[snippet.lang] || 'Plain Text')
    : 'Plain Text';
  const lines = snippet
    ? (snippet.code || '').split('\n').length
    : 1;

  document.getElementById('sbFileType').textContent   = lang;
  document.getElementById('sbLines').textContent      = `Ln ${lines}`;
  document.getElementById('sbSnippetCount').textContent =
    `${snippets.length} snippet${snippets.length !== 1 ? 's' : ''}`;
  document.getElementById('sbTabWidth').textContent   = 'Tab Width: 4';
  document.getElementById('sbEncoding').textContent   = 'UTF-8';

  // Titlebar doc title
  document.getElementById('tbDocTitle').textContent = snippet
    ? snippet.name + (snippet.tag ? ` — ${snippet.tag}` : '')
    : 'LabVault — Lab Code Editor';
}

// ── Toast ──────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = 'ok') {
  const toast = document.getElementById('toast');
  const icon  = document.getElementById('toast-icon');
  const msgEl = document.getElementById('toast-msg');

  toast.className = `toast show ${type}`;
  icon.textContent  = type === 'err' ? '✕' : '✓';
  msgEl.textContent = msg;

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

// ── Copy ───────────────────────────────────────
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
  try {
    document.execCommand('copy');
    showToast('Copied — ready to paste in Linux');
  } catch {
    showToast('Copy failed — select & copy manually', 'err');
  }
  document.body.removeChild(ta);
}
function flashCopied(...btns) {
  btns.forEach(b => {
    b.classList.add('copied');
    b.textContent = '✓ Copied';
    setTimeout(() => {
      b.classList.remove('copied');
      b.textContent = '⎘ Copy';
    }, 1800);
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

  filtered.forEach(s => {
    const li = document.createElement('li');
    li.className = 'snippet-item' + (s.id === activeId ? ' active' : '');
    li.dataset.id = s.id;
    li.innerHTML = `
      <div class="snippet-lang-dot dot-${s.lang || 'other'}"
           style="background:${LANG_COLORS[s.lang] || LANG_COLORS.other}"></div>
      <div class="snippet-info">
        <div class="snippet-item-name">${escHtml(s.name)}</div>
        <div class="snippet-item-tag">${escHtml(s.tag || s.lang || '')}</div>
      </div>
      <button class="item-copy-btn" data-id="${s.id}">⎘ Copy</button>`;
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

    list.appendChild(li);
  });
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

// ── Select / display snippet ───────────────────
function selectSnippet(id) {
  activeId = id;
  const s = snippets.find(x => x.id === id);
  if (!s) return;

  document.getElementById('emptyState').style.display    = 'none';
  document.getElementById('snippetView').style.display   = 'flex';

  // Toolbar
  document.getElementById('viewTitle').textContent = s.name;
  document.getElementById('viewLang').textContent  = (LANG_DISPLAY[s.lang] || 'Plain Text').toUpperCase();

  const tagEl = document.getElementById('viewTag');
  tagEl.textContent = s.tag || '';
  tagEl.style.display = s.tag ? '' : 'none';

  // Description bar
  const descEl = document.getElementById('viewDesc');
  if (s.desc) {
    descEl.textContent = s.desc;
    descEl.style.display = '';
  } else {
    descEl.style.display = 'none';
  }

  // Code + syntax highlight
  const codeEl = document.getElementById('codeDisplay');
  codeEl.className = `code-content language-${s.lang || 'plaintext'}`;
  codeEl.textContent = s.code || '';
  hljs.highlightElement(codeEl);

  // Line gutter
  document.getElementById('lineGutter').textContent = buildGutter(s.code);

  // Statusbar + titlebar
  updateStatusbar(s);

  renderList();
}

function clearView() {
  activeId = null;
  document.getElementById('emptyState').style.display  = 'flex';
  document.getElementById('snippetView').style.display = 'none';
  updateStatusbar(null);
}

// ── CRUD ───────────────────────────────────────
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

  save();
  renderFilterTags();
  renderList();
  closeModal();
  selectSnippet(entry.id);
  showToast(editingId ? 'Snippet updated' : 'Snippet saved');
}

function deleteSnippet(id) {
  if (!confirm('Delete this snippet?')) return;
  snippets = snippets.filter(s => s.id !== id);
  save();
  renderFilterTags();
  clearView();
  renderList();
  showToast('Snippet deleted');
}

// ── Init ───────────────────────────────────────
function init() {
  load();

  // Apply saved theme preference
  const savedTheme = localStorage.getItem(THEME_KEY);
  applyTheme(savedTheme === 'dark');

  // Theme toggle button
  document.getElementById('themeToggle').addEventListener('click', () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    applyTheme(!isDark);
  });

  // New snippet — 3 entry points
  document.getElementById('newSnippetBtn').addEventListener('click', () => openModal());
  document.getElementById('newSnippetSidebar').addEventListener('click', () => openModal());
  document.getElementById('emptyNewBtn').addEventListener('click', () => openModal());

  // Titlebar "Save" → edit active snippet
  document.getElementById('tbSaveBtn').addEventListener('click', () => {
    if (activeId) openModal(activeId);
  });

  // Modal
  document.getElementById('closeModal').addEventListener('click', closeModal);
  document.getElementById('cancelModal').addEventListener('click', closeModal);
  document.getElementById('saveSnippet').addEventListener('click', saveSnippet);
  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modalOverlay')) closeModal();
  });

  // Edit / Delete
  document.getElementById('editBtn').addEventListener('click', () => {
    if (activeId) openModal(activeId);
  });
  document.getElementById('deleteBtn').addEventListener('click', () => {
    if (activeId) deleteSnippet(activeId);
  });

  // Copy
  const copyBtn = document.getElementById('copyBtn');
  function doCopy() {
    const s = snippets.find(x => x.id === activeId);
    if (!s) return;
    copyCode(s.code);
    flashCopied(copyBtn);
  }
  copyBtn.addEventListener('click', doCopy);

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    const inField = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key === 'c' && activeId && !inField) {
      e.preventDefault();
      doCopy();
    }
    if (e.key === 'Escape') closeModal();
    if ((e.key === 'n' || e.key === 'N') && !inField) openModal();
  });

  // Search
  document.getElementById('searchInput').addEventListener('input', renderList);

  // Initial render
  renderFilterTags();
  renderList();
  updateStatusbar(null);

  if (snippets.length > 0) selectSnippet(snippets[0].id);
}

document.addEventListener('DOMContentLoaded', init);
