// 저장 — 이 기기(localStorage)에 학생마다 따로. 화면 코드는 S(지금 저장값)와 save()만 쓴다.
import { CHAR, MAX_STAR, starCost, MISSIONS, ATTEND, DUP_SHARDS, GACHA, PITY, CHARS } from './data.js';

const KEY = (who) => 'mathrun_save_' + who;
const pad2 = (n) => String(n).padStart(2, '0');
export const today = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

const fresh = () => ({
  v: 1, coins: 300, gems: 5, chars: {}, cur: '', up: { hp: 0, magnet: 0, fever: 0, coin: 0, jelly: 0 },
  cos: { own: {}, on: {} }, stages: {}, day: { d: '', ok: 0, jelly: 0, fever: 0, pass: 0, claimed: {}, free: false },
  att: { last: '', streak: 0 }, grade: '', pity: 0, sound: true, stats: { runs: 0, best: 0 }, round: {},
});

export let S = fresh();
let who = 'guest';

export function load(id) {
  who = id || 'guest';
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY(who)) || 'null'); } catch (e) {}
  const f = fresh();
  S = raw && raw.v === 1 ? { ...f, ...raw, up: { ...f.up, ...raw.up }, cos: { own: {}, on: {}, ...raw.cos }, day: { ...f.day, ...raw.day }, att: { ...f.att, ...raw.att }, stats: { ...f.stats, ...raw.stats } } : f;
  // 🐺 관절 늑대 시험 선물(2026-12-17): 이미 시작한 친구도 한 번 받아서 바로 달려 볼 수 있게
  if (raw && !(S.gift && S.gift.wolf)) {
    S.gift = { ...(S.gift || {}), wolf: 1 };
    if (!S.chars.c17) S.chars.c17 = { lv: 1, sh: 0, st: 1 };
    S.cur = 'c17'; save();
  }
  rollDay();
  return S;
}
export function save() { try { localStorage.setItem(KEY(who), JSON.stringify(S)); } catch (e) {} }

// 날이 바뀌면 오늘 기록을 새로
export function rollDay() {
  const d = today();
  if (S.day.d !== d) { S.day = { d, ok: 0, jelly: 0, fever: 0, pass: 0, claimed: {}, free: false }; S.round = {}; }
}

// 출석: 오늘 처음이면 보상을 돌려준다(없으면 null)
export function attend() {
  const d = today();
  if (S.att.last === d) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  S.att.streak = S.att.last === today(y) ? (S.att.streak % 7) + 1 : 1;
  S.att.last = d;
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

// 뽑기 한 번 (돈은 부르는 쪽이 먼저 낸다)
export function rollGacha(kind) {
  const rate = { ...GACHA[kind].rate };
  if (S.pity >= PITY - 1) { delete rate[1]; delete rate[2]; }
  const tot = Object.values(rate).reduce((a, b) => a + b, 0);
  let r = Math.random() * tot, rar = 1;
  for (const [k, v] of Object.entries(rate)) { if ((r -= v) < 0) { rar = +k; break; } rar = +k; }
  S.pity = rar >= 3 ? 0 : S.pity + 1;
  const pool = CHARS.filter((c) => c.rar === rar);
  const ch = pool[Math.floor(Math.random() * pool.length)];
  return { ch, ...addChar(ch.id) };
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
