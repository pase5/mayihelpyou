/* ───────────────────────────────────────────────
   LabVault — viewer.js
   PUBLIC read-only viewer. Fetches snippets.json.
   No admin functions. One-click copy (Linux LF).
─────────────────────────────────────────────── */

const THEME_KEY  = 'labvault_theme';
const HLJS_LIGHT = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-light.min.css';
const HLJS_DARK  = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css';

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
    showToast('Copy failed', 'err');
  }
  document.body.removeChild(ta);
}

// ── Render filter chips ─────────────────────────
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

// ── Render sidebar list ─────────────────────────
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
    li.innerHTML = `
      <div class="snippet-lang-dot"
           style="width:7px;height:7px;border-radius:50%;background:${LANG_COLORS[s.lang]||LANG_COLORS.other};flex-shrink:0"></div>
      <div class="snippet-info">
        <div class="snippet-item-name">${escHtml(s.name)}</div>
        <div class="snippet-item-tag">${escHtml(s.tag || s.lang || '')}</div>
      </div>`;
    li.addEventListener('click', () => selectSnippet(s.id));
    list.appendChild(li);
  });
}

// ── Select / display snippet ───────────────────
function selectSnippet(id) {
  activeId = id;
  const s = snippets.find(x => x.id === id);
  if (!s) return;

  document.getElementById('loadingState').style.display  = 'none';
  document.getElementById('snippetView').style.display   = 'flex';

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

  // Statusbar
  document.getElementById('sbFileType').textContent    = LANG_DISPLAY[s.lang] || 'Plain Text';
  document.getElementById('sbLines').textContent       = `Ln ${(s.code||'').split('\n').length}`;
  document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length!==1?'s':''}`;
  document.getElementById('tbDocTitle').textContent    = s.name + (s.tag ? ` — ${s.tag}` : '');

  renderList();
}

// ── Load snippets from JSON ────────────────────
async function loadSnippets() {
  const msgEl    = document.getElementById('loadingMsg');
  const subMsgEl = document.getElementById('loadingSubMsg');

  try {
    const res = await fetch('./snippets.json?cachebust=' + Date.now());
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    snippets = await res.json();

    if (!Array.isArray(snippets)) snippets = [];

    if (snippets.length === 0) {
      msgEl.textContent    = 'No snippets yet';
      subMsgEl.innerHTML   = 'Go to <a href="admin.html" style="color:var(--btn-prim)">Admin</a> to add your first snippet.';
      document.getElementById('sbSnippetCount').textContent = '0 snippets';
      return;
    }

    renderFilterTags();
    renderList();
    document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length!==1?'s':''}`;
    selectSnippet(snippets[0].id);

  } catch (err) {
    msgEl.textContent    = 'Could not load snippets';
    subMsgEl.innerHTML   = `<span style="color:var(--danger)">${err.message}</span><br><br>Make sure <code>snippets.json</code> exists in the same folder.`;
    console.error('LabVault: failed to load snippets.json', err);
  }
}

// ── Init ───────────────────────────────────────
function init() {
  // Theme
  applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
  document.getElementById('themeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme !== 'dark');
  });

  // Search
  document.getElementById('searchInput').addEventListener('input', renderList);

  // Copy button
  const copyBtn = document.getElementById('copyBtn');
  copyBtn.addEventListener('click', () => {
    const s = snippets.find(x => x.id === activeId);
    if (!s) return;
    copyCode(s.code);
    copyBtn.classList.add('copied');
    copyBtn.textContent = '✓ Copied';
    setTimeout(() => {
      copyBtn.classList.remove('copied');
      copyBtn.textContent = '⎘ Copy';
    }, 1800);
  });

  // Keyboard shortcut Ctrl+C
  document.addEventListener('keydown', e => {
    const inField = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName);
    if ((e.ctrlKey||e.metaKey) && e.key==='c' && activeId && !inField) {
      e.preventDefault();
      document.getElementById('copyBtn').click();
    }
  });

  // Load data
  loadSnippets();
}

document.addEventListener('DOMContentLoaded', init);
