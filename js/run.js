// 달리기 한 판 — 캔버스 게임 + 문제 구간(슬로모션 · 정답 젤리)
// 밖에서 쓰는 것: atlasReady, startRun(opts), pauseRun(bool), stopRun()
import { drawRig, drawRef, refRatio, hasRig, rigReady, poseRun, poseJump } from './rig.js';
import { ATLAS, STEP, PAGES } from './atlas.js';
import { THEMES, ELEMENTS, BOSSES, BOSS } from './data.js';
import { drawBoss } from './boss.js';
import { check, pretty } from './engine.js';
import { sfx } from './sfx.js';

// 그림 장(여러 장): ATLAS[이름][4] = 장 번호
const IMGS = PAGES.map((p) => { const i = new Image(); i.src = p; return i; });
export const atlasReady = Promise.all([rigReady, ...IMGS.map((i) => new Promise((res) => { if (i.complete) res(); else { i.onload = res; i.onerror = res; } }))]);
const img = IMGS[0];

const $ = (id) => document.getElementById(id);
// 대시 단추(2026-12-20): 짧게 확 빨라지고 그동안 장애물을 부수며 지나감, 쿨타임 동안 단추가 차오름
// 대시 단추(광호 요청, 2026-12-20 두 번째): 속도만 올라감(무적 아님 — 부딪히면 다침), 꾹 눌러도 한 번, 쿨타임 1초
const DASH_T = 0.7, DASH_CD = 1, DASH_MUL = 1.8;
// 캐릭터 고유 스킬 = 무적 + 속성 이펙트 + 대시(빨라짐·장애물 부숨)를 SKILL_T 초 동안. 직업 효과(회복·방패·자석 등)는 그 위에 더해짐
const SKILL_T = 4;
const STRIDE = 78;   // 한 걸음에 달리는 거리(px) — 걸음마다 컷이 바뀌고 몸이 한 번 튄다
const GRAV = 2600, JUMP1 = -900, JUMP2 = -800, PH = 92, PSLIDE = 44;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let G = null, raf = 0, ctx = null, cv = null;
let W = 960, H = 540, GY = 454, PX = 190, scale = 1;

function fit() {
  if (!cv) return;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const asp = r.width / r.height;
  W = Math.max(720, 540 * asp); H = W / asp;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  scale = cv.width / W; GY = H - 86; PX = Math.max(130, W * 0.2);
}

// ───────── 그리기 도우미 ─────────
// 테두리 두른 그림(2026-12-20): 젤리·코인·별이 배경과 섞여 안 보였다 → 그림 둘레에 진한 잉크 선 + 하얀 선을 두른
// 그림을 한 번 만들어 두고(이름·크기마다) 그걸 그린다. 매 프레임 테두리를 새로 그리지 않아 가볍다
const OUT = {};
function outlined(name, h) {
  const key = name + '|' + h; if (OUT[key]) return OUT[key];
  const a = ATLAS[name]; if (!a) return null;
  const K = 2, s = h / a[3], w = a[2] * s, pad = 6, cw = Math.ceil((w + pad * 2) * K), ch = Math.ceil((h + pad * 2) * K);
  const base = document.createElement('canvas'); base.width = cw; base.height = ch;
  const bx = base.getContext('2d'); bx.drawImage(IMGS[a[4] || 0], a[0], a[1], a[2], a[3], pad * K, pad * K, w * K, h * K);
  const tint = (col) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.drawImage(base, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, cw, ch); return c; };
  const ink = tint('#2b1747'), wh = tint('#ffffff');
  const out = document.createElement('canvas'); out.width = cw; out.height = ch; const ox = out.getContext('2d');
  const ring = (c, r) => { for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; ox.drawImage(c, Math.cos(t) * r * K, Math.sin(t) * r * K); } };
  ox.globalAlpha = 0.35; ring(wh, 5.5);   // 바깥 은은한 빛
  ox.globalAlpha = 1; ring(ink, 3.6);      // 잉크 테두리
  ring(wh, 2);                             // 하얀 테두리
  ox.drawImage(base, 0, 0);
  return (OUT[key] = { cv: out, w: w + pad * 2, h: h + pad * 2, pad });
}
// spr 과 같은 자리(가운데 아래 기준)에 테두리 그림을 그림
function sprO(name, x, y, h, o) {
  const q = outlined(name, h); if (!q) return spr(name, x, y, h, o);
  ctx.save(); ctx.translate(x, y);
  if (o && o.rot) ctx.rotate(o.rot);
  if (o) ctx.scale(o.sx || 1, o.sy || 1);
  ctx.drawImage(q.cv, -q.w / 2, -h - q.pad, q.w, q.h); ctx.restore();
}
// 가운데 아래(x, y)가 기준. h = 그릴 높이
function spr(name, x, y, h, o) {
  const a = ATLAS[name]; if (!a) return 0;
  const s = h / a[3], w = a[2] * s;
  if (o) {
    ctx.save(); ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.drawImage(IMGS[a[4] || 0], a[0], a[1], a[2], a[3], -w / 2, -h, w, h);
    ctx.restore();
  } else ctx.drawImage(IMGS[a[4] || 0], a[0], a[1], a[2], a[3], x - w / 2, y - h, w, h);
  return w;
}
const sprW = (name, h) => { const a = ATLAS[name]; return a ? a[2] * h / a[3] : 0; };

// ───────── 코스 만들기 ─────────
const OBS = [['m08', 62], ['m06', 46], ['m07', 58], ['m15', 56]];
function addJelly(x, up, kind = 'jelly') { G.objs.push({ k: kind, x, up }); }
function addObs(x) { const [s, h] = pick(OBS); const w = sprW(s, h); G.objs.push({ k: 'obs', x, up: 0, s, h, w }); return w; }
function addHang(x) { G.objs.push({ k: 'hang', x, up: 56, s: pick(['m16', 'm17']), h: 74, w: 60 }); }
function addItem(x, up, it) { G.objs.push({ k: 'item', x, up, it: it || pick(['heart', 'magnet', 'shield', 'bolt', 'box', 'box']) }); }
const ITEM_SPR = { heart: 'j26', magnet: 'j31', shield: 'j32', bolt: 'j12', box: 'j46' };

const PAT = {
  line(x) { for (let i = 0; i < 7; i++) addJelly(x + i * 48, 34, i === 3 ? 'coin' : 'jelly'); return 380; },
  arc(x) { for (let i = 0; i < 8; i++) addJelly(x + i * 44, 34 + Math.sin(i / 7 * Math.PI) * 130, i === 4 ? 'star' : 'jelly'); return 400; },
  rock(x) {
    const w = addObs(x + 230);
    for (let i = 0; i < 7; i++) addJelly(x + 230 - 150 + i * 50, 40 + Math.sin(i / 6 * Math.PI) * 135);
    return 500 + w * 0.5;
  },
  hang(x) { addHang(x + 240); for (let i = 0; i < 7; i++) addJelly(x + 90 + i * 50, 22, i % 3 === 1 ? 'coin' : 'jelly'); return 500; },
  plat(x) {
    G.objs.push({ k: 'plat', x: x + 260, up: 150, w: 210 });
    for (let i = 0; i < 4; i++) addJelly(x + 185 + i * 50, 190, 'coin');
    if (Math.random() < 0.45) addItem(x + 260, 250);
    for (let i = 0; i < 5; i++) addJelly(x + 60 + i * 50, 34);
    return 560;
  },
  pad(x) {
    G.objs.push({ k: 'pad', x: x + 130, up: 0 });
    for (let i = 0; i < 9; i++) addJelly(x + 170 + i * 48, 120 + Math.sin(i / 8 * Math.PI) * 190, i % 2 ? 'star' : 'coin');
    return 640;
  },
  item(x) { addItem(x + 140, 130); for (let i = 0; i < 4; i++) addJelly(x + 40 + i * 48, 34); return 300; },
  twin(x) { addObs(x + 220); addHang(x + 520); for (let i = 0; i < 5; i++) addJelly(x + 420 + i * 48, 22); return 760; },
  stair(x) {
    G.objs.push({ k: 'plat', x: x + 220, up: 120, w: 190 }); G.objs.push({ k: 'plat', x: x + 520, up: 230, w: 190 });
    for (let i = 0; i < 3; i++) { addJelly(x + 170 + i * 50, 160, 'coin'); addJelly(x + 470 + i * 50, 270, 'star'); }
    addObs(x + 420);
    return 820;
  },
};
function spawnChunk() {
  const d = G.done;                      // 푼 문제 수가 늘수록 어려운 모양이 섞인다
  const bag = ['line', 'arc', 'rock', 'hang', 'plat', 'rock', 'hang', 'item'];
  if (d >= 1) bag.push('pad', 'plat');
  if (d >= 3) bag.push('twin', 'stair');
  if (d >= 6) bag.push('twin', 'stair', 'rock');
  let p = pick(bag);
  if (p === G.lastPat) p = pick(bag);
  if (G.hp < G.st.maxHp * 0.4 && Math.random() < 0.5) { addItem(G.spawnX + 120, 120, 'heart'); G.spawnX += 220; }   // 힘들 때는 하트가 자주
  G.lastPat = p;
  G.spawnX += PAT[p](G.spawnX) + rnd(40, 120);
}

// ───────── 한 판 시작 ─────────
export function startRun(o) {
  stopRun();
  cv = $('cv'); ctx = cv.getContext('2d'); fit();
  const st = o.st;
  G = {
    o, st, qs: o.qs, qi: 0, done: 0, firstOk: 0, log: [],
    phase: 'run', t: 0, ts: 1, cam: 0, speed: 330, spawnX: 700, objs: [], parts: [], lastPat: '',
    hp: st.maxHp, score: 0, coins: 0, jellies: 0, combo: 0, maxCombo: 0, eatN: 0,
    feverN: 0, feverT: 0, fevers: 0, feverWait: false, magnetT: 0, dashT: 0, shields: st.shields, inv: 0,
    nextAsk: 4.5, theme: o.themeIdx % THEMES.length, flash: 0, shake: 0, revived: false, contUsed: false,
    p: { y: GY, vy: 0, ground: true, jumps: 0, slide: false, ox: 0, land: 0, pety: GY }, leap: null, goal: null, paused: false, ended: false,
    tries: 0, askT: 0, busy: false, efx: [], bshots: [], boss: null, boostT: 0, boostCd: 0, lines: [], el: ELEMENTS[o.el] || ELEMENTS.light, sp: st.sp0 || 0, flyT: 0, giantT: 0, skills: 0,
  };
  const jb = o.job; $('skillName').textContent = jb ? jb.skill : '';
  if (jb && o.paintIcon) o.paintIcon($('skillIcon'), jb.icon);
  G.p.y = GY;
  hudInit();
  $('qcard').classList.remove('show'); $('answers').classList.remove('show'); $('answers').innerHTML = '';
  let last = performance.now();
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (!G) return;
    if (!G.paused) { if (G.stop > 0) G.stop -= dt; else update(dt); }   // 멈칫 프레임 동안은 그리기만
    render();
  };
  raf = requestAnimationFrame(loop);
}
export function stopRun() { cancelAnimationFrame(raf); raf = 0; G = null; }
export function pauseRun(v) { if (G) G.paused = !!v; }
export const runActive = () => !!G && !G.demo && !G.ended;
window.__run = () => G;   // 점검용

// ───────── 🎬 로비 배경 달리기(2026-12-20) ─────────
// 로비에 가만히 있으면 무작위 스테이지에서 지금 친구가 저절로 달린다(쿠키런 대기 화면처럼). 문제·HUD·소리·점수 없음.
// 그리기는 달리기 한 판과 같은 render() 를 쓰고 움직임만 demoUpdate 가 대신한다(바위는 저절로 점프, 매달린 것은 슬라이드,
// 몇 초마다 고유 스킬 이펙트). 화면을 누르면 점프. startRun 은 stopRun 으로 이걸 끄고, 창(page)으로 가면 stopDemo.
const DEMO_PAT = ['line', 'arc', 'rock', 'hang', 'item', 'line', 'arc', 'rock', 'hang'];
let demoFloor = () => 120;
function demoFit() {
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const asp = r.width / r.height;
  W = Math.max(360, 560 * asp); H = W / asp;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  scale = cv.width / W;
  GY = H - Math.max(70, (demoFloor() + 14) * W / r.width);   // 아래 메뉴 바로 위가 땅
  PX = Math.max(110, W * 0.36);
  if (G && G.p.ground) G.p.y = G.p.pety = GY;
}
export function startDemo(canvas, o) {
  stopRun();
  cv = canvas; ctx = cv.getContext('2d');
  if (o.floor) demoFloor = o.floor;
  demoFit();
  G = {
    o: { cos: {}, ...o }, demo: true, st: { maxHp: 100, jumps: 2, shields: 0 }, qs: [], done: 0, hp: 100,
    phase: 'run', t: 0, ts: 1, cam: 0, speed: 330, spawnX: W * 0.8, objs: [], parts: [], lastPat: '',
    feverT: 0, dashT: 0, boostT: 0, boostCd: 0, inv: 0, magnetT: 0, shields: 0, theme: (o.themeIdx || 0) % THEMES.length, flash: 0, shake: 0,
    p: { y: GY, vy: 0, ground: true, jumps: 0, slide: false, ox: 0, land: 0, pety: GY }, leap: null, goal: null,
    efx: [], bshots: [], boss: null, lines: [], el: ELEMENTS[o.el] || ELEMENTS.light, flyT: 0, giantT: 0, nextFx: 4 + Math.random() * 3,
  };
  let last = performance.now();
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (!G || !G.demo) return;
    // 화면 크기·아래 메뉴 높이가 바뀌면(주소창이 접히거나 글꼴이 늦게 와서) 땅 높이를 다시 맞춤 — 0.5초마다 확인
    if ((G.fitT = (G.fitT || 0) + dt) > 0.5) { G.fitT = 0; const r = cv.getBoundingClientRect(), k = r.width + 'x' + r.height + 'x' + demoFloor(); if (k !== G.fitK) { G.fitK = k; demoFit(); } }
    demoUpdate(dt); render();
  };
  raf = requestAnimationFrame(loop);
}
export function stopDemo() { if (G && G.demo) stopRun(); }
export function demoTap() {
  const p = G && G.demo ? G.p : null; if (!p || p.jumps >= 2) return;
  p.vy = p.jumps ? JUMP2 : JUMP1; p.jumps++; p.ground = false; p.slide = false;
  for (let i = 0; i < 5; i++) part(PX + rnd(-14, 14), p.y, rnd(-60, 60), rnd(-40, 20), 0.35, '#fff', 5);
}
function demoUpdate(dt) {
  G.t += dt;
  const p = G.p;
  for (const k of ['dashT', 'inv', 'flash', 'shake']) if (G[k] > 0) G[k] -= dt;
  G.ts += ((G.dashT > 0 ? 1.6 : 1) - G.ts) * Math.min(1, dt * 4);
  G.cam += G.speed * G.ts * dt;
  while (G.spawnX < G.cam + W + 300) { let k = pick(DEMO_PAT); if (k === G.lastPat) k = pick(DEMO_PAT); G.lastPat = k; G.spawnX += PAT[k](G.spawnX) + rnd(60, 160); }
  // 저절로 피하기: 가장 가까운 바위는 점프(꼭대기에서 넘도록 미리), 매달린 것은 슬라이드
  const px = G.cam + PX;
  let near = null;
  for (const o of G.objs) if ((o.k === 'obs' || o.k === 'hang') && !o.hit && o.x + (o.w || 40) / 2 > px - 20 && (!near || o.x < near.x)) near = o;
  const d = near ? near.x - px : 1e9;
  if (near && near.k === 'obs' && p.ground && d < 108 * G.ts + 14) { p.vy = JUMP1; p.ground = false; p.jumps = 1; }
  p.slide = p.ground && !!near && near.k === 'hang' && d < 150 * G.ts && d > -50;
  if (G.dashT > 0 && near && d < 60) { near.hit = true; near.fly = 1; burst(near.x - G.cam, GY - near.up - 30, G.el.c[2], 12); debris(near.x - G.cam, GY - near.up - 30); }
  if (!p.ground) {
    p.vy += GRAV * dt; p.y += p.vy * dt;
    if (p.y >= GY) { if (p.vy > 650) dust(PX + p.ox, GY); p.y = GY; p.vy = 0; p.ground = true; p.jumps = 0; p.land = 0.1; }
  }
  if (p.land > 0) p.land -= dt;
  p.pety += (p.y - p.pety) * Math.min(1, dt * 7);
  // 몇 초마다 고유 스킬 뽐내기(속성 이펙트 + 빨리 달리기)
  G.nextFx -= dt;
  if (G.nextFx <= 0 && p.ground) { skillFx(); G.flash = 0.12; G.dashT = 2.2; G.inv = 2.4; G.nextFx = rnd(9, 13); }
  // 젤리·코인·별·아이템은 닿으면 사라짐(점수 없음)
  for (const o of G.objs) {
    const sx = o.x - G.cam, oy = GY - o.up;
    if (o.fly) { o.x += 900 * dt; o.up += 700 * dt; continue; }
    if ((o.k === 'jelly' || o.k === 'coin' || o.k === 'star' || o.k === 'item') && Math.abs(sx - PX) < 34 && oy > p.y - (p.slide ? 70 : 130) && oy < p.y + 20) {
      o.dead = true;
      if (o.k !== 'jelly') burst(sx, oy - 20, o.k === 'coin' ? '#ffd43b' : '#fff', o.k === 'item' ? 12 : 5);
    }
  }
  G.objs = G.objs.filter((o) => !o.dead && o.x - G.cam > -300 && o.up < 900);
  for (const q of G.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (!q.txt) q.vy += (q.g ?? 500) * dt; if (q.vr) q.r += q.vr * dt; }
  G.parts = G.parts.filter((q) => q.t < q.life);
  for (const e of G.efx) { e.t += dt; e.x += (e.vx || 0) * dt; e.y += (e.vy || 0) * dt; if (e.g) e.vy += e.g * dt; e.r = (e.r || 0) + (e.vr || 0) * dt; }
  G.efx = G.efx.filter((e) => e.t < e.life);
}

// ───────── 조작 ─────────
function jump() {
  if (!G || G.demo || G.paused || G.phase !== 'run') return;
  const p = G.p;
  if (p.jumps >= G.st.jumps) return;
  p.vy = p.jumps === 0 ? JUMP1 : JUMP2; p.jumps++; p.ground = false; p.slide = false;
  sfx.jump();
  for (let i = 0; i < 5; i++) part(PX + rnd(-14, 14), p.y, rnd(-60, 60), rnd(-40, 20), 0.35, '#fff', 5);
}
function slide(on) { if (!G || G.demo || G.paused) return; if (on && G.phase === 'run' && !G.p.slide) sfx.slide(); G.p.wantSlide = !!on; }

// 💨 대시: 0.9초 동안 1.9배로 달리며 장애물을 부숨. 쿨타임 5초
function dashGo() {
  if (!G || G.demo || G.paused || G.phase !== 'run' || G.boostCd > 0 || G.leap) return;
  if (G.boss && !(G.dashHitT > 0)) { G.dashHitT = 1.2; bossHit(BOSS.dash, PX + G.p.ox + 40, G.p.y - 50, '대시 베기!'); }   // 보스에게는 1.2초에 한 번만
  G.boostT = DASH_T; G.boostCd = DASH_CD; G.shake = 0.12;
  sfx.slide();
  const p = G.p; for (let i = 0; i < 10; i++) part(PX + p.ox - 20, p.y - rnd(0, 60), rnd(-420, -200), rnd(-40, 40), rnd(0.2, 0.4), '#ffffff', rnd(3, 7));
}
// 직업 특수 스킬
function useSkill() {
  if (!G || G.demo || G.paused || G.phase !== 'run' || G.sp < 100 || !G.o.job) return;
  const j = G.o.job, p = G.p, st = G.st;
  G.sp = 0; G.skills++; G.flash = 0.35; sfx.fever();
  skillFx(); hitStop(0.08);
  if (G.boss) bossHit(BOSS.skill, PX + p.ox + 40, p.y - 60, j.skill + '!');
  floatText(W / 2, H * 0.45, j.skill + '!', '#ffe066', 46);
  const ahead = (o) => (o.k === 'obs' || o.k === 'hang') && !o.hit && o.x - G.cam > PX - 40 && o.x - G.cam < W + 500;
  if (j.kind === 'dash') { G.dashT = j.v; G.inv = Math.max(G.inv, j.v + 0.4); }
  else if (j.kind === 'convert') G.objs.forEach((o) => { if (ahead(o)) { burst(o.x - G.cam, GY - o.up - 30, '#ffe066', 10); o.k = 'star'; o.up = 44; } });
  else if (j.kind === 'burst' || j.kind === 'boom') {
    G.objs.forEach((o) => { if (ahead(o)) { o.hit = true; o.fly = 1; G.score += 150; G.coins += 3; burst(o.x - G.cam, GY - o.up - 30, j.kind === 'boom' ? '#ff922b' : '#fff', 14); debris(o.x - G.cam, GY - o.up - 30); } });
    if (j.kind === 'burst') G.magnetT = Math.max(G.magnetT, j.v); else { G.dashT = j.v; G.inv = Math.max(G.inv, j.v + 0.4); }
  }
  else if (j.kind === 'shield') G.shields += j.v;
  else if (j.kind === 'heal') { G.hp = Math.min(st.maxHp, G.hp + j.v); burst(PX, p.y - 50, '#b2f2bb', 24); }
  else if (j.kind === 'fever') startFever();
  else if (j.kind === 'giant') { G.giantT = j.v; G.inv = Math.max(G.inv, j.v + 0.6); }
  else if (j.kind === 'fly') {
    G.flyT = j.v; G.inv = Math.max(G.inv, j.v + 1); p.ground = false; p.on = null; p.jumps = 1;
    for (let x = G.cam + PX + 160, i = 0; x < G.cam + PX + G.speed * j.v; x += 52, i++) addJelly(x, 232 + Math.sin(i / 3) * 26, i % 4 === 0 ? 'star' : 'coin');
  }
  // 모든 친구 공통: 고유 스킬 동안 무적 + 속성 이펙트 꼬리 + 대시(빨라지고 장애물을 부숨)
  const dur = j.kind === 'dash' ? j.v : j.kind === 'giant' || j.kind === 'fly' ? j.v : SKILL_T;
  G.dashT = Math.max(G.dashT, dur); G.inv = Math.max(G.inv, dur + 0.3);
}

// ───────── 🔮 속성 스킬 이펙트(2026-12-20) ─────────
// 광호가 준 참고 그림처럼 한 점에서 뒤로 휘어져 뻗는 날카로운 불꽃 줄기(가장자리·가운데·심 3겹)를 속성 색으로 그리고,
// 속성마다 다른 것(불씨·물방울·얼음 조각·번개·나뭇잎·돌·반짝이·연기·하트)을 함께 흩뿌린다
function streak(x, y, cx, cy, ex, ey, wid, cols) {
  // 끝이 뾰족한 휜 줄기 하나: (x,y) 에서 시작해 (cx,cy) 쪽으로 부풀었다가 (ex,ey) 로 휘어 나감(2차 곡선)
  const n = 18, L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u;
    const px = v * v * x + 2 * v * u * cx + u * u * ex, py = v * v * y + 2 * v * u * cy + u * u * ey;
    let dx = 2 * v * (cx - x) + 2 * u * (ex - cx), dy = 2 * v * (cy - y) + 2 * u * (ey - cy); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const w = wid * Math.sin(Math.min(1, u * 2.6) * Math.PI / 2) * (1 - u) ** 1.1;
    L.push([px - dy * w, py + dx * w]); R.push([px + dy * w * 0.3, py - dx * w * 0.3]);
  }
  const shape = (k) => { ctx.beginPath(); ctx.moveTo(x, y); L.forEach(([px, py], i) => { const [qx, qy] = R[i]; ctx.lineTo(qx + (px - qx) * k, qy + (py - qy) * k); }); for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = cols[0]; shape(1); ctx.fillStyle = cols[1]; shape(0.7); ctx.fillStyle = cols[2]; shape(0.36);
}
// 날개처럼 펼쳐지는 줄기 다발(참고 그림): 한 점에서 앞(오른쪽)으로 살짝 부풀었다가 위·아래로 크게 휘어 뒤(왼쪽)로 뻗는다
function wing(x, y, s, prog, cols, seed) {
  const N = 13;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1) - 0.5, h = Math.abs(Math.sin(seed * 9.1 + i * 3.7)), h2 = Math.abs(Math.sin(seed * 4.3 + i * 7.9));
    const len = s * (0.45 + 0.6 * h) * prog, up = k < 0 ? 1.15 : 0.85;   // 위쪽 줄기를 조금 더 크게(참고 그림처럼)
    const sx = x - s * 0.04 * h2, sy = y + k * s * 0.08;
    const cx = sx - len * 0.35, cy = sy + k * s * 0.95 * up * prog, ex = sx - len, ey = sy + k * s * (0.45 + 0.35 * h2) * up * prog;
    streak(sx, sy, cx, cy, ex, ey, s * (0.035 + 0.075 * h2), cols);
  }
}
function skillFxAt(x, y) {
  const el = G.el;
  G.efx.push({ k: 'wing', x: x + 20, y, t: 0, life: 0.7, s: 220, seed: Math.random() * 10 });
  for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), v = rnd(140, 380); G.efx.push({ k: el.p, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 200, t: 0, life: rnd(0.4, 0.8), s: rnd(6, 12), r: 0, vr: rnd(-8, 8) }); }
}
function skillFx() {
  const el = G.el, p = G.p, x = PX + 30, y = p.y - 56;
  G.flashC = el.c[2];
  G.efx.push({ k: 'wing', x: x + 20, y, t: 0, life: 0.8, s: 320, seed: Math.random() * 10 });
  G.efx.push({ k: 'ring', x, y, t: 0, life: 0.5 });
  floatText(x + 40, y - 90, el.icon, '#fff', 54);
  for (let i = 0; i < 26; i++) {
    const a = rnd(-1.2, 1.2) + (Math.random() < 0.5 ? 0 : Math.PI), v = rnd(140, 460);
    G.efx.push({ k: el.p, x: x + rnd(-20, 40), y: y + rnd(-30, 30), vx: Math.cos(a) * v + 120, vy: Math.sin(a) * v - 60, g: el.p === 'rock' || el.p === 'drop' ? 700 : el.p === 'smoke' || el.p === 'spark' ? -40 : 160, t: 0, life: rnd(0.5, 1.1), s: rnd(6, 14), r: rnd(0, 6), vr: rnd(-8, 8) });
  }
  if (el.p === 'bolt') for (let i = 0; i < 4; i++) G.efx.push({ k: 'zap', x: x + 120 + i * 140, y: 0, t: 0, life: 0.45 + i * 0.05, seed: Math.random() * 100 });
}
// 스킬이 켜져 있는 동안 뒤로 휘날리는 작은 줄기(깜빡이며)
function skillAura(p, t) {
  const el = G.el, x = PX + 6, y = p.y - (G.giantT > 0 ? 90 : 48);
  ctx.globalAlpha = 0.85; wing(x, y, G.giantT > 0 ? 230 : 150, 0.8 + 0.2 * Math.sin(t * 30), el.c, Math.floor(t * 12)); ctx.globalAlpha = 1;
  if (Math.random() < 0.5) G.efx.push({ k: el.p, x: x - rnd(0, 80), y: y + rnd(-30, 30), vx: rnd(-260, -120), vy: rnd(-60, 60), g: 0, t: 0, life: 0.5, s: rnd(4, 9), r: 0, vr: rnd(-6, 6) });
}
function drawEfx(t, back) {
  const el = G.el, C = el.c;
  for (const e of G.efx) {
    if ((e.k === 'wing') !== back) continue;
    const k = e.t / e.life, a = Math.max(0, 1 - k);
    ctx.save(); ctx.globalAlpha = a;
    if (e.k === 'wing') { const pr = Math.min(1, k * 3.5); ctx.translate(e.x - k * 80, e.y); wing(0, 0, e.s * (1 + k * 0.3), pr, C, e.seed); }
    else if (e.k === 'beam') { const k2 = Math.min(1, e.t / e.life * 1.6), hx = e.x + (e.x2 - e.x) * k2, hy = e.y + (e.y2 - e.y) * k2 - Math.sin(k2 * Math.PI) * 60; ctx.strokeStyle = C[1]; ctx.lineWidth = 10 * a + 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.quadraticCurveTo((e.x + hx) / 2, Math.min(e.y, hy) - 50, hx, hy); ctx.stroke(); ctx.fillStyle = C[2]; ctx.beginPath(); ctx.arc(hx, hy, 12, 0, 6.3); ctx.fill(); }
    else if (e.k === 'ring') { ctx.strokeStyle = C[2]; ctx.lineWidth = 10 * a; ctx.beginPath(); ctx.arc(e.x, e.y, 30 + k * 220, 0, 6.3); ctx.stroke(); ctx.strokeStyle = C[1]; ctx.lineWidth = 4 * a; ctx.beginPath(); ctx.arc(e.x, e.y, 20 + k * 170, 0, 6.3); ctx.stroke(); }
    else if (e.k === 'zap') { // 하늘에서 내리꽂는 번개
      const pts = []; let px = e.x, py = -10; const n = 9; for (let i = 0; i <= n; i++) { pts.push([px, py]); py += (GY - 20) / n; px = e.x + Math.sin(e.seed + i * 2.7 + t * 40) * 26; }
      [[C[0], 14], [C[1], 8], [C[2], 3]].forEach(([c, w]) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'miter'; ctx.beginPath(); pts.forEach(([qx, qy], i) => (i ? ctx.lineTo(qx, qy) : ctx.moveTo(qx, qy))); ctx.stroke(); });
    }
    else { ctx.translate(e.x, e.y); ctx.rotate(e.r); const s = e.s * (0.6 + 0.4 * a);
      if (e.k === 'ember') { ctx.fillStyle = C[Math.floor(e.s) % 2 ? 1 : 2]; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.7, 0, 0, s * 0.6); ctx.quadraticCurveTo(-s * 0.7, 0, 0, -s); ctx.fill(); }
      else if (e.k === 'drop') { ctx.fillStyle = C[1]; ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, 6.3); ctx.fill(); ctx.fillStyle = C[2]; ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.18, s * 0.18, 0, 6.3); ctx.fill(); }
      else if (e.k === 'shard') { ctx.fillStyle = C[2]; ctx.strokeStyle = C[0]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.35, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.35, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (e.k === 'bolt') { ctx.strokeStyle = C[1]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(0, s * 0.2); ctx.lineTo(-s * 0.2, -s * 0.2); ctx.lineTo(s, s * 0.4); ctx.stroke(); }
      else if (e.k === 'leaf') { ctx.fillStyle = C[1]; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.42, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = C[0]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.stroke(); }
      else if (e.k === 'rock') { ctx.fillStyle = C[1]; ctx.strokeStyle = C[0]; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * 6.28, rr = s * (0.6 + 0.3 * Math.sin(i * 7.3 + e.s)); i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (e.k === 'spark') { ctx.fillStyle = C[2]; ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i / 8 * 6.28, rr = i % 2 ? s * 0.25 : s; i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(rr, 0); } ctx.closePath(); ctx.fill(); }
      else if (e.k === 'smoke') { ctx.fillStyle = C[1]; ctx.globalAlpha = a * 0.6; ctx.beginPath(); ctx.arc(0, 0, s * (1 + k), 0, 6.3); ctx.fill(); ctx.fillStyle = C[0]; ctx.beginPath(); ctx.arc(s * 0.3, s * 0.2, s * 0.6 * (1 + k), 0, 6.3); ctx.fill(); }
      else if (e.k === 'heart') { ctx.fillStyle = C[1]; ctx.beginPath(); ctx.moveTo(0, s * 0.35); ctx.bezierCurveTo(s, -s * 0.3, s * 0.4, -s, 0, -s * 0.35); ctx.bezierCurveTo(-s * 0.4, -s, -s, -s * 0.3, 0, s * 0.35); ctx.fill(); }
    }
    ctx.restore();
  }
}

// 💨 속도선(2026-12-20, 속도감): 화면을 가로지르는 가는 흰 줄. 평소엔 몇 줄만 은은하게, 대시·돌진·피버 땐 많이·길게·진하게
function speedLines(t) {
  if (G.phase !== 'run' && G.phase !== 'win') return;
  const v = G.speed * G.ts, hard = G.boostT > 0 || G.dashT > 0 || G.feverT > 0;
  const want = hard ? 34 : v > 420 ? 8 : 4;
  while (G.lines.length < want) G.lines.push({ x: W + rnd(0, W), y: rnd(20, GY - 10), l: rnd(60, 220), w: rnd(1.5, 4) });
  if (G.lines.length > want) G.lines.length = want;
  ctx.save(); ctx.lineCap = 'round';
  for (const L of G.lines) {
    L.x -= v * (hard ? 3.2 : 1.6) / 60;
    if (L.x + L.l < -20) { L.x = W + rnd(0, 200); L.y = rnd(20, GY - 10); L.l = rnd(60, 220) * (hard ? 1.6 : 1); }
    const g = ctx.createLinearGradient(L.x, 0, L.x + L.l, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, hard ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.35)');
    ctx.strokeStyle = g; ctx.lineWidth = L.w; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x + L.l, L.y); ctx.stroke();
  }
  if (G.boostT > 0) {   // 대시: 화면 가장자리가 안쪽으로 모이는 집중선
    const cx = PX + G.p.ox + 60, cy = G.p.y - 50;
    ctx.globalAlpha = Math.min(1, G.boostT * 2) * 0.5; ctx.strokeStyle = '#fff';
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + t * 0.5, r0 = Math.max(W, H) * 0.42 + hash(i + Math.floor(t * 20)) * 80, r1 = Math.max(W, H) * 0.8;
      ctx.lineWidth = 2 + hash(i) * 4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke(); }
  }
  ctx.restore();
}

// ───────── 🐲 스테이지 보스(2026-12-20) ─────────
// 마지막 문제를 풀면 결승선 앞에 보스가 나타난다. 한 번에 맞힌 문제마다 '정답 파워'로 먼저 깎이고(공부가 곧 힘),
// 빛나는 공격 구슬을 먹거나 대시·특수 스킬로 때린다. 보스가 쏘는 공: 낮은 공은 점프, 높은 공은 슬라이드로 피함.
// 마지막 BOSS.qs 문제는 보스와 싸우며 푸는 공격 문제. 다 풀고 BOSS.after 초 안에 못 이겨도 벌은 없다 — 보스가 도망가고 결승선(조금 덜 받을 뿐)
function goalNow() {
  if (G.goal) return;
  for (let i = 0; i < 16; i++) addJelly(G.cam + W + 60 + i * 50, 40 + Math.abs(Math.sin(i / 2.5)) * 130, i % 3 ? 'coin' : 'star');
  G.goal = { x: G.cam + W + 900 }; G.spawnX = 1e12;
}
function startBoss() {
  const th = THEMES[G.theme], d = BOSSES[th.id] || BOSSES.forest;
  G.boss = { ...d, el: ELEMENTS[d.el] || ELEMENTS.fire, s: Math.min(1, (GY - 40) / 330), hp: 1, x: W + 260, tx: W - 200, t: 0, atkT: 3.2, wind: 0, hitT: 0, state: 'in', timer: 1e9, charged: false };
  G.bshots = []; G.orbT = 1.5;
  G.objs = G.objs.filter((o) => !(o.k === 'obs' || o.k === 'hang') || o.x - G.cam < PX);   // 앞 장애물은 치움
  floatText(W / 2, H * 0.32, '보스 등장!', '#ff8fab', 50); floatText(W / 2, H * 0.32 + 46, d.name, '#fff', 30);
  sfx.fever(); G.shake = 0.4;
}
function bossHit(dmg, fx, fy, label) {
  const b = G.boss; if (!b || b.state !== 'fight') return;
  // 보이는 공격: 쏜 자리에서 보스로 날아가는 빛 줄기(내 속성 색)
  G.efx.push({ k: 'beam', x: fx, y: fy, x2: b.x - 40, y2: GY - 150 * b.s, t: 0, life: 0.35 });
  b.hp = Math.max(0, b.hp - dmg); b.hitT = 0.3; G.score += Math.round(dmg * 1500);
  floatText(b.x - 30 + rnd(-20, 20), GY - 290 * b.s, label || '-' + Math.round(dmg * 100), '#fff', 30);
  burst(b.x - 40, GY - 150 * b.s, G.el.c[1], 14); sfx.pop(); hitStop(0.06, 0.15);
  if (b.hp <= 0) bossDown();
}
function bossDown() {
  const b = G.boss; b.state = 'dead'; b.deadT = 0; G.bossWin = true; G.bshots = [];
  G.score += BOSS.score; G.coins += BOSS.coins; sfx.win(); G.flash = 0.5; G.flashC = b.el.c[2]; G.shake = 0.6; hitStop(0.2);
  floatText(W / 2, H * 0.34, '보스를 물리쳤다!', '#ffe066', 48); floatText(W / 2, H * 0.34 + 44, '코인 +' + BOSS.coins, '#ffd43b', 30);
  for (let i = 0; i < 18; i++) addJelly(G.cam + W + 40 + i * 44, 40 + Math.abs(Math.sin(i / 2.5)) * 150, i % 3 ? 'coin' : 'star');
  if (G.qi >= G.qs.length) G.goal = { x: G.cam + W + 1000 };
  else { G.spawnX = G.cam + W + 900; G.nextAsk = Math.max(G.nextAsk, 3.5); }   // 남은 문제는 그대로 이어서
}
function bossFlee() {
  const b = G.boss; b.state = 'flee'; G.bossRan = true; G.bshots = [];
  G.coins += BOSS.runCoins;
  floatText(W / 2, H * 0.34, b.name + '이(가) 도망갔어요!', '#fff', 36); floatText(W / 2, H * 0.34 + 40, '다음엔 꼭 물리쳐요! 코인 +' + BOSS.runCoins, '#ffd43b', 26);
  goalNow();
}
function bossTick(dt) {
  const b = G.boss; if (!b) return;
  b.t += dt; if (b.hitT > 0) b.hitT -= dt;
  if (b.state === 'in') {
    b.x += (b.tx - b.x) * Math.min(1, dt * 3);
    if (Math.abs(b.x - b.tx) < 6) {
      b.state = 'fight';
      // ⚡ 정답 파워: 한 번에 맞힌 문제 수만큼 먼저 깎는다
      if (G.firstOk > 0) { const p = G.p; bossHit(G.firstOk * BOSS.charge, PX + p.ox + 30, p.y - 60, '정답 파워 ×' + G.firstOk + '!'); G.flashC = G.el.c[2]; G.flash = 0.3; }
    }
    return;
  }
  if (b.state === 'dead') { b.deadT += dt; if (Math.random() < 0.6) burst(b.x + rnd(-120, 80) * b.s, GY - rnd(30, 280) * b.s, pick([b.el.c[1], b.el.c[2], '#fff']), 6); if (b.deadT > 1.6) G.boss = null; return; }
  if (b.state === 'flee') { b.x += 420 * dt; if (b.x > W + 400) G.boss = null; return; }
  // 싸움
  if (b.timer < 1e8) { b.timer -= dt; if (b.timer <= 0) return bossFlee(); }
  b.atkT -= dt; b.wind = clamp(1 - b.atkT / 0.7, 0, 1);
  if (b.atkT <= 0) {
    const high = Math.random() < 0.45;
    G.bshots.push({ x: b.x - 110 * b.s, y: high ? GY - 100 : GY - 26, high, t: 0 });
    b.atkT = rnd(1.4, 2.1) * (0.7 + 0.3 * b.hp); b.wind = 0; G.shake = 0.12;
  }
  // 공격 구슬(먹으면 보스에게 빛 공격)
  G.orbT -= dt;
  if (G.orbT <= 0) { G.orbT = rnd(1.1, 1.6); G.objs.push({ k: 'orb', x: G.cam + W + 30, up: pick([30, 90, 150]) }); }
  // 보스 공 움직이기·부딪힘
  const p = G.p, px = PX + p.ox, ph = p.slide ? PSLIDE : PH;
  for (const s of G.bshots) {
    s.t += dt; s.x -= 560 * dt;
    if (!s.dead && Math.abs(s.x - px) < 34 && p.y > s.y - 22 && p.y - ph < s.y + 22) {
      s.dead = true;
      if (G.inv > 0 || G.dashT > 0 || G.giantT > 0) { burst(s.x, s.y, '#fff', 10); }
      else hurt({});
    }
    if (s.x < -60) s.dead = true;
  }
  G.bshots = G.bshots.filter((s) => !s.dead);
}
function drawBossLayer(t) {
  const b = G.boss; if (!b) return;
  if (b.state === 'dead') { ctx.globalAlpha = Math.max(0, 1 - b.deadT / 1.4); }
  drawBoss(ctx, { ...b, s: b.s * (b.state === 'dead' ? 1 + b.deadT * 0.3 : 1) }, b.x, GY + 8, t);
  ctx.globalAlpha = 1;
  // 보스가 쏜 공: 속성 색 구슬 + 꼬리
  for (const s of G.bshots) {
    const C = b.el.c;
    ctx.save(); ctx.translate(s.x, s.y);
    streak(0, 0, 40, -6, 110, 0, 22, C);
    ctx.fillStyle = C[0]; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.3); ctx.fill(); ctx.fillStyle = C[1]; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 6.3); ctx.fill(); ctx.fillStyle = C[2]; ctx.beginPath(); ctx.arc(-4, -4, 9, 0, 6.3); ctx.fill();
    ctx.restore();
    // 피하는 법 표시(처음 몇 초): 아래 공 = 점프, 위 공 = 슬라이드
    if (s.t < 0.9 && b.t < 9) { ctx.font = '900 20px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#2b1747'; const tx = s.high ? '슬라이드!' : '점프!'; ctx.strokeText(tx, s.x, s.y - 34); ctx.fillStyle = '#fff'; ctx.fillText(tx, s.x, s.y - 34); }
  }
  // 위쪽 보스 체력 막대·남은 시간
  if (b.state === 'fight' || b.state === 'in') {
    const bw = Math.min(460, W * 0.5), bx = W / 2 - bw / 2, by = 64;
    ctx.fillStyle = 'rgba(24,10,52,.8)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx - 6, by - 6, bw + 12, 30, 14) : ctx.rect(bx - 6, by - 6, bw + 12, 30); ctx.fill();
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, b.el.c[0]); g.addColorStop(1, b.el.c[1]);
    ctx.fillStyle = g; ctx.fillRect(bx, by, bw * b.hp, 18);
    ctx.font = '900 16px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#2b1747';
    const left = G.qs.length - G.qi, lab = '🐲 ' + b.name + '  ·  ' + (b.timer < 1e8 ? '⏱ ' + Math.max(0, Math.ceil(b.timer)) : '공격 문제 ' + left + '개');
    ctx.strokeText(lab, W / 2, by + 15); ctx.fillStyle = '#fff'; ctx.fillText(lab, W / 2, by + 15);
  }
}

let bound = false;
export function bindControls() {
  if (bound) return; bound = true;
  cv = $('cv');
  const hold = (el, down, up) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); down(e); });
    const u = (e) => { if (up) up(e); };
    el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerleave', u);
  };
  hold($('btnJump'), jump);
  hold($('btnSkill'), useSkill);
  hold($('btnDash'), dashGo);
  hold($('btnSlide'), () => slide(true), () => slide(false));
  hold(cv, (e) => { const r = cv.getBoundingClientRect(); if (e.clientX - r.left < r.width / 2) jump(); else slide(true); }, () => slide(false));
  window.addEventListener('keydown', (e) => {
    if (!G) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!e.repeat) jump(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); slide(true); }
    else if (e.code === 'KeyF' || e.code === 'Enter') useSkill();
    else if (e.code === 'KeyD' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowRight') { e.preventDefault(); if (!e.repeat) dashGo(); }
    else if (/^(Digit|Numpad)[1-4]$/.test(e.code) && G.phase === 'ask') { const b = $('answers').children[+e.code.slice(-1) - 1]; if (b) b.click(); }
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'ArrowDown' || e.code === 'KeyS') slide(false); });
  window.addEventListener('resize', () => (G && G.demo ? demoFit() : fit()));
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.ended && G.o.onHide) G.o.onHide(); });
}

// ───────── 입자·글자 ─────────
function part(x, y, vx, vy, life, c, s, txt) { G.parts.push({ x, y, vx, vy, t: 0, life, c, s, txt }); }
// 🐾 펫이 정해진 초마다 한 번씩 도와줌(늘 켜진 능력은 main.js runStats 에 이미 들어 있음)
function petTick(dt) {
  const pet = G.o.pet; if (G.petGlow > 0) G.petGlow -= dt;
  if (!pet || !pet.every) return;
  G.petT = (G.petT || 0) + dt; if (G.petT < pet.every) return;
  G.petT = 0; G.petGlow = 0.6;
  const fx = PX - 92, fy = G.p.pety - 130;
  if (pet.kind === 'magnet') { G.magnetT = Math.max(G.magnetT, pet.v); floatText(fx, fy, '🐾 자석!', '#74c0fc', 22); }
  else if (pet.kind === 'heal') { G.hp = Math.min(G.st.maxHp, G.hp + pet.v); floatText(fx, fy, '🐾 체력 +' + pet.v, '#b2f2bb', 22); }
  else if (pet.kind === 'gauge') { G.sp = Math.min(100, G.sp + pet.v); floatText(fx, fy, '🐾 게이지 +' + pet.v, '#ffe066', 22); }
  else if (pet.kind === 'shield') { if (G.shields < 1) { G.shields = 1; floatText(fx, fy, '🐾 방패!', '#91a7ff', 22); } }
  else if (pet.kind === 'bomb') {
    const list = G.objs.filter((o) => (o.k === 'obs' || o.k === 'hang') && !o.hit && o.x - G.cam > PX + 40 && o.x - G.cam < W + 200).sort((a, b) => a.x - b.x).slice(0, pet.v);
    list.forEach((o) => { o.hit = true; o.fly = 1; G.score += 100; burst(o.x - G.cam, GY - o.up - 30, '#ff922b', 14); debris(o.x - G.cam, GY - o.up - 30); });
    if (list.length) { sfx.pop(); floatText(fx, fy, '🐾 펑!', '#ff922b', 24); }
  }
}
function burst(x, y, c, n = 12) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(80, 320); part(x, y, Math.cos(a) * v, Math.sin(a) * v - 80, rnd(0.4, 0.8), c, rnd(4, 9)); } }
// ── 손맛(2026-12-21, pixelfx 방식 참고): 멈칫 프레임 + 조각마다 다른 파티클 ──
// 멈칫: 맞는 순간 게임을 아주 잠깐 멈췄다가 흔든다(그리기는 계속). 겹치면 긴 쪽만.
function hitStop(sec, shake = 0) { if (!G || G.demo) return; G.stop = Math.max(G.stop || 0, sec); G.shake = Math.max(G.shake, shake); }
const ROCK_C = ['#8d7b6a', '#6b5b4e', '#b8a898', '#ffd43b'];
// 파편: 크기·속도·수명·회전이 모두 다른 조각이 앞·위로 튀었다 떨어짐
function debris(x, y, cols = ROCK_C, n = 9) { for (let i = 0; i < n; i++) { const a = rnd(-2.8, -0.3), v = rnd(160, 460); G.parts.push({ x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx: Math.cos(a) * v + 140, vy: Math.sin(a) * v, t: 0, life: rnd(0.45, 0.9), c: pick(cols), s: rnd(4, 11), sh: 'rock', r: rnd(0, 6.28), vr: rnd(-14, 14), g: 1500 }); } }
// 흙먼지: 착지할 때 발밑 양옆으로 낮게 번지는 반투명 뭉게
function dust(x, y, n = 6) { for (let i = 0; i < n; i++) { const dir = i % 2 ? 1 : -1; G.parts.push({ x: x + dir * rnd(4, 14), y: y - rnd(0, 6), vx: dir * rnd(60, 180) - 60, vy: rnd(-50, -10), t: 0, life: rnd(0.35, 0.6), c: 'rgba(255,255,255,.6)', s: rnd(5, 9), sh: 'puff', g: 60 }); } }
// 반짝: 젤리를 먹을 때 네 갈래 별이 커졌다 작아짐
function twinkle(x, y, c) { G.parts.push({ x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: rnd(-30, 30), vy: rnd(-90, -50), t: 0, life: rnd(0.3, 0.45), c, s: rnd(7, 11), sh: 'star', g: 0 }); }
function floatText(x, y, txt, c = '#fff', s = 26) { part(x, y, 0, -70, 1, c, s, txt); }
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];

// ───────── 문제 구간 ─────────
function beginAsk() {
  const q = G.qs[G.qi];
  G.phase = 'ask'; G.tries = 0; G.askT = 0; G.busy = false; G.p.wantSlide = false;
  $('qtext').innerHTML = q.text || '';
  $('qvis').innerHTML = q.visual || '';
  $('qhint').textContent = ''; $('qhint').classList.remove('show');
  pretty($('qtext'));
  const dots = $('qdots'); dots.innerHTML = '';
  G.qs.forEach((_, i) => { const d = document.createElement('i'); const l = G.log[i]; d.className = i === G.qi ? 'now' : l ? (l.first ? 'ok' : 'retry') : ''; dots.appendChild(d); });
  const box = $('answers'); box.innerHTML = '';
  const jel = ['j07', 'j08', 'j13', 'j40', 'j09'];
  q.options.forEach((op, i) => {
    const b = document.createElement('button');
    b.className = 'ans'; b.dataset.v = op.v;
    b.innerHTML = '<i class="jel" data-s="' + jel[i % jel.length] + '"></i><span>' + (op.label != null ? esc(String(op.label)) : op.html) + '</span>';
    b.onclick = () => choose(op, b);
    box.appendChild(b);
  });
  if (G.o.paintSprites) G.o.paintSprites(box);
  pretty(box);
  $('qcard').classList.add('show'); box.classList.add('show');
  sfx.pop();
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function choose(op, btn) {
  if (!G || G.phase !== 'ask' || G.busy || G.paused || btn.classList.contains('gone')) return;
  G.busy = true;
  const cr = cv.getBoundingClientRect(), br = btn.getBoundingClientRect();
  const tx = (br.left + 34 - cr.left) / cr.width * W, ty = (br.top + br.height / 2 - cr.top) / cr.height * H + 46;
  const p = G.p;
  G.leap = { t: 0, d: 0.3, x0: PX + p.ox, y0: p.y, x1: tx, y1: ty, cb: () => judge(op, btn, tx, ty) };
  sfx.jump();
}
function judge(op, btn, tx, ty) {
  const q = G.qs[G.qi], p = G.p;
  p.ox = tx - PX; p.y = ty; p.vy = -260; p.ground = false;
  if (check(q, op.v)) {
    const first = G.tries === 0;
    btn.classList.add('ok');
    G.log[G.qi] = { id: q.id || q.type, text: q.text, answer: q.answer, first, tries: G.tries + 1 };
    G.done++;
    if (first) {
      // 🐾 펫 정답 응원: 한 번에 맞히면 펫이 점수를 더 줌(펫 레벨·등급만큼)
      if (G.o.pet && G.o.pet.cheer) { G.score += G.o.pet.cheer; G.cheer = (G.cheer || 0) + G.o.pet.cheer; G.petGlow = 0.6; floatText(PX - 92, G.p.pety - 150, '🐾 응원 +' + G.o.pet.cheer, '#ffd8a8', 22); }
      G.firstOk++; G.combo++; G.sp = Math.min(100, G.sp + 30 * (G.st.gaugeMul || 1)); G.maxCombo = Math.max(G.maxCombo, G.combo);
      const bonus = Math.max(0, Math.round(300 - G.askT * 20)), pts = 500 + bonus + G.combo * 50;
      G.score += pts; floatText(tx, ty - 70, '+' + pts, '#ffe066', 30);
      if (G.combo >= 2) floatText(tx, ty - 110, G.combo + '연속!', '#ff8fab', 28);
      G.hp = Math.min(G.st.maxHp, G.hp + 12 + G.st.heal);
      if (G.feverT <= 0) { G.feverN++; if (G.feverN >= 3) G.feverWait = true; }
    } else {
      G.score += 150; floatText(tx, ty - 70, '알아냈다! +150', '#b2f2bb', 24);
      G.hp = Math.min(G.st.maxHp, G.hp + 5);
    }
    burst(tx, ty - 40, pick(RAINBOW), 22); burst(tx, ty - 40, '#fff', 10);
    sfx.ok(); G.flash = 0.25;
    // 🐲 보스 공격 문제: 맞히면 정답 공격(한 번에 맞히면 더 세게). 틀려도 벌은 없음
    if (G.boss && G.boss.state === 'fight') { const b = G.boss; skillFxAt(tx, ty - 30); bossHit(first ? BOSS.q1 : BOSS.q2, tx, ty - 30, first ? '정답 공격!' : '알아냈다! 공격!'); b.hitT = 0.5; G.shake = 0.3; }
    setTimeout(endAsk, 850);
  } else {
    G.tries++; G.combo = 0;
    btn.classList.add('gone');
    sfx.hmm();
    for (let i = 0; i < 8; i++) part(tx + rnd(-20, 20), ty - 40, rnd(-60, 60), rnd(-90, -20), 0.6, '#dfe7f1', rnd(6, 12));
    const hint = G.tries === 1 ? (q.hintText || '괜찮아! 다시 한번 살펴보자.') : (q.hint3Text || q.hintText || '빛나는 젤리를 잘 봐!');
    const h = $('qhint'); h.textContent = '💡 ' + stripTags(hint); h.classList.add('show');
    if (G.tries >= 2) [...$('answers').children].forEach((b) => { if (check(q, b.dataset.v)) b.classList.add('glow'); });
    G.busy = false;
  }
}
const stripTags = (s) => String(s).replace(/<[^>]+>/g, '');

function endAsk() {
  if (!G) return;
  $('qcard').classList.remove('show'); $('answers').classList.remove('show');
  G.qi++; G.busy = false; G.inv = Math.max(G.inv, 1.2);
  G.spawnX = Math.max(G.spawnX, G.cam + W + 80);
  const bossAt = G.qs.length - Math.min(BOSS.qs, G.qs.length - 1);   // 이 문제 수를 풀면 보스 등장(남은 문제는 보스와 싸우며 품)
  if (G.qi >= G.qs.length) {            // 마지막 문제
    G.phase = 'run'; G.nextAsk = 1e9; G.spawnX = 1e12;
    if (G.boss && G.boss.state === 'fight') { G.boss.timer = BOSS.after; floatText(W / 2, H * 0.3, '마지막 힘! 구슬과 대시로 마무리!', '#ffe066', 28); }
    else if (!G.boss && !G.bossWin && !G.bossRan) startBoss();
    if (!G.boss || G.boss.state !== 'fight') goalNow();
  } else if (G.qi === bossAt && !G.boss && !G.bossWin) {   // 🐲 보스 등장 — 남은 문제가 공격 문제
    G.phase = 'run'; G.spawnX = 1e12; G.nextAsk = 4.2;
    startBoss();
  } else {
    G.phase = 'run'; G.nextAsk = G.boss ? rnd(3.2, 4.2) : rnd(6.5, 8.5);
    if (G.boss) G.spawnX = 1e12;
    else if (G.done % 3 === 0) { G.objs.push({ k: 'portal', x: G.cam + W + 260, up: 0 }); G.spawnX = Math.max(G.spawnX, G.cam + W + 520); }
    if (!G.boss && G.qi > bossAt) G.spawnX = Math.max(G.spawnX, G.cam + W + 80);
  }
  if (G.feverWait) { G.feverWait = false; startFever(); }
}
function startFever() {
  G.feverT = G.st.fever; G.feverN = 3; G.fevers++; G.inv = Math.max(G.inv, G.st.fever);
  sfx.fever(); floatText(W / 2, H * 0.4, 'FEVER TIME!', '#fff', 54); G.flash = 0.5;
}

// ───────── 업데이트 ─────────
function update(dt) {
  G.t += dt;
  const p = G.p, st = G.st;
  const run = G.phase === 'run';
  if (G.boostCd > 0) G.boostCd -= dt;
  if (G.dashHitT > 0) G.dashHitT -= dt;
  if (G.boostT > 0) { G.boostT -= dt; if (G.phase !== 'run') G.boostT = 0; }
  const fever = G.feverT > 0, boost = G.boostT > 0, dash = G.dashT > 0;   // dash = 스킬 돌진(무적·부숨). boost = 대시 단추(빠르기만)
  const target = G.phase === 'ask' || G.phase === 'down' ? 0.08 : G.phase === 'win' ? 0.35 : (fever ? 1.35 : 1) * (G.dashT > 0 ? 1.5 : 1) * (boost ? DASH_MUL : 1);
  G.ts += (target - G.ts) * Math.min(1, dt * 6);
  const wdt = dt * G.ts;
  G.speed = 340 + Math.min(170, G.done * 13 + G.t * 0.8);   // 문제를 풀고 오래 달릴수록 조금씩 빨라짐
  G.cam += G.speed * wdt;
  if (G.flash > 0) G.flash -= dt; if (G.shake > 0) G.shake -= dt;
  if (G.inv > 0) G.inv -= dt;

  // 플레이어
  if (G.leap) {
    const L = G.leap; L.t += dt;
    const k = Math.min(1, L.t / L.d), e = 1 - (1 - k) * (1 - k);
    p.ox = L.x0 + (L.x1 - L.x0) * e - PX; p.y = L.y0 + (L.y1 - L.y0) * e - Math.sin(k * Math.PI) * 40;
    if (k >= 1) { G.leap = null; L.cb(); }
  } else if (G.flyT > 0 && run) {
    G.flyT -= dt; p.ox += (0 - p.ox) * Math.min(1, dt * 5); p.slide = false; p.ground = false; p.vy = 0;
    p.y += (GY - 215 + Math.sin(G.t * 5) * 10 - p.y) * Math.min(1, dt * 6);
  } else {
    p.ox += ((G.boostT > 0 ? 46 : 0) - p.ox) * Math.min(1, dt * (G.boostT > 0 ? 9 : 4));   // 대시: 앞으로 쑥 나갔다가 천천히 제자리로
    p.slide = p.ground && p.wantSlide && run;
    if (!p.ground) {
      p.vy += GRAV * dt; let ny = p.y + p.vy * dt; let landed = false;
      if (p.vy > 0) {
        for (const o of G.objs) {
          if (o.k !== 'plat') continue;
          const sx = o.x - G.cam, top = GY - o.up;
          if (Math.abs(PX + p.ox - sx) < o.w / 2 + 14 && p.y <= top + 2 && ny >= top) { ny = top; landed = true; p.on = o; }
        }
        if (ny >= GY) { ny = GY; landed = true; p.on = null; }
      }
      p.y = ny;
      if (landed) { if (p.vy > 650 && run) dust(PX + p.ox, ny); p.vy = 0; p.ground = true; p.jumps = 0; p.land = 0.15; }
    } else if (p.on) {      // 발판 위: 끝에서 떨어지기
      if (Math.abs(PX + p.ox - (p.on.x - G.cam)) > p.on.w / 2 + 14) { p.on = null; p.ground = false; p.vy = 0; p.jumps = Math.max(p.jumps, 1); }
      else p.y = GY - p.on.up;
    } else p.y = GY;
  }
  if (p.land > 0) p.land -= dt;
  if (G.phase === 'run' && p.ground && !p.slide && !G.leap && G.flyT <= 0) {
    const si = Math.floor(G.cam / STRIDE);
    if (si !== G.stepI) { G.stepI = si; for (let i = 0; i < 3; i++) part(PX + p.ox - 16 + rnd(-6, 6), p.y - 2, rnd(-110, -40), rnd(-60, -15), rnd(0.25, 0.4), 'rgba(255,255,255,.75)', rnd(3, 6)); }
  }
  p.pety += (p.y - p.pety) * Math.min(1, dt * 7);

  if (run) {
    G.hp -= 1.5 * dt * (fever || G.flyT > 0 ? 0 : 1);
    if (G.magnetT > 0) G.magnetT -= dt;
    petTick(dt);
    if (G.boss) bossTick(dt);
    if (G.dashT > 0) G.dashT -= dt;
    if (G.giantT > 0) G.giantT -= dt;
    if (fever) { G.feverT -= dt; if (G.feverT <= 0) { G.feverN = 0; } }
    G.nextAsk -= dt;
    // 코스 깔기 — 문제 구간 직전에는 비운다
    while (G.nextAsk > 1.6 && G.spawnX < G.cam + W + 500) spawnChunk();
    if (G.nextAsk <= 0 && p.ground && !fever) {
      const danger = G.objs.some((o) => (o.k === 'obs' || o.k === 'hang' || o.k === 'pad' || o.k === 'portal') && o.x - G.cam > PX - 80 && o.x - G.cam < W + 40);
      if (!danger) beginAsk();
    }
  } else if (G.phase === 'ask') G.askT += dt;

  // 물체
  const px = PX + p.ox, ph = p.slide ? PSLIDE : PH, pcy = p.y - ph / 2;
  const mag = G.magnetT > 0 || fever || dash;
  for (const o of G.objs) {
    const sx = o.x - G.cam, oy = GY - o.up;
    if (o.k === 'jelly' || o.k === 'coin' || o.k === 'star' || o.k === 'item' || o.k === 'orb') {
      const dx = px - sx, dy = pcy - (oy - 18), d2 = dx * dx + dy * dy;
      if (mag && o.k !== 'item' && o.k !== 'orb' && d2 < 320 * 320 && sx > px - 60) { o.x += dx * Math.min(1, dt * 9); o.up -= dy * Math.min(1, dt * 9); }
      if (d2 < 46 * 46 && run) { o.dead = true; collect(o, sx, oy); }
    } else if ((o.k === 'obs' || o.k === 'hang') && run && !o.hit) {
      const hw = o.w * 0.36, top = oy - o.h * 0.86, bot = o.k === 'hang' ? oy : oy;
      const hangTop = o.k === 'hang' ? -1e4 : top;        // 매달린 가시는 위로 쭉 이어진다
      if (Math.abs(px - sx) < hw + 16 && p.y > hangTop + 6 && p.y - ph < bot - 6) {
        if (G.flyT > 0) { /* 하늘에서는 지나간다 */ }
        else if (fever || dash || G.giantT > 0) { o.hit = true; o.fly = 1; G.score += 100; burst(sx, oy - 30, '#ffd43b', 10); debris(sx, oy - 30); hitStop(0.03); sfx.pop(); }
        else if (G.inv <= 0) hurt(o);
      }
    } else if (o.k === 'pad' && run && !o.used && Math.abs(px - sx) < 44 && p.ground && !p.on) {
      o.used = true; p.vy = -1250; p.ground = false; p.jumps = 1; sfx.item(); burst(sx, GY - 10, '#ffd43b', 14);
    } else if (o.k === 'portal' && !o.used && sx < px) {
      o.used = true; G.theme = (G.theme + 1) % THEMES.length; G.flash = 0.6; sfx.item();
      floatText(W / 2, H * 0.42, THEMES[G.theme].name, '#fff', 40);
    }
    if (o.fly) { o.x += 900 * dt; o.up += 700 * dt; }
    if (sx < -260 || o.up > 1400) o.dead = true;
  }
  G.objs = G.objs.filter((o) => !o.dead);

  // 결승선
  if (G.goal && G.phase === 'run' && G.cam + px > G.goal.x) {
    G.phase = 'win'; sfx.win(); p.vy = -700; p.ground = false; G.inv = 9;
    for (let i = 0; i < 6; i++) setTimeout(() => G && burst(rnd(W * 0.2, W * 0.8), rnd(H * 0.2, H * 0.6), pick(RAINBOW), 26), i * 180);
    setTimeout(() => finish(true), 1700);
  }
  // 쓰러짐
  if (G.hp <= 0 && G.phase === 'run') {
    if (st.revive && !G.revived) { G.revived = true; G.hp = st.revive; G.inv = 2.5; G.flash = 0.5; sfx.item(); floatText(px, p.y - 120, '다시 일어났다!', '#ffe066', 30); }
    else down();
  }
  if (G.boss && G.phase !== 'run') { const b = G.boss; b.t += dt; if (b.state === 'dead') { b.deadT += dt; if (b.deadT > 1.6) G.boss = null; } else if (b.state === 'flee') { b.x += 420 * dt; } }
  for (const q of G.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (!q.txt) q.vy += (q.g ?? 500) * dt; if (q.vr) q.r += q.vr * dt; }
  G.parts = G.parts.filter((q) => q.t < q.life);
  for (const e of G.efx) { e.t += dt; e.x += (e.vx || 0) * dt; e.y += (e.vy || 0) * dt; if (e.g) e.vy += e.g * dt; e.r = (e.r || 0) + (e.vr || 0) * dt; }
  G.efx = G.efx.filter((e) => e.t < e.life);
  hud();
}

function collect(o, sx, oy) {
  const st = G.st, fever = G.feverT > 0;
  if (o.k === 'orb') { bossHit(BOSS.orb, sx, oy - 20); return; }
  if (o.k === 'item') {
    let it = o.it;
    if (it === 'box') it = pick(['heart', 'magnet', 'shield', 'bolt', 'coins']);
    sfx.item(); burst(sx, oy - 20, '#fff', 12);
    if (it === 'heart') { G.hp = Math.min(st.maxHp, G.hp + 25); floatText(sx, oy - 50, '체력 +25', '#ff8787'); }
    else if (it === 'magnet') { G.magnetT = st.magnet; floatText(sx, oy - 50, '자석!', '#74c0fc'); }
    else if (it === 'shield') { G.shields++; floatText(sx, oy - 50, '방패!', '#91a7ff'); }
    else if (it === 'bolt') { G.dashT = 3; G.inv = Math.max(G.inv, 3.3); floatText(sx, oy - 50, '번개 질주!', '#ffe066'); }
    else { const n = 30; G.coins += n; floatText(sx, oy - 50, '코인 +' + n, '#ffd43b'); }
    return;
  }
  G.jellies++; G.eatN++; G.sp = Math.min(100, G.sp + (o.k === 'star' ? 3 : 1.6) * (st.gaugeMul || 1));
  const mul = (fever ? 2 : 1);
  if (o.k === 'coin') { G.coins += mul; G.score += 5 * mul; if (G.eatN % 2 === 0) sfx.coin(); }
  else { G.score += Math.round((o.k === 'star' ? 50 : 10) * st.jellyMul * mul); sfx.eat(G.eatN); }
  if (Math.random() < 0.5) twinkle(sx, oy - 18, o.k === 'coin' ? '#ffd43b' : o.k === 'star' ? '#fff3bf' : '#ffc9de');
}
function hurt(o) {
  o.hit = true;
  if (G.shields > 0) { G.shields--; G.inv = 1.2; sfx.pop(); burst(PX, G.p.y - 50, '#91a7ff', 16); floatText(PX, G.p.y - 120, '방패가 막았다!', '#dbe4ff', 24); return; }
  G.hp -= 18; G.inv = 1.6; G.shake = 0.3; G.combo = 0; sfx.hit();
  burst(PX, G.p.y - 50, '#ff8787', 10);
}
async function down() {
  G.phase = 'down';
  let again = false;
  if (!G.contUsed && G.o.canContinue) { G.paused = true; try { again = await G.o.canContinue(); } catch (e) {} if (!G) return; G.paused = false; }
  if (again) { G.contUsed = true; G.hp = G.st.maxHp * 0.6; G.inv = 3; G.phase = 'run'; G.flash = 0.4; G.nextAsk = Math.max(G.nextAsk, 2.5); G.spawnX = Math.max(G.spawnX, G.cam + W + 80); }
  else finish(false);
}
function finish(clear) {
  if (!G || G.ended) return;
  G.ended = true;
  $('qcard').classList.remove('show'); $('answers').classList.remove('show');
  const r = { clear, boss: G.bossWin ? 'win' : G.bossRan ? 'run' : '', bossName: (BOSSES[THEMES[G.theme].id] || {}).name || '', cheer: G.cheer || 0, score: Math.round(G.score), coins: G.coins, jellies: G.jellies, firstOk: G.firstOk, answered: G.done, total: G.qs.length, maxCombo: G.maxCombo, fevers: G.fevers, skills: G.skills, log: G.log };
  const cb = G.o.onEnd;
  setTimeout(() => { stopRun(); cb(r); }, clear ? 200 : 700);
}

// ───────── HUD ─────────
let hudPrev = {};
function hudInit() { hudPrev = {}; $('hudItems').innerHTML = ''; }
function setTxt(id, v) { if (hudPrev[id] !== v) { hudPrev[id] = v; $(id).textContent = v; } }
function hud() {
  const hp = clamp(G.hp / G.st.maxHp, 0, 1), w = Math.round(hp * 100);
  if (hudPrev.hp !== w) { hudPrev.hp = w; $('hpFill').style.width = w + '%'; $('hpFill').classList.toggle('low', hp < 0.25); }
  setTxt('hudScore', Math.round(G.score).toLocaleString());
  setTxt('hudCoin', String(G.coins));
  setTxt('hudQ', Math.min(G.done + (G.phase === 'ask' ? 1 : 0), G.qs.length) + ' / ' + G.qs.length);
  const f = G.feverT > 0 ? Math.round(G.feverT / G.st.fever * 100) : Math.round(G.feverN / 3 * 100);
  if (hudPrev.fv !== f) { hudPrev.fv = f; $('feverFill').style.width = f + '%'; }
  const on = G.feverT > 0; if (hudPrev.fon !== on) { hudPrev.fon = on; $('feverBar').classList.toggle('on', on); }
  const items = (G.shields > 0 ? '🛡️' + (G.shields > 1 ? '×' + G.shields : '') + ' ' : '') + (G.magnetT > 0 ? '🧲 ' : '') + (G.dashT > 0 ? '⚡ ' : '');
  setTxt('hudItems', items);
  const dc = G.boostCd > 0 && DASH_CD > 0 ? Math.round((1 - G.boostCd / DASH_CD) * 100) : 100;
  if (hudPrev.dc !== dc) { hudPrev.dc = dc; const b = $('btnDash'); b.style.setProperty('--cd', dc + '%'); b.classList.toggle('ready', dc >= 100); }
  const s = Math.round(G.sp); if (hudPrev.sp !== s) { hudPrev.sp = s; $('skillFill').style.height = s + '%'; $('btnSkill').classList.toggle('ready', s >= 100); }
}

// ───────── 그리기 ─────────

// ───────── 코드로 그리는 배경(2026-12-20, 스테이지 배경 다양하게) ─────────
// 그림 배경은 4장(작은 그림)뿐이라 테마가 금방 되풀이됐다 → 언덕·산·바다·해·달·구름·눈·꽃잎 등을 코드로 그려 테마를 늘림
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function ridge(par, base, amp, wave, col, seed, sharp) {
  // par: 따라 움직이는 빠르기(멀수록 느림) · base: 땅에서의 높이 · amp: 굴곡 · sharp: 뾰족한 산
  const off = G.cam * par;
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-10, GY + 30);
  for (let x = -10; x <= W + 20; x += 12) {
    const u = (x + off) / wave + seed;
    let y = Math.sin(u) * 0.55 + Math.sin(u * 2.3 + seed) * 0.3 + Math.sin(u * 0.37) * 0.35;
    if (sharp) y = 1 - Math.abs(Math.sin(u * 0.9)) * 1.6 + Math.sin(u * 3.1) * 0.12;
    ctx.lineTo(x, GY - base - y * amp);
  }
  ctx.lineTo(W + 20, GY + 30); ctx.closePath(); ctx.fill();
}
function drawFar(f, t) {
  if (f.type === 'sea') {
    const hy = GY - f.h;   // 수평선
    const sg = ctx.createLinearGradient(0, hy, 0, GY + 30); sg.addColorStop(0, f.c[0]); sg.addColorStop(1, f.c[1]);
    ctx.fillStyle = sg; ctx.fillRect(-10, hy, W + 20, GY + 40 - hy);
    // 먼 섬
    ctx.fillStyle = f.c[2]; for (let i = 0; i < 3; i++) { const x = ((i * 520 + 200 - G.cam * 0.04) % (W + 400) + W + 400) % (W + 400) - 200; ctx.beginPath(); ctx.ellipse(x, hy + 2, 110 + i * 30, 26 + i * 8, 0, Math.PI, 0); ctx.fill(); }
    // 반짝이는 물결
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const yy = hy + 14 + (i % 6) * ((GY - hy) / 6.5), sp = 0.08 + (i % 6) * 0.05, x = ((hash(i) * (W + 200) - G.cam * sp + t * 18) % (W + 200) + W + 200) % (W + 200) - 100, l = 14 + (i % 6) * 6;
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i); ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + l / 2, yy - 4, x + l, yy); ctx.stroke(); }
    ctx.globalAlpha = 1; return;
  }
  const L = f.layers;   // [색, 높이, 굴곡, 파장, 빠르기]
  L.forEach((l, i) => ridge(l[4], l[1], l[2], l[3], l[0], i * 3.7 + 1, f.type === 'mountains' && i < 2));
  if (f.caps) {   // 먼 산 꼭대기 눈
    ctx.save(); ctx.beginPath(); ctx.rect(-10, 0, W + 20, GY - L[0][1] - L[0][2] * 0.25); ctx.clip(); ridge(L[0][4], L[0][1], L[0][2], L[0][3], f.caps, 1, true); ctx.restore();
  }
}
function drawSkyBits(th, t) {
  const s = th.sun;
  if (s) {   // 해·달(조금씩 따라옴)
    const x = W * s.x - G.cam * 0.01 % 40, y = H * s.y;
    const gl = ctx.createRadialGradient(x, y, s.r * 0.4, x, y, s.r * 3); gl.addColorStop(0, s.glow); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - s.r * 3, y - s.r * 3, s.r * 6, s.r * 6);
    ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.3); ctx.fill();
    if (s.moon) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.beginPath(); ctx.arc(x - s.r * 0.3, y - s.r * 0.2, s.r * 0.22, 0, 6.3); ctx.arc(x + s.r * 0.35, y + s.r * 0.3, s.r * 0.15, 0, 6.3); ctx.fill(); }
  }
  if (th.fx === 'stars') {
    for (let i = 0; i < 60; i++) { const x = ((hash(i) * (W + 100) - G.cam * 0.02) % (W + 100) + W + 100) % (W + 100) - 50, y = hash(i + 50) * (GY - 200);
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + hash(i + 9) * 2) + i)); ctx.fillStyle = '#fff'; const r = 1 + hash(i + 3) * 2.2; ctx.fillRect(x - r / 2, y - r / 2, r, r); }
    ctx.globalAlpha = 1;
  }
  if (th.clouds) {
    const a = ATLAS.m04; if (a) for (let i = 0; i < 4; i++) { const sp2 = 0.03 + i * 0.015, x = ((i * 380 + 120 - G.cam * sp2 - t * 6) % (W + 400) + W + 400) % (W + 400) - 200; ctx.globalAlpha = 0.8; spr('m04', x, 80 + (i % 3) * 46 + 70, 70 + (i % 2) * 24); }
    ctx.globalAlpha = 1;
  }
}
// 날리는 것(화면 앞쪽, 은은하게): 눈·꽃잎·나뭇잎·거품·불씨
function drawFx(k, t) {
  if (!k || k === 'stars') return;
  const N = k === 'snow' ? 46 : 22;
  for (let i = 0; i < N; i++) {
    const a = hash(i + 1), b = hash(i + 77), sp = 0.5 + a;
    let x, y;
    if (k === 'bubbles' || k === 'embers') { x = ((a * (W + 60) - G.cam * 0.25 * sp + Math.sin(t + i) * 12) % (W + 60) + W + 60) % (W + 60) - 30; y = GY - ((t * 40 * sp + b * GY) % GY); }
    else { x = ((a * (W + 60) - G.cam * 0.3 * sp - t * 30 * sp) % (W + 60) + W + 60) % (W + 60) - 30; y = (t * (k === 'snow' ? 50 : 34) * sp + b * H) % (H + 20) - 10; x += Math.sin(t * 1.5 + i) * 18; }
    ctx.globalAlpha = 0.75;
    if (k === 'snow') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 1.6 + a * 2.6, 0, 6.3); ctx.fill(); }
    else if (k === 'bubbles') { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 3 + a * 6, 0, 6.3); ctx.stroke(); }
    else if (k === 'embers') { ctx.fillStyle = a > 0.5 ? '#ffd43b' : '#ff922b'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6 + i); ctx.beginPath(); ctx.arc(x, y, 1.5 + a * 2.5, 0, 6.3); ctx.fill(); }
    else { ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + a) + i); ctx.fillStyle = k === 'petals' ? (a > 0.5 ? '#ffc9de' : '#fff0f6') : (a > 0.5 ? '#f4a259' : '#e76f51'); ctx.beginPath(); ctx.ellipse(0, 0, 6 + a * 3, 3 + a * 1.5, 0, 0, 6.3); ctx.fill(); ctx.restore(); }
  }
  ctx.globalAlpha = 1;
}

function render() {
  if (!G || !ctx) return;
  const th = THEMES[G.theme], p = G.p, t = G.t, fever = G.feverT > 0;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (G.shake > 0) ctx.translate(rnd(-5, 5), rnd(-4, 4));
  // 하늘
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
  // 먼 배경: 그림 배경(th.bg) 또는 코드로 그린 풍경(th.far — 언덕·산·바다), 해·달·구름·날리는 것(th.fx)
  drawSkyBits(th, t);
  if (th.bg) {
    const a = ATLAS[th.bg], bh = Math.max(GY + 10, 420), bw = a[2] * bh / a[3];
    const off = (G.cam * 0.12) % (bw * 2);
    ctx.globalAlpha = 0.92;
    for (let i = -1, x = -off; x < W + bw; i++, x += bw) {
      if (x + bw < 0) continue;
      const n = Math.round((x + off) / bw);
      ctx.save(); ctx.translate(x + bw / 2, 0); if (n % 2) ctx.scale(-1, 1);
      ctx.drawImage(img, a[0] + 7, a[1] + 4, a[2] - 14, a[3] - 8, -bw / 2 - 1, GY + 10 - bh, bw + 2, bh); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  if (th.far) drawFar(th.far, t);
  drawFx(th.fx, t);
  if (fever) { const fg = ctx.createLinearGradient(0, 0, W, 0); RAINBOW.forEach((c, i) => fg.addColorStop(i / 5, c)); ctx.globalAlpha = 0.22 + Math.sin(t * 8) * 0.06; ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  // 가운데 장식(나무·기둥)
  if (th.deco.length) {
    const gap = 520, o2 = (G.cam * 0.55) % gap, base = Math.floor(G.cam * 0.55 / gap);
    ctx.globalAlpha = 0.85;
    for (let i = -1; i < W / gap + 2; i++) spr(th.deco[Math.abs(base + i) % th.deco.length], i * gap - o2 + 200, GY + 6, 170 + (Math.abs(base + i) % 3) * 30);
    ctx.globalAlpha = 1;
  }
  // 바닥
  ctx.fillStyle = th.soil; ctx.fillRect(-10, GY + 26, W + 20, H - GY);
  const ga = ATLAS[th.ground], gh = 96, gw = ga[2] * gh / ga[3] - 6, goff = G.cam % gw;
  for (let x = -goff - gw; x < W + gw; x += gw) spr(th.ground, x + gw / 2, GY - th.top * gh + gh, gh);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-10, GY + 60, W + 20, H - GY);

  // 물체
  for (const o of G.objs) {
    const sx = o.x - G.cam, oy = GY - o.up;
    if (sx < -200 || sx > W + 240) continue;
    if (o.k === 'orb') { const C = G.el.c, yy = oy - 22 + Math.sin(t * 6 + o.x) * 4; ctx.globalAlpha = 0.35; ctx.fillStyle = C[2]; ctx.beginPath(); ctx.arc(sx, yy, 30 + Math.sin(t * 8) * 3, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#2b1747'; ctx.beginPath(); ctx.arc(sx, yy, 21, 0, 6.3); ctx.fill(); ctx.fillStyle = C[1]; ctx.beginPath(); ctx.arc(sx, yy, 18, 0, 6.3); ctx.fill(); ctx.fillStyle = C[2]; ctx.font = '900 20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', sx, yy + 7); }
    else if (o.k === 'jelly') sprO(fever ? 'j40' : th.jelly[Math.abs(Math.round(o.x / 48)) % th.jelly.length], sx, oy + Math.sin(t * 5 + o.x * 0.02) * 3, 34);
    else if (o.k === 'coin') sprO('j21', sx, oy + Math.sin(t * 5 + o.x * 0.02) * 3, 34, { sx: Math.abs(Math.cos(t * 4 + o.x * 0.01)) * 0.7 + 0.3 });
    else if (o.k === 'star') sprO('j16', sx, oy + Math.sin(t * 5 + o.x * 0.02) * 4, 40, { rot: Math.sin(t * 3 + o.x) * 0.2 });
    else if (o.k === 'item') { ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, oy - 26, 34 + Math.sin(t * 6) * 4, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; spr(ITEM_SPR[o.it], sx, oy + Math.sin(t * 4) * 5, 52); }
    else if (o.k === 'obs') spr(o.s, sx, oy + 8, o.h, o.fly ? { rot: t * 12 } : null);
    else if (o.k === 'hang') {
      if (!o.fly) { ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx, -10); ctx.lineTo(sx, oy - o.h + 10); ctx.stroke(); }
      spr(o.s, sx, oy, o.h, o.fly ? { rot: t * 12 } : null);
    }
    else if (o.k === 'plat') { const hh = 100; spr(th.plat, sx, oy - th.ptop * hh + hh, hh, { sx: o.w / (sprW(th.plat, hh) * 0.86) }); }
    else if (o.k === 'pad') spr('m21', sx, GY + 6, o.used ? 46 : 62);
    else if (o.k === 'portal') { spr('m24', sx, GY + 8, 210); }
  }
  if (G.goal) { const sx = G.goal.x - G.cam; if (sx < W + 300) { spr('m23', sx, GY + 8, 250); spr('m22', sx + 120, GY + 6, 110); } }

  // 플레이어 (스킬이 켜져 있는 동안은 뒤로 속성 불꽃 꼬리)
  drawBossLayer(t);
  if (G.dashT > 0 || G.giantT > 0 || G.flyT > 0) skillAura(p, t);
  drawEfx(t, true);    // 날개 줄기는 캐릭터 뒤
  drawPlayer(p, t, fever);
  drawEfx(t, false);   // 흩날리는 것은 앞

  // 입자
  for (const q of G.parts) {
    const k = 1 - q.t / q.life; ctx.globalAlpha = Math.max(0, k);
    if (q.txt) { ctx.font = '900 ' + q.s + 'px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,30,60,.85)'; ctx.strokeText(q.txt, q.x, q.y); ctx.fillStyle = q.c; ctx.fillText(q.txt, q.x, q.y); }
    else if (q.sh === 'rock') { ctx.globalAlpha = Math.min(1, k * 3); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); const s = q.s; ctx.beginPath(); ctx.moveTo(-s * 0.6, -s * 0.4); ctx.lineTo(s * 0.5, -s * 0.6); ctx.lineTo(s * 0.6, s * 0.4); ctx.lineTo(-s * 0.3, s * 0.6); ctx.closePath(); ctx.fillStyle = q.c; ctx.fill(); ctx.strokeStyle = 'rgba(43,23,71,.6)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
    else if (q.sh === 'puff') { ctx.globalAlpha = Math.max(0, k) * 0.8; ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (1.6 - k * 0.6), 0, 6.3); ctx.fill(); }
    else if (q.sh === 'star') { const s = q.s * Math.sin(Math.PI * Math.min(1, q.t / q.life)); ctx.globalAlpha = 1; ctx.fillStyle = q.c; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, r = i % 2 ? s * 0.22 : s; i ? ctx.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r) : ctx.moveTo(q.x + r, q.y); } ctx.closePath(); ctx.fill(); }
    else { ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * k, 0, 6.3); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  if (G.phase === 'ask') { ctx.fillStyle = 'rgba(20,28,60,.28)'; ctx.fillRect(-10, -10, W + 20, H + 20); drawPlayer(p, t, fever); }
  speedLines(t);
  if (G.flash > 0) { ctx.globalAlpha = Math.min(0.8, G.flash * 1.6); ctx.fillStyle = G.flashC || '#fff'; ctx.fillRect(-10, -10, W + 20, H + 20); ctx.globalAlpha = 1; }
}

function drawPlayer(p, t, fever) {
  const cos = G.o.cos || {}, x = PX + p.ox, y = p.y, big = G.giantT > 0 ? 1 + Math.min(1, G.giantT * 3, (G.o.job.v - G.giantT) * 4) * 0.8 : 1, hh = 104 * big;
  // 달리기: '걸음 짝' 두 컷을 발 디딜 때마다 번갈아(STEP, slice.py 가 고름) + 몸 튀기기·눌림 — 8컷을 넘기면 떨려 보여서
  // 슬라이드 컷(s1~s4)이 있는 친구는 미끄러질 때 그 컷: 처음 s1 → 그 뒤 s2~s4 를 돌린다
  const hasSlide = G.o.run && ATLAS[G.o.run + 's1'];
  if (p.slide) p.slideT = (p.slideT || 0) + 1; else p.slideT = 0;
  const sf = hasSlide && p.slide ? G.o.run + 's' + (p.slideT < 5 ? 1 : 2 + Math.floor(G.cam / 40) % 3) : null;
  const air = !p.ground || !!G.leap || G.flyT > 0;
  const ph = G.cam / STRIDE, si = Math.floor(ph), f = ph - si;
  const pair = G.o.run && STEP[G.o.run];
  const fr = sf || (pair ? G.o.run + 'f' + (air ? pair[0] : pair[si % 2]) : null);
  const body = fr || G.o.ch;
  if (cos.aura) { ctx.globalAlpha = 0.75 + Math.sin(t * 6) * 0.2; spr(cos.aura, x, y + 10, cos.aura === 'k32' ? 70 : 34); ctx.globalAlpha = 1; }
  // 🐾 펫: 뒤쪽 위에서 둥실둥실 따라온다. 도와줄 때는 반짝
  const pet = G.o.pet;
  if (pet) { const py = p.pety - 92 - Math.sin(t * 4) * 8, px = x - 92 + Math.sin(t * 2.3) * 6; if (G.petGlow > 0) burst(px, py - 20, '#ffe066', 1); spr(pet.spr, px, py, 54, { rot: Math.sin(t * 3) * 0.06, flip: pet.flip }); }
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, (p.on ? GY - p.on.up : GY) + 8, 30, 8, 0, 0, 6.3); ctx.fill();
  // 잔상: 빠를 때 뒤로 흐릿한 그림자 몇 장(관절 친구는 같은 자세로, 속성 색을 살짝 입혀)
  const fast = G.dashT > 0 || fever || G.boostT > 0;
  if (fast) {
    const rg = G.o.rig && hasRig(G.o.rig) ? G.o.rig : null;
    for (let i = 3; i >= 1; i--) {
      const ax = x - i * (G.boostT > 0 ? 34 : 24);
      ctx.globalAlpha = 0.3 - i * 0.07;
      if (rg && !p.slide) drawRig(ctx, rg, ax, y + 6, hh * 1.08, air ? poseJump(p.vy) : poseRun(((G.cam - i * 30) / (STRIDE * 2)) % 1));
      else spr(body, ax, y + 4, hh, { alpha: 0.22 - i * 0.05 });
    }
    ctx.globalAlpha = 1;
  }
  if (G.inv > 0 && !fever && G.dashT <= 0 && G.phase === 'run' && Math.floor(t * 14) % 2) ctx.globalAlpha = 0.45;
  let sy = 1, sxs = 1, rot = 0.05, dy = 4;
  if (sf) { rot = 0; dy = 6; }
  else if (p.slide) { sy = 0.55; sxs = 1.2; rot = -0.12; }
  else if (p.land > 0) { sy = 0.88; sxs = 1.1; }
  else if (air) { rot = clamp(p.vy / 2600, -0.3, 0.3); sy = 1.04; }
  else {   // 땅에서 달리기: 발 디딤(f≈0) 꾹 눌림 → 걸음 가운데(f≈0.5) 살짝 떠서 늘어남
    const up = Math.sin(f * Math.PI), c = Math.max(0, 1 - f / 0.18);
    dy = 4 - up * 9;
    sy = 1 + up * 0.035 - c * 0.07; sxs = 1 - up * 0.02 + c * 0.05;
    rot = 0.07 + Math.sin(f * Math.PI * 2) * 0.025;
  }
  // 🦴 관절 캐릭터(rig.js)가 있는 친구: 부위를 돌려 그린다 — 몸 눌림·기울기는 관절이 대신하므로 끔
  const rig = G.o.rig && hasRig(G.o.rig) ? G.o.rig : null;
  if (rig) {
    const H = hh * 1.08;
    ctx.save(); ctx.translate(x, y + 6);
    if (cos.back) spr(cos.back, -8, -hh * 0.22, 74, { alpha: 0.95 });
    if (p.slide) {   // 슬라이드: 시트의 '엎드려 미끄러지기' 완성 그림 + 살짝 흔들림
      ctx.translate(0, Math.sin(t * 30) * 1.2);
      drawRef(ctx, rig, 'slide', 10, 0, H * refRatio(rig, 'slide')) || drawRig(ctx, rig, 0, 0, H, poseRun(0.25, 0.2));
    } else drawRig(ctx, rig, 0, 0, H, air ? poseJump(p.vy) : poseRun((G.cam / (STRIDE * 2)) % 1));
    if (cos.hat) spr(cos.hat, 6, -hh * (p.slide ? 0.5 : 0.96), cos.hat === 'k20' ? 30 : 44, { rot: -0.1 });
    ctx.restore(); ctx.globalAlpha = 1;
  } else {
  ctx.save(); ctx.translate(x, y + dy); ctx.rotate(rot); ctx.scale(sxs, sy);
  if (cos.back) spr(cos.back, -8, -hh * 0.22, 74, { alpha: 0.95 });
  spr(body, 0, 0, hh);
  if (cos.hat) spr(cos.hat, 2, -hh * 0.74, cos.hat === 'k20' ? 30 : 44, { rot: -0.1 });
  ctx.restore(); ctx.globalAlpha = 1;
  }
  if (G.flyT > 0) for (let i = 0; i < 2; i++) part(x - 30 + rnd(-10, 10), y - 30 + rnd(-20, 20), -120, rnd(-20, 20), 0.5, pick(RAINBOW), 5);
  if (G.shields > 0) { ctx.strokeStyle = 'rgba(145,167,255,.9)'; ctx.lineWidth = 4; ctx.fillStyle = 'rgba(145,167,255,.18)'; ctx.beginPath(); ctx.arc(x, y - 46, 66 + Math.sin(t * 5) * 3, 0, 6.3); ctx.fill(); ctx.stroke(); }
}
