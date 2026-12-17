// 저장 — 이 기기(localStorage)에 학생마다 따로. 화면 코드는 S(지금 저장값)와 save()만 쓴다.
import { CHAR, MAX_STAR, starCost, MISSIONS, ATTEND, DUP_SHARDS, GACHA_RATE, PITY, CHARS, UNLOCKS, VILLAGES, OLD_REFUND, PETS, PET_EGG, PET_MAX } from './data.js';

const KEY = (who) => 'mathrun_save_' + who;
const pad2 = (n) => String(n).padStart(2, '0');
export const today = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

const fresh = () => ({
  v: 2, coins: 300, gems: 5, chars: {}, cur: '', tix: {}, unl: {}, pets: {}, pet: '', up: { hp: 0, magnet: 0, fever: 0, coin: 0, jelly: 0 },
  stages: {}, day: { d: '', ok: 0, jelly: 0, fever: 0, pass: 0, claimed: {}, tix: {} },
  att: { last: '', streak: 0 }, grade: '', pity: 0, sound: true, stats: { runs: 0, best: 0, streak: 0 }, round: {},
});

export let S = fresh();
let who = 'guest';

export function load(id) {
  who = id || 'guest';
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY(who)) || 'null'); } catch (e) {}
  const f = fresh();
  S = raw && raw.v >= 1 ? { ...f, ...raw, tix: { ...raw.tix }, unl: { ...raw.unl }, pets: { ...raw.pets }, up: { ...f.up, ...raw.up }, day: { ...f.day, ...raw.day }, att: { ...f.att, ...raw.att }, stats: { ...f.stats, ...raw.stats } } : f;
  S.migrated = 0;
  // 옷장을 없앴다(2026-12-17): 예전에 산 옷은 한 벌에 보석 5개로 돌려준다
  const worn = Object.keys((S.cos && S.cos.own) || {}).length;
  if (worn) { S.gems += worn * 5; S.migrated += worn * 5; save(); }
  delete S.cos;
  // 🐾 펫: 처음엔 아기 고양이를 선물로
  if (!Object.keys(S.pets).length) { S.pets.p01 = { lv: 1 }; S.pet = 'p01'; }
  // 예전 판(컷 그림 친구 c01~c46) → 관절 친구로 바뀜: 예전 친구는 보석으로 돌려주고 첫 친구를 다시 고른다
  if (raw && raw.v === 1) {
    let gems = 0;
    for (const [id, o] of Object.entries(S.chars)) if (!CHAR[id]) { gems += OLD_REFUND(o.st || 1, o.lv || 1); delete S.chars[id]; }
    S.gems += gems; S.migrated += gems; S.v = 2; S.pity = 0;
    if (!CHAR[S.cur]) S.cur = Object.keys(S.chars)[0] || '';
    save();
  }
  rollDay();
  return S;
}
export function save() { try { localStorage.setItem(KEY(who), JSON.stringify(S)); } catch (e) {} }

// 날이 바뀌면 오늘 기록을 새로
export function rollDay() {
  const d = today();
  if (S.day.d !== d) { S.day = { d, ok: 0, jelly: 0, fever: 0, pass: 0, claimed: {}, tix: {} }; S.round = {}; }
  if (!S.day.tix) S.day.tix = {};
}

// 출석: 오늘 처음이면 보상을 돌려준다(없으면 null)
export function attend() {
  const d = today();
  if (S.att.last === d) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  S.att.streak = S.att.last === today(y) ? (S.att.streak % 7) + 1 : 1;
  S.att.last = d; S.stats.streak = Math.max(S.stats.streak || 0, S.att.streak);
  const r = ATTEND[S.att.streak - 1];
  give(r); save();
  return { day: S.att.streak, reward: r };
}

export function give(r) { if (!r) return; S.coins += r.coins || 0; S.gems += r.gems || 0; }
export function pay(cur, n) { if (S[cur] < n) return false; S[cur] -= n; return true; }

export function addChar(id) {            // → {isNew, shards}
  if (!S.chars[id]) { S.chars[id] = { lv: 1, sh: 0, st: CHAR[id].rar }; if (!S.cur) S.cur = id; return { isNew: true, shards: 0 }; }
  const n = DUP_SHARDS[CHAR[id].rar]; S.chars[id].sh += n; return { isNew: false, shards: n };
}

// 🔒 특별한 친구가 뽑기에 나오는지(한 번 열리면 계속 열려 있음)
export const villageHave = (v) => CHARS.filter((c) => c.fam === v && S.chars[c.id]).length;
export function unlocked(c) {
  if (!c.lock || S.unl[c.id] || S.chars[c.id]) return true;
  const u = UNLOCKS[c.lock];
  if (u.now(S, villageHave) >= u.need) { S.unl[c.id] = 1; return true; }
  return false;
}
// 마을 뽑기 한 번 (티켓은 부르는 쪽이 먼저 낸다). 그 마을에서 지금 나올 수 있는 친구 중 별 확률대로
export function rollGacha(vil) {
  const pool = CHARS.filter((c) => c.fam === vil && unlocked(c));
  const rate = {};
  for (const [r, v] of Object.entries(GACHA_RATE)) if (pool.some((c) => c.rar === +r)) rate[r] = v;
  if (S.pity >= PITY - 1 && (rate[3] || rate[4])) { delete rate[1]; delete rate[2]; }
  const tot = Object.values(rate).reduce((a, b) => a + b, 0);
  let r = Math.random() * tot, rar = 1;
  for (const [k, v] of Object.entries(rate)) { rar = +k; if ((r -= v) < 0) break; }
  S.pity = rar >= 3 ? 0 : S.pity + 1;
  const ps = pool.filter((c) => c.rar === rar);
  const ch = ps[Math.floor(Math.random() * ps.length)];
  return { ch, ...addChar(ch.id) };
}
// 원정 티켓 받기: 통과마다 1장(처음 통과는 더), 한 단원에서 하루 TIX_DAY_UNIT 번까지 → 받은 장수
export function earnTix(vil, unitId, n, dayMax) {
  const used = S.day.tix[unitId] || 0; if (used >= dayMax) return 0;
  S.day.tix[unitId] = used + 1; S.tix[vil] = (S.tix[vil] || 0) + n; return n;
}
export const tixAll = () => VILLAGES.reduce((a, v) => a + (S.tix[v] || 0), 0);

// 🥚 펫 알 깨기(보석은 부르는 쪽이 먼저 낸다) → { pet, isNew, lv, gems(다 키운 펫이면 돌려준 보석) }
export function rollPet() {
  const tot = Object.values(PET_EGG.rate).reduce((a, b) => a + b, 0);
  let r = Math.random() * tot, rar = 1;
  for (const [k, v] of Object.entries(PET_EGG.rate)) { rar = +k; if ((r -= v) < 0) break; }
  const ps = PETS.filter((p) => p.rar === rar), pet = ps[Math.floor(Math.random() * ps.length)];
  const o = S.pets[pet.id];
  if (!o) { S.pets[pet.id] = { lv: 1 }; if (!S.pet) S.pet = pet.id; return { pet, isNew: true, lv: 1 }; }
  if (o.lv < PET_MAX) { o.lv++; return { pet, isNew: false, lv: o.lv }; }
  S.gems += PET_EGG.dupMax; return { pet, isNew: false, lv: o.lv, gems: PET_EGG.dupMax };
}

// 성급: 저장값이 없으면(예전 저장) 처음 별
export const starOf = (id) => (S.chars[id] && S.chars[id].st) || (CHAR[id] ? CHAR[id].rar : 1);
// 승급: 같은 친구 조각 + 코인 → 별 하나 더. → true | '이유'
export function starUp(id) {
  const o = S.chars[id], s = starOf(id); if (!o) return 'none';
  if (s >= MAX_STAR) return 'max';
  const c = starCost(s);
  if (o.sh < c.shards) return 'shards';
  if (S.coins < c.coins) return 'coins';
  o.sh -= c.shards; S.coins -= c.coins; o.st = s + 1; save();
  return true;
}
export const missionState = () => MISSIONS.map((m) => ({ ...m, now: Math.min(S.day[m.key] || 0, m.need), done: (S.day[m.key] || 0) >= m.need, claimed: !!S.day.claimed[m.id] }));
export const missionDot = () => missionState().some((m) => m.done && !m.claimed);
