import { DEMO, playerSignIn, getGame, watchGame, savePlayer, esc, questionsOf, rankPlayers } from './store.js';
import { BRAND, SECONDS_PER_QUESTION } from './config.js';

const app = document.getElementById('app');
const LIMIT = SECONDS_PER_QUESTION * 1000;
document.getElementById('title').textContent = BRAND.title;
document.getElementById('sub').textContent = 'Play along with ' + BRAND.subtitle;
document.getElementById('foot').textContent = BRAND.footer;
if (DEMO) document.getElementById('demo').hidden = false;

const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
let code = cleanCode(new URLSearchParams(location.search).get('g'));
let uid = null, game = null, me = null, view = '', unwatch = null;
let qi = 0, t0 = 0, timer = 0, answered = false;

const status = () => (game && game.state && game.state.status) || 'lobby';
const qs = () => questionsOf(game);
const finished = () => me && (me.finishedAt || (me.progress || 0) >= qs().length);
const shuffle = n => { const a = [...Array(n).keys()]; for (let k = n - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
const cta = () => `<a class="cta" href="${esc(BRAND.ctaUrl)}" target="_blank" rel="noopener"><b>${esc(BRAND.ctaTitle)}</b>${esc(BRAND.ctaText)}</a>`;

function setView(v, html) { view = v; app.innerHTML = html; }
function stopTimer() { clearInterval(timer); timer = 0; }
function showError(msg) {
  stopTimer();
  setView('error', `<div class="center"><h2 class="big">Hmm</h2><p>${esc(msg)}</p><button class="next" id="rl">Reload</button></div>`);
  document.getElementById('rl').onclick = () => location.reload();
}

async function start() {
  try { uid = await playerSignIn(); }
  catch (e) { return showError('We couldn’t connect to the game. Check your internet connection and reload.'); }
  if (!code) return showCode();
  openGame();
}

function showCode(msg) {
  setView('code', `<form id="f">
    <h2 class="big center">Join the game</h2>
    <p class="center small">Type the code shown on the host’s screen.</p>
    ${msg ? `<p class="err center">${esc(msg)}</p>` : ''}
    <input id="c" class="codein" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Game code" placeholder="CODE" value="${esc(code)}">
    <button class="next">Continue</button>
  </form>`);
  const input = document.getElementById('c');
  input.focus();
  document.getElementById('f').onsubmit = e => {
    e.preventDefault();
    const c = cleanCode(input.value);
    if (c.length < 4) { input.focus(); return; }
    code = c;
    history.replaceState(null, '', '?g=' + code);
    openGame();
  };
}

async function openGame() {
  setView('loading', '<p class="center">Finding the game…</p>');
  let g;
  try { g = await getGame(code); }
  catch (e) { return showError('We couldn’t reach the game. Check your connection and reload.'); }
  if (!g || !g.meta) return showCode(`No game found with code ${code}. Check the code and try again.`);
  game = g;
  document.getElementById('sub').textContent = g.meta.title || ('Play along with ' + BRAND.subtitle);
  if (unwatch) unwatch();
  try { unwatch = await watchGame(code, onGame); } catch (e) { /* the game still works from the first read */ }
  me = (game.players && game.players[uid]) || null;
  if (!me) return status() === 'ended' ? showEnded() : showName();
  route();
}

function route() {
  stopTimer();
  if (!me) return showName();
  if (finished()) return showDone();
  if (status() === 'ended') return showEnded();
  if (status() === 'lobby') return showLobby();
  showQuestion(me.progress || 0);
}

function onGame(g) {
  if (!g || !g.meta) { game = null; return showError('The host has closed this game.'); }
  game = g;
  const mine = g.players && g.players[uid];
  if (me && !mine && view !== 'name') {
    me = null;
    stopTimer();
    if (status() === 'lobby') return showName('The host reset the game. Join again to play.');
    return showError('You’ve been removed from this game.');
  }
  if (mine && me) me = { ...mine, ...me, progress: Math.max(me.progress || 0, mine.progress || 0) };
  if (view === 'lobby') { status() === 'lobby' ? updateCount() : route(); }
  else if (view === 'done' || view === 'ended') updateRank();
  else if ((view === 'question' || view === 'reveal') && status() === 'ended') { stopTimer(); showEnded(); }
  else if (view === 'name') updateCount();
}

function showName(msg) {
  const saved = localStorage.getItem('kerala-trivia-name') || '';
  setView('name', `<form id="f">
    <h2 class="big center">What’s your name?</h2>
    <p class="center small">It will appear on the leaderboard.</p>
    ${msg ? `<p class="center err">${esc(msg)}</p>` : ''}
    <input id="n" maxlength="20" autocomplete="nickname" aria-label="Your name" placeholder="e.g. Sam from Perth" value="${esc(saved)}">
    <button class="next" id="go">Join game</button>
    <p class="center"><span class="count" id="cnt"></span></p>
    <p class="center small">Your name and score are shown to everyone watching the webinar.</p>
  </form>`);
  updateCount();
  const input = document.getElementById('n');
  input.focus();
  document.getElementById('f').onsubmit = async e => {
    e.preventDefault();
    const name = input.value.replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!name) { input.focus(); return; }
    if (status() === 'ended') return showEnded();
    const btn = document.getElementById('go');
    btn.disabled = true; btn.textContent = 'Joining…';
    const entry = { name, score: 0, correct: 0, progress: 0, totalMs: 0, joinedAt: Date.now() };
    try { await savePlayer(code, uid, entry); }
    catch (err) { btn.disabled = false; btn.textContent = 'Join game'; return showName('We couldn’t join you to the game. Please try again.'); }
    localStorage.setItem('kerala-trivia-name', name);
    me = entry;
    route();
  };
}

function updateCount() {
  const el = document.getElementById('cnt');
  if (!el) return;
  const n = rankPlayers(game).length;
  el.textContent = n === 1 ? '1 player has joined' : `${n} players have joined`;
  el.hidden = n === 0;
}

function showLobby() {
  setView('lobby', `<div class="center">
    <p class="eyebrow">You’re in</p>
    <h2 class="big" id="me"></h2>
    <p>Waiting for the host to start<span class="dots"><span>.</span><span>.</span><span>.</span></span></p>
    <span class="count" id="cnt"></span>
    <p class="small">Keep this page open. The first question will appear here automatically.</p>
  </div>`);
  document.getElementById('me').textContent = me.name;
  updateCount();
}

function showQuestion(i) {
  const list = qs();
  if (i >= list.length) return showDone();
  qi = i; answered = false;
  const it = list[i];
  const order = shuffle(it.a.length);
  setView('question', `
    <div class="bar"><i style="width:${(i / list.length) * 100}%"></i></div>
    <div class="meta"><span>Question ${i + 1} of ${list.length}</span><span><b id="pts">${(me.score || 0).toLocaleString('en-AU')}</b> points</span></div>
    <div class="timer" id="tm" aria-hidden="true"><i id="tb"></i></div>
    <p class="q">${esc(it.q)}</p>
    <div class="opts">${order.map(k => `<button class="opt" data-k="${k}">${esc(it.a[k])}</button>`).join('')}</div>
    <div id="after"></div>`);
  app.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => pick(+b.dataset.k)));
  t0 = performance.now();
  const tb = document.getElementById('tb'), tm = document.getElementById('tm');
  stopTimer();
  timer = setInterval(() => {
    const left = Math.max(0, 1 - (performance.now() - t0) / LIMIT);
    tb.style.width = (left * 100) + '%';
    tm.classList.toggle('low', left < 0.25);
    if (left <= 0) pick(-1);
  }, 100);
}

function pick(k) {
  if (answered) return;
  answered = true; stopTimer();
  const ms = Math.min(performance.now() - t0, LIMIT);
  const list = qs(), it = list[qi], ok = k === 0;
  const pts = ok ? Math.round(500 + 500 * (1 - ms / LIMIT)) : 0;
  const last = qi === list.length - 1;
  me = { ...me, score: (me.score || 0) + pts, correct: (me.correct || 0) + (ok ? 1 : 0), progress: qi + 1, totalMs: (me.totalMs || 0) + Math.round(ms) };
  const patch = { score: me.score, correct: me.correct, progress: me.progress, totalMs: me.totalMs };
  if (last) { me.finishedAt = Date.now(); patch.finishedAt = me.finishedAt; }
  view = 'reveal';
  app.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    const v = +b.dataset.k;
    if (v === 0) b.classList.add('right'); else if (v === k) b.classList.add('wrong');
  });
  document.getElementById('pts').textContent = me.score.toLocaleString('en-AU');
  const head = ok ? `Correct! +${pts} points` : `${k < 0 ? 'Time’s up!' : 'Not quite.'} It’s ${esc(it.a[0])}.`;
  document.getElementById('after').innerHTML = `<div class="why"><b>${head}</b>${esc(it.why || '')}</div>
    <p class="warn" id="sv" hidden>Your score didn’t save. Check your connection; we’ll keep trying.</p>
    <button class="next" id="nx">${last ? 'See my score' : 'Next question'}</button>`;
  save(patch);
  const nx = document.getElementById('nx');
  nx.focus({ preventScroll: true });
  nx.onclick = () => {
    if (last) return showDone();
    if (status() === 'ended') return showEnded();
    showQuestion(qi + 1);
  };
}

async function save(patch, tries = 0) {
  try {
    await savePlayer(code, uid, patch);
    const w = document.getElementById('sv'); if (w) w.hidden = true;
  } catch (e) {
    const w = document.getElementById('sv'); if (w) w.hidden = false;
    if (tries < 4 && status() !== 'ended') setTimeout(() => save(patch, tries + 1), 2000 * (tries + 1));
  }
}

function scoreBlock() {
  const n = qs().length;
  return `<div class="score">${(me ? me.score || 0 : 0).toLocaleString('en-AU')}</div>
    <p class="small">points · ${me ? me.correct || 0 : 0} of ${n} correct</p>
    <p class="rank" id="rank"></p>`;
}

function showDone() {
  stopTimer();
  setView('done', `<div class="center"><div class="bar"><i style="width:100%"></i></div>
    <p class="eyebrow">All done, <span id="nm"></span>!</p>${scoreBlock()}
    <p>Watch the host’s screen for the live leaderboard.</p>${cta()}</div>`);
  document.getElementById('nm').textContent = me.name;
  updateRank();
}

function showEnded() {
  stopTimer();
  setView('ended', `<div class="center"><p class="eyebrow">Game over</p>
    <h2 class="big">Thanks for playing!</h2>
    ${me ? scoreBlock() : '<p>This game has finished. Watch the host’s screen for the results.</p>'}
    ${cta()}</div>`);
  updateRank();
}

function updateRank() {
  const el = document.getElementById('rank');
  if (!el || !me) return;
  const list = rankPlayers(game);
  const pos = list.findIndex(p => p.id === uid) + 1;
  if (!pos) { el.textContent = ''; return; }
  el.textContent = status() === 'ended' ? `You finished #${pos} of ${list.length}` : `You’re #${pos} of ${list.length} so far`;
}

start();
