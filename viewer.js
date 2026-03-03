/* ───────────────────────────────────────────────
   LabVault — viewer.js
   Reads from window.SNIPPETS (baked into HTML).
   100% offline — no fetch needed.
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

let snippets  = [];
let activeId  = null;
let activeTag = 'All';

// ── Theme ──────────────────────────────────────
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : '';
  const link = document.getElementById('hljs-theme');
  if (link) link.href = dark ? HLJS_DARK : HLJS_LIGHT;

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
function toLinuxLF(str) { return str.replace(/\r\n/g,'\n').replace(/\r/g,'\n'); }
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function getAllTags() {
  const tags = new Set(['All']);
  snippets.forEach(s => s.tag && tags.add(s.tag));
  return [...tags];
}
function buildGutter(code) {
  const n = (code||'').split('\n').length;
  return Array.from({length:n},(_,i)=>i+1).join('\n');
}

// ── Toast ──────────────────────────────────────
let toastTimer = null;
function showToast(msg, type='ok') {
  const toast = document.getElementById('toast');
  toast.className = `toast show ${type}`;
  document.getElementById('toast-icon').textContent = type==='err'?'✕':'✓';
  document.getElementById('toast-msg').textContent  = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toast.classList.remove('show'), 2400);
}

// ── Copy ───────────────────────────────────────
function copyCode(code) {
  const clean = toLinuxLF(code);
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(clean)
      .then(()=>showToast('Copied — ready to paste in Linux'))
      .catch(()=>fallbackCopy(clean));
  } else { fallbackCopy(clean); }
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText='position:fixed;top:-9999px;opacity:0';
  document.body.appendChild(ta); ta.focus(); ta.select();
  try { document.execCommand('copy'); showToast('Copied — ready to paste in Linux'); }
  catch { showToast('Copy failed','err'); }
  document.body.removeChild(ta);
}

// ── Filter chips ───────────────────────────────
function renderFilterTags() {
  const wrap = document.getElementById('filterTags');
  wrap.innerHTML = '';
  getAllTags().forEach(tag => {
    const chip = document.createElement('span');
    chip.className = 'filter-chip'+(tag===activeTag?' active':'');
    chip.textContent = tag;
    chip.addEventListener('click', ()=>{ activeTag=tag; renderFilterTags(); renderList(); });
    wrap.appendChild(chip);
  });
}

// ── Sidebar list ───────────────────────────────
// ── Sidebar list ───────────────────────────────
function renderList() {
  const list   = document.getElementById('snippetList');
  const search = (document.getElementById('searchInput').value||'').toLowerCase();
  const filtered = snippets.filter(s => {
    const matchTag  = activeTag==='All' || s.tag===activeTag;
    const matchText = !search ||
      s.name.toLowerCase().includes(search) ||
      (s.tag||'').toLowerCase().includes(search) ||
      (s.lang||'').toLowerCase().includes(search);
    return matchTag && matchText;
  });

  list.innerHTML = '';
  if (!filtered.length) {
    list.innerHTML='<li style="padding:14px 10px;color:#aaa;font-size:.8rem;">No snippets found</li>';
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach(s => {
    const li = document.createElement('li');
    li.className = 'snippet-item'+(s.id===activeId?' active':'');
    li.innerHTML = `
      <div class="snippet-lang-dot" style="background:${LANG_COLORS[s.lang]||LANG_COLORS.other}"></div>
      <div class="snippet-info">
        <div class="snippet-item-name">${escHtml(s.name)}</div>
        <div class="snippet-item-tag">${escHtml(s.tag||s.lang||'')}</div>
      </div>
      <button class="item-copy-btn">⎘ Copy</button>`;
    li.addEventListener('click', ()=>selectSnippet(s.id));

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

// ── Select + display snippet ───────────────────
function selectSnippet(id) {
  activeId = id;
  const s = snippets.find(x=>x.id===id);
  if (!s) return;

  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('snippetView').style.display  = 'flex';

  document.getElementById('viewTitle').textContent = s.name;
  document.getElementById('viewLang').textContent  = (LANG_DISPLAY[s.lang]||'Plain Text').toUpperCase();

  const tagEl = document.getElementById('viewTag');
  tagEl.textContent = s.tag||''; tagEl.style.display = s.tag?'':'none';

  const descEl = document.getElementById('viewDesc');
  descEl.textContent = s.desc||''; descEl.style.display = s.desc?'':'none';

  const codeEl = document.getElementById('codeDisplay');
  codeEl.className   = `code-content language-${s.lang||'plaintext'}`;
  codeEl.textContent = s.code||'';
  hljs.highlightElement(codeEl);

  document.getElementById('lineGutter').textContent = buildGutter(s.code);

  document.getElementById('sbFileType').textContent     = LANG_DISPLAY[s.lang]||'Plain Text';
  document.getElementById('sbLines').textContent        = `Ln ${(s.code||'').split('\n').length}`;
  document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length!==1?'s':''}`;
  document.getElementById('tbDocTitle').textContent     = s.name+(s.tag?` — ${s.tag}`:'');
  renderList();
}

// ── Init ───────────────────────────────────────
function init() {
  applyTheme(localStorage.getItem(THEME_KEY)==='dark');
  const toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.addEventListener('click', ()=>{
      applyTheme(document.documentElement.dataset.theme!=='dark');
    });
  }
  const search = document.getElementById('searchInput');
  if (search) search.addEventListener('input', renderList);

  const copyBtn = document.getElementById('copyBtn');
  copyBtn.addEventListener('click', ()=>{
    const s = snippets.find(x=>x.id===activeId);
    if (!s) return;
    copyCode(s.code);
    copyBtn.classList.add('copied'); copyBtn.textContent='✓ Copied';
    setTimeout(()=>{ copyBtn.classList.remove('copied'); copyBtn.textContent='⎘ Copy'; }, 1800);
  });

  document.addEventListener('keydown', e => {
    const inField = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName);
    if ((e.ctrlKey||e.metaKey)&&e.key==='c'&&activeId&&!inField){
      e.preventDefault(); document.getElementById('copyBtn').click();
    }
  });

  // ── Sidebar Toggle ──
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('sidebarToggle');
  const SIDEBAR_STATE_KEY = 'labvault_sidebar_collapsed';

  if (toggleBtn && sidebar) {
    // Restore state
    if (localStorage.getItem(SIDEBAR_STATE_KEY) === 'true') {
      sidebar.classList.add('collapsed');
    }

    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      localStorage.setItem(SIDEBAR_STATE_KEY, sidebar.classList.contains('collapsed'));
    });
  }

  // ── Load data from embedded window.SNIPPETS ──
  if (window.SNIPPETS && Array.isArray(window.SNIPPETS) && window.SNIPPETS.length > 0) {
    snippets = window.SNIPPETS;
    document.getElementById('sbSnippetCount').textContent = `${snippets.length} snippet${snippets.length!==1?'s':''}`;
    renderFilterTags();
    renderList();
    selectSnippet(snippets[0].id);
  } else {
    // No snippets yet — show helpful message
    const msgEl    = document.getElementById('loadingMsg');
    const subMsgEl = document.getElementById('loadingSubMsg');
    if (msgEl) msgEl.textContent   = 'No snippets yet';
    if (subMsgEl) subMsgEl.innerHTML  = 'Open <a href="admin.html" style="color:var(--btn-prim);font-weight:600">admin.html</a> → add snippets → click <strong>🚀 Publish index.html</strong>.';
    const countEl = document.getElementById('sbSnippetCount');
    if (countEl) countEl.textContent = '0 snippets';
  }
}

document.addEventListener('DOMContentLoaded', init);
