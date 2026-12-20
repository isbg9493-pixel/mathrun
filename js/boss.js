// 🐲 스테이지 보스 그리기 — 그림 파일 없이 캔버스로 그린다(모두 새로 지은 몽몽섬 보스).
// 2026-12-20 두 번째 판(광호: "너무 아기자기"): 둥근 상자 대신 울퉁불퉁한 덩어리·명암(빛 왼쪽 위)·속성 색 테두리 빛·
// 바닥 그림자(AO)·무늬(돌 반점·금·비늘·빨판·누더기)·빛나는 눈과 룬(더하기 섞기 빛 번짐)·주변 기운과 떠다니는 조각.
// drawBoss(ctx, b, x, y, t): (x, y) = 보스 발밑 가운데(땅), 왼쪽(달리는 친구 쪽)을 본다.
// b = { type, pal: {a 몸, b 어두운, c 밝은, e 눈·기운 빛, m 이끼, y 뿔·배}, s 크기(1 = 키 약 300px), wind 공격 준비 0~1, hitT 맞음, hp }
// 종류: golem 바위 거인 · slime 젤리 왕 · octo 문어 대왕 · dragon 용 · lich 그림자 마왕

const TAU = Math.PI * 2;
const INK = '#1e0f36';
const hs = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };   // 씨앗 난수(매 프레임 같은 무늬)

// ── 색 도우미 ──
function rgb(hex) { if (hex.startsWith('rgb')) return hex.match(/[\d.]+/g).slice(0, 3).map(Number); const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function sh(hex, k) {   // k > 0 밝게(흰색 쪽), k < 0 어둡게(보랏빛 잉크 쪽 — 회색 그림자 대신)
  const [r, g, b] = rgb(hex), to = k > 0 ? [255, 255, 255] : [30, 15, 54], a = Math.abs(k);
  return `rgb(${Math.round(r + (to[0] - r) * a)},${Math.round(g + (to[1] - g) * a)},${Math.round(b + (to[2] - b) * a)})`;
}
function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }

// ── 모양 도우미 ──
function blob(ctx, cx, cy, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, TAU); }
function ink(ctx, w) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
// 울퉁불퉁한 바위 덩어리(모서리만 살짝 둥근 다각형)
function rockPts(cx, cy, rx, ry, seed, n = 9) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU + (hs(seed + i) - 0.5) * 0.35, rr = 1 - hs(seed + i * 3.1) * 0.2; pts.push([cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr]); }
  return pts;
}
function polyPath(ctx, pts, rad = 10) {
  const n = pts.length, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  ctx.beginPath(); const m0 = mid(pts[n - 1], pts[0]); ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ctx.arcTo(p[0], p[1], q[0], q[1], rad); }
  ctx.closePath();
}
function bbox(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1 - x0, y1 - y0]; }

// 명암을 넣어 칠하기: 왼쪽 위 빛 → 오른쪽 아래 그림자, 무늬(tex), 아래 어둠(AO), 오른쪽 뒤 테두리 빛(rim), 잉크 선
function shaded(ctx, path, base, box, o = {}) {
  const [x, y, w, h] = box;
  const g = ctx.createRadialGradient(x + w * (o.lx ?? 0.3), y + h * (o.ly ?? 0.2), 0, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.9);
  g.addColorStop(0, sh(base, o.hi ?? 0.42)); g.addColorStop(0.42, base); g.addColorStop(1, sh(base, -(o.lo ?? 0.5)));
  path(); ctx.fillStyle = g; ctx.fill();
  ctx.save(); path(); ctx.clip();
  if (o.tex) o.tex();
  const a = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h); a.addColorStop(0, 'rgba(30,15,54,0)'); a.addColorStop(1, 'rgba(30,15,54,.42)');
  ctx.fillStyle = a; ctx.fillRect(x - 20, y - 20, w + 40, h + 40);
  if (o.rim !== false) {
    const r = ctx.createLinearGradient(x, 0, x + w, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.62, 'rgba(255,255,255,0)'); r.addColorStop(1, o.rim || 'rgba(255,255,255,.6)');
    path(); ctx.strokeStyle = r; ctx.lineWidth = o.rw || 16; ctx.stroke();
  }
  const tp = ctx.createLinearGradient(0, y, 0, y + h * 0.35); tp.addColorStop(0, 'rgba(255,255,255,.3)'); tp.addColorStop(1, 'rgba(255,255,255,0)');
  path(); ctx.strokeStyle = tp; ctx.lineWidth = (o.rw || 16) * 0.7; ctx.stroke();
  ctx.restore();
  path(); ink(ctx, o.lw ?? 5);
}
// 빛 번짐(더하기 섞기 — shadowBlur 보다 가볍고 진하게 빛남)
function glow(ctx, x, y, r, col, a = 0.8) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
// 빛나는 선(룬·금): 진한 겉 + 밝은 심 + 번짐
function glowLine(ctx, pts, col, w, a = 1) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const p = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * a; p(); ctx.strokeStyle = col; ctx.lineWidth = w * 3.2; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; p(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  p(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = w * 0.35; ctx.stroke();
  ctx.restore();
}
// 반점(돌·피부 무늬)
function speckle(ctx, box, n, seed, dark, light) {
  const [x, y, w, h] = box;
  for (let i = 0; i < n; i++) { const px = x + hs(seed + i) * w, py = y + hs(seed + i * 7.7) * h, r = 1.5 + hs(seed + i * 3.3) * 4; ctx.fillStyle = i % 3 ? dark : light; blob(ctx, px, py, r, r * 0.8); ctx.fill(); }
}
// 화난 눈: 눈두덩이 그림자 + 빛나는 눈 + 번짐
function angryEye(ctx, x, y, r, col, slant, pupil = true) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(slant);
  // 위 눈꺼풀은 곧게(화난 눈썹 쪽으로 기울어짐), 아래는 둥글게 — 졸린 실눈처럼 안 보이게
  ctx.beginPath(); ctx.moveTo(-r, -r * 0.15); ctx.lineTo(r, -r * 0.42); ctx.quadraticCurveTo(r * 1.05, r * 0.6, 0, r * 0.82); ctx.quadraticCurveTo(-r * 1.1, r * 0.7, -r, -r * 0.15); ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.2, 0, 0, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, sh(col, 0.5)); g.addColorStop(1, col);
  ctx.fillStyle = g; ctx.fill(); ink(ctx, 3);
  if (pupil) { ctx.fillStyle = INK; blob(ctx, -r * 0.3, r * 0.2, r * 0.2, r * 0.42); ctx.fill(); ctx.fillStyle = '#fff'; blob(ctx, -r * 0.42, r * 0.02, r * 0.09, r * 0.09); ctx.fill(); }
  ctx.restore();
  glow(ctx, x, y, r * 2.6, col, 0.55);
}
function crown(ctx, x, y, w, tilt = -0.12) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  const pts = [[-0.5, 0], [-0.55, -0.85], [-0.27, -0.38], [0, -1.15], [0.27, -0.38], [0.55, -0.85], [0.5, 0]].map(([u, v]) => [u * w, v * w * 0.55]);
  const path = () => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
  shaded(ctx, path, '#f2b51d', [-w / 2, -w * 0.63, w, w * 0.63], { hi: 0.6, lo: 0.45, rim: 'rgba(255,250,200,.9)', rw: 10, lw: 4 });
  ctx.fillStyle = sh('#f2b51d', -0.35); ctx.fillRect(-w * 0.5, -w * 0.12, w, w * 0.12); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-w * 0.5, -w * 0.12, w, w * 0.12);
  [[0, -0.3, '#ff2e6e', 0.1], [-0.3, -0.12, '#3fb6ff', 0.065], [0.3, -0.12, '#3fb6ff', 0.065]].forEach(([u, v, c, r]) => {
    ctx.fillStyle = c; blob(ctx, u * w, v * w, r * w, r * w * 1.15); ctx.fill(); ink(ctx, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; blob(ctx, u * w - r * w * 0.35, v * w - r * w * 0.4, r * w * 0.28, r * w * 0.22); ctx.fill();
  });
  ctx.restore();
}

// ───────── 🪨 바위 거인 ─────────
function golem(ctx, b, t) {
  const P = b.pal, sw = Math.sin(t * 2.2), up = b.wind, br = Math.sin(t * 1.6) * 3;
  const M = P.m || '#69db7c';
  // 등 수정(뒤에서 빛남)
  [[60, -250, 0.35, 70], [92, -228, 0.75, 52], [28, -262, -0.1, 46], [110, -200, 1.1, 40]].forEach(([x, y, a, h], i) => {
    ctx.save(); ctx.translate(x, y + br); ctx.rotate(a);
    const path = () => { ctx.beginPath(); ctx.moveTo(-h * 0.22, 0); ctx.lineTo(-h * 0.16, -h * 0.78); ctx.lineTo(0, -h); ctx.lineTo(h * 0.18, -h * 0.74); ctx.lineTo(h * 0.22, 0); ctx.closePath(); };
    shaded(ctx, path, sh(P.e, -0.15), [-h * 0.22, -h, h * 0.44, h], { hi: 0.7, lo: 0.35, rim: 'rgba(255,255,255,.9)', rw: 8, lw: 3.5 });
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, -h * 0.1); ctx.stroke();
    ctx.restore();
    glow(ctx, x, y - h * 0.5 + br, h * 0.9, P.e, 0.25 + 0.15 * Math.sin(t * 3 + i));
  });
  // 뒷팔
  ctx.save(); ctx.translate(70, -185 + br); ctx.rotate(0.35 + sw * 0.12);
  { const a = rockPts(0, 40, 34, 52, 11, 8); shaded(ctx, () => polyPath(ctx, a, 9), sh(P.a, -0.25), bbox(a), { rim: rgba(P.e, 0.5) }); }
  { const f = rockPts(0, 112, 44, 40, 17, 9); shaded(ctx, () => polyPath(ctx, f, 10), sh(P.a, -0.2), bbox(f), { rim: rgba(P.e, 0.5) }); }
  ctx.restore();
  // 다리(바위 기둥 + 무릎 돌)
  [[-48, 3], [40, 7]].forEach(([x, sd]) => {
    const l = rockPts(x, -42, 36, 46, sd, 8); shaded(ctx, () => polyPath(ctx, l, 9), sh(P.a, -0.18), bbox(l), { rim: rgba(P.e, 0.45) });
    const k = rockPts(x - 4, -80, 28, 20, sd + 5, 7); shaded(ctx, () => polyPath(ctx, k, 7), P.a, bbox(k), { rw: 10 });
  });
  // 몸통: 큰 바위 + 반점·금·빛나는 룬 금·이끼
  const body = rockPts(8, -165 + br, 118, 100, 31, 11);
  const bb = bbox(body);
  shaded(ctx, () => polyPath(ctx, body, 16), P.a, bb, {
    rim: rgba(P.e, 0.75), rw: 20,
    tex: () => {
      speckle(ctx, bb, 70, 5, rgba(P.b, 0.55), rgba(P.c, 0.6));
      // 깎인 면(조금 밝은 판)
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(-90, -230 + br); ctx.lineTo(-20, -250 + br); ctx.lineTo(10, -170 + br); ctx.lineTo(-70, -150 + br); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(30,15,54,.12)'; ctx.beginPath(); ctx.moveTo(30, -120 + br); ctx.lineTo(110, -150 + br); ctx.lineTo(120, -80 + br); ctx.lineTo(40, -70 + br); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(P.b, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(70, -240 + br); ctx.lineTo(55, -205 + br); ctx.lineTo(72, -180 + br); ctx.moveTo(-100, -120 + br); ctx.lineTo(-70, -110 + br); ctx.stroke();
      // 이끼(위에 덮이고 흘러내림)
      ctx.fillStyle = M; ctx.beginPath(); ctx.moveTo(-60, -258 + br);
      for (let i = 0; i <= 10; i++) { const x = -60 + i * 16, d = 10 + hs(i + 40) * 22; ctx.quadraticCurveTo(x - 8, -250 + d + br, x, -246 + br + (i % 2 ? d * 0.4 : 0)); }
      ctx.lineTo(110, -290 + br); ctx.lineTo(-60, -290 + br); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sh(M, 0.35); for (let i = 0; i < 9; i++) { blob(ctx, -50 + i * 18, -258 + br + hs(i) * 6, 5, 3); ctx.fill(); }
    },
  });
  const pulse = 0.6 + 0.4 * Math.sin(t * 4) + up * 0.6;
  glowLine(ctx, [[-10, -232 + br], [2, -200 + br], [-18, -178 + br], [-4, -150 + br], [-24, -118 + br]], P.e, 5, Math.min(1, pulse));
  glowLine(ctx, [[2, -200 + br], [34, -188 + br], [50, -160 + br]], P.e, 4, Math.min(1, pulse));
  // 가슴 핵(빛나는 돌)
  { const cy = -168 + br; ctx.save(); ctx.translate(-6, cy);
    const path = () => { ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(18, -4); ctx.lineTo(10, 22); ctx.lineTo(-12, 22); ctx.lineTo(-18, -4); ctx.closePath(); };
    shaded(ctx, path, P.e, [-18, -24, 36, 46], { hi: 0.8, lo: 0.2, rim: 'rgba(255,255,255,1)', rw: 6, lw: 4 }); ctx.restore();
    glow(ctx, -6, cy, 60 + up * 40, P.e, 0.5 * pulse); }
  // 앞 어깨 돌
  const sp = rockPts(-88, -222 + br, 54, 42, 51, 8); shaded(ctx, () => polyPath(ctx, sp, 10), sh(P.a, 0.08), bbox(sp), { rim: rgba(P.e, 0.6),
    tex: () => { ctx.fillStyle = M; blob(ctx, -80, -262 + br, 34, 10); ctx.fill(); speckle(ctx, bbox(sp), 18, 77, rgba(P.b, 0.5), rgba(P.c, 0.5)); } });
  // 머리(어깨 사이에 묻힘) + 눈두덩 바위 + 빛나는 눈
  const hy = -262 + br + Math.sin(t * 3) * 2;
  const hd = rockPts(-44, hy, 66, 52, 61, 9); shaded(ctx, () => polyPath(ctx, hd, 10), P.a, bbox(hd), { rim: rgba(P.e, 0.6), tex: () => speckle(ctx, bbox(hd), 20, 9, rgba(P.b, 0.5), rgba(P.c, 0.5)) });
  ctx.fillStyle = 'rgba(15,6,30,.85)'; blob(ctx, -64, hy + 6, 42, 17); ctx.fill();   // 눈 구멍
  angryEye(ctx, -82, hy + 6, 15, P.e, 0.3, false); angryEye(ctx, -44, hy + 4, 15, P.e, -0.22, false);
  const brw = rockPts(-62, hy - 14, 62, 14, 71, 7); shaded(ctx, () => polyPath(ctx, brw, 6), sh(P.a, -0.1), bbox(brw), { rw: 8, lw: 4 });
  // 입(공격 준비 때 벌어지며 안에서 빛)
  ctx.fillStyle = '#12061f'; ctx.beginPath(); ctx.moveTo(-92, hy + 30); for (let i = 0; i <= 8; i++) ctx.lineTo(-92 + i * 8, hy + 30 + (i % 2 ? 7 : 0)); ctx.lineTo(-28, hy + 32 + up * 18); ctx.lineTo(-92, hy + 32 + up * 18); ctx.closePath(); ctx.fill();
  if (up > 0.1) glow(ctx, -60, hy + 36, 44, P.e, up * 0.8);
  // 앞팔: 공격 준비 때 주먹을 번쩍 들어 올림
  ctx.save(); ctx.translate(-100, -205 + br); ctx.rotate(0.2 + sw * 0.1 - up * 2.0);
  { const a = rockPts(0, 42, 38, 54, 81, 8); shaded(ctx, () => polyPath(ctx, a, 9), P.a, bbox(a), { rim: rgba(P.e, 0.6), tex: () => speckle(ctx, bbox(a), 16, 3, rgba(P.b, 0.5), rgba(P.c, 0.5)) }); }
  { const f = rockPts(0, 122, 56, 50, 91, 10); shaded(ctx, () => polyPath(ctx, f, 12), sh(P.a, 0.05), bbox(f), { rim: rgba(P.e, 0.7), rw: 18,
      tex: () => { ctx.strokeStyle = rgba(P.b, 0.95); ctx.lineWidth = 4; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-36 + i * 24, 150); ctx.lineTo(-30 + i * 24, 128); ctx.stroke(); } speckle(ctx, bbox(f), 18, 13, rgba(P.b, 0.5), rgba(P.c, 0.5)); } });
    glowLine(ctx, [[-20, 100], [0, 118], [20, 104]], P.e, 4, 0.5 + up * 0.5);
    if (up > 0.2) glow(ctx, 0, 122, 90, P.e, up * 0.6); }
  ctx.restore();
  // 떠다니는 돌 조각(공격 준비 때 많이·빨리)
  for (let i = 0; i < 6; i++) { const a = t * (0.8 + up * 3) + i * 1.05, r = 150 + (i % 3) * 18, px = Math.cos(a) * r * 0.9, py = -170 + Math.sin(a) * r * 0.45 - up * 30;
    const s = rockPts(px, py, 9 + (i % 3) * 3, 8 + (i % 2) * 3, i + 100, 6); shaded(ctx, () => polyPath(ctx, s, 3), P.a, bbox(s), { rw: 4, lw: 2.5, rim: rgba(P.e, 0.8) }); }
}

// ───────── 🟢 젤리 왕 ─────────
function slime(ctx, b, t) {
  const P = b.pal, w = Math.sin(t * 3.4), sq = b.wind * 0.18;
  const rx = 142 * (1 + w * 0.04 + sq), ry = 158 * (1 - w * 0.04 - sq);
  // 바닥 끈적 웅덩이
  { const g = ctx.createRadialGradient(0, 0, 10, 0, 0, rx * 1.35); g.addColorStop(0, sh(P.a, -0.2)); g.addColorStop(1, rgba(P.a, 0));
    ctx.fillStyle = g; blob(ctx, 0, 2, rx * 1.35, 22); ctx.fill(); }
  const path = () => {
    ctx.beginPath(); ctx.moveTo(-rx, 0);
    ctx.bezierCurveTo(-rx * 1.08, -ry * 1.2, -rx * 0.58, -ry * 2, 0, -ry * 2); ctx.bezierCurveTo(rx * 0.58, -ry * 2, rx * 1.08, -ry * 1.2, rx, 0);
    for (let i = 0; i <= 8; i++) { const u = i / 8; ctx.lineTo(rx - u * rx * 2, Math.sin(i * 1.7 + t * 4) * 5); }
    ctx.closePath();
  };
  const box = [-rx, -ry * 2, rx * 2, ry * 2];
  shaded(ctx, path, P.a, box, {
    hi: 0.5, lo: 0.45, rim: 'rgba(255,255,255,.75)', rw: 26,
    tex: () => {
      // 속이 비치는 진한 핵 + 삼킨 코인·젤리(흐릿하게)
      const c = ctx.createRadialGradient(10, -ry * 0.75, 0, 10, -ry * 0.75, rx * 0.8); c.addColorStop(0, rgba(P.b, 0.55)); c.addColorStop(1, rgba(P.b, 0));
      ctx.fillStyle = c; ctx.fillRect(-rx, -ry * 2, rx * 2, ry * 2);
      ctx.globalAlpha = 0.55;
      [[-40, -70, '#ffd23a', 13], [45, -110, '#ffd23a', 11], [10, -150, '#ff5f9e', 15], [-70, -130, '#ffffff', 8]].forEach(([x, y, col, r], i) => {
        const yy = y + Math.sin(t * 1.5 + i) * 6; ctx.fillStyle = col; blob(ctx, x, yy, r, r * 0.9, t * 0.4 + i); ctx.fill(); ctx.strokeStyle = 'rgba(30,15,54,.4)'; ctx.lineWidth = 2; ctx.stroke(); });
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,.32)'; for (let i = 0; i < 9; i++) { const r = 4 + (i % 3) * 3; blob(ctx, Math.sin(i * 2.1) * rx * 0.62, -ry * (0.15 + ((i * 0.21 + t * 0.18) % 1.4)), r, r); ctx.fill(); }
    },
  });
  // 반짝이는 큰 빛(초승달 모양) + 점
  ctx.save(); ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(-rx * 0.5, -ry * 1.42, rx * 0.17, ry * 0.32, 0.45, Math.PI * 0.95, Math.PI * 1.95); ctx.ellipse(-rx * 0.44, -ry * 1.38, rx * 0.1, ry * 0.24, 0.45, Math.PI * 1.95, Math.PI * 0.95, true); ctx.fill();
  blob(ctx, -rx * 0.22, -ry * 1.76, 9, 7); ctx.fill(); blob(ctx, rx * 0.55, -ry * 0.9, 6, 10, 0.3); ctx.globalAlpha = 0.4; ctx.fill(); ctx.restore();
  // 흘러내리는 방울
  ctx.fillStyle = P.a; [[-rx * 0.86, -ry * 0.5], [rx * 0.9, -ry * 0.7], [rx * 0.55, -ry * 0.15]].forEach(([x, y], i) => {
    const l = 14 + 10 * Math.abs(Math.sin(t * 1.3 + i)); ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x - 9, y + l, x, y + l + 8); ctx.quadraticCurveTo(x + 9, y + l, x + 9, y); ctx.fill(); ink(ctx, 3);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; blob(ctx, x - 3, y + l, 2.5, 3.5); ctx.fill(); ctx.fillStyle = P.a; });
  // 얼굴: 화난 눈 + 이빨 웃음
  const ey = -ry * 1.1, eyeC = P.e === '#2b1747' ? '#ffdd33' : P.e;
  angryEye(ctx, -rx * 0.42, ey, 30, eyeC, 0.32); angryEye(ctx, rx * 0.08, ey - 4, 30, eyeC, -0.3);
  ctx.fillStyle = INK; [[-rx * 0.42, ey - 30, 0.42], [rx * 0.08, ey - 34, -0.4]].forEach(([x, y, a]) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-30, 4); ctx.quadraticCurveTo(0, -10, 32, -2); ctx.lineTo(30, 8); ctx.quadraticCurveTo(0, 0, -30, 12); ctx.closePath(); ctx.fill(); ctx.restore(); });
  { const mx = -rx * 0.18, my = -ry * 0.62, mw = 64, mh = 14 + b.wind * 34;
    ctx.fillStyle = '#2a0b1e'; ctx.beginPath(); ctx.moveTo(mx - mw, my - 6); ctx.quadraticCurveTo(mx, my + 6, mx + mw, my - 12); ctx.quadraticCurveTo(mx + mw * 0.4, my + mh + 10, mx - mw * 0.3, my + mh + 6); ctx.quadraticCurveTo(mx - mw * 0.9, my + mh * 0.6, mx - mw, my - 6); ctx.closePath(); ctx.fill(); ink(ctx, 4);
    ctx.fillStyle = '#ff7aa8'; blob(ctx, mx, my + mh * 0.75, mw * 0.4, 6 + b.wind * 6); ctx.fill();
    ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { const x = mx - mw * 0.85 + i * mw * 0.27, y = my - 6 + Math.sin(i / 6 * Math.PI) * 6 - i * 0.8; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x, y + 11); ctx.lineTo(x + 6, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); } }
  crown(ctx, rx * 0.05, -ry * 1.95, 120, -0.18);
}

// ───────── 🐙 문어 대왕 ─────────
function tentacle(ctx, pts, w0, col, sucker) {
  // 굵기가 점점 줄어드는 다리(좌·우 가장자리를 따라 면으로 칠함) + 아래쪽 빨판
  const L = [], R = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = w0 * (1 - (i / n) ** 1.3 * 0.88) / 2;
    L.push([p[0] - dy * w, p[1] + dx * w]); R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  const path = () => { ctx.beginPath(); L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); const e = pts[n - 1]; ctx.quadraticCurveTo(e[0] + (e[0] - pts[n - 2][0]), e[1] + (e[1] - pts[n - 2][1]), R[n - 1][0], R[n - 1][1]); for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); };
  shaded(ctx, path, col, bbox([...L, ...R]), { rw: 10, lw: 4 });
  if (sucker) for (let i = 1; i < n - 1; i += 1) { const [x, y] = L[i], r = Math.max(2, w0 * 0.17 * (1 - i / n)); ctx.fillStyle = sucker; blob(ctx, x, y, r, r * 0.8); ctx.fill(); ctx.strokeStyle = 'rgba(30,15,54,.6)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = 'rgba(30,15,54,.25)'; blob(ctx, x, y, r * 0.4, r * 0.3); ctx.fill(); }
}
function octo(ctx, b, t) {
  const P = b.pal, hy = -190 + Math.sin(t * 2) * 7, up = b.wind;
  // 다리: 몸 밑에서 내려와 땅을 따라 옆으로 퍼지고 끝이 위로 말림(물결치며)
  const legPts = (bx, d, ph) => {
    const dir = d < 0 ? -1 : 1, spread = 70 + Math.abs(d) * 130, N = 16, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, k = Math.min(1, u / 0.5), ease = k * k * (3 - 2 * k), curl = Math.max(0, u - 0.72) / 0.28;
      const x = bx + dir * spread * u + Math.sin(t * 3 + ph + u * 5) * 9 * u - dir * curl * curl * 18;
      const y = (hy + 30) + (-12 - (hy + 30)) * ease - curl * curl * 46 + Math.sin(t * 2.5 + ph + u * 6) * 4 * u;
      pts.push([x, y]);
    }
    return pts;
  };
  // 뒷다리(어둡게)
  [[-50, -1, 0], [-10, -0.5, 1.3], [40, 0.5, 2.6], [80, 1, 3.9]].forEach(([x, d, p]) => tentacle(ctx, legPts(x, d, p), 54, sh(P.a, -0.3), sh(P.c, -0.1)));
  // 앞다리(밝게) — 몸이 뿌리를 덮도록 몸보다 먼저
  [[-80, -0.9, 0.7], [-38, -0.6, 2], [12, 0.2, 3.3], [55, 0.7, 4.4]].forEach(([x, d, p]) => tentacle(ctx, legPts(x, d, p), 62, P.a, P.c));
  // 몸(머리) — 큰 망토 모양 + 무늬
  const path = () => { ctx.beginPath(); ctx.moveTo(-105, hy + 40); ctx.bezierCurveTo(-150, hy - 60, -90, hy - 200, 20, hy - 196); ctx.bezierCurveTo(150, hy - 190, 165, hy - 40, 115, hy + 40); ctx.quadraticCurveTo(5, hy + 70, -105, hy + 40); ctx.closePath(); };
  const box = [-140, hy - 200, 290, 270];
  shaded(ctx, path, P.a, box, { rw: 22, rim: 'rgba(255,240,230,.7)',
    tex: () => {
      [[70, -120, 18], [100, -60, 13], [40, -160, 12], [-20, -150, 9], [118, -110, 9], [60, -20, 11]].forEach(([x, y, r]) => { ctx.fillStyle = sh(P.b, -0.1); blob(ctx, x, hy + y, r, r * 0.85); ctx.fill(); ctx.fillStyle = rgba(P.c, 0.5); blob(ctx, x - r * 0.25, hy + y - r * 0.25, r * 0.4, r * 0.3); ctx.fill(); });
      speckle(ctx, box, 40, 21, rgba(P.b, 0.35), rgba(P.c, 0.4));
    } });
  // 수염 같은 물관(입) + 화난 눈
  ctx.save(); ctx.translate(-70, hy + 10); ctx.rotate(0.5);
  const sp = () => { ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(16, -16); ctx.lineTo(22 + up * 8, 26); ctx.lineTo(-18 - up * 8, 26); ctx.closePath(); };
  shaded(ctx, sp, sh(P.a, -0.1), [-18, -16, 40, 42], { rw: 6, lw: 3.5 }); ctx.fillStyle = '#2a0b1e'; blob(ctx, 2, 24, 16 + up * 8, 6 + up * 3); ctx.fill(); ctx.restore();
  angryEye(ctx, -62, hy - 60, 30, '#ffe066', 0.3, false); angryEye(ctx, 8, hy - 66, 30, '#ffe066', -0.26, false);
  ctx.fillStyle = INK; [[-66, hy - 54], [4, hy - 60]].forEach(([x, y]) => { ctx.fillRect(x - 13, y - 4, 22, 8); });
  ctx.fillStyle = sh(P.b, -0.2); [[-62, hy - 92, 0.45], [8, hy - 98, -0.35]].forEach(([x, y, a]) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-34, 6); ctx.quadraticCurveTo(0, -14, 36, 0); ctx.lineTo(32, 12); ctx.quadraticCurveTo(0, 2, -34, 16); ctx.closePath(); ctx.fill(); ink(ctx, 3); ctx.restore(); });
  crown(ctx, 25, hy - 192, 110, 0.12);
  // 앞 다리 하나가 삼지창을 든다(공격 준비 때 치켜듦)
  ctx.save(); ctx.translate(-130, hy - 10 - up * 40); ctx.rotate(-0.25 - up * 0.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(0, -120); ctx.stroke();
  const sg = ctx.createLinearGradient(-5, 0, 5, 0); sg.addColorStop(0, '#ffe58a'); sg.addColorStop(1, '#b8860b'); ctx.strokeStyle = sg; ctx.lineWidth = 7; ctx.stroke();
  const fork = () => { ctx.beginPath(); ctx.moveTo(-30, -110); ctx.lineTo(-30, -150); ctx.lineTo(-22, -138); ctx.lineTo(-22, -118); ctx.lineTo(-6, -118); ctx.lineTo(-6, -170); ctx.lineTo(0, -185); ctx.lineTo(6, -170); ctx.lineTo(6, -118); ctx.lineTo(22, -118); ctx.lineTo(22, -138); ctx.lineTo(30, -150); ctx.lineTo(30, -110); ctx.closePath(); };
  shaded(ctx, fork, '#f2b51d', [-30, -185, 60, 75], { hi: 0.6, rim: 'rgba(255,255,220,.9)', rw: 8, lw: 3.5 });
  if (up > 0.2) glow(ctx, 0, -150, 70, '#7ad7ff', up * 0.7);
  ctx.restore();
  // 물방울
  for (let i = 0; i < 6; i++) { const yy = -((t * 50 + i * 60) % 320), x = Math.sin(i * 2.3 + t) * 120; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; blob(ctx, x, yy, 4 + i % 3 * 2, 4 + i % 3 * 2); ctx.stroke(); }
}

// ───────── 🐉 용 ─────────
function dragon(ctx, b, t) {
  const P = b.pal, fl = Math.sin(t * 5), op = b.wind, Y = P.y || '#ffe8a3';
  const scales = (box, col) => { const [x, y, w, h] = box; ctx.strokeStyle = col; ctx.lineWidth = 2; for (let r = 0; r < h / 14 + 1; r++) for (let c = 0; c < w / 18 + 1; c++) { const sx = x + c * 18 + (r % 2) * 9, sy = y + r * 14; ctx.beginPath(); ctx.arc(sx, sy, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); } };
  const spikes = (pts, h, col) => pts.forEach(([x, y, a], i) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); const hh = h * (0.7 + 0.3 * hs(i + 3)); const p = () => { ctx.beginPath(); ctx.moveTo(-9, 2); ctx.quadraticCurveTo(-3, -hh * 0.6, 4, -hh); ctx.quadraticCurveTo(5, -hh * 0.4, 10, 2); ctx.closePath(); }; shaded(ctx, p, col, [-9, -hh, 19, hh + 2], { rw: 5, lw: 3 }); ctx.restore(); });
  // 날개(뒤)
  const wing = (ox, oy, col, sc) => {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(-0.25 + fl * 0.35); ctx.scale(sc, sc);
    const mem = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(50, -170); ctx.lineTo(185, -140); ctx.quadraticCurveTo(150, -100, 175, -62); ctx.quadraticCurveTo(128, -55, 138, -14); ctx.quadraticCurveTo(84, -28, 70, 14); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, -170, 150, 0); g.addColorStop(0, sh(col, -0.25)); g.addColorStop(1, sh(col, 0.15));
    mem(); ctx.fillStyle = g; ctx.fill();
    ctx.save(); mem(); ctx.clip(); ctx.strokeStyle = rgba(P.e, 0.35); ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(50, -170); ctx.quadraticCurveTo(90 + i * 10, -90 + i * 10, 40 + i * 35, 0); ctx.stroke(); } ctx.restore();
    mem(); ink(ctx, 4);
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(50, -170); ctx.lineTo(185, -140); ctx.moveTo(50, -170); ctx.lineTo(70, 14); ctx.moveTo(50, -170); ctx.lineTo(138, -14); ctx.moveTo(50, -170); ctx.lineTo(175, -62); ctx.stroke();
    ctx.strokeStyle = sh(col, 0.35); ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(48, -170); ctx.lineTo(40, -196); ctx.lineTo(60, -172); ctx.closePath(); ctx.fill(); ink(ctx, 2.5);
    ctx.restore();
  };
  wing(30, -170, sh(P.a, -0.32), 1.1);
  // 꼬리(가시 + 화살 끝)
  const ty = Math.sin(t * 2) * 20;
  ctx.save(); const tail = () => { ctx.beginPath(); ctx.moveTo(50, -110); ctx.quadraticCurveTo(190, -50 + ty, 170, -170 + ty); ctx.lineTo(150, -165 + ty); ctx.quadraticCurveTo(160, -70 + ty, 40, -60); ctx.closePath(); };
  shaded(ctx, tail, P.a, [40, -170 + ty, 150, 120], { rw: 10, tex: () => scales([40, -180 + ty, 160, 140], rgba(P.b, 0.6)) });
  { const p = () => { ctx.beginPath(); ctx.moveTo(150, -165 + ty); ctx.lineTo(140, -205 + ty); ctx.lineTo(186, -192 + ty); ctx.lineTo(172, -168 + ty); ctx.closePath(); }; shaded(ctx, p, P.b, [140, -205 + ty, 46, 40], { rw: 6, lw: 3.5 }); }
  ctx.restore();
  spikes([[110, -80 + ty * 0.5, 0.9], [150, -110 + ty * 0.8, 1.3]], 22, P.b);
  // 뒷다리
  { const l = rockPts(42, -40, 30, 42, 7, 8); shaded(ctx, () => polyPath(ctx, l, 14), sh(P.a, -0.25), bbox(l), { rw: 8 }); }
  // 몸 + 비늘 + 배 판
  const body = () => { ctx.beginPath(); ctx.ellipse(12, -108, 112, 78, -0.08, 0, TAU); };
  shaded(ctx, body, P.a, [-100, -186, 224, 156], { rim: rgba(P.e, 0.6), rw: 18, tex: () => scales([-100, -190, 230, 160], rgba(P.b, 0.55)) });
  spikes([[-10, -184, -0.3], [30, -186, 0.05], [70, -176, 0.35], [100, -158, 0.7]], 30, P.b);
  const belly = () => { ctx.beginPath(); ctx.ellipse(-34, -84, 62, 40, -0.2, 0, TAU); };
  shaded(ctx, belly, Y, [-96, -124, 124, 80], { rw: 8, lw: 3.5, tex: () => { ctx.strokeStyle = sh(Y, -0.3); ctx.lineWidth = 3; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-90 + i * 24, -118 + i * 6); ctx.quadraticCurveTo(-70 + i * 24, -96, -82 + i * 24, -50); ctx.stroke(); } } });
  // 앞다리 + 발톱
  { ctx.save(); ctx.translate(-58, -58); const l = rockPts(0, 10, 28, 40, 19, 8); shaded(ctx, () => polyPath(ctx, l, 14), P.a, bbox(l), { rw: 8 });
    ctx.fillStyle = '#f8f9fa'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-24 + i * 14, 44); ctx.quadraticCurveTo(-34 + i * 14, 54, -30 + i * 14, 60); ctx.lineTo(-18 + i * 14, 46); ctx.closePath(); ctx.fill(); ink(ctx, 2); } ctx.restore(); }
  // 목(굵은 곡선 + 비늘) — 머리는 왼쪽 위
  ctx.save();
  const neck = () => { ctx.beginPath(); ctx.moveTo(-60, -150); ctx.quadraticCurveTo(-110, -190, -110, -250); ctx.lineTo(-50, -262); ctx.quadraticCurveTo(-55, -200, 10, -170); ctx.closePath(); };
  shaded(ctx, neck, P.a, [-110, -262, 120, 112], { rim: rgba(P.e, 0.6), tex: () => scales([-120, -270, 140, 130], rgba(P.b, 0.55)) });
  ctx.restore();
  spikes([[-48, -262, 0.3], [-40, -225, 0.55], [-22, -195, 0.8]], 26, P.b);
  // 머리
  ctx.save(); ctx.translate(-110, -270 + Math.sin(t * 3) * 4); ctx.rotate(-0.1 - op * 0.15); ctx.scale(1.5, 1.5);
  // 뿔 두 개(뒤로 휘어짐)
  [[24, -28, 1], [6, -34, 0.85]].forEach(([x, y, k]) => { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); const h = () => { ctx.beginPath(); ctx.moveTo(-12, 6); ctx.quadraticCurveTo(18, -20, 58, -62); ctx.quadraticCurveTo(36, -18, 18, 12); ctx.closePath(); }; shaded(ctx, h, Y, [-12, -62, 70, 74], { rw: 6, lw: 3, tex: () => { ctx.strokeStyle = sh(Y, -0.3); ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(8 + i * 10, -4 - i * 10); ctx.lineTo(16 + i * 10, -2 - i * 10); ctx.stroke(); } } }); ctx.restore(); });
  // 아래턱(입 벌림)
  ctx.save(); ctx.translate(-8, 16); ctx.rotate(op * 0.5);
  const jaw = () => { ctx.beginPath(); ctx.moveTo(30, -8); ctx.lineTo(-74, -6); ctx.quadraticCurveTo(-82, 8, -66, 14); ctx.lineTo(30, 14); ctx.closePath(); };
  shaded(ctx, jaw, sh(P.a, -0.15), [-82, -8, 112, 22], { rw: 6, lw: 3.5 });
  ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-66 + i * 16, -6); ctx.lineTo(-61 + i * 16, -18); ctx.lineTo(-56 + i * 16, -6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.restore();
  if (op > 0.15) { ctx.fillStyle = '#2a0b1e'; ctx.beginPath(); ctx.moveTo(-74, 8); ctx.lineTo(24, 12); ctx.lineTo(-60, 18 + op * 36); ctx.closePath(); ctx.fill(); glow(ctx, -60, 20 + op * 10, 50 + op * 40, P.e, op); }
  // 위 머리·주둥이
  const head = () => { ctx.beginPath(); ctx.moveTo(42, -34); ctx.quadraticCurveTo(-18, -50, -92, -12); ctx.quadraticCurveTo(-100, 10, -76, 18); ctx.lineTo(42, 22); ctx.quadraticCurveTo(66, -6, 42, -34); ctx.closePath(); };
  shaded(ctx, head, P.a, [-100, -50, 166, 72], { rim: rgba(P.e, 0.6), rw: 12, tex: () => { scales([0, -40, 60, 60], rgba(P.b, 0.5)); ctx.fillStyle = 'rgba(30,15,54,.25)'; blob(ctx, 0, -14, 30, 14); ctx.fill(); } });
  ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-74 + i * 16, 17); ctx.lineTo(-69 + i * 16, 28); ctx.lineTo(-64 + i * 16, 17); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.fillStyle = INK; blob(ctx, -82, -4, 5, 3, -0.3); ctx.fill();
  // 눈두덩 + 빛나는 눈(세로 동공)
  angryEye(ctx, 8, -12, 14, P.e, 0.25, true);
  ctx.fillStyle = sh(P.b, -0.2); ctx.beginPath(); ctx.moveTo(-14, -30); ctx.quadraticCurveTo(8, -44, 32, -34); ctx.lineTo(26, -24); ctx.quadraticCurveTo(6, -32, -12, -22); ctx.closePath(); ctx.fill(); ink(ctx, 2.5);
  // 코 연기·불씨
  if (op <= 0.15) for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1; ctx.fillStyle = `rgba(210,210,220,${0.45 * (1 - k)})`; blob(ctx, -92 - k * 40, -8 - k * 26, 5 + k * 10, 5 + k * 10); ctx.fill(); }
  ctx.restore();
  wing(0, -160, P.a, 0.95);
}

// ───────── 💀 그림자 마왕 ─────────
function lich(ctx, b, t) {
  const P = b.pal, fy = -36 + Math.sin(t * 2.2) * 10, up = b.wind;
  ctx.save(); ctx.translate(0, fy);
  // 어둠 기운(일렁이는 불꽃 모양) — 뒤에서
  for (let i = 0; i < 7; i++) {
    const x = -110 + i * 36, h = 120 + hs(i) * 90 + Math.sin(t * 3 + i) * 20, k = Math.sin(t * 2 + i) * 14;
    const g = ctx.createLinearGradient(0, -h - 140, 0, -40); g.addColorStop(0, rgba(P.e, 0)); g.addColorStop(1, rgba(P.e, 0.35));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 24, -40); ctx.quadraticCurveTo(x - 30 + k, -h * 0.6 - 100, x + k * 2, -h - 140); ctx.quadraticCurveTo(x + 24 + k, -h * 0.5 - 100, x + 26, -40); ctx.closePath(); ctx.fill();
  }
  glow(ctx, 0, -170, 210, P.e, 0.35 + up * 0.3);
  // 망토(누더기 끝) + 룬 장식
  const robe = () => {
    ctx.beginPath(); ctx.moveTo(-60, -222); ctx.quadraticCurveTo(-140, -110, -128, 6);
    for (let i = 0; i <= 10; i++) { const x = -128 + i * 25.6, d = (i % 2 ? -26 : 12) + Math.sin(t * 4 + i) * 7 - (i % 3 === 1 ? 12 : 0); ctx.lineTo(x, d); }
    ctx.quadraticCurveTo(140, -110, 60, -222); ctx.closePath();
  };
  shaded(ctx, robe, P.a, [-140, -222, 280, 240], { rim: rgba(P.e, 0.9), rw: 22, lo: 0.6,
    tex: () => {
      ctx.fillStyle = rgba(P.b, 0.7); ctx.beginPath(); ctx.moveTo(-14, -210); ctx.lineTo(14, -210); ctx.lineTo(40, 20); ctx.lineTo(-40, 20); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(P.b, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-90 + i * 55, -150 + i * 8); ctx.quadraticCurveTo(-80 + i * 55, -60, -96 + i * 55, 10); ctx.stroke(); }
    } });
  // 망토 가장자리 룬(빛나는 점선)
  for (let i = 0; i < 6; i++) { const y = -190 + i * 32; glowLine(ctx, [[-6, y], [6, y + 8], [-6, y + 16]], P.e, 3, 0.6 + 0.4 * Math.sin(t * 3 + i)); }
  // 해골 허리띠 장식
  ctx.fillStyle = sh(P.b, -0.3); ctx.fillRect(-70, -104, 140, 16); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-70, -104, 140, 16);
  // 뼈 어깨받이(가시)
  [[-62, -206, -1], [62, -206, 1]].forEach(([x, y, d]) => {
    const p = () => { ctx.beginPath(); ctx.ellipse(x, y, 46, 26, d * 0.25, 0, TAU); }; shaded(ctx, p, '#e9e4d6', [x - 46, y - 26, 92, 52], { rw: 8, lw: 4, rim: rgba(P.e, 0.8) });
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(x + d * (-16 + i * 16), y - 20); ctx.rotate(d * (0.2 + i * 0.2)); const s = () => { ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(0, -26 - i * 4); ctx.lineTo(6, 4); ctx.closePath(); }; shaded(ctx, s, '#d9d2bf', [-6, -34, 12, 38], { rw: 4, lw: 2.5 }); ctx.restore(); }
  });
  // 지팡이(앞 손) — 비틀린 나무 + 떠도는 구슬 + 도는 룬 조각
  ctx.save(); ctx.translate(-96, -130); ctx.rotate(-0.15 - up * 0.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(0, 130); ctx.bezierCurveTo(-8, 60, 8, -20, 0, -110); ctx.stroke();
  const wg = ctx.createLinearGradient(-6, 0, 6, 0); wg.addColorStop(0, '#8a5a32'); wg.addColorStop(1, '#4a2c16'); ctx.strokeStyle = wg; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -105); ctx.quadraticCurveTo(-30, -130, -18, -168); ctx.moveTo(0, -105); ctx.quadraticCurveTo(30, -130, 18, -168); ctx.stroke();
  const oy = -150 + Math.sin(t * 3) * 5, orr = 20 + up * 8;
  glow(ctx, 0, oy, 90 + up * 60, P.e, 0.7);
  const orb = () => blob(ctx, 0, oy, orr, orr);
  shaded(ctx, orb, P.e, [-orr, oy - orr, orr * 2, orr * 2], { hi: 0.85, lo: 0.25, rim: 'rgba(255,255,255,.9)', rw: 6, lw: 3.5,
    tex: () => { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, oy, orr * 0.6, t * 3, t * 3 + 3); ctx.stroke(); } });
  for (let i = 0; i < 5; i++) { const a = t * 2 + i / 5 * TAU, x = Math.cos(a) * 44, y = oy + Math.sin(a) * 16; ctx.fillStyle = rgba(P.e, 0.9); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-4, -6, 8, 12); ctx.fillStyle = '#fff'; ctx.fillRect(-1, -4, 2, 8); ctx.restore(); }
  // 뼈 손
  ctx.fillStyle = '#e9e4d6'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-12 + i * 7, -2, 4, 10, 0.2, 0, TAU); ctx.fill(); ink(ctx, 2); }
  ctx.restore();
  // 두건(깊은 그림자) + 해골 얼굴
  const hood = () => { ctx.beginPath(); ctx.moveTo(-78, -200); ctx.quadraticCurveTo(-90, -316, 4, -326); ctx.quadraticCurveTo(70, -320, 82, -250); ctx.quadraticCurveTo(84, -215, 70, -196); ctx.closePath(); };
  shaded(ctx, hood, P.b, [-90, -326, 174, 130], { rim: rgba(P.e, 0.9), rw: 16 });
  ctx.fillStyle = '#0b0418'; blob(ctx, -8, -246, 56, 52); ctx.fill();
  const skull = () => { ctx.beginPath(); ctx.moveTo(-50, -262); ctx.quadraticCurveTo(-50, -300, -8, -300); ctx.quadraticCurveTo(36, -300, 36, -262); ctx.quadraticCurveTo(36, -238, 22, -230); ctx.lineTo(20, -212); ctx.lineTo(-34, -212); ctx.lineTo(-36, -230); ctx.quadraticCurveTo(-50, -238, -50, -262); ctx.closePath(); };
  shaded(ctx, skull, '#e9e4d6', [-50, -300, 86, 88], { lx: 0.25, rim: rgba(P.e, 0.7), rw: 10, lw: 4,
    tex: () => { ctx.strokeStyle = 'rgba(80,60,40,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, -298); ctx.lineTo(4, -282); ctx.lineTo(12, -272); ctx.stroke(); } });
  ctx.fillStyle = '#0b0418'; [[-28, -260, 0.25], [12, -260, -0.25]].forEach(([x, y, a]) => { blob(ctx, x, y, 14, 11, a); ctx.fill(); });
  [[-28, -259], [12, -259]].forEach(([x, y]) => { ctx.fillStyle = P.e; blob(ctx, x, y, 5 + up * 2, 5 + up * 2); ctx.fill(); ctx.fillStyle = '#fff'; blob(ctx, x - 1, y - 1, 2, 2); ctx.fill(); glow(ctx, x, y, 28 + up * 20, P.e, 0.9); });
  ctx.fillStyle = '#0b0418'; ctx.beginPath(); ctx.moveTo(-10, -246); ctx.lineTo(-4, -234); ctx.lineTo(-16, -234); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8f5ec'; for (let i = 0; i < 5; i++) { ctx.fillRect(-30 + i * 10, -226, 8, 12 + up * 6); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(-30 + i * 10, -226, 8, 12 + up * 6); }
  // 뿔 왕관(검은 쇠 + 보석)
  ctx.save(); ctx.translate(-6, -316);
  const cr = () => { ctx.beginPath(); ctx.moveTo(-54, 10); ctx.lineTo(-64, -42); ctx.lineTo(-36, -12); ctx.lineTo(-18, -56); ctx.lineTo(0, -16); ctx.lineTo(18, -56); ctx.lineTo(36, -12); ctx.lineTo(64, -42); ctx.lineTo(54, 10); ctx.closePath(); };
  shaded(ctx, cr, '#4a4560', [-64, -56, 128, 66], { hi: 0.5, rim: rgba(P.e, 1), rw: 10, lw: 4 });
  ctx.fillStyle = P.e; blob(ctx, 0, -6, 8, 9); ctx.fill(); ink(ctx, 2.5); glow(ctx, 0, -6, 30, P.e, 0.8);
  ctx.restore();
  ctx.restore();
}

const KINDS = { golem, slime, octo, dragon, lich };
export function drawBoss(ctx, b, x, y, t) {
  const f = KINDS[b.type]; if (!f) return;
  ctx.save();
  const shake = b.hitT > 0 ? Math.sin(t * 90) * 9 * b.hitT * 3 : 0;
  ctx.translate(x + shake, y); ctx.scale(b.s * 0.9, b.s * 0.9);   // 새 그림이 예전보다 키가 커서 조금 줄임
  // 발밑: 속성 빛 웅덩이 + 진한 그림자
  glow(ctx, 0, 0, 230, b.pal.e === '#2b1747' ? b.pal.a : b.pal.e, 0.28 + (b.wind || 0) * 0.3);
  const sg = ctx.createRadialGradient(0, 4, 10, 0, 4, 170); sg.addColorStop(0, 'rgba(20,8,40,.5)'); sg.addColorStop(1, 'rgba(20,8,40,0)');
  ctx.fillStyle = sg; blob(ctx, 0, 6, 170, 22); ctx.fill();
  if (b.hitT > 0) ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 60);
  f(ctx, b, t);
  // 맞으면 하얗게 번쩍
  if (b.hitT > 0) { ctx.globalAlpha = 1; glow(ctx, 0, -160, 220, '#ffffff', Math.min(0.9, b.hitT * 2.5)); }
  ctx.restore();
}
