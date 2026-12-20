// 학급 허브(체크보드 classcheck) 연결 — 학급 로그인 · MKL 적립. 연결이 안 되면 손님으로 논다.
import { HUB_DEFAULT, BANK_APP } from './config.js';
import { engineBase } from './engine.js';

export const HUB = { hub: null, sid: null, name: '', grade: 0, roster: [] };

export async function connect() {
  try {
    const B = await import(engineBase() + 'bank-client.js');
    HUB.lib = B;
    HUB.hub = await B.connectHub(HUB_DEFAULT);
    HUB.roster = await HUB.hub.roster();
    HUB.grade = await HUB.hub.classGrade().catch(() => 0);
    const sid = await HUB.hub.resume();
    if (sid) await enter(sid);
  } catch (e) { console.warn('[hub] 연결 안 됨 → 손님', e); HUB.hub = null; }
  return HUB;
}
async function enter(sid) {
  HUB.sid = sid;
  HUB.name = (HUB.roster.find((r) => r.sid === sid) || {}).name || '';
  await HUB.hub.start(sid);
}
// → true | 'easy' | 'wrong'
export async function login(sid, pin) {
  const h = HUB.hub;
  if (await h.hasPin(sid)) {
    await h.login(sid, pin);
    if (!(await h.probe(sid))) return 'wrong';
  } else {
    if (HUB.lib.isEasyPin(pin)) return 'easy';
    if ((await h.createPin(sid, pin)) !== true) { await h.login(sid, pin); if (!(await h.probe(sid))) return 'wrong'; }
  }
  await enter(sid);
  return true;
}
export const hasPin = (sid) => HUB.hub.hasPin(sid);
export async function logout() { if (HUB.hub) await HUB.hub.logout(); HUB.sid = null; HUB.name = ''; }
export const balance = () => (HUB.hub && HUB.sid ? HUB.hub.balance() : null);
// 단원 통과 보상 — 같은 단원은 하루 한 번. → {got, reason}
export async function earnPass(unitId, title) {
  if (!HUB.hub || !HUB.sid) return { got: 0, reason: 'nologin' };
  try { return await HUB.hub.earn(BANK_APP, 1, ('🏃 ' + title + ' 드릴 통과').slice(0, 40), BANK_APP + ':' + unitId, { perDay: true }); }
  catch (e) { return { got: 0, reason: 'denied' }; }
}

// 📒 단원 기록 → 체크보드 applog/mathrun/{sid}/{단원}(엔진 bank-client v1.9 postLog) — 몽몽섬 교사 현황판 '원정 학습 현황'이 읽는다.
// 손님·옛 엔진·옛 규칙이면 조용히 넘어감(게임은 그대로)
export async function postRunLog(unitId, v) {
  if (!HUB.hub || !HUB.sid || !HUB.hub.postLog) return false;
  try { return await HUB.hub.postLog(BANK_APP, unitId, v); } catch (e) { return false; }
}
