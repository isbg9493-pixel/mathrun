// 🐲 스테이지 보스 그리기(2026-12-20) — 그림 파일 없이 캔버스 도형으로 그린다(모두 새로 지은 몽몽섬 보스).
// drawBoss(ctx, b, x, y, t): (x, y) = 보스 발밑 가운데(땅), 왼쪽(달리는 친구 쪽)을 본다.
// b = { type, pal: {a 몸, b 어두운, c 밝은, e 눈빛}, s 크기(1 = 키 약 260px), wind 공격 준비 0~1, hitT 맞음 반짝, hp }
// 종류: golem 바위 거인 · slime 젤리 왕 · octo 문어 대왕 · dragon 불꽃 용 · lich 그림자 마왕

const TAU = Math.PI * 2;
function grad(ctx, x0, y0, x1, y1, c0, c1) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }
function blob(ctx, cx, cy, rx, ry) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const INK = '#2b1747';
function line(ctx, w) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
function eye(ctx, x, y, r, col, look = -0.35) {   // 눈: 흰자 + 빛나는 눈동자(왼쪽을 봄)
  ctx.fillStyle = '#fff'; blob(ctx, x, y, r, r * 1.1); ctx.fill(); line(ctx, 3);
  ctx.fillStyle = col; blob(ctx, x + r * look, y + r * 0.1, r * 0.55, r * 0.65); ctx.fill();
  ctx.fillStyle = '#fff'; blob(ctx, x + r * look - r * 0.15, y - r * 0.2, r * 0.18, r * 0.18); ctx.fill();
}
function brow(ctx, x, y, w, ang) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = INK; rrect(ctx, -w / 2, -4, w, 8, 4); ctx.fill(); ctx.restore(); }
function crown(ctx, x, y, w) {
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(x - w / 2, y);
  [[-0.5, -0.9], [-0.25, -0.35], [0, -1.1], [0.25, -0.35], [0.5, -0.9]].forEach(([u, v]) => ctx.lineTo(x + u * w, y + v * w * 0.55));
  ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill(); line(ctx, 3);
  ctx.fillStyle = '#ff5f9e'; blob(ctx, x, y - w * 0.2, w * 0.08, w * 0.08); ctx.fill();
  ctx.fillStyle = '#4dabf7'; blob(ctx, x - w * 0.28, y - w * 0.12, w * 0.06, w * 0.06); ctx.fill(); blob(ctx, x + w * 0.28, y - w * 0.12, w * 0.06, w * 0.06); ctx.fill();
}

function golem(ctx, b, t) {
  const P = b.pal, sw = Math.sin(t * 2.2), up = b.wind;
  // 뒷팔
  ctx.save(); ctx.translate(40, -150); ctx.rotate(0.3 + sw * 0.15);
  ctx.fillStyle = P.b; rrect(ctx, -26, 0, 52, 70, 18); ctx.fill(); line(ctx, 4); blob(ctx, 0, 92, 34, 30); ctx.fill(); line(ctx, 4); ctx.restore();
  // 다리
  ctx.fillStyle = P.b; rrect(ctx, -60, -62, 48, 62, 14); ctx.fill(); line(ctx, 4); rrect(ctx, 14, -62, 48, 62, 14); ctx.fill(); line(ctx, 4);
  // 몸통
  ctx.fillStyle = grad(ctx, 0, -200, 0, -50, P.c, P.a); rrect(ctx, -95, -205, 190, 150, 40); ctx.fill(); line(ctx, 5);
  ctx.strokeStyle = P.b; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-40, -190); ctx.lineTo(-20, -150); ctx.lineTo(-45, -120); ctx.moveTo(50, -180); ctx.lineTo(30, -140); ctx.stroke();
  // 가슴 빛 돌
  ctx.fillStyle = P.e; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4); ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(16, -128); ctx.lineTo(0, -106); ctx.lineTo(-16, -128); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; line(ctx, 3);
  // 이끼·수정
  ctx.fillStyle = P.m || '#69db7c'; blob(ctx, 60, -205, 34, 12); ctx.fill(); blob(ctx, -70, -200, 24, 9); ctx.fill();
  // 머리(몸 왼쪽 위로 쑥 — 앞을 봄)
  const hy = -240 + Math.sin(t * 3) * 3;
  ctx.fillStyle = grad(ctx, 0, hy - 40, 0, hy + 40, P.c, P.a); rrect(ctx, -110, hy - 42, 120, 84, 26); ctx.fill(); line(ctx, 5);
  ctx.fillStyle = P.e; ctx.shadowColor = P.e; ctx.shadowBlur = 16;
  rrect(ctx, -92, hy - 8, 30, 12, 5); ctx.fill(); rrect(ctx, -48, hy - 8, 30, 12, 5); ctx.fill(); ctx.shadowBlur = 0;
  brow(ctx, -77, hy - 20, 34, 0.25); brow(ctx, -33, hy - 20, 34, -0.2);
  ctx.fillStyle = INK; rrect(ctx, -82, hy + 16, 50, 8, 4); ctx.fill();
  // 앞팔: 공격 준비 때 주먹을 번쩍
  ctx.save(); ctx.translate(-70, -170); ctx.rotate(0.15 + sw * 0.12 - up * 1.9);
  ctx.fillStyle = P.a; rrect(ctx, -28, 0, 56, 74, 20); ctx.fill(); line(ctx, 4);
  ctx.fillStyle = grad(ctx, 0, 70, 0, 130, P.c, P.a); blob(ctx, 0, 100, 42, 38); ctx.fill(); line(ctx, 5); ctx.restore();
}

function slime(ctx, b, t) {
  const P = b.pal, w = Math.sin(t * 3.4), sq = b.wind * 0.18;
  const rx = 130 * (1 + w * 0.04 + sq), ry = 150 * (1 - w * 0.04 - sq);
  // 그림자 몸
  ctx.fillStyle = grad(ctx, 0, -ry * 2, 0, 0, P.c, P.a);
  ctx.beginPath(); ctx.moveTo(-rx, 0);
  ctx.bezierCurveTo(-rx * 1.05, -ry * 1.2, -rx * 0.55, -ry * 2, 0, -ry * 2); ctx.bezierCurveTo(rx * 0.55, -ry * 2, rx * 1.05, -ry * 1.2, rx, 0);
  for (let i = 0; i <= 6; i++) { const u = 1 - i / 6; ctx.lineTo(-rx + (1 - u) * rx * 2, Math.sin(i * 1.7 + t * 4) * 4); }
  ctx.closePath(); ctx.fill(); line(ctx, 5);
  // 반짝 하이라이트
  ctx.fillStyle = 'rgba(255,255,255,.55)'; blob(ctx, -rx * 0.45, -ry * 1.45, rx * 0.16, ry * 0.26); ctx.fill(); blob(ctx, -rx * 0.22, -ry * 1.7, rx * 0.06, ry * 0.08); ctx.fill();
  // 몸 속 방울
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 5; i++) { blob(ctx, Math.sin(i * 2.1) * rx * 0.6, -ry * (0.3 + (i * 0.27 + t * 0.15) % 1.3), 6 + i % 3 * 3, 6 + i % 3 * 3); ctx.fill(); }
  // 눈·입
  eye(ctx, -rx * 0.42, -ry * 1.05, 26, P.e); eye(ctx, rx * 0.05, -ry * 1.08, 26, P.e);
  brow(ctx, -rx * 0.42, -ry * 1.35, 40, 0.3); brow(ctx, rx * 0.05, -ry * 1.37, 40, -0.3);
  ctx.fillStyle = INK; if (b.wind > 0.3) { blob(ctx, -rx * 0.2, -ry * 0.62, 24, 22 * b.wind); ctx.fill(); } else { ctx.beginPath(); ctx.arc(-rx * 0.2, -ry * 0.72, 22, 0.15, Math.PI - 0.15); line(ctx, 5); }
  crown(ctx, 0, -ry * 1.96, 110);
}

function octo(ctx, b, t) {
  const P = b.pal, hy = -170 + Math.sin(t * 2) * 6;
  // 다리 8개(뒤 4개 어둡게, 앞 4개 밝게) — 마디마다 물결
  const leg = (bx, dir, ph, col, w0) => {
    let x = bx, y = hy + 50, a = Math.PI / 2 + dir * 0.6;
    const pts = [[x, y]];
    for (let i = 0; i < 12; i++) { a += Math.sin(t * 3 + ph + i * 0.55) * 0.22 - dir * 0.03 - (b.wind > 0 && dir < 0 ? b.wind * 0.08 : 0); x += Math.cos(a) * 15; y += Math.sin(a) * 15; if (y > -6) { y = -6; a -= 0.3 * dir; } pts.push([x, y]); }
    for (let i = 1; i < pts.length; i++) { const k = 1 - i / pts.length; ctx.strokeStyle = INK; ctx.lineWidth = w0 * k + 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...pts[i - 1]); ctx.lineTo(...pts[i]); ctx.stroke(); }
    for (let i = 1; i < pts.length; i++) { const k = 1 - i / pts.length; ctx.strokeStyle = col; ctx.lineWidth = w0 * k + 2; ctx.beginPath(); ctx.moveTo(...pts[i - 1]); ctx.lineTo(...pts[i]); ctx.stroke(); }
    ctx.fillStyle = P.c; for (let i = 2; i < pts.length; i += 2) { blob(ctx, pts[i][0], pts[i][1] + 3, 4 * (1 - i / pts.length) + 2, 3); ctx.fill(); }
  };
  [[-60, -1, 0], [-20, -0.5, 1.3], [30, 0.5, 2.6], [70, 1, 3.9]].forEach(([x, d, p]) => leg(x, d, p, P.b, 30));
  // 머리(몸통)
  ctx.fillStyle = grad(ctx, 0, hy - 150, 0, hy + 60, P.c, P.a);
  ctx.beginPath(); ctx.ellipse(10, hy - 40, 115, 120, -0.15, 0, TAU); ctx.fill(); line(ctx, 5);
  ctx.fillStyle = P.b; [[60, -110, 14], [90, -60, 10], [30, -140, 9], [-20, -125, 7]].forEach(([x, y, r]) => { blob(ctx, x, hy + y, r, r); ctx.fill(); });
  eye(ctx, -50, hy - 20, 28, P.e); eye(ctx, 20, hy - 25, 28, P.e);
  brow(ctx, -50, hy - 54, 44, 0.35); brow(ctx, 20, hy - 59, 44, -0.25);
  ctx.fillStyle = P.b; blob(ctx, -20, hy + 34, 20, b.wind > 0.3 ? 18 : 10); ctx.fill(); line(ctx, 3);
  [[-80, -0.9, 0.7], [-40, -0.6, 2], [10, 0.2, 3.3], [50, 0.7, 4.4]].forEach(([x, d, p]) => leg(x, d, p, P.a, 34));
}

function dragon(ctx, b, t) {
  const P = b.pal, fl = Math.sin(t * 5), op = b.wind;
  // 꼬리
  ctx.strokeStyle = INK; ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(60, -70); ctx.quadraticCurveTo(170, -40 + Math.sin(t * 2) * 20, 150, -150 + Math.sin(t * 2) * 20); ctx.stroke();
  ctx.strokeStyle = P.a; ctx.lineWidth = 26; ctx.stroke();
  ctx.fillStyle = P.b; ctx.beginPath(); const tx = 150, ty = -150 + Math.sin(t * 2) * 20; ctx.moveTo(tx - 16, ty); ctx.lineTo(tx + 6, ty - 40); ctx.lineTo(tx + 18, ty + 4); ctx.closePath(); ctx.fill(); line(ctx, 3);
  // 날개(뒤)
  const wingF = (ox, oy, col, sc) => {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(-0.2 + fl * 0.35); ctx.scale(sc, sc);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(40, -150); ctx.lineTo(150, -120);
    ctx.quadraticCurveTo(130, -80, 150, -50); ctx.quadraticCurveTo(110, -40, 120, -10); ctx.quadraticCurveTo(70, -20, 60, 10); ctx.closePath(); ctx.fill(); line(ctx, 4);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(40, -150); ctx.lineTo(60, 10); ctx.moveTo(40, -150); ctx.lineTo(120, -10); ctx.moveTo(40, -150); ctx.lineTo(150, -50); ctx.stroke(); ctx.restore();
  };
  wingF(20, -150, P.b, 1.05);
  // 뒷다리·몸
  ctx.fillStyle = P.b; rrect(ctx, 20, -70, 46, 70, 18); ctx.fill(); line(ctx, 4);
  ctx.fillStyle = grad(ctx, 0, -190, 0, -40, P.c, P.a); blob(ctx, 10, -105, 105, 72); ctx.fill(); line(ctx, 5);
  ctx.fillStyle = P.y || '#ffe8a3'; blob(ctx, -30, -82, 60, 36); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-80 + i * 26, -100); ctx.lineTo(-75 + i * 26, -55); ctx.stroke(); }
  ctx.fillStyle = P.a; rrect(ctx, -60, -60, 46, 60, 18); ctx.fill(); line(ctx, 4);
  // 목·머리(왼쪽 위)
  ctx.strokeStyle = INK; ctx.lineWidth = 82; ctx.beginPath(); ctx.moveTo(-30, -130); ctx.quadraticCurveTo(-80, -170, -92, -215); ctx.stroke();
  ctx.strokeStyle = P.a; ctx.lineWidth = 72; ctx.stroke();
  ctx.save(); ctx.translate(-104, -232 + Math.sin(t * 3) * 4); ctx.rotate(-0.1 - op * 0.15); ctx.scale(1.45, 1.45);
  // 뿔
  ctx.fillStyle = P.y || '#ffe8a3'; ctx.beginPath(); ctx.moveTo(20, -30); ctx.quadraticCurveTo(60, -60, 75, -90); ctx.quadraticCurveTo(45, -55, 36, -18); ctx.closePath(); ctx.fill(); line(ctx, 3);
  ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(25, -70, 28, -96); ctx.quadraticCurveTo(10, -66, 12, -30); ctx.closePath(); ctx.fill(); line(ctx, 3);
  // 아래턱(입 벌림)
  ctx.save(); ctx.translate(-10, 18); ctx.rotate(op * 0.45);
  ctx.fillStyle = P.b; rrect(ctx, -75, -10, 90, 26, 12); ctx.fill(); line(ctx, 4);
  ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-66 + i * 18, -10); ctx.lineTo(-60 + i * 18, -22); ctx.lineTo(-54 + i * 18, -10); ctx.fill(); } ctx.restore();
  // 위 머리·주둥이
  ctx.fillStyle = grad(ctx, 0, -40, 0, 30, P.c, P.a); ctx.beginPath(); ctx.moveTo(40, -36); ctx.quadraticCurveTo(-20, -48, -90, -10); ctx.quadraticCurveTo(-96, 14, -70, 18); ctx.lineTo(40, 22); ctx.quadraticCurveTo(62, -8, 40, -36); ctx.closePath(); ctx.fill(); line(ctx, 5);
  ctx.fillStyle = INK; blob(ctx, -78, -6, 5, 4); ctx.fill();
  ctx.fillStyle = P.e; ctx.shadowColor = P.e; ctx.shadowBlur = 14; blob(ctx, 6, -16, 13, 9); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = INK; blob(ctx, 2, -16, 4, 8); ctx.fill();
  brow(ctx, 4, -30, 34, 0.35);
  if (op > 0.2) { ctx.globalAlpha = op; ctx.fillStyle = P.e; ctx.shadowColor = P.e; ctx.shadowBlur = 24; blob(ctx, -96, 8, 14 * op + 4, 14 * op + 4); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
  else { ctx.fillStyle = 'rgba(200,200,200,.5)'; blob(ctx, -100 - (t * 30 % 30), -14 - (t * 30 % 30) * 0.4, 6, 6); ctx.fill(); }
  ctx.restore();
  wingF(-10, -140, P.a, 0.9);
}

function lich(ctx, b, t) {
  const P = b.pal, fy = -30 + Math.sin(t * 2.2) * 10, up = b.wind;
  ctx.save(); ctx.translate(0, fy);
  // 기운
  ctx.globalAlpha = 0.25; ctx.fillStyle = P.e; blob(ctx, 0, -130, 150, 150); ctx.fill(); ctx.globalAlpha = 1;
  // 망토(아래 물결)
  ctx.fillStyle = grad(ctx, 0, -220, 0, 0, P.a, P.b);
  ctx.beginPath(); ctx.moveTo(-50, -210); ctx.quadraticCurveTo(-120, -100, -110, 0);
  for (let i = 0; i <= 8; i++) { const x = -110 + i * 27.5; ctx.lineTo(x, (i % 2 ? -18 : 6) + Math.sin(t * 4 + i) * 6); }
  ctx.quadraticCurveTo(120, -100, 50, -210); ctx.closePath(); ctx.fill(); line(ctx, 5);
  ctx.strokeStyle = P.c; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -200); ctx.lineTo(0, -20); ctx.stroke();
  // 지팡이(앞 손)
  ctx.save(); ctx.translate(-80, -120); ctx.rotate(-0.15 - up * 0.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 110); ctx.lineTo(0, -110); ctx.stroke(); ctx.strokeStyle = '#a5794b'; ctx.lineWidth = 7; ctx.stroke();
  ctx.fillStyle = P.e; ctx.shadowColor = P.e; ctx.shadowBlur = 24 + up * 20; blob(ctx, 0, -124, 18 + up * 6, 18 + up * 6); ctx.fill(); ctx.shadowBlur = 0; line(ctx, 3);
  ctx.fillStyle = '#e9ecef'; blob(ctx, 0, 0, 14, 12); ctx.fill(); line(ctx, 3); ctx.restore();
  // 두건·해골 얼굴
  ctx.fillStyle = P.b; ctx.beginPath(); ctx.moveTo(-70, -200); ctx.quadraticCurveTo(-75, -300, 0, -305); ctx.quadraticCurveTo(75, -300, 70, -200); ctx.closePath(); ctx.fill(); line(ctx, 5);
  ctx.fillStyle = '#f1f3f5'; blob(ctx, -8, -240, 44, 46); ctx.fill(); line(ctx, 4);
  ctx.fillStyle = INK; blob(ctx, -26, -246, 14, 16); ctx.fill(); blob(ctx, 10, -246, 14, 16); ctx.fill();
  ctx.fillStyle = P.e; ctx.shadowColor = P.e; ctx.shadowBlur = 14; blob(ctx, -28, -244, 5, 6); ctx.fill(); blob(ctx, 8, -244, 5, 6); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-10, -228); ctx.lineTo(-4, -218); ctx.lineTo(-16, -218); ctx.fill();
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#fff'; rrect(ctx, -30 + i * 11, -208, 9, 10, 2); ctx.fill(); line(ctx, 2); }
  crown(ctx, -6, -290, 80);
  ctx.restore();
}

const KINDS = { golem, slime, octo, dragon, lich };
export function drawBoss(ctx, b, x, y, t) {
  const f = KINDS[b.type]; if (!f) return;
  ctx.save();
  const shake = b.hitT > 0 ? Math.sin(t * 90) * 9 * b.hitT * 3 : 0;
  ctx.translate(x + shake, y); ctx.scale(b.s, b.s);
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,.25)'; blob(ctx, 0, 6, 150, 18); ctx.fill();
  if (b.hitT > 0) ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 60);
  f(ctx, b, t);
  ctx.restore();
}
