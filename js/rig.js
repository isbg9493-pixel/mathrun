// 관절(뼈대) 캐릭터 — 부위 그림을 관절에 꽂고 각도만 돌려 움직인다(종이 인형 할핀 방식).
// 그림이 한 장이라 컷마다 얼굴·옷이 바뀌는 떨림이 없고, 다리가 실제로 번갈아 움직인다.
// 쓰는 곳: run.js(달리기 화면) · rig.html(시험 화면). 새 친구는 RIGS 에 하나 더 넣으면 된다.
//
// 뼈 하나 = { part: 부위 이름, pivot: 그 그림에서 관절(돌리는 점), parent: 붙는 뼈, at: 부모 그림에서 붙는 점,
//            tip?: 팔다리의 끝(방향을 재는 점), z: 그리는 차례(작을수록 뒤) }
// 자세(pose) = { 뼈 이름: 각도(도) } — 팔다리는 '절대 방향'(아래 = 90, 앞 = 0, 위 = -90), 몸통·머리·골반·꼬리는 '그림에서 돌린 만큼'

export const RIGS = {
  wolf: {
    img: 'assets/rig/wolf.webp',
    // tools/rig_pack.py 가 만든 부위 위치 [x, y, w, h]
    parts: { fthigh: [0, 0, 177, 258], fcalf: [181, 0, 177, 258], bthigh: [362, 0, 178, 254], bcalf: [544, 0, 178, 254], head: [726, 0, 483, 496], torso: [1213, 0, 177, 201], scarf: [1394, 0, 164, 118], pelvis: [1562, 0, 207, 143], tail: [1773, 0, 265, 226], fua: [2042, 0, 130, 139], fla: [2176, 0, 137, 174], fhand: [2317, 0, 164, 174], bua: [2485, 0, 130, 138], bla: [2619, 0, 140, 176], bhand: [2763, 0, 79, 74] },
    bones: {
      pelvis: { part: 'pelvis', pivot: [101, 30], z: 6 },
      torso:  { part: 'torso', pivot: [92, 182], parent: 'pelvis', at: [101, 26], z: 7 },
      head:   { part: 'head', pivot: [245, 398], parent: 'torso', at: [96, 40], z: 9 },
      scarf:  { part: 'scarf', pivot: [112, 50], parent: 'torso', at: [108, 34], z: 8 },
      tail:   { part: 'tail', pivot: [250, 140], parent: 'pelvis', at: [26, 52], z: 3 },
      bthigh: { part: 'bthigh', pivot: [32, 42], tip: [100, 105], parent: 'pelvis', at: [80, 92], z: 1 },
      bcalf:  { part: 'bcalf', pivot: [100, 105], tip: [87, 205], parent: 'bthigh', at: [100, 105], z: 2 },
      fthigh: { part: 'fthigh', pivot: [35, 40], tip: [112, 108], parent: 'pelvis', at: [118, 92], z: 4 },
      fcalf:  { part: 'fcalf', pivot: [112, 108], tip: [100, 205], parent: 'fthigh', at: [112, 108], z: 5 },
      bua:    { part: 'bua', pivot: [105, 27], tip: [17, 114], parent: 'torso', at: [52, 72], z: 0 },
      bla:    { part: 'bla', pivot: [22, 30], tip: [125, 149], parent: 'bua', at: [17, 114], z: 0.1 },
      bhand:  { part: 'bhand', pivot: [8, 34], tip: [70, 40], parent: 'bla', at: [125, 149], z: 0.2 },
      fua:    { part: 'fua', pivot: [108, 25], tip: [24, 112], parent: 'torso', at: [128, 64], z: 10 },
      fla:    { part: 'fla', pivot: [22, 25], tip: [115, 147], parent: 'fua', at: [24, 112], z: 11 },
      fhand:  { part: 'fhand', pivot: [22, 142], tip: [60, 110], parent: 'fla', at: [115, 147], z: 12 },
    },
  },
};

const D = Math.PI / 180;
const rest = (b) => (b.tip ? Math.atan2(b.tip[1] - b.pivot[1], b.tip[0] - b.pivot[0]) / D : 0);

// 그림 불러오기(한 번만)
const imgs = {};
export function rigImage(id) {
  if (!imgs[id]) { const i = new Image(); i.src = RIGS[id].img; imgs[id] = i; RIGS[id]._id = id; }
  return imgs[id];
}

// 자세 → 뼈마다 { 위치, 돌린 각도 } (관절 위치는 부모를 따라 계산)
function solve(def, pose) {
  const out = {};
  const get = (name) => {
    if (out[name]) return out[name];
    const b = def.bones[name], r = rest(b);
    const ang = pose[name] != null ? pose[name] : (b.tip ? r : 0);
    const rot = (b.tip ? ang - r : ang) * D;          // 그림을 돌릴 만큼
    let x = 0, y = 0;
    if (b.parent) {
      const p = get(b.parent), pb = def.bones[b.parent];
      const dx = b.at[0] - pb.pivot[0], dy = b.at[1] - pb.pivot[1];
      x = p.x + dx * Math.cos(p.rot) - dy * Math.sin(p.rot);
      y = p.y + dx * Math.sin(p.rot) + dy * Math.cos(p.rot);
    }
    return (out[name] = { x, y, rot, b });
  };
  Object.keys(def.bones).forEach(get);
  return out;
}

// 뼈마다 그림 가장자리 몇 점을 실제 자리로 옮겨 본다 → 가장 낮은 점이 땅, 가장 높은 점이 머리 꼭대기
function extent(def, bones) {
  let lo = -1e9, hi = 1e9;
  Object.values(bones).forEach((k) => {
    const c = Math.cos(k.rot), sn = Math.sin(k.rot);
    for (const [u, v] of edgePts(def, k.b.part)) {
      const dx = u - k.b.pivot[0], dy = v - k.b.pivot[1];
      const y = k.y + dx * sn + dy * c;
      if (y > lo) lo = y; if (y < hi) hi = y;
    }
  });
  return { lo, hi };
}
// 부위 그림의 실제 가장자리 점(투명한 곳 빼고): 세로 줄마다 가장 위·아래, 가로 줄마다 가장 왼쪽·오른쪽
function edgePts(def, part) {
  def._edge = def._edge || {};
  if (def._edge[part]) return def._edge[part];
  const [px, py, pw, ph] = def.parts[part], img = imgs[def._id];
  const pts = [];
  try {
    const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const cx = cv.getContext('2d'); cx.drawImage(img, px, py, pw, ph, 0, 0, pw, ph);
    const d = cx.getImageData(0, 0, pw, ph).data, A = (x, y) => d[(y * pw + x) * 4 + 3] > 40;
    for (let x = 0; x < pw; x += 6) {
      let t = -1, b = -1;
      for (let y = 0; y < ph; y++) if (A(x, y)) { if (t < 0) t = y; b = y; }
      if (t >= 0) pts.push([x, t], [x, b]);
    }
    for (let y = 0; y < ph; y += 6) {
      let l = -1, r = -1;
      for (let x = 0; x < pw; x++) if (A(x, y)) { if (l < 0) l = x; r = x; }
      if (l >= 0) pts.push([l, y], [r, y]);
    }
  } catch (e) { /* 그림을 못 읽는 환경(파일 직접 열기) — 네 귀퉁이로 */ }
  if (!pts.length) pts.push([0, 0], [pw, 0], [0, ph], [pw, ph]);
  return (def._edge[part] = pts);
}
export function rigHeight(id) {
  const def = RIGS[id];
  if (!def.height) { const e = extent(def, solve(def, poseIdle(0))); def.height = e.lo - e.hi; }
  return def.height;
}

// 그리기: (x, y) = 발밑 가운데(땅), h = 서 있을 때 키(px). 오른쪽을 본다.
// 자세의 _lift(그림 단위, 위가 −)만큼 떠오른다 — 그 밖에는 가장 낮은 점이 늘 땅에 닿는다
export function drawRig(ctx, id, x, y, h, pose, o = {}) {
  const def = RIGS[id], img = rigImage(id);
  if (!img.complete || !img.naturalWidth) return false;
  const bones = solve(def, pose);
  const s = h / rigHeight(id), gy = extent(def, bones).lo;
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s); ctx.translate(0, -gy + (pose._lift || 0));
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  Object.values(bones).sort((a, b) => a.b.z - b.b.z).forEach((k) => {
    const [px, py, pw, ph] = def.parts[k.b.part];
    ctx.save();
    ctx.translate(k.x, k.y); ctx.rotate(k.rot);
    ctx.drawImage(img, px, py, pw, ph, -k.b.pivot[0], -k.b.pivot[1], pw, ph);
    ctx.restore();
  });
  ctx.restore();
  return true;
}

// ───────── 자세 ─────────
// 달리기: t = 0~1 한 걸음 돌이(두 발). 몸은 걸음마다 두 번 튀고, 팔은 다리와 반대로
export function poseRun(t, k = 1) {
  const p = t * Math.PI * 2, s = Math.sin(p), c = Math.cos(p);
  const lift = (v) => Math.max(0, v);
  return {
    _lift: -Math.abs(Math.sin(p)) * 26 * k,
    pelvis: 4 * k, torso: 6 + 3 * Math.sin(p * 2) * k, head: -4 - 2 * Math.sin(p * 2) * k, scarf: -10 + 8 * Math.sin(p * 2),
    tail: -8 + 14 * Math.sin(p * 2),
    fthigh: 90 - 38 * s * k, fcalf: 90 - 38 * s * k + 18 + 62 * lift(-c) * k,
    bthigh: 90 + 38 * s * k, bcalf: 90 + 38 * s * k + 18 + 62 * lift(c) * k,
    fua: 90 + 42 * s * k, fla: 90 + 42 * s * k - 80, fhand: 90 + 42 * s * k - 80 - 30,
    bua: 90 - 42 * s * k, bla: 90 - 42 * s * k - 80, bhand: 90 - 42 * s * k - 80,
  };
}
// 서 있기(숨쉬기)
export function poseIdle(t) {
  const b = Math.sin(t * Math.PI * 2);
  return { _lift: -Math.abs(b) * 3, torso: b * 1.5, head: -b * 2, tail: -6 + b * 10, scarf: -6 + b * 4,
    fthigh: 88, fcalf: 92, bthigh: 94, bcalf: 98, fua: 98, fla: 40, fhand: 0, bua: 84, bla: 30, bhand: 30 };
}
// 점프: vy < 0 올라감(다리 모음) → vy > 0 내려감(다리 펴고 팔 벌림)
export function poseJump(vy) {
  const up = Math.max(0, Math.min(1, -vy / 900)), dn = Math.max(0, Math.min(1, vy / 900));
  return { pelvis: -4, torso: 4 - dn * 6, head: -6 + dn * 4, tail: -20 + dn * 20, scarf: -24,
    fthigh: 40 + dn * 30, fcalf: 120 - dn * 20, bthigh: 120 - dn * 10, bcalf: 170 - dn * 40,
    fua: 20 + dn * 40, fla: -40 + dn * 30, fhand: -70, bua: 150 - dn * 30, bla: 100, bhand: 100 };
}
// 슬라이드: 몸을 앞으로 숙이고 무릎을 깊이 굽혀 납작하게 미끄러지기
// (각도는 모두 화면 기준 절대값 — 부모를 따라 위치만 움직이고 기울기는 따로 정한다)
export function poseSlide(t) {
  const w = Math.sin(t * Math.PI * 2);
  return { pelvis: 20, torso: 48, head: 18 + w * 2, tail: -34 + w * 10, scarf: -40 + w * 8,
    fthigh: 4, fcalf: 120, bthigh: 30, bcalf: 160,
    fua: 150, fla: 175, fhand: 150, bua: 160, bla: 180, bhand: 180 };
}
