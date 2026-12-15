// Data layer. Uses Firebase Realtime Database when config.js has your settings,
// otherwise a demo store in this browser's localStorage (works across tabs).
import { firebaseConfig } from './config.js';

export const DEMO = !firebaseConfig.apiKey;

// ---------- Firebase ----------
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
let fbPromise = null;
function fb() {
  if (!fbPromise) {
    fbPromise = (async () => {
      const [appM, dbM, authM] = await Promise.all([
        import(FB + 'firebase-app.js'),
        import(FB + 'firebase-database.js'),
        import(FB + 'firebase-auth.js'),
      ]);
      const app = appM.initializeApp(firebaseConfig);
      return { db: dbM.getDatabase(app), auth: authM.getAuth(app), d: dbM, a: authM };
    })();
  }
  return fbPromise;
}
async function authReady() {
  const { auth, a } = await fb();
  await new Promise(resolve => {
    const off = a.onAuthStateChanged(auth, () => { off(); resolve(); });
  });
  return auth.currentUser;
}
async function ref(path) {
  const { db, d } = await fb();
  return d.ref(db, path);
}

// ---------- Demo store ----------
const KEY = 'kerala-trivia-demo';
const watchers = new Map();
function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function notify() {
  const all = readAll();
  watchers.forEach((set, code) => set.forEach(cb => cb(all[code] || null)));
}
function mutate(fn) {
  const all = readAll();
  fn(all);
  localStorage.setItem(KEY, JSON.stringify(all));
  notify();
}
if (DEMO) addEventListener('storage', e => { if (e.key === KEY) notify(); });

// ---------- Sign-in ----------
export async function playerSignIn() {
  if (DEMO) {
    let id = sessionStorage.getItem('kerala-trivia-demo-uid');
    if (!id) {
      id = 'p' + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem('kerala-trivia-demo-uid', id);
    }
    return id;
  }
  const { auth, a } = await fb();
  const user = await authReady();
  if (user) return user.uid;
  return (await a.signInAnonymously(auth)).user.uid;
}

export async function hostCurrent() {
  if (DEMO) return { email: 'Demo host', uid: 'demo-host' };
  const user = await authReady();
  return user && !user.isAnonymous ? { email: user.email || '', uid: user.uid } : null;
}

export async function hostSignIn() {
  const { auth, a } = await fb();
  const cred = await a.signInWithPopup(auth, new a.GoogleAuthProvider());
  return { email: cred.user.email || '', uid: cred.user.uid };
}

export async function hostSignOut() {
  if (DEMO) return;
  const { auth, a } = await fb();
  await a.signOut(auth);
}

// ---------- Games ----------
export async function getGame(code) {
  if (DEMO) return readAll()[code] || null;
  const { d } = await fb();
  return (await d.get(await ref('games/' + code))).val();
}

// Calls cb(game) now and on every change. Resolves to an unsubscribe function.
export async function watchGame(code, cb) {
  if (DEMO) {
    if (!watchers.has(code)) watchers.set(code, new Set());
    const set = watchers.get(code);
    set.add(cb);
    setTimeout(() => cb(readAll()[code] || null), 0);
    return () => set.delete(cb);
  }
  const { d } = await fb();
  return d.onValue(await ref('games/' + code), snap => cb(snap.val()));
}

export async function listGames() {
  if (DEMO) return readAll();
  const { d } = await fb();
  return (await d.get(await ref('games'))).val() || {};
}

export async function createGame(code, game) {
  if (DEMO) return mutate(all => { all[code] = game; });
  const { d } = await fb();
  await d.set(await ref('games/' + code), game);
}

export async function setStatus(code, status) {
  const patch = { status };
  if (status === 'live') patch.startedAt = Date.now();
  if (DEMO) {
    return mutate(all => {
      if (all[code]) all[code].state = { ...(all[code].state || {}), ...patch };
    });
  }
  const { d } = await fb();
  await d.update(await ref(`games/${code}/state`), patch);
}

export async function savePlayer(code, uid, patch) {
  if (DEMO) {
    const g = readAll()[code];
    if (!g || !g.meta || (g.state && g.state.status === 'ended')) throw new Error('PERMISSION_DENIED');
    return mutate(all => {
      const ps = all[code].players || (all[code].players = {});
      ps[uid] = { ...(ps[uid] || {}), ...patch };
    });
  }
  const { d } = await fb();
  await d.update(await ref(`games/${code}/players/${uid}`), patch);
}

export async function removePlayer(code, uid) {
  if (DEMO) return mutate(all => { if (all[code] && all[code].players) delete all[code].players[uid]; });
  const { d } = await fb();
  await d.remove(await ref(`games/${code}/players/${uid}`));
}

export async function clearPlayers(code) {
  if (DEMO) {
    return mutate(all => {
      if (all[code]) { delete all[code].players; all[code].state = { status: 'lobby' }; }
    });
  }
  const { d } = await fb();
  await d.update(await ref('games/' + code), { players: null, state: { status: 'lobby' } });
}

export async function deleteGame(code) {
  if (DEMO) return mutate(all => { delete all[code]; });
  const { d } = await fb();
  await d.remove(await ref('games/' + code));
}

// ---------- Shared helpers ----------
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function questionsOf(game) {
  return Object.values((game && game.questions) || {}).map(q => ({ ...q, a: Object.values(q.a || {}) }));
}

export function rankPlayers(game) {
  return Object.entries((game && game.players) || {})
    .map(([id, p]) => ({ id, ...p }))
    .sort((x, y) => (y.score || 0) - (x.score || 0) || (x.totalMs || 0) - (y.totalMs || 0) || (x.joinedAt || 0) - (y.joinedAt || 0));
}
