import { DEMO, hostCurrent, hostSignIn, hostSignOut, getGame, watchGame, createGame, listGames, setStatus, removePlayer, clearPlayers, deleteGame, esc, questionsOf, rankPlayers } from './store.js';
import { HOST_EMAIL, BRAND } from './config.js';
import DEFAULT_QUESTIONS from './questions.js';

const root = document.getElementById('root');
const $ = id => document.getElementById(id);
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROW = 64;
const DRAFT_KEY = 'kerala-trivia-questions';
const STATUS = { lobby: 'Waiting to start', live: 'Live', ended: 'Finished' };
let host = null, code = '', game = null, unwatch = null;
let rows = new Map(), chips = new Map(), draft = [], idleTimer = 0;

if (DEMO) $('demo').hidden = false;

// ---------- Helpers ----------
function playerLink(c) { const u = new URL('index.html', location.href); u.search = '?g=' + c; return u.href; }
function baseLink() { const u = new URL('./', location.href); return (u.host + u.pathname).replace(/\/$/, ''); }
function armed(btn, label, fn) {
  if (btn.dataset.armed) { delete btn.dataset.armed; fn(); return; }
  const old = btn.textContent;
  btn.dataset.armed = '1'; btn.textContent = label;
  setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = old; } }, 3500);
}
function qrSvg(text) {
  if (!window.qrcode) return '';
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code to join the game" shape-rendering="crispEdges"><path d="${d}" fill="#12322B"/></svg>`;
}
function fail(msg) { root.innerHTML = `<div class="wrap"><div class="card"><h2>Something went wrong</h2><p class="err">${esc(msg)}</p><button class="btn" onclick="location.reload()">Reload</button></div></div>`; }

// ---------- Start ----------
async function init() {
  try { host = await hostCurrent(); }
  catch (e) { return fail('Could not connect to Firebase. Check the settings in config.js. (' + e.message + ')'); }
  if (!host) return showSignIn();
  if (!DEMO && host.email.toLowerCase() !== HOST_EMAIL.toLowerCase()) return showWrongAccount();
  const g = new URLSearchParams(location.search).get('g');
  g ? openGame(g.toUpperCase()) : showDashboard();
}

function showSignIn(msg) {
  document.body.className = '';
  root.innerHTML = `<div class="wrap"><div class="card signin">
    <p class="eyebrow">Host</p><h2>${esc(BRAND.title)} live</h2>
    <p>Sign in with the Google account set as host in config.js.</p>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <button class="btn" id="gs">Sign in with Google</button></div></div>`;
  $('gs').onclick = async () => {
    try { host = await hostSignIn(); init(); }
    catch (e) { showSignIn('Sign-in didn’t work: ' + e.message); }
  };
}

function showWrongAccount() {
  root.innerHTML = `<div class="wrap"><div class="card signin">
    <h2>This account can’t host</h2>
    <p>You’re signed in as <b>${esc(host.email)}</b>. Only <b>${esc(HOST_EMAIL)}</b> can run games.</p>
    <button class="btn" id="so">Sign out</button></div></div>`;
  $('so').onclick = async () => { await hostSignOut(); showSignIn(); };
}

// ---------- Dashboard ----------
function loadDraft() {
  try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); if (Array.isArray(d) && d.length) return d; } catch { /* use defaults */ }
  return JSON.parse(JSON.stringify(DEFAULT_QUESTIONS));
}

function showDashboard(msg) {
  if (unwatch) { unwatch(); unwatch = null; }
  document.body.className = '';
  history.replaceState(null, '', location.pathname);
  const today = new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  root.innerHTML = `<div class="wrap">
    <header class="top">
      <div><p class="eyebrow">Host</p><h1>${esc(BRAND.title)} live</h1></div>
      <div class="who">${esc(host.email)}${DEMO ? '' : ' · <button class="link" id="so">Sign out</button>'}</div>
    </header>
    ${msg ? `<p class="notice">${esc(msg)}</p>` : ''}
    <section class="card">
      <p class="eyebrow">Step 1</p>
      <h2>New game</h2>
      <p class="sub">Create one game for each presentation. Each game gets its own code and its own leaderboard.</p>
      <label>Presentation name<input id="t" maxlength="80" value="${esc(BRAND.subtitle + ' · ' + today)}"></label>
      <div class="qhead"><h3>Questions <span id="qn"></span></h3><button class="btn ghost sm" id="resetq" type="button">Reset to default questions</button></div>
      <p class="sub" style="margin:4px 0 0">The first answer is the correct one. Players see the answers in a random order.</p>
      <div id="qs"></div>
      <div class="actions">
        <button class="btn ghost sm" id="addq" type="button">+ Add question</button>
      </div>
      <p class="err" id="cerr" role="alert"></p>
      <div class="actions"><button class="btn" id="create">Create game</button></div>
    </section>
    <section class="card">
      <p class="eyebrow">Step 2</p>
      <h2>Your games</h2>
      <div id="list"><p class="sub">Loading…</p></div>
    </section>
  </div>`;
  if (!DEMO) $('so').onclick = async () => { await hostSignOut(); showSignIn(); };
  draft = loadDraft();
  renderEditor();
  let t = 0;
  $('qs').addEventListener('input', () => { clearTimeout(t); t = setTimeout(saveDraft, 400); });
  $('addq').onclick = () => { saveDraft(); draft.push({ q: '', a: ['', '', '', ''], why: '' }); renderEditor(); persist(); const all = document.querySelectorAll('.qq'); all[all.length - 1].focus(); };
  $('resetq').onclick = e => armed(e.currentTarget, 'Click again to reset', () => { draft = JSON.parse(JSON.stringify(DEFAULT_QUESTIONS)); renderEditor(); persist(); $('resetq').textContent = 'Reset to default questions'; });
  $('create').onclick = e => create(e.currentTarget);
  renderList();
}

function qCard(q, i) {
  const a = q.a || [];
  return `<div class="qc">
    <div class="qcb"><b>Question ${i + 1}</b><button class="link rm" type="button" data-i="${i}">Remove</button></div>
    <textarea class="qq" rows="2" placeholder="Question" aria-label="Question ${i + 1}">${esc(q.q)}</textarea>
    <input class="qa ok" placeholder="Correct answer" aria-label="Question ${i + 1} correct answer" value="${esc(a[0] || '')}">
    <div class="row2">${[1, 2, 3].map(k => `<input class="qa" placeholder="Wrong answer ${k}" aria-label="Question ${i + 1} wrong answer ${k}" value="${esc(a[k] || '')}">`).join('')}</div>
    <input class="qw" placeholder="Explanation shown after answering (optional)" aria-label="Question ${i + 1} explanation" value="${esc(q.why || '')}">
  </div>`;
}
function renderEditor() {
  $('qs').innerHTML = draft.map(qCard).join('');
  $('qn').textContent = `(${draft.length})`;
  $('qs').querySelectorAll('.rm').forEach(b => b.onclick = () => { saveDraft(); draft.splice(+b.dataset.i, 1); renderEditor(); persist(); });
}
function readDraft() {
  return [...document.querySelectorAll('.qc')].map(c => ({
    q: c.querySelector('.qq').value,
    a: [...c.querySelectorAll('.qa')].map(x => x.value),
    why: c.querySelector('.qw').value,
  }));
}
function saveDraft() { draft = readDraft(); persist(); }
function persist() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage full or blocked */ } }

async function newCode() {
  for (let t = 0; t < 12; t++) {
    let c = '';
    for (let i = 0; i < 4; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    if (!(await getGame(c))) return c;
  }
  throw new Error('could not find a free code');
}

async function create(btn) {
  saveDraft();
  const err = $('cerr');
  const qs = draft.map(q => ({ q: (q.q || '').trim(), a: (q.a || []).map(s => (s || '').trim()).filter((s, i) => i === 0 || s), why: (q.why || '').trim() }));
  if (!qs.length) { err.textContent = 'Add at least one question.'; return; }
  const bad = qs.findIndex(q => !q.q || !q.a[0] || q.a.length < 2);
  if (bad >= 0) { err.textContent = `Question ${bad + 1} needs a question, a correct answer and at least one wrong answer.`; return; }
  const title = $('t').value.trim() || BRAND.subtitle;
  btn.disabled = true; btn.textContent = 'Creating…'; err.textContent = '';
  try {
    const c = await newCode();
    await createGame(c, { meta: { title, createdAt: Date.now(), host: host.email }, questions: qs, state: { status: 'lobby' } });
    openGame(c);
  } catch (e) {
    err.textContent = 'Could not create the game: ' + e.message;
    btn.disabled = false; btn.textContent = 'Create game';
  }
}

async function renderList() {
  const el = $('list');
  let all;
  try { all = await listGames(); }
  catch (e) { el.innerHTML = `<p class="err">Could not load your games: ${esc(e.message)}</p>`; return; }
  if (!$('list')) return;
  const items = Object.entries(all).filter(([, g]) => g && g.meta).sort((a, b) => (b[1].meta.createdAt || 0) - (a[1].meta.createdAt || 0));
  if (!items.length) { el.innerHTML = '<p class="sub">No games yet. Create one above for your next presentation.</p>'; return; }
  el.innerHTML = items.map(([c, g]) => {
    const ps = rankPlayers(g), st = (g.state && g.state.status) || 'lobby';
    const date = new Date(g.meta.createdAt || 0).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    const win = st === 'ended' && ps[0] ? ` · Winner: ${esc(ps[0].name)} (${(ps[0].score || 0).toLocaleString('en-AU')})` : '';
    return `<div class="gi"><div><b>${esc(g.meta.title)}</b>
      <span class="sub"><span class="gcode">${esc(c)}</span> · ${date} · ${ps.length} player${ps.length === 1 ? '' : 's'} · ${STATUS[st] || st}${win}</span></div>
      <div class="gib"><button class="btn sm" data-open="${esc(c)}">Open</button><button class="btn ghost sm" data-del="${esc(c)}">Delete</button></div></div>`;
  }).join('');
  el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openGame(b.dataset.open));
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => armed(b, 'Click again to delete', async () => { await deleteGame(b.dataset.del); renderList(); }));
}

// ---------- Presentation screen ----------
async function openGame(c) {
  let g;
  try { g = await getGame(c); } catch (e) { return showDashboard(`Could not open game ${c}.`); }
  if (!g || !g.meta) return showDashboard(`Game ${c} was not found.`);
  code = c; game = g;
  history.replaceState(null, '', '?g=' + c);
  renderStage();
  update();
  if (unwatch) unwatch();
  unwatch = await watchGame(c, ng => {
    if (!ng || !ng.meta) { showDashboard('That game was deleted.'); return; }
    game = ng; update();
  });
}

function renderStage() {
  rows = new Map(); chips = new Map();
  document.body.className = 'stage-mode';
  root.innerHTML = `
  <div class="stage">
    <aside class="join">
      <p class="eyebrow">Play along on your phone</p>
      <h1 class="gt" id="gt"></h1>
      <div class="qr" id="qr"></div>
      <p class="lbl">Scan the code, or go to</p>
      <p class="url" id="url"></p>
      <p class="lbl">and enter</p>
      <p class="code">${esc(code)}</p>
    </aside>
    <section class="board">
      <div class="bh"><h2 id="bt"></h2><p id="stats" class="stats"></p></div>
      <p id="empty" class="empty"></p>
      <div id="podium" class="podium" hidden></div>
      <div id="chips" class="chips"></div>
      <div id="lb" class="lb"></div>
      <p id="more" class="more"></p>
    </section>
  </div>
  <nav class="controls" aria-label="Host controls">
    <button class="btn" id="startb">Start game</button>
    <button class="btn" id="endb">End game and show results</button>
    <button class="btn" id="reopenb">Reopen game</button>
    <button class="btn ghost" id="clearb">Clear players</button>
    <button class="btn ghost" id="copyb">Copy player link</button>
    <button class="btn ghost" id="fsb">Full screen</button>
    <button class="btn ghost" id="backb">All games</button>
  </nav>`;
  $('gt').textContent = game.meta.title;
  $('url').textContent = baseLink();
  const svg = qrSvg(playerLink(code));
  if (svg) $('qr').innerHTML = svg; else $('qr').hidden = true;
  const act = (fn) => async e => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { alertBar('That didn’t work: ' + err.message); } b.disabled = false; };
  $('startb').onclick = act(() => setStatus(code, 'live'));
  $('endb').onclick = act(() => setStatus(code, 'ended'));
  $('reopenb').onclick = act(() => setStatus(code, 'live'));
  $('clearb').onclick = e => armed(e.currentTarget, 'Click again to clear everyone', () => clearPlayers(code).catch(err => alertBar(err.message)));
  $('copyb').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(playerLink(code)); b.textContent = 'Copied!'; } catch { b.textContent = playerLink(code); } setTimeout(() => { b.textContent = 'Copy player link'; }, 2500); };
  $('fsb').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); };
  $('backb').onclick = () => showDashboard();
  wake();
}

function alertBar(msg) { const s = $('stats'); if (s) { s.textContent = msg; s.style.color = 'var(--coral)'; setTimeout(() => { s.style.color = ''; update(); }, 4000); } }

function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (document.body.classList.contains('stage-mode')) document.body.classList.add('idle'); }, 3500);
}
['mousemove', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));

function update() {
  if (!$('lb')) return;
  const st = (game.state && game.state.status) || 'lobby';
  const list = rankPlayers(game), n = questionsOf(game).length;
  const done = list.filter(p => p.finishedAt || (p.progress || 0) >= n).length;
  const playing = list.filter(p => (p.progress || 0) > 0).length - done;
  $('startb').hidden = st !== 'lobby';
  $('endb').hidden = st !== 'live';
  $('reopenb').hidden = st !== 'ended';
  $('bt').textContent = st === 'lobby' ? 'Who’s here' : st === 'live' ? 'Live leaderboard' : 'Final results';
  $('stats').textContent = st === 'lobby'
    ? `${list.length} joined · ${n} questions`
    : `${list.length} player${list.length === 1 ? '' : 's'} · ${Math.max(0, playing)} playing · ${done} finished`;
  $('empty').hidden = list.length > 0;
  $('empty').textContent = st === 'lobby' ? 'Waiting for players to join…' : 'No players in this game.';
  if (st === 'lobby') {
    $('chips').hidden = false; $('lb').hidden = true; $('podium').hidden = true; $('more').textContent = '';
    renderChips(list);
  } else {
    $('chips').hidden = true; $('lb').hidden = false;
    if (st === 'ended' && list.length) {
      $('podium').hidden = false;
      renderPodium(list.slice(0, 3));
      renderLb(list.slice(3), 3, 5, n);
    } else {
      $('podium').hidden = true; $('podium').innerHTML = '';
      renderLb(list, 0, 10, n);
    }
  }
}

function kickButton(id) {
  const b = document.createElement('button');
  b.className = 'kick'; b.type = 'button'; b.textContent = '✕'; b.title = 'Remove this player';
  b.setAttribute('aria-label', 'Remove this player');
  b.onclick = () => armed(b, 'Remove?', () => removePlayer(code, id).catch(err => alertBar(err.message)));
  return b;
}

function renderChips(list) {
  const el = $('chips'), keep = new Set();
  [...list].sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)).forEach(p => {
    keep.add(p.id);
    let c = chips.get(p.id);
    if (!c) {
      c = document.createElement('span'); c.className = 'chip';
      const nm = document.createElement('span'); nm.className = 'cn';
      c.append(nm, kickButton(p.id));
      el.appendChild(c); chips.set(p.id, c);
    }
    c.querySelector('.cn').textContent = p.name || 'Player';
  });
  for (const [id, c] of chips) if (!keep.has(id)) { c.remove(); chips.delete(id); }
}

function renderLb(list, offset, max, n) {
  const el = $('lb'), top = list.slice(0, max), keep = new Set();
  el.style.height = (top.length * ROW) + 'px';
  top.forEach((p, i) => {
    keep.add(p.id);
    let r = rows.get(p.id);
    if (!r) {
      r = document.createElement('div'); r.className = 'lrow enter';
      r.innerHTML = '<span class="rk"></span><span class="nm"></span><span class="pg"><i></i></span><span class="sc"></span>';
      r.appendChild(kickButton(p.id));
      r.style.transform = `translateY(${i * ROW}px)`;
      el.appendChild(r); rows.set(p.id, r);
      requestAnimationFrame(() => requestAnimationFrame(() => r.classList.remove('enter')));
    }
    r.style.transform = `translateY(${i * ROW}px)`;
    r.querySelector('.rk').textContent = offset + i + 1;
    r.querySelector('.nm').textContent = p.name || 'Player';
    r.querySelector('.pg i').style.width = (n ? Math.min(100, ((p.progress || 0) / n) * 100) : 0) + '%';
    const score = p.score || 0;
    if (r.dataset.score && +r.dataset.score !== score) { r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump'); }
    r.dataset.score = score;
    r.querySelector('.sc').textContent = score.toLocaleString('en-AU');
    r.classList.toggle('done', !!(p.finishedAt || (p.progress || 0) >= n));
    r.classList.toggle('first', offset === 0 && i === 0 && score > 0);
  });
  for (const [id, r] of rows) if (!keep.has(id)) { r.remove(); rows.delete(id); }
  $('more').textContent = list.length > max ? `+ ${list.length - max} more player${list.length - max === 1 ? '' : 's'}` : '';
}

function renderPodium(top) {
  const el = $('podium');
  const order = [1, 0, 2].filter(i => top[i]);
  const sig = order.map(i => top[i].id + ':' + (top[i].score || 0)).join('|');
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  el.innerHTML = order.map(i => `<div class="pod p${i + 1}"><p class="pn"></p><p class="ps"></p><div class="pb">${i + 1}</div></div>`).join('');
  [...el.children].forEach((d, k) => {
    const p = top[order[k]];
    d.querySelector('.pn').textContent = p.name || 'Player';
    d.querySelector('.ps').textContent = (p.score || 0).toLocaleString('en-AU') + ' pts';
  });
}

init();
