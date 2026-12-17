// 관절(뼈대) 캐릭터 — 부위 그림을 관절에 꽂고 각도만 돌려 움직인다(종이 인형 할핀 방식).
// 그림 한 벌만 쓰니 컷마다 얼굴·옷이 바뀌는 떨림이 없고, 다리가 실제로 번갈아 움직인다.
// 부위 좌표·관절 자리는 tools/rig_cut.py 가 시트에서 찾아 js/rigs.js(RIGDATA)에 적는다 — 모든 친구가 같은 뼈대.
//
// 뼈 하나 = { part, pivot(그 그림의 관절), parent, at(부모 그림에서 붙는 점), tip?(팔다리 끝 — 방향을 잼), z(그리는 차례) }
// 자세(pose) = { 뼈 이름: 각도(도) } — 팔다리는 화면 기준 '절대 방향'(아래 90·앞 0·위 -90),
//   손은 아래팔에 붙은 그대로(시트 모양)에서 더 돌릴 만큼, 몸통·머리·골반·꼬리·목도리는 그림에서 돌릴 만큼. _lift = 띄우기(그림 단위, 위가 −)
import { RIGDATA, RIG_PAGES, RIG_SIZES } from './rigs.js';

const D = Math.PI / 180;
const imgs = RIG_PAGES.map((src) => { const i = new Image(); i.src = src; return i; });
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
const LIMB = new Set(['fua', 'fla', 'bua', 'bla', 'fthigh', 'fcalf', 'bthigh', 'bcalf']);
const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / D;

const cache = {};
function def(id) {
  if (cache[id]) return cache[id];
  const R = RIGDATA[id]; if (!R) return null;
  const bones = [], by = {};
  for (const [n, par, atk, z] of BONES) {
    const pt = R.pt[n], p = R.p[n]; if (!p || !pt || !pt.pivot) continue;
    if (par && !by[par]) continue;
    const b = { n, par, at: par ? R.pt[par][atk] : null, pivot: pt.pivot, tip: pt.tip, rest: pt.tip ? ang(pt.pivot, pt.tip) : 0, p, z };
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
    else if (b.n === 'fhand' || b.n === 'bhand') rot = out[b.par].rot + (pose[b.n] || 0) * D;   // 손은 아래팔을 따라
    else rot = (pose[b.n] || 0) * D;
    let x = 0, y = 0;
    if (b.par) {
      const p = out[b.par], pb = d.by[b.par], dx = b.at[0] - pb.pivot[0], dy = b.at[1] - pb.pivot[1];
      x = p.x + dx * Math.cos(p.rot) - dy * Math.sin(p.rot); y = p.y + dx * Math.sin(p.rot) + dy * Math.cos(p.rot);
    }
    out[b.n] = { x, y, rot, b };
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
      const dx = u - k.b.pivot[0], dy = v - k.b.pivot[1], y = k.y + dx * s + dy * c;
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
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(0, -gy + (pose._lift || 0));
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  for (const k of Object.values(bones).sort((a, b) => a.b.z - b.b.z)) {
    const [px, py, pw, ph, pg] = k.b.p;
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.rot);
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
// 달리기: t = 0~1 한 걸음 돌이(두 발). 몸은 걸음마다 두 번 튀고, 팔은 다리와 반대로.
// 무릎은 다리가 앞으로 나갈 때(허벅지 각이 줄어드는 cos>0 구간) 굽힌다 — 반대면 뒤로 걷는 문워크가 된다(2026-12-17 고침)
export function poseRun(t, k = 1) {
  const p = t * Math.PI * 2, s = Math.sin(p), c = Math.cos(p), lift = (v) => Math.max(0, v);
  return {
    _lift: -Math.abs(Math.sin(p)) * 26 * k,
    pelvis: 3 * k, torso: 3 + 2 * Math.sin(p * 2) * k, head: -5 - 2 * Math.sin(p * 2) * k, scarf: -10 + 8 * Math.sin(p * 2),
    tail: -8 + 14 * Math.sin(p * 2),
    fthigh: 90 - 38 * s * k, fcalf: 90 - 38 * s * k + 18 + 62 * lift(c) * k,
    bthigh: 90 + 38 * s * k, bcalf: 90 + 38 * s * k + 18 + 62 * lift(-c) * k,
    fua: 90 + 42 * s * k, fla: 90 + 42 * s * k - 80, fhand: -10,
    bua: 90 - 42 * s * k, bla: 90 - 42 * s * k - 80, bhand: 0,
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
    fua: 20 + dn * 40, fla: -40 + dn * 30, fhand: -20, bua: 150 - dn * 30, bla: 100, bhand: 0 };
}
// 몸을 숙이고 무릎을 굽혀 달려 나가는 자세(완성 슬라이드 그림이 없을 때만)
export function poseSlide(t) {
  const w = Math.sin(t * Math.PI * 2);
  return { pelvis: 20, torso: 48, head: 18 + w * 2, tail: -34 + w * 10, scarf: -40 + w * 8,
    fthigh: 4, fcalf: 120, bthigh: 30, bcalf: 160, fua: 150, fla: 175, fhand: 0, bua: 160, bla: 180, bhand: 0 };
}
