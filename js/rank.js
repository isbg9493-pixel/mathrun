// 반 랭킹(이번 주 최고 점수) — config.js 의 RANK_FB 가 있을 때만 켜진다. 없으면 조용히 꺼져 있다.
import { RANK_FB } from './config.js';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let R = null;

function cfg(code) {
  const p = String(code || '').split('.'); if (p.length !== 3) return null;
  const [apiKey, projectId, region] = p;
  const databaseURL = region === 'us-central1' ? 'https://' + projectId + '-default-rtdb.firebaseio.com' : 'https://' + projectId + '-default-rtdb.' + region + '.firebasedatabase.app';
  return { apiKey, authDomain: projectId + '.firebaseapp.com', projectId, databaseURL };
}
// 이번 주 월요일 날짜가 주 이름
export function weekKey(d = new Date()) {
  const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0');
}
export const rankOn = () => !!cfg(RANK_FB);
async function boot() {
  if (R) return R;
  const c = cfg(RANK_FB); if (!c) throw new Error('OFF');
  const [F, A, D] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
  const app = F.initializeApp(c, 'mathrun-rank'), auth = A.getAuth(app);
  const cred = await A.signInAnonymously(auth);
  R = { D, db: D.getDatabase(app), uid: cred.user.uid };
  return R;
}
export async function postScore(name, score, ch) {
  try {
    const r = await boot(), ref = r.D.ref(r.db, 'rank/' + weekKey() + '/' + r.uid);
    const cur = (await r.D.get(ref)).val();
    if (!cur || score > cur.s || cur.n !== name) await r.D.set(ref, { n: String(name).slice(0, 12), s: Math.max(score, (cur && cur.s) || 0), c: ch });
  } catch (e) {}
}
export async function topScores() {
  const r = await boot(), v = (await r.D.get(r.D.ref(r.db, 'rank/' + weekKey()))).val() || {};
  return Object.entries(v).map(([uid, x]) => ({ me: uid === r.uid, n: x.n, s: x.s, c: x.c })).sort((a, b) => b.s - a.s).slice(0, 30);
}
