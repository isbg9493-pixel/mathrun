// 관절(뼈대) 캐릭터 — 부위 그림을 관절에 꽂고 각도만 돌려 움직인다(종이 인형 할핀 방식).
// 그림 한 벌만 쓰니 컷마다 얼굴·옷이 바뀌는 떨림이 없고, 다리가 실제로 번갈아 움직인다.
// 부위 좌표·관절 자리는 tools/rig_cut.py 가 시트에서 찾아 js/rigs.js(RIGDATA)에 적는다 — 모든 친구가 같은 뼈대.
//
// 뼈 하나 = { part, pivot(그 그림의 관절), parent, at(부모 그림에서 붙는 점), tip?(팔다리 끝 — 방향을 잼), z(그리는 차례) }
// 자세(pose) = { 뼈 이름: 각도(도) } — 팔다리는 화면 기준 '절대 방향'(아래 90·앞 0·위 -90),
//   손은 아래팔에 붙은 그대로(시트 모양)에서 더 돌릴 만큼, 몸통·머리·골반·꼬리·목도리는 그림에서 돌릴 만큼. _lift = 띄우기(그림 단위, 위가 −)
import { RIGDATA, RIG_PAGES, RIG_SIZES } from './rigs.js';

const D = Math.PI / 180;
// 그림도 이 모듈과 같은 ?v 로 부른다(새 rigs.js 좌표 + 예전 그림 캐시가 섞이면 엉뚱한 조각이 그려짐)
const VQ = new URL(import.meta.url).search;
const imgs = RIG_PAGES.map((src) => { const i = new Image(); i.src = src + VQ; return i; });
export const rigReady = Promise.all(imgs.map((i) => new Promise((r) => { if (i.complete) r(); else { i.onload = r; i.onerror = r; } })));
export const hasRig = (id) => !!RIGDATA[id];
export { RIG_PAGES, RIG_SIZES, RIGDATA };

// 뼈대(모든 친구 공통): [이름, 부모, 부모 그림의 붙는 점 이름, 그리는 차례]. 부모가 먼저 나온다
const BONES = [
  ['pelvis', null, null, 6], ['torso', 'pelvis', 'torso', 7], ['head', 'torso', 'neck', 10.5], ['scarf', 'torso', 'neck', 8],
  ['tail', 'pelvis', 'tail', 3],
  ['bthigh', 'pelvis', 'hipB', 1], ['bcalf', 'bthigh', 'tip', 2], ['fthigh', 'pelvis', 'hipF', 4], ['fcalf', 'fthigh', 'tip', 5],
  ['bua', 'torso', 'shB', 0], ['bla', 'bua', 'tip', 0.1], ['bhand', 'bla', 'tip', 0.2],
  ['fua', 'torso', 'shF', 10], ['fla', 'fua', 'tip', 11], ['fhand', 'fla', 'tip', 12],
];
// 부위 크기 [가로, 세로](그림 자체 기준): 시트 부위는 완성 그림보다 다리가 길고 몸통이 홀쭉해서 키다리·막대 인형처럼 보였다
// → 다리는 조금 줄이고, 몸통·골반은 옆으로 넓혀 완성 그림의 통통한 2.5등신에 맞춤(2026-12-20, 완성 그림과 나란히 견줘 정함)
const SCALE = { fthigh: [0.86, 0.86], fcalf: [0.86, 0.86], bthigh: [0.86, 0.86], bcalf: [0.86, 0.86],
  torso: [1.24, 1], pelvis: [1.2, 1], fua: [1.08, 1.08], bua: [1.08, 1.08], fla: [1.06, 1.06], bla: [1.06, 1.06] };
const LIMB = new Set(['fua', 'fla', 'bua', 'bla', 'fthigh', 'fcalf', 'bthigh', 'bcalf']);
const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / D;

const cache = {};
function def(id) {
  if (cache[id]) return cache[id];
  const R = RIGDATA[id]; if (!R) return null;
  const bones = [], by = {};
  for (let [n, par, atk, z] of BONES) {
    if (n === 'tail' && R.back) { par = 'torso'; atk = 'back'; z = 6.5; }   // 고슴도치 등 가시: 몸통 등에, 몸통 바로 뒤
    const pt = R.pt[n], p = R.p[n]; if (!p || !pt || !pt.pivot) continue;
    if (par && !by[par]) continue;
    const at = par ? R.pt[par][atk] : null;
    const b = { n, par, at, pivot: pt.pivot, tip: pt.tip, rest: pt.tip ? ang(pt.pivot, pt.tip) : 0, p, z };
    bones.push(b); by[n] = b;
  }
  return (cache[id] = { id, bones, by });
}

// 자세 → 뼈마다 { 위치, 돌린 각(라디안) }
function solve(d, pose) {
  const out = {};
  for (const b of d.bones) {
    let rot;
    if (LIMB.has(b.n)) rot = ((pose[b.n] != null ? pose[b.n] : b.rest) - b.rest) * D;
    // 손: 아래팔을 조금만 따라가고(35%) 거의 시트 그림 방향을 지킨다. 아래팔을 그대로 따라가면
    // 팔을 앞으로 올릴 때 무기 끝이 뒤로 돌아 입에 칼을 문 것처럼 보였다(2026-12-20). 무기는 늘 앞·위를 향함
    else if (b.n === 'fhand' || b.n === 'bhand') rot = out[b.par].rot * 0.35 + (pose[b.n] || 0) * D;
    else rot = (pose[b.n] || 0) * D * (b.par === 'torso' && b.n === 'tail' ? 0.25 : 1);
    let x = 0, y = 0;
    const sc = SCALE[b.n] || [1, 1];
    if (b.par) {
      const p = out[b.par], pb = d.by[b.par], dx = (b.at[0] - pb.pivot[0]) * p.sc[0], dy = (b.at[1] - pb.pivot[1]) * p.sc[1];
      x = p.x + dx * Math.cos(p.rot) - dy * Math.sin(p.rot); y = p.y + dx * Math.sin(p.rot) + dy * Math.cos(p.rot);
    }
    out[b.n] = { x, y, rot, b, sc };
  }
  return out;
}

// 부위 그림의 실제 가장자리(투명 뺀) 점들 — 발밑(가장 낮은 점)을 찾을 때 씀
const edgeCache = {};
function edgePts(b) {
  const key = b.p.join(','); if (edgeCache[key]) return edgeCache[key];
  const [px, py, pw, ph, pg] = b.p, pts = [];
  try {
    const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const cx = cv.getContext('2d'); cx.drawImage(imgs[pg], px, py, pw, ph, 0, 0, pw, ph);
    const dd = cx.getImageData(0, 0, pw, ph).data, A = (x, y) => dd[(y * pw + x) * 4 + 3] > 60;
    for (let x = 0; x < pw; x += 4) { let t = -1, bt = -1; for (let y = 0; y < ph; y++) if (A(x, y)) { if (t < 0) t = y; bt = y; } if (t >= 0) pts.push([x, t], [x, bt]); }
  } catch (e) { /* 그림을 못 읽는 환경 */ }
  if (!pts.length) pts.push([0, 0], [pw, 0], [0, ph], [pw, ph]);
  return (edgeCache[key] = pts);
}
function extent(bones) {
  let lo = -1e9, hi = 1e9;
  for (const k of Object.values(bones)) {
    const c = Math.cos(k.rot), s = Math.sin(k.rot);
    for (const [u, v] of edgePts(k.b)) {
      const dx = (u - k.b.pivot[0]) * k.sc[0], dy = (v - k.b.pivot[1]) * k.sc[1], y = k.y + dx * s + dy * c;
      if (y > lo) lo = y; if (y < hi) hi = y;
    }
  }
  return { lo, hi };
}
const loaded = () => imgs.every((i) => i.complete && i.naturalWidth);
export function rigHeight(id) {
  const d = def(id); if (!d) return 1;
  if (!d.h && loaded()) { const e = extent(solve(d, poseIdle(0))); d.h = e.lo - e.hi; }
  return d.h || 380;
}

// 그리기: (x, y) = 발밑 가운데(땅), h = 서 있을 때 키(px). 오른쪽을 본다. 가장 낮은 점이 늘 땅에 닿는다(_lift 만큼 뜸)
export function drawRig(ctx, id, x, y, h, pose, o = {}) {
  const d = def(id); if (!d || !loaded()) return false;
  const bones = solve(d, pose), s = h / rigHeight(id), gy = extent(bones).lo;
  const sq = pose._sq || 0;   // + 면 착지(눌림), − 면 뜸(늘어남)
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (1 + sq * 0.6), s * (1 - sq)); ctx.translate(0, -gy + (pose._lift || 0) / (1 - sq));
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  for (const k of Object.values(bones).sort((a, b) => a.b.z - b.b.z)) {
    const [px, py, pw, ph, pg] = k.b.p;
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.rot); ctx.scale(k.sc[0], k.sc[1]);
    ctx.drawImage(imgs[pg], px, py, pw, ph, -k.b.pivot[0], -k.b.pivot[1], pw, ph);
    ctx.restore();
  }
  ctx.restore();
  return true;
}
// 시트의 완성 그림('run' 달리기 · 'slide' 엎드려 미끄러지기) 한 장 — 발밑 가운데 기준, h = 그림 높이
export function drawRef(ctx, id, which, x, y, h) {
  const R = RIGDATA[id], p = R && R.p[which]; if (!p || !loaded()) return false;
  const w = p[2] * h / p[3];
  ctx.drawImage(imgs[p[4]], p[0], p[1], p[2], p[3], x - w / 2, y - h, w, h);
  return true;
}
// 완성 그림의 높이 ÷ 서 있는 키 (같은 배율로 그리려고)
export const refRatio = (id, which) => { const R = RIGDATA[id]; return R && R.p[which] ? R.p[which][3] / rigHeight(id) : 1; };

// ───────── 자세 ─────────
// 달리기(2026-12-20 새로): 진짜 달리기 동작을 열쇠 자세 8개로 적고, 그 사이를 부드러운 곡선(캣멀-롬)으로 잇는다.
// 한 걸음 돌이 t = 0~1 = 앞다리 기준: 0 땅 짚기 → .14 눌림 → .3 밀어내기 → .45 뒤꿈치 차올림 → .6 지나감 → .75 무릎 올리기 → .9 뻗기.
// 뒷다리는 반 박자(0.5) 늦게. 팔은 반대쪽 다리와 같이(팔꿈치는 늘 90도쯤 굽힘). 몸은 앞으로 숙이고,
// 발 짚을 때 가장 낮고 살짝 눌렸다가(_sq) 공중에서 가장 높고 살짝 늘어난다 — 통통 튀는 느낌.
// 무릎은 다리가 앞으로 나갈 때 굽힌다(반대면 뒤로 걷는 문워크, 2026-12-17).
const LEG = [ // [t, 허벅지, 종아리] 절대 각(아래 90 · 앞 0)
  [0, 62, 84], [0.14, 82, 104], [0.3, 116, 130], [0.45, 122, 172], [0.6, 88, 158], [0.75, 36, 112], [0.9, 46, 78],
];
function cyc(keys, t, i) { // 고리 모양 캣멀-롬
  const n = keys.length; t = ((t % 1) + 1) % 1;
  let a = n - 1; for (let j = 0; j < n; j++) if (keys[j][0] <= t) a = j;
  const P = (j) => keys[(j + n) % n], k0 = P(a - 1), k1 = P(a), k2 = P(a + 1), k3 = P(a + 2);
  let span = k2[0] - k1[0]; if (span <= 0) span += 1;
  let u = t - k1[0]; if (u < 0) u += 1; u /= span;
  const p0 = k0[i], p1 = k1[i], p2 = k2[i], p3 = k3[i], u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}
export function poseRun(t, k = 1) {
  const mix = (a, b) => b + (a - b) * k;   // k = 1 온전히 달림, 작을수록 서 있기 쪽(로비 제자리 달리기 등)
  const L = (1 - Math.cos((t - 0.14) * Math.PI * 4)) / 2;   // 0 = 발 짚은 때(가장 낮음) · 1 = 공중(가장 높음)
  const sw = Math.sin((t - 0.1) * Math.PI * 2);   // 1 = 앞다리가 뒤로(앞팔은 앞으로)
  const arm = (v) => mix(88 - 28 * v, 90);   // 위팔 앞 60 · 뒤 116 — 더 앞으로 뻗으면 팔이 막대처럼 길어 보이고 주먹·무기가 얼굴에 닿음
  const fua = arm(sw), bua = arm(-sw);
  return {
    _lift: -L * 30 * k, _sq: (0.045 - L * 0.07) * k,
    pelvis: mix(7, 0), torso: mix(9 + 3 * L, 0), head: mix(-6 - 2 * L, 0),
    scarf: -14 + 10 * Math.sin(t * Math.PI * 4), tail: -12 + 16 * Math.sin((t - 0.2) * Math.PI * 4),
    fthigh: mix(cyc(LEG, t, 1), 90), fcalf: mix(cyc(LEG, t, 2), 92),
    bthigh: mix(cyc(LEG, t + 0.5, 1), 90), bcalf: mix(cyc(LEG, t + 0.5, 2), 92),
    fua, fla: fua - mix(64 + 8 * Math.max(0, sw), 30), fhand: -10,
    bua, bla: bua - mix(64 + 8 * Math.max(0, -sw), 30), bhand: 0,
  };
}
// 서 있기(숨쉬기)
export function poseIdle(t) {
  const b = Math.sin(t * Math.PI * 2);
  return { _lift: -Math.abs(b) * 3, torso: b * 1.5, head: -b * 2, tail: -6 + b * 10, scarf: -6 + b * 4,
    fthigh: 88, fcalf: 92, bthigh: 94, bcalf: 98, fua: 98, fla: 40, fhand: 0, bua: 84, bla: 30, bhand: 0 };
}
// 점프: vy < 0 올라감(다리 모음) → vy > 0 내려감(다리 펴고 팔 벌림)
export function poseJump(vy) {
  const dn = Math.max(0, Math.min(1, vy / 900));
  return { pelvis: -4, torso: 4 - dn * 6, head: -6 + dn * 4, tail: -20 + dn * 20, scarf: -24,
    fthigh: 40 + dn * 30, fcalf: 120 - dn * 20, bthigh: 120 - dn * 10, bcalf: 170 - dn * 40,
    fua: 45 + dn * 30, fla: -5 + dn * 30, fhand: -10, bua: 150 - dn * 30, bla: 100, bhand: 0 };
}
// 몸을 숙이고 무릎을 굽혀 달려 나가는 자세(완성 슬라이드 그림이 없을 때만)
export function poseSlide(t) {
  const w = Math.sin(t * Math.PI * 2);
  return { pelvis: 20, torso: 48, head: 18 + w * 2, tail: -34 + w * 10, scarf: -40 + w * 8,
    fthigh: 4, fcalf: 120, bthigh: 30, bcalf: 160, fua: 150, fla: 175, fhand: 0, bua: 160, bla: 180, bhand: 0 };
}
