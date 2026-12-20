// 화면 흐름: boot → (login) → lobby ⇄ page(단원·뽑기·캐릭터·강화·옷장·미션·랭킹) → run → result → lobby
import { ATLAS, PAGES as IMG_PAGES, SIZES, STEP } from './atlas.js';
import { CHARS, CHAR, JOBS, FAMS, FAM_FX, famTier, famCount, MAX_STAR, starCost, starFx, starText, face, RAR, SKILLS, skillVal, STARTERS, MAX_LV, lvCost, VILLAGES, villageOf, UNLOCKS, GACHA_RATE, TIX_PASS, TIX_FIRST, TIX_DAY_UNIT, UPS, upCost, MAX_UP, PETS, PET, PET_MAX, PET_EGG, petVal, petCheer, petGift, petGem, THEMES, ELEMENTS, GRADE_UP, PASS_OK, CONTINUE_COST } from './data.js';
import { S, load, save, give, pay, attend, addChar, starOf, starUp, rollGacha, missionState, missionDot, rollDay, unlocked, villageHave, earnTix, tixAll, rollPet } from './store.js';
import { RIGDATA, RIG_PAGES, RIG_SIZES, drawRig, poseRun, rigReady } from './rig.js';
const VQ = new URL(import.meta.url).search;   // 관절 친구 그림도 같은 ?v 로(캐시 섞임 막기)
let rigLoaded = false; rigReady.then(() => { rigLoaded = true; });
import { loadEngine, units, drill, pretty } from './engine.js';
import { HUB, connect, login, hasPin, logout, balance, earnPass, postRunLog } from './hub.js';
import { atlasReady, startRun, stopRun, pauseRun, runActive, bindControls, startDemo, stopDemo, demoTap } from './run.js';
import { rankOn, postScore, topScores } from './rank.js';
import { sfx, unlock, setSound } from './sfx.js';
import { VERSION } from './config.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ───────── 그림 조각(DOM) ─────────
function sprStyle(name, h, maxW) {
  // 관절 친구 이름(m01…)이면 시트의 달리기 완성 그림, 아니면 아틀라스 조각
  const R = RIGDATA[name], a = R ? R.p.run : ATLAS[name]; if (!a) return '';
  let s = h / a[3]; if (maxW && a[2] * s > maxW) s = maxW / a[2];
  const pg = (R ? RIG_SIZES : SIZES)[a[4] || 0], src = (R ? RIG_PAGES : IMG_PAGES)[a[4] || 0] + (R ? VQ : "");
  return `width:${a[2] * s}px;height:${a[3] * s}px;background-image:url(${src});background-size:${pg[0] * s}px ${pg[1] * s}px;background-position:${-a[0] * s}px ${-a[1] * s}px`;
}
const sp = (name, h, maxW, cls = '') => `<i class="spr ${cls}" style="${sprStyle(name, h, maxW)}"></i>`;
// 별 줄(★ 채운 것 / 빈 것) · 계열 딱지
const starRow = (n, all = 0) => `<span class="srow">${'★'.repeat(n)}${all ? `<i>${'★'.repeat(Math.max(0, all - n))}</i>` : ''}</span>`;
const famTag = (f) => `<span class="tag fam" style="background:${FAMS[f].color}">${FAMS[f].icon} ${FAMS[f].name}</span>`;
const tixIco = (v) => `<span class="tix" style="--fc:${FAMS[v].color}">🎫</span>`;
const famHave = (f) => CHARS.filter((c) => c.fam === f && S.chars[c.id]).length;
const elTag = (c) => { const e = ELEMENTS[c.el]; return e ? `<span class="tag el" style="--ec:${e.c[1]}">${e.icon} ${e.name}</span>` : ''; };
const gradeTop = () => Math.max(HUB.grade || 1, S.gradeTop || 1);
function gradeUp() {
  const gt = gradeTop(); if (gt >= 6 || S.gems < GRADE_UP.cost) return;
  S.gems -= GRADE_UP.cost; S.gradeTop = gt + 1; S.grade = 'e' + (gt + 1); save(); top(); sfx.rare();
  modal(`<h2 class="ribbon">${gt + 1}학년 돌파!</h2><p class="center big">🎓</p><p class="center">${gt + 1}학년 원정이 열렸어요.<br>더 어려운 문제로 달려 봐요!</p><div class="row"><button class="btn gold" id="mOk">좋아요</button></div>`);
  $('mOk').onclick = () => { closeModal(); repaint(); };
}
const famLv = (f) => famTier(famHave(f), famCount(f));
// 화폐 그림(글자 사이에 넣는 작은 아이콘)
const ICO_C = sp('j21', 22), ICO_G = sp('j10', 22);
function paint(root = document) {
  root.querySelectorAll('i[data-s]:not(.spr)').forEach((el) => { el.classList.add('spr'); el.style.cssText += ';' + sprStyle(el.dataset.s, +(el.dataset.h || 44)); });
}
// 의상을 입힌 캐릭터
function heroHTML(ch, on, h) {
  const k = h / 104;
  const rig = RIGDATA[ch];
  return `<div class="heroBox${rig ? ' rig' : ''}" data-h="${h}"${rig ? ` data-rig="${ch}"` : ''} style="height:${h}px;width:${h}px">
    ${on.aura ? `<span class="hx aura">${sp(on.aura, (on.aura === 'k32' ? 70 : 34) * k)}</span>` : ''}
    ${on.pet ? `<span class="hx pet${on.petFlip ? ' flip' : ''}">${sp(on.pet, 52 * k)}</span>` : ''}
    ${on.back ? `<span class="hx back" style="top:${h * 0.2}px">${sp(on.back, 74 * k)}</span>` : ''}
    <span class="hx body">${rig ? `<canvas width="${Math.round(h * 1.6 * DPR)}" height="${Math.round(h * 1.15 * DPR)}" style="width:${h * 1.6}px;height:${h * 1.15}px"></canvas>` : sp(face(ch), h)}</span>
    ${on.hat ? `<span class="hx hat" style="top:${-h * 0.14}px">${sp(on.hat, (on.hat === 'k20' ? 30 : 44) * k)}</span>` : ''}
  </div>`;
}

// 화면에 보이는 캐릭터는 제자리에서 달린다(달리기 8컷을 넘김)
const DPR = Math.min(2, window.devicePixelRatio || 1);
const STEP_MS = 240, REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function idle(now) {
  requestAnimationFrame(idle);
  // '동작 줄이기'를 켠 기기(아이패드 손쉬운 사용)에서도 관절 친구는 제자리 달리기를 한다(광호 요청, 2026-12-20).
  // 예전엔 여기서 바로 돌아가 캔버스가 비었고(캐릭터 안 보임), 그다음엔 멈춘 자세라 '얼음'처럼 보였다
  if (REDUCE) {
    document.querySelectorAll('.scr.on .heroBox[data-rig], #modal:not([hidden]) .heroBox[data-rig]').forEach((box) => {
      const cv = box.querySelector('canvas'); if (!cv) return;
      const h = +box.dataset.h || 100, ctx = cv.getContext('2d');
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      drawRig(ctx, box.dataset.rig, h * 0.8, h * 1.1, h * 0.98, poseRun((now / 520) % 1, 0.8));
    });
    return;
  }
  const ph = now / STEP_MS, si = Math.floor(ph), f = ph - si, up = Math.sin(f * Math.PI), c = Math.max(0, 1 - f / 0.18);
  document.querySelectorAll('.scr.on .heroBox, #modal:not([hidden]) .heroBox').forEach((box) => {
    const h = +box.dataset.h || 100, run = box.dataset.run;
    if (box.dataset.rig) {      // 관절 친구: 부위를 돌려 제자리 달리기(몸 튀기기는 관절이 함)
      const cv = box.querySelector('canvas'); if (!cv) return;
      const ctx = cv.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      drawRig(ctx, box.dataset.rig, h * 0.8, h * 1.1, h * 0.98, poseRun((now / 520) % 1, 0.8));
      return;
    }
    if (run && STEP[run]) {
      const name = run + 'f' + STEP[run][si % 2], i = box.querySelector('.hx.body > i');
      if (i && box.dataset.cur !== name) { box.dataset.cur = name; i.style.cssText = sprStyle(name, h); }
    }
    box.style.transform = `translateY(${(-up * h * 0.05).toFixed(1)}px) rotate(3deg) scale(${(1 + c * 0.05 - up * 0.02).toFixed(3)}, ${(1 + up * 0.035 - c * 0.07).toFixed(3)})`;
  });
}
requestAnimationFrame(idle);

// ───────── 공통 ─────────
function show(id) { document.querySelectorAll('.scr').forEach((s) => s.classList.toggle('on', s.id === id)); }
let toastT = 0;
function toast(msg, ms = 2200) { const t = $('toast'); t.innerHTML = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function modal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; paint($('modal')); return $('modalBody'); }
function closeModal() { $('modal').hidden = true; $('modalBody').innerHTML = ''; }
const rewardText = (r) => [r.coins ? `${ICO_C} ${r.coins}` : '', r.gems ? `${ICO_G} ${r.gems}` : ''].filter(Boolean).join(' · ');
function top() {
  for (const id of ['coins', 'coins2']) $(id).textContent = S.coins.toLocaleString();
  for (const id of ['gems', 'gems2']) $(id).textContent = S.gems.toLocaleString();
  const b = balance(); $('mklChip').hidden = b == null; if (b != null) $('mkl').textContent = b;
  $('dotMission').hidden = !missionDot(); $('dotGacha').hidden = !tixAll();
  $('snd').innerHTML = S.sound ? '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
}
// 🐾 데리고 다니는 펫
const curPet = () => { const p = PET[S.pet], o = p && S.pets[p.id]; return o ? { ...p, lv: o.lv, v: petVal(p, o.lv), cheer: petCheer(p, o.lv), gift: petGift(p, o.lv), gem: petGem(p, o.lv) } : null; };
const petOn = () => { const p = curPet(); return p ? { pet: p.spr, petFlip: p.flip } : {}; };
const curChar = () => CHAR[S.cur] || CHAR[Object.keys(S.chars).find((id) => CHAR[id])];

// ───────── 시작 ─────────
async function boot() {
  $('bootRetry').hidden = true; $('bootMsg').textContent = '그림을 불러오는 중…';
  paint();
  await atlasReady;
  try { $('bootMsg').textContent = '문제를 준비하는 중…'; await loadEngine(); }
  catch (e) { $('bootMsg').textContent = '문제 엔진에 연결이 안 돼요. 인터넷을 확인해 주세요.'; $('bootRetry').hidden = false; return; }
  $('bootMsg').textContent = '우리 반을 찾는 중…';
  await connect();
  if (HUB.hub && !HUB.sid) return showLogin();
  enterGame();
}
$('bootRetry').onclick = boot;

function showLogin() {
  show('login'); $('lgPin').hidden = true; $('lgList').hidden = false;
  $('lgList').innerHTML = HUB.roster.map((r) => `<button data-sid="${esc(r.sid)}"><b>${r.no}</b>${esc(r.name)}</button>`).join('') || '<p>아직 학급 명단이 없어요.</p>';
  let pickSid = null;
  $('lgList').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    unlock(); sfx.tap(); pickSid = b.dataset.sid;
    const r = HUB.roster.find((x) => x.sid === pickSid);
    $('lgWho').textContent = r.no + '번 ' + r.name;
    $('lgAsk').textContent = (await hasPin(pickSid)) ? '체크보드 비밀 숫자 4개' : '처음이에요! 나만의 비밀 숫자 4개를 정해요';
    $('lgErr').textContent = ''; $('lgIn').value = '';
    $('lgList').hidden = true; $('lgPin').hidden = false; $('lgIn').focus();
  };
  $('lgBack').onclick = () => { $('lgPin').hidden = true; $('lgList').hidden = false; };
  $('lgGo').onclick = async () => {
    const pin = $('lgIn').value.trim();
    if (!/^\d{4}$/.test(pin)) { $('lgErr').textContent = '숫자 4개를 넣어 주세요.'; return; }
    $('lgGo').disabled = true;
    const r = await login(pickSid, pin).catch(() => 'wrong');
    $('lgGo').disabled = false;
    if (r === true) enterGame();
    else $('lgErr').textContent = r === 'easy' ? '너무 쉬운 숫자예요. 다른 숫자로 정해요.' : '비밀 숫자가 달라요. 다시 해 볼까요?';
  };
  $('lgIn').onkeydown = (e) => { if (e.key === 'Enter') $('lgGo').click(); };
  $('lgGuest').onclick = () => { unlock(); enterGame(); };
}

function enterGame() {
  load(HUB.sid || 'guest');
  setSound(S.sound);
  if (!S.grade) S.grade = 'e' + (HUB.grade || 1);
  // 🎓 열린 가장 높은 학년: 우리 반 학년(손님 1학년) 또는 지금까지 고르던 학년(예전 저장) 중 높은 것
  if (!S.gradeTop) S.gradeTop = Math.max(HUB.grade || 1, +S.grade.slice(1) || 1);
  if (HUB.hub) HUB.hub.onChange(top);
  bindControls();
  if (!curChar()) return starter();
  lobby(true);
  if (S.migrated) toast(`옷장이 없어졌어요. 예전에 산 옷은 ${ICO_G} ${S.migrated}개로 돌려받았어요.`, 3600);
}
function starter() {
  show('lobby'); lobbyDraw();
  const old = S.migrated ? `<p class="hint">🏝️ 몽몽섬 마을 친구들이 새로 왔어요! 예전 친구들은 ${ICO_G} ${S.migrated}개로 바꿔 두었어요.</p>` : '';
  const m = modal(`<h2 class="ribbon">함께 달릴 첫 친구를 골라요</h2>${old}<div class="cards3">${STARTERS.map((id) => {
    const c = CHAR[id];
    return `<button class="card r1" data-id="${id}">${sp(face(id), 110)}<b>${c.name}</b><small>${famTag(c.fam)} ${elTag(c)} <span class="tag job">${JOBS[c.job].name}</span><br>${JOBS[c.job].skill} — ${JOBS[c.job].text}</small></button>`;
  }).join('')}</div>`);
  m.onclick = (e) => { const b = e.target.closest('.card'); if (!b) return; unlock(); sfx.rare(); addChar(b.dataset.id); S.cur = b.dataset.id; save(); closeModal(); m.onclick = null; lobby(true); };
}

// ───────── 로비 ─────────
function lobbyDraw() {
  const c = curChar();
  $('who').querySelector('span').textContent = HUB.name || '손님';
  $('heroName').textContent = c ? c.name : '';
  $('heroJob').innerHTML = c ? `${starRow(starOf(c.id))} Lv.${S.chars[c.id].lv} · ${FAMS[c.fam].icon} ${(ELEMENTS[c.el] || {}).icon || ''} ${JOBS[c.job].name} · ${JOBS[c.job].skill}` : '';
  top();
  lobbyRun(c);
}
// 🎬 로비 배경(2026-12-20): 들어올 때마다 무작위 스테이지에서 지금 친구(+펫)가 저절로 달린다
let lobbyTh = -1;
function lobbyRun(c) {
  if (!c || !$('lobby').classList.contains('on')) return;
  let th = Math.floor(Math.random() * THEMES.length); if (th === lobbyTh) th = (th + 1) % THEMES.length; lobbyTh = th;
  $('stageName').textContent = '🗺️ ' + THEMES[th].name;
  const pet = curPet();
  startDemo($('lobbyCv'), { ch: c.id, run: c.run, rig: c.rig, el: c.el, job: JOBS[c.job], pet: pet ? { spr: pet.spr, flip: pet.flip } : null, themeIdx: th, floor: () => $('lobby').querySelector('.dock').offsetHeight });
}
$('lobbyCv').onpointerdown = () => { unlock(); demoTap(); };
function lobby(first) {
  rollDay(); show('lobby'); lobbyDraw();
  if (first) {
    const a = attend();
    if (a) { modal(`<h2 class="ribbon">출석 ${a.day}일째!</h2><p class="big">${rewardText(a.reward)}</p><p>7일 연속이면 ${ICO_G} 10개!</p><button class="btn gold" id="mOk">받기</button>`); $('mOk').onclick = () => { sfx.coin(); closeModal(); top(); }; }
  }
}
document.querySelectorAll('.tile[data-go]').forEach((b) => { b.onclick = () => { unlock(); sfx.tap(); page(b.dataset.go); }; });
$('go').onclick = () => { unlock(); sfx.tap(); page('stage'); };
$('pgBack').onclick = () => { sfx.tap(); lobby(); };
$('snd').onclick = () => { S.sound = !S.sound; setSound(S.sound); save(); top(); unlock(); sfx.tap(); };
$('who').onclick = () => {
  if (!HUB.hub) return toast('지금은 손님으로 달리는 중이에요.');
  modal(`<h2 class="ribbon">${esc(HUB.name || '손님')}</h2><p>다른 친구로 바꿀까요?</p><div class="row"><button class="btn" id="mNo">아니요</button><button class="btn gold" id="mYes">${HUB.sid ? '로그아웃' : '로그인'}</button></div>${padsRow()}<p class="ver">v${VERSION}</p>`);
  padsBind($('modalBody'));
  $('mNo').onclick = closeModal;
  $('mYes').onclick = async () => { closeModal(); await logout(); showLogin(); };
};

// ───────── 공통 창 ─────────
const PAGES = { stage: ['어디를 달릴까?', pgStage], gacha: ['캡슐 뽑기', pgGacha], chars: ['캐릭터', pgChars], upgrade: ['강화', pgUpgrade], pet: ['펫', pgPet], mission: ['오늘의 미션', pgMission], rank: ['이번 주 랭킹', pgRank] };
let pageNow = '';
function page(name) {
  pageNow = name; stopDemo(); show('page');
  $('pgTitle').textContent = PAGES[name][0];
  const body = $('pgBody'); body.onclick = null; body.innerHTML = '';
  PAGES[name][1](body); paint(body); top();
}
const repaint = () => page(pageNow);

// 단원 고르기
async function pgStage(body) {
  const gt = gradeTop();
  body.innerHTML = `<div class="tabs">${[1, 2, 3, 4, 5, 6].map((g) => `<button class="${S.grade === 'e' + g ? 'on' : ''} ${g > gt ? 'locked' : ''}" data-g="e${g}">${g > gt ? '🔒 ' : ''}${g}학년</button>`).join('')}</div>
    ${gt < 6 ? `<div class="gradeUp"><span>🎓 <b>${gt + 1}학년 돌파</b> · 보석 ${ICO_G} ${Math.min(S.gems, GRADE_UP.cost)} / ${GRADE_UP.cost}<i class="bar"><b style="width:${Math.min(100, S.gems / GRADE_UP.cost * 100)}%"></b></i><small>단원을 처음 통과하면 보석 ${GRADE_UP.passGem}개, 새 별마다 2개</small></span><button class="btn ${S.gems >= GRADE_UP.cost ? 'gold' : ''}" id="gUp" ${S.gems >= GRADE_UP.cost ? '' : 'disabled'}>돌파!</button></div>` : '<p class="hint center">🎓 모든 학년을 열었어요!</p>'}
    <div id="stList" class="stages"><p>불러오는 중…</p></div>`;
  if ($('gUp')) $('gUp').onclick = () => gradeUp();
  body.onclick = (e) => {
    const t = e.target.closest('[data-g]');
    if (t) {
      const g = +t.dataset.g.slice(1);
      if (g > gradeTop()) { sfx.hmm(); return toast(g === gradeTop() + 1 ? `보석 ${GRADE_UP.cost}개로 ${g}학년을 돌파해요!` : `${gradeTop() + 1}학년부터 차례로 돌파해요.`); }
      S.grade = t.dataset.g; save(); sfx.tap(); return repaint();
    }
    const u = e.target.closest('[data-u]'); if (u) { sfx.tap(); play(JSON.parse(u.dataset.u)); }
  };
  let list = [];
  try { list = await units(S.grade); } catch (e) { $('stList').innerHTML = '<p>단원을 불러오지 못했어요.</p>'; return; }
  if (pageNow !== 'stage' || !$('stList')) return;
  let html = prac0() ? `<p class="prac">🧪 ${PRACTICE_MSG()}</p>` : '', term = 0;
  list.forEach((u, i) => {
    if (u.term !== term) { term = u.term; html += `<h3>${esc(u.termName)}</h3>`; }
    const st = S.stages[u.id] || {}, th = THEMES[i % THEMES.length], vil = villageOf(i), F = FAMS[vil];
    html += `<button class="stageCard" data-u='${esc(JSON.stringify({ id: u.id, title: u.title, th: i % THEMES.length, vil }))}'>
      ${th.bg ? sp(th.bg, 62, 92, 'thumb') : `<i class="thumb skyth" style="background:linear-gradient(${th.sky[0]},${th.sky[1]})">${({ sea: '🏖️', ruins: '🏛️', snow: '🏔️', night: '🌙' })[th.id] || '🌄'}</i>`}<span class="t"><small class="vil" style="--fc:${F.color}">${F.icon} ${F.short} 원정 · 통과하면 ${tixIco(vil)}</small><b>${esc(u.title)}</b>
      <span class="stars">${[1, 2, 3].map((n) => `<i class="${(st.stars || 0) >= n ? 'on' : ''}">★</i>`).join('')}<small>${st.best ? '최고 ' + st.best.toLocaleString() : th.name}</small></span></span>${st.pass ? '<em class="pass">통과</em>' : ''}${practiceOf(u.id) ? '<em class="pass prac-tag">연습</em>' : ''}</button>`;
  });
  $('stList').innerHTML = html || '<p>이 학년은 아직 달릴 단원이 없어요.</p>';
}

// 뽑기 — 마을 캡슐. 그 마을 원정(단원)을 통과해서 받은 티켓으로만 뽑는다
let gVil = 'forest';
function pgGacha(body) {
  const F = FAMS[gVil], n = S.tix[gVil] || 0, pool = CHARS.filter((c) => c.fam === gVil);
  const open = pool.filter((c) => unlocked(c)), locked = pool.filter((c) => !unlocked(c)); save();
  const rates = Object.entries(GACHA_RATE).filter(([r]) => open.some((c) => c.rar === +r));
  const tot = rates.reduce((a, [, v]) => a + v, 0);
  body.innerHTML = `<div class="tabs fams">${VILLAGES.map((v) => `<button class="${gVil === v ? 'on' : ''}" data-v="${v}">${FAMS[v].icon} ${FAMS[v].short} <b class="tixN">🎫${S.tix[v] || 0}</b></button>`).join('')}</div>
    <div class="vilBox" style="--fc:${F.color}"><div class="vilHead"><b>${F.icon} ${F.name}</b><small>친구 ${villageHave(gVil)} / ${pool.length} · 마을 특성 ${F.trait}</small></div>
      <div class="vilRow">${pool.map((c) => `<span class="${S.chars[c.id] ? 'have' : unlocked(c) ? '' : 'lockd'}" title="${c.name}">${sp(face(c.id), 54, 54)}${unlocked(c) ? '' : '<i>🔒</i>'}</span>`).join('')}</div>
      <p class="tixLine">${tixIco(gVil)} <b>${F.short} 원정 티켓 ${n}장</b> — ${F.short} 원정(단원 목록의 ${F.icon} 단원)을 통과하면 받아요. 처음 통과한 단원은 ${TIX_PASS + TIX_FIRST}장!</p>
      <small class="rates">${rates.map(([r, v]) => `<span style="color:${RAR[r].color}">${RAR[r].name} ${Math.round(v / tot * 1000) / 10}%</span>`).join(' · ')}</small>
      <div class="row"><button class="btn gold" data-n="1" ${n ? '' : 'disabled'}>1번 뽑기 · 🎫1</button>${n >= 5 ? '<button class="btn" data-n="5">5번 · 🎫5</button>' : ''}</div>
      ${n ? '' : `<p class="hint">티켓이 없어요. <button class="btn small" data-go="stage">원정 떠나기</button></p>`}
    </div>
    ${locked.length ? `<h3>🔒 특별한 친구</h3><div class="list">${locked.map((c) => { const u = UNLOCKS[c.lock], now = Math.min(u.now(S, villageHave), u.need); return `<div class="rowCard lockCard">${sp(face(c.id), 54, 60, 'sil')}<span class="t"><b>${RAR[c.rar].name} ???</b><small>${u.text} 이 마을 뽑기에 나와요</small><span class="prog"><i style="width:${now / u.need * 100}%"></i></span><small>${now} / ${u.need}</small></span></div>`; }).join('')}</div>` : ''}`;
  body.onclick = (e) => {
    const v = e.target.closest('[data-v]'); if (v) { gVil = v.dataset.v; sfx.tap(); return repaint(); }
    if (e.target.closest('[data-go]')) { sfx.tap(); return page('stage'); }
    const b = e.target.closest('[data-n]'); if (!b) return;
    const k = +b.dataset.n;
    if ((S.tix[gVil] || 0) < k) { sfx.hmm(); return toast('티켓이 모자라요. 원정을 통과하면 받아요!'); }
    S.tix[gVil] -= k;
    const got = []; for (let i = 0; i < k; i++) got.push(rollGacha(gVil));
    save(); reveal(got);
  };
}
function reveal(got) {
  sfx.roll();
  const m = modal(`<div class="capsule">${sp('j46', 120)}</div><p class="center">두근두근…</p>`);
  setTimeout(() => {
    const best = Math.max(...got.map((g) => g.ch.rar));
    best >= 3 ? sfx.rare() : sfx.ok();
    m.innerHTML = `<h2 class="ribbon">${got.length > 1 ? '친구들이 왔어요!' : RAR[got[0].ch.rar].name + ' 친구!'}</h2><div class="reveal n${got.length}">${got.map((g, i) => `
      <div class="card r${g.ch.rar}" style="animation-delay:${i * 0.08}s">${sp(face(g.ch.id), got.length > 1 ? 64 : 150)}<b>${g.ch.name}</b>
      <small>${g.isNew ? '<span class="new">NEW</span>' : '조각 +' + g.shards}</small></div>`).join('')}</div><button class="btn gold" id="mOk">좋아!</button>`;
    $('mOk').onclick = () => { closeModal(); repaint(); };
  }, 900);
}

// 캐릭터
let famPick = 'all';
function pgChars(body) {
  const list = CHARS.filter((c) => famPick === 'all' || c.fam === famPick);
  const tabs = `<div class="tabs fams"><button class="${famPick === 'all' ? 'on' : ''}" data-f="all">전체</button>${Object.entries(FAMS).map(([k, f]) => `<button class="${famPick === k ? 'on' : ''}" data-f="${k}">${f.icon} ${f.short}</button>`).join('')}</div>`;
  const dex = famPick === 'all'
    ? `<div class="dex">${Object.entries(FAMS).map(([k, f]) => `<span style="--fc:${f.color}"><b>${f.icon} ${f.name}</b>${famHave(k)}/${famCount(k)} · 특성 ${'Ⅰ Ⅱ Ⅲ'.split(' ')[famLv(k) - 1]}단계</span>`).join('')}</div>`
    : (() => { const f = FAMS[famPick], t = famLv(famPick); return `<div class="dex one" style="--fc:${f.color}"><b>${f.icon} ${f.name} 특성 · ${f.trait} ${'Ⅰ Ⅱ Ⅲ'.split(' ')[t - 1]}단계</b><span>이 마을 친구로 달리면: ${f.text(t)}</span><small>모은 친구 ${famHave(famPick)}/${famCount(famPick)} — 절반 넘게 모으면 Ⅱ단계, 모두 모으면 Ⅲ단계 · 이 마을 친구는 ${f.short} 원정 티켓으로 만나요</small></div>`; })();
  body.innerHTML = tabs + dex + `<div class="dgrid">${list.map((c) => {
    const o = S.chars[c.id], st = o ? starOf(c.id) : c.rar, F = FAMS[c.fam];
    const need = st < MAX_STAR ? starCost(st).shards : 0, sh = o ? o.sh : 0;
    const bar = !o ? '' : need ? `<span class="sh"><i style="width:${Math.min(100, sh / need * 100)}%"></i><em>${sh}/${need}</em></span>` : '<span class="sh max"><em>MAX</em></span>';
    return `<button class="dcard r${Math.min(st, 6)} ${o ? '' : 'lock'} ${S.cur === c.id ? 'cur' : ''}" data-id="${c.id}" style="--fc:${F.color}">
      <span class="win">${sp(face(c.id), 96, 104)}</span>${o ? `<span class="lv">Lv.${o.lv}</span>` : ''}<span class="st">${starRow(st)}</span>
      ${S.cur === c.id ? '<span class="now">달리는 중</span>' : ''}<b class="nm">${o ? c.name : unlocked(c) ? '???' : '🔒 ???'}</b>${bar}</button>`;
  }).join('')}</div>`;
  body.onclick = (e) => {
    const f = e.target.closest('[data-f]'); if (f) { famPick = f.dataset.f; sfx.tap(); return repaint(); }
    const b = e.target.closest('[data-id]'); if (b) { sfx.tap(); charInfo(b.dataset.id); }
  };
}
function charInfo(id) {
  const c = CHAR[id], o = S.chars[id], sk = SKILLS[c.skill], F = FAMS[c.fam];
  if (!o) {
    modal(`<h2 class="ribbon" style="--rb:${RAR[c.rar].color}">처음 ${RAR[c.rar].name} 친구</h2><div class="lockBig">${sp(face(id), 150, 200)}</div>
      <p>${famTag(c.fam)} ${elTag(c)} <span class="tag job">${JOBS[c.job].name}</span> ${JOBS[c.job].skill}</p>
      <p>${unlocked(c) ? `${FAMS[c.fam].short} 원정 티켓으로 ${FAMS[c.fam].name} 뽑기에서 만날 수 있어요.` : `🔒 ${UNLOCKS[c.lock].text} ${FAMS[c.fam].name} 뽑기에 나와요. (지금 ${Math.min(UNLOCKS[c.lock].now(S, villageHave), UNLOCKS[c.lock].need)} / ${UNLOCKS[c.lock].need})`}</p><button class="btn gold" id="mOk">확인</button>`);
    $('mOk').onclick = closeModal; return;
  }
  const st = starOf(id), cost = lvCost(o.lv), max = o.lv >= MAX_LV, sc = starCost(st), smax = st >= MAX_STAR;
  modal(`<h2 class="ribbon" style="--rb:${RAR[Math.min(st, 6)].color}">${c.name}</h2>
    <div class="cbig">${starRow(st, MAX_STAR)}${heroHTML(id, {}, 150)}</div>
    <p>${famTag(c.fam)} ${elTag(c)} <span class="tag job">${JOBS[c.job].name}</span> Lv.${o.lv} · 조각 ${o.sh}</p>
    <div class="skillBox">${sp(JOBS[c.job].icon, 40)}<span><b>특수 스킬 · ${JOBS[c.job].skill}</b><small>${JOBS[c.job].text}<br>${ELEMENTS[c.el] ? `${ELEMENTS[c.el].icon} ${ELEMENTS[c.el].name} 속성 · 스킬 동안 무적 + 대시!` : ''}</small></span></div>
    <div class="skillBox" style="--fc:${F.color}"><span class="fico">${F.icon}</span><span><b>마을 특성 · ${F.trait} ${'Ⅰ Ⅱ Ⅲ'.split(' ')[famLv(c.fam) - 1]}단계</b><small>${F.text(famLv(c.fam))} (${F.name} 친구 ${famHave(c.fam)}/${famCount(c.fam)})</small></span></div>
    <div class="skillBox"><span class="fico">⭐</span><span><b>성급 ${RAR[st].name}</b><small>${starText(st)}${smax ? '' : `<br>→ ${RAR[st + 1].name}: ${starText(st + 1)}`}</small></span></div>
    <p><b>${sk.name}</b> · ${sk.text(skillVal(c, o.lv, st))}${max ? '' : ` → <b>${sk.text(skillVal(c, o.lv + 1, st))}</b>`}</p>
    <div class="row"><button class="btn" id="mNo">닫기</button>
    ${max ? '' : `<button class="btn" id="mUp">레벨 업 · ${ICO_C}${cost.coins} + 조각 ${cost.shards}</button>`}
    ${smax ? '' : `<button class="btn gum" id="mStar">${RAR[st + 1].name} 승급 · 조각 ${sc.shards} + ${ICO_C}${sc.coins}</button>`}
    ${S.cur === id ? '' : '<button class="btn gold" id="mSel">이 친구로!</button>'}</div>`);
  $('mNo').onclick = closeModal;
  if ($('mSel')) $('mSel').onclick = () => { S.cur = id; save(); sfx.ok(); closeModal(); repaint(); };
  if ($('mUp')) $('mUp').onclick = () => {
    if (o.sh < cost.shards) { sfx.hmm(); return toast('조각이 모자라요. 뽑기에서 같은 친구를 만나면 생겨요.'); }
    if (!pay('coins', cost.coins)) { sfx.hmm(); return toast('코인이 모자라요.'); }
    o.sh -= cost.shards; o.lv++; save(); sfx.rare(); charInfo(id); top();
  };
  if ($('mStar')) $('mStar').onclick = () => {
    const r = starUp(id);
    if (r === 'shards') { sfx.hmm(); return toast(`조각이 ${sc.shards}개 필요해요. 같은 친구를 또 뽑으면 생겨요.`); }
    if (r === 'coins') { sfx.hmm(); return toast('코인이 모자라요.'); }
    if (r === true) { sfx.fever(); toast(`${c.name} ${RAR[st + 1].name} 승급!`); charInfo(id); top(); }
  };
}

// 강화
function pgUpgrade(body) {
  body.innerHTML = `<div class="list">${UPS.map((u) => { const l = S.up[u.id], max = l >= MAX_UP; return `<div class="rowCard">${sp(u.icon, 56)}<span class="t"><b>${u.name} <small>Lv.${l}</small></b><small>${u.text(l)}${max ? '' : ' → <b>' + u.text(l + 1) + '</b>'}</small>
    <span class="pips">${Array.from({ length: MAX_UP }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></span>
    ${max ? '<em class="pass">최고</em>' : `<button class="btn gold" data-up="${u.id}">${ICO_C}${upCost(l)}</button>`}</div>`; }).join('')}</div>`;
  body.onclick = (e) => {
    const b = e.target.closest('[data-up]'); if (!b) return;
    const id = b.dataset.up;
    if (!pay('coins', upCost(S.up[id]))) { sfx.hmm(); return toast('코인이 모자라요.'); }
    S.up[id]++; save(); sfx.item(); repaint();
  };
}

// 🐾 펫 — 보석으로 펫 알을 깨서 만나고, 하나를 데리고 달린다
function pgPet(body) {
  const p = curPet(), have = Object.keys(S.pets).length;
  body.innerHTML = `<div class="petTop">
      <div class="petNow">${p ? `${sp(p.spr, 120, 140)}<b>${p.name}</b><span class="tag job">Lv.${p.lv}${p.lv >= PET_MAX ? ' MAX' : ''}</span><small>${p.text(p.v)}</small><small class="petAll">🐾 정답 응원 한 문제마다 +${p.cheer}점 · 🎁 끝나면 코인 +${p.gift}% · 보석 ${p.gem}% 확률</small>` : '<b>데리고 다니는 펫이 없어요</b>'}</div>
      <div class="egg">${sp('j46', 96)}<b>펫 알</b><small>${Object.entries(PET_EGG.rate).map(([r, v]) => `<span style="color:${RAR[r].color}">${RAR[r].name} ${v}%</span>`).join(' · ')}</small>
        <small>같은 펫이 또 나오면 레벨 업! (최대 ${PET_MAX})</small>
        <button class="btn gold" id="eggGo">알 깨기 · ${ICO_G}${PET_EGG.cost}</button></div>
    </div>
    <h3>모은 펫 ${have} / ${PETS.length} · 눌러서 데리고 다니기</h3>
    <div class="grid chars pets">${PETS.map((q) => { const o = S.pets[q.id]; return `<button class="card r${q.rar} ${o ? '' : 'lock'} ${S.pet === q.id ? 'cur' : ''}" data-p="${q.id}">${starRow(q.rar)}${sp(q.spr, 70, 90)}<b>${o ? q.name : '???'}</b><small>${o ? `Lv.${o.lv} · ${q.text(petVal(q, o.lv))}` : '펫 알에서 만나요'}</small></button>`; }).join('')}</div>`;
  body.onclick = (e) => {
    if (e.target.closest('#eggGo')) {
      if (!pay('gems', PET_EGG.cost)) { sfx.hmm(); return toast('보석이 모자라요. 미션·출석·별로 모아 봐요!'); }
      const r = rollPet(); save(); sfx.roll();
      const m = modal(`<div class="capsule">${sp('j46', 120)}</div><p class="center">알이 흔들려요…</p>`);
      setTimeout(() => {
        r.pet.rar >= 3 ? sfx.rare() : sfx.ok();
        m.innerHTML = `<h2 class="ribbon">${r.isNew ? '새 펫이 태어났어요!' : r.gems ? '이미 다 자란 펫이에요' : '펫이 자랐어요!'}</h2>
          <div class="reveal n1"><div class="card r${r.pet.rar}">${sp(r.pet.spr, 140, 170)}<b>${r.pet.name}</b><small>${r.isNew ? '<span class="new">NEW</span>' : r.gems ? `${ICO_G} ${r.gems}개 돌려받음` : 'Lv.' + r.lv}</small></div></div>
          <p class="center">${r.pet.text(petVal(r.pet, r.lv))}</p><div class="row">${r.isNew && S.pet !== r.pet.id ? '<button class="btn" id="mTake">데리고 다니기</button>' : ''}<button class="btn gold" id="mOk">좋아!</button></div>`;
        paint(m);
        $('mOk').onclick = () => { closeModal(); repaint(); };
        if ($('mTake')) $('mTake').onclick = () => { S.pet = r.pet.id; save(); closeModal(); repaint(); };
      }, 900);
      return;
    }
    const b = e.target.closest('[data-p]'); if (!b) return;
    const id = b.dataset.p;
    if (!S.pets[id]) { sfx.hmm(); return toast('펫 알을 깨서 만나 봐요!'); }
    S.pet = S.pet === id ? '' : id; save(); sfx.item(); repaint();
  };
}

// 미션
function pgMission(body) {
  body.innerHTML = `<div class="list">${missionState().map((m) => `<div class="rowCard"><span class="t"><b>${m.name}</b><span class="prog"><i style="width:${m.now / m.need * 100}%"></i></span><small>${m.now} / ${m.need} · ${rewardText(m.reward)}</small></span>
    ${m.claimed ? '<em class="pass">받음</em>' : m.done ? `<button class="btn gold" data-m="${m.id}">받기</button>` : ''}</div>`).join('')}</div>
    <p class="center">출석 ${S.att.streak}일째 · 미션은 날마다 새로 시작해요.</p>`;
  body.onclick = (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = missionState().find((x) => x.id === b.dataset.m); if (!m || !m.done || m.claimed) return;
    S.day.claimed[m.id] = true; give(m.reward); save(); sfx.coin(); toast(rewardText(m.reward) + ' 받았어요!'); repaint();
  };
}

// 랭킹
async function pgRank(body) {
  if (!rankOn()) { body.innerHTML = `<p class="center">반 랭킹은 선생님이 연결하면 열려요.</p><p class="center big">내 최고 점수 ${S.stats.best.toLocaleString()}</p>`; return; }
  body.innerHTML = '<p class="center">불러오는 중…</p>';
  try {
    const list = await topScores();
    if (pageNow !== 'rank') return;
    body.innerHTML = `<div class="list">${list.map((r, i) => `<div class="rowCard ${r.me ? 'me' : ''}"><b class="no">${i + 1}</b>${sp(face(CHAR[r.c] ? r.c : 'm01'), 44)}<span class="t"><b>${esc(r.n)}</b></span><b>${Number(r.s).toLocaleString()}</b></div>`).join('') || '<p class="center">이번 주 첫 기록의 주인공이 되어 봐요!</p>'}</div>`;
  } catch (e) { body.innerHTML = '<p class="center">랭킹을 불러오지 못했어요.</p>'; }
}

// ───────── 연습 모드 ─────────
// 몽몽 카드섬과 같은 규칙: 체크보드에 정한 우리 반 학년보다 낮은 학년 단원은 '연습 모드' —
// 코인 30%만, 보석·별 보석·MKL·미션·랭킹 없음. 쉬운 단원만 돌려 재화를 모으지 못하게(꿀 빨기 막기).
const PRACTICE_COIN = 0.3;
const unitGrade = (id) => +(String(id).match(/^e(\d)/) || [])[1] || 0;
const practiceOf = (id) => !!HUB.grade && unitGrade(id) > 0 && unitGrade(id) < HUB.grade;
const PRACTICE_MSG = () => `우리 반은 ${HUB.grade}학년이라 이 단원은 연습 모드예요 (코인 30%, 보석·MKL·미션 없음)`;

const prac0 = () => !!HUB.grade && +S.grade.slice(1) < HUB.grade;   // 지금 고른 학년 탭이 우리 반보다 낮은가

// ───────── 달리기 ─────────
function runStats() {
  const c = curChar(), lv = S.chars[c.id].lv, st = starOf(c.id), v = skillVal(c, lv, st), is = (k) => (c.skill === k ? v : 0);
  const sf = starFx(st), ff = FAM_FX[c.fam](famLv(c.fam)), pt = curPet(), pv = (k) => (pt && pt.kind === k ? pt.v : 0);
  return {
    maxHp: 100 + S.up.hp * 6 + is('hp') + is('jump') + sf.hp + (ff.hp || 0),
    magnet: 5 + S.up.magnet * 0.5 + is('magnet') + (ff.magnet || 0),
    fever: 6 + S.up.fever * 0.4 + is('fever') + (ff.fever || 0) + pv('fever'),
    coinMul: 1 + S.up.coin * 0.05 + is('coin') / 100 + (ff.coin || 0) / 100 + pv('coin') / 100,
    jellyMul: 1 + S.up.jelly * 0.08 + is('score') / 100 + sf.jelly / 100 + pv('score') / 100,
    shields: Math.floor(is('shield')) + (ff.shields || 0), heal: is('heal') + (ff.heal || 0), jumps: c.skill === 'jump' ? 3 : 2, revive: is('revive'),
    gaugeMul: sf.gaugeMul, sp0: sf.sp0,
  };
}
let lastUnit = null;
async function play(unit) {
  lastUnit = unit;
  toast('문제를 준비하는 중…', 900);
  let qs = [];
  try { const round = S.round[unit.id] || 0; qs = await drill(unit.id, HUB.sid || 'guest', round); S.round[unit.id] = round + 1; save(); }
  catch (e) { console.warn(e); }
  if (!qs.length) return toast('이 단원 문제를 불러오지 못했어요.');
  if (practiceOf(unit.id)) toast(PRACTICE_MSG(), 3200);
  show('run'); padsApply();
  const st = runStats();
  startRun({
    qs, st, ch: curChar().id, run: curChar().run, rig: curChar().rig, el: curChar().el, job: JOBS[curChar().job], cos: {}, pet: curPet(), themeIdx: unit.th || 0, paintSprites: paint,
    paintIcon: (el, name) => { el.classList.add('spr'); el.style.cssText = sprStyle(name, 44); },
    canContinue: () => new Promise((res) => {
      if (S.coins < CONTINUE_COST) return res(false);
      modal(`<h2 class="ribbon">조금만 더!</h2><p>코인으로 다시 일어나 이어 달릴까요?</p><div class="row"><button class="btn" id="mNo">그만하기</button><button class="btn gold" id="mYes">이어 달리기 · ${ICO_C}${CONTINUE_COST}</button></div>`);
      $('mNo').onclick = () => { closeModal(); res(false); };
      $('mYes').onclick = () => { pay('coins', CONTINUE_COST); save(); closeModal(); sfx.item(); res(true); };
    }),
    onHide: openPause,
    onEnd: (r) => result(unit, r, st),
  });
}

// 🎮 단추 배치(2026-12-20 광호): 오른손(기본: 점프·슬라이드·대시 오른쪽, 스킬 왼쪽) · 왼손(거꾸로) · 양쪽(예전: 점프 왼쪽, 스킬 가운데)
const PADS = [['right', '오른손'], ['left', '왼손'], ['classic', '양쪽']];
function padsApply() { const r = $('run'); PADS.forEach(([k]) => r.classList.remove('pads-' + k)); r.classList.add('pads-' + (S.pads || 'right')); }
const padsRow = () => `<div class="padsSet"><b>🎮 단추 배치</b><span class="seg">${PADS.map(([k, n]) => `<button data-pads="${k}" class="${(S.pads || 'right') === k ? 'on' : ''}">${n}</button>`).join('')}</span></div>`;
function padsBind(root) { root.querySelectorAll('[data-pads]').forEach((b) => { b.onclick = () => { S.pads = b.dataset.pads; save(); padsApply(); sfx.tap(); root.querySelectorAll('[data-pads]').forEach((x) => x.classList.toggle('on', x === b)); }; }); }
function openPause() {
  if (!$('modal').hidden) return;
  pauseRun(true);
  modal(`<h2 class="ribbon">잠깐 쉬기</h2><p><b>점프</b>는 두 번까지, <b>슬라이드</b>는 꾹, <b>대시</b>로 쑥!<br>스킬 단추가 빛나면 <b>특수 스킬</b>!<br>문제가 나오면 정답 젤리를 톡!</p><div class="row"><button class="btn" id="mNo">그만두기</button><button class="btn gold" id="mYes">계속 달리기</button></div>${padsRow()}`);
  padsBind($('modalBody'));
  $('mYes').onclick = () => { closeModal(); pauseRun(false); };
  $('mNo').onclick = () => { closeModal(); stopRun(); lobby(); };
}
$('btnPause').onclick = openPause;

// ───────── 📱 휴대폰 = 가로 화면(2026-12-20) ─────────
// 휴대폰(손가락 기기 + 짧은 변 < 600px)이 세로면 '가로로 돌려 주세요' 판이 덮는다(css #rotate).
// 안드로이드 크롬은 처음 누를 때 전체 화면 + 가로 고정을 시도(아이폰 사파리는 막혀 있어 안내만). 달리는 중에 세로로 돌리면 잠깐 쉬기.
const IS_PHONE = (() => { try { return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } })();
async function goLandscape() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
  } catch (e) { /* 아이폰·막힌 기기: 안내 판만 */ }
}
if (IS_PHONE) {
  document.body.classList.add('phone');
  const canLock = !!(document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock);
  $('rotGo').hidden = !canLock;
  $('rotGo').onclick = () => goLandscape();
  if (canLock) document.addEventListener('pointerdown', function once() { document.removeEventListener('pointerdown', once, true); goLandscape(); }, true);
  const mq = matchMedia('(orientation: portrait)');
  const onTurn = () => { if (mq.matches && runActive()) openPause(); };
  mq.addEventListener ? mq.addEventListener('change', onTurn) : mq.addListener(onTurn);
}

async function result(unit, r, st) {
  const stars = !r.clear ? (r.firstOk >= 5 ? 1 : 0) : r.firstOk >= r.total ? 3 : r.firstOk >= PASS_OK ? 2 : 1;
  const pass = r.clear && r.firstOk >= PASS_OK;
  const prac = practiceOf(unit.id);
  const coins = Math.round((r.coins + r.firstOk * 10 + (r.clear ? 50 : 0)) * st.coinMul * (prac ? PRACTICE_COIN : 1));
  const sg = S.stages[unit.id] || (S.stages[unit.id] = { best: 0, stars: 0, plays: 0 });
  // 🐾 펫 보물 줍기: 번 코인의 gift% 더, gem% 확률로 보석 1개(연습 모드는 보석 없음)
  const pt = curPet(), petCoins = pt ? Math.round(coins * pt.gift / 100) : 0, petGemGot = pt && !prac && Math.random() * 100 < pt.gem ? 1 : 0;
  const firstPass = pass && !sg.pass && !prac;   // 🎓 처음 통과 보석(학년 돌파에 씀)
  const newStars = Math.max(0, stars - (sg.stars || 0)), gems = (prac ? 0 : newStars * 2) + (firstPass ? GRADE_UP.passGem : 0) + petGemGot;
  sg.plays++; sg.best = Math.max(sg.best, r.score); sg.stars = Math.max(sg.stars || 0, stars); if (pass) sg.pass = true;
  S.coins += coins + petCoins; S.gems += gems;
  if (!prac) { S.day.ok += r.firstOk; S.day.jelly += r.jellies; S.day.fever += r.fevers; if (pass) S.day.pass++; }
  S.stats.runs++; const newBest = !prac && r.score > S.stats.best; if (!prac) S.stats.best = Math.max(S.stats.best, r.score);
  save();
  if (rankOn() && !prac) postScore(HUB.name || '손님', S.stats.best, S.cur);
  // 📒 선생님 현황판용 단원 기록(체크보드) — 별·통과·최고 점수·달린 수·이번 판 한 번에 맞힌 수·보스·다시 볼 문제
  sg.bw = (sg.bw || 0) + (r.boss === 'win' ? 1 : 0); save();
  postRunLog(unit.id, { s: sg.stars || 0, p: !!sg.pass, b: sg.best || 0, n: sg.plays || 0, ok: r.firstOk, t: r.total, bw: sg.bw, pr: !!prac, d: (() => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); })(),
    w: r.log.filter((l) => l && !l.first).map((l) => String(l.text).replace(/<[^>]+>/g, '').slice(0, 60) + ' → ' + l.answer).join(' / ').slice(0, 400) });
  let mkl = null; if (pass && !prac) mkl = await earnPass(unit.id, unit.title);
  // 🎫 원정 티켓: 그 단원의 마을 티켓(연습 모드는 없음). 처음 통과한 단원은 더 많이
  const vil = unit.vil || 'forest', first = pass && !sg.tixFirst;
  let tix = 0; if (pass && !prac) { tix = earnTix(vil, unit.id, TIX_PASS + (first ? TIX_FIRST : 0), TIX_DAY_UNIT); if (first && tix) sg.tixFirst = 1; save(); }
  const again = r.log.filter((l) => l && !l.first);
  show('result');
  r.clear ? sfx.win() : sfx.hmm();
  $('resBody').innerHTML = `<h2 class="ribbon">${prac ? (r.clear ? '연습 완주!' : '연습 끝!') : pass ? '단원 통과!' : r.clear ? '완주 성공!' : '여기까지 달렸어!'}</h2>
    <div class="resTop">${heroHTML(S.cur, petOn(), 120)}<div><div class="stars big">${[1, 2, 3].map((n) => `<i class="${stars >= n ? 'on' : ''}" style="animation-delay:${n * 0.25}s">★</i>`).join('')}</div>
    <p class="score res">${r.score.toLocaleString()}${newBest ? ' <span class="new">최고!</span>' : ''}</p></div></div>
    <div class="resGrid"><span>한 번에 맞힌 문제<b>${r.firstOk} / ${r.total}</b></span><span>가장 긴 연속 정답<b>${r.maxCombo}</b></span><span>먹은 젤리<b>${r.jellies}</b></span><span>피버 타임<b>${r.fevers}번</b></span></div>
    <div class="gain"><span>${ICO_C}+${coins}</span>${gems ? `<span>${ICO_G}+${gems}</span>` : ''}${mkl && mkl.got ? `<span>${sp('u27', 24)}+${mkl.got} MKL</span>` : ''}${tix ? `<span>${tixIco(vil)} ${FAMS[vil].short} 티켓 +${tix}</span>` : ''}</div>
    ${firstPass ? `<p class="hint">💎 처음 통과 보석 +${GRADE_UP.passGem} · ${gradeTop() < 6 ? `${gradeTop() + 1}학년 돌파까지 ${ICO_G} ${Math.min(S.gems, GRADE_UP.cost)} / ${GRADE_UP.cost}` : '모든 학년 열림'}</p>` : ''}
    ${r.boss === 'win' ? `<p class="bossLine win">🐲 <b>${esc(r.bossName)}</b>을(를) 물리쳤어요!</p>` : r.boss === 'run' ? `<p class="bossLine">🐲 ${esc(r.bossName)}이(가) 도망갔어요. 문제를 더 많이 맞히면 정답 파워가 세져요!</p>` : ''}
    ${pt ? `<p class="petGift">${sp(pt.spr, 34)}<span><b>${pt.name}</b> 응원 점수 +${(r.cheer || 0).toLocaleString()} · 코인 ${ICO_C}+${petCoins} 주워 왔어요${petGemGot ? ` · 보석 ${ICO_G}+1 발견!` : ''}</span></p>` : ''}
    ${tix ? `<p class="hint">${FAMS[vil].icon} ${FAMS[vil].name} 뽑기에서 친구를 만나 봐요!</p>` : pass && !prac ? '<p class="hint">이 단원 티켓은 오늘 다 받았어요. 다른 원정도 떠나 봐요!</p>' : ''}
    ${prac ? `<p class="prac">🧪 ${PRACTICE_MSG()}</p>` : ''}
    ${pass ? '' : `<p class="hint">한 번에 ${PASS_OK}개를 맞히고 결승선에 닿으면 단원 통과예요.</p>`}
    ${again.length ? `<div class="again"><h3>다시 보면 좋은 문제</h3>${again.map((l) => `<div class="wq"><span>${l.text}</span><b>→ ${esc(String(l.answer))}</b></div>`).join('')}</div>` : ''}
    <div class="row"><button class="btn" id="rLobby">로비로</button><button class="btn gold" id="rAgain">새 문제로 한 번 더!</button></div>`;
  paint($('resBody')); pretty($('resBody').querySelector('.again'));
  $('rLobby').onclick = () => { sfx.tap(); lobby(); };
  $('rAgain').onclick = () => { sfx.tap(); play(unit); };
}

boot();
