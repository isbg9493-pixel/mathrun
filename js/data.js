// 게임 데이터 — 캐릭터·강화·의상·테마·미션. 숫자 밸런스는 여기만 고치면 된다.

// 성급(★): 뽑을 때 별(캐릭터의 rar = 처음 별 1~4) → 같은 친구 조각으로 승급해 ★6 까지
export const RAR = {
  1: { name: '★1', color: '#8fa3b8' },
  2: { name: '★2', color: '#3b9bf5' },
  3: { name: '★3', color: '#a25cf0' },
  4: { name: '★4', color: '#f5a623' },
  5: { name: '★5', color: '#ff5f6d' },
  6: { name: '★6', color: '#12b886' },
};
export const MAX_STAR = 6;
export const starCost = (s) => ({ shards: 5 * s, coins: 400 * s });     // ★s → ★s+1
// 별이 하나 오를 때마다 붙는 능력(★1 은 기본)
export const STAR_FX = { hp: 6, jelly: 5, skill: 0.2, gauge: 0.1 };
export const starFx = (s) => {
  const n = Math.max(0, s - 1);
  return { hp: STAR_FX.hp * n, jelly: STAR_FX.jelly * n, skillMul: 1 + STAR_FX.skill * n, gaugeMul: 1 + STAR_FX.gauge * n, sp0: s >= 5 ? 30 : 0 };
};
export const starText = (s) => {
  const f = starFx(s);
  return s <= 1 ? '기본 능력' : `최대 체력 +${f.hp} · 젤리 점수 +${f.jelly}% · 고유 능력 ×${f.skillMul.toFixed(1)} · 스킬 게이지 +${Math.round((f.gaugeMul - 1) * 100)}%${f.sp0 ? ' · 스킬 게이지 30%에서 출발' : ''}`;
};

// 계열: 달리는 친구의 계열 특성이 켜진다. 그 계열 친구를 많이 모을수록 특성이 세진다(도감 단계 1~3)
export const FAMS = {
  beast:   { name: '수인', icon: '🐾', color: '#c97b2a', trait: '날쌘 발',     text: (t) => `자석 시간 +${[1, 2, 3][t - 1]}초` },
  nature:  { name: '자연', icon: '🌿', color: '#2f9e44', trait: '자연의 숨결', text: (t) => `정답을 맞히면 체력 +${[3, 5, 8][t - 1]} 더` },
  element: { name: '원소', icon: '✨', color: '#1c7ed6', trait: '원소 공명',   text: (t) => `피버 시간 +${[1, 1.5, 2.5][t - 1]}초` },
  food:    { name: '음식', icon: '🍰', color: '#e64980', trait: '맛있는 냄새', text: (t) => `코인 +${[8, 12, 20][t - 1]}%` },
  hero:    { name: '판타지 영웅', icon: '⚔️', color: '#7048e8', trait: '영웅의 각오', text: (t) => `방패 ${[1, 1, 2][t - 1]}개로 출발${t > 1 ? ' · 최대 체력 +' + [0, 10, 15][t - 1] : ''}` },
};
// 도감 단계: 그 계열을 절반 넘게 모으면 2단계, 모두 모으면 3단계
export const famTier = (have, all) => (have >= all ? 3 : have * 2 >= all ? 2 : 1);
export const FAM_FX = {
  beast:   (t) => ({ magnet: [1, 2, 3][t - 1] }),
  nature:  (t) => ({ heal: [3, 5, 8][t - 1] }),
  element: (t) => ({ fever: [1, 1.5, 2.5][t - 1] }),
  food:    (t) => ({ coin: [8, 12, 20][t - 1] }),
  hero:    (t) => ({ shields: [1, 1, 2][t - 1], hp: [0, 10, 15][t - 1] }),
};

// 스킬: [기본값, 레벨마다 더해지는 값]
export const SKILLS = {
  hp:     { name: '튼튼한 몸',   text: (v) => `체력 +${v}`,                 base: 10, per: 4 },
  magnet: { name: '끌어당기기', text: (v) => `자석 시간 +${v}초`,           base: 1,  per: 0.4 },
  coin:   { name: '황금 손',     text: (v) => `코인 +${v}%`,                 base: 8,  per: 3 },
  fever:  { name: '신나는 질주', text: (v) => `피버 시간 +${v}초`,           base: 1,  per: 0.3 },
  shield: { name: '든든한 방패', text: (v) => `방패 ${v}개를 들고 출발`,     base: 1,  per: 0.25 },
  heal:   { name: '깨달음의 빛', text: (v) => `정답을 맞히면 체력 +${v} 더`, base: 4,  per: 1 },
  score:  { name: '젤리 사랑',   text: (v) => `젤리 점수 +${v}%`,            base: 10, per: 4 },
  jump:   { name: '하늘 걸음',   text: (v) => `3단 점프 · 체력 +${v}`,       base: 4,  per: 2 },
  revive: { name: '다시 일어나기', text: (v) => `쓰러져도 체력 ${v}로 한 번 부활`, base: 30, per: 5 },
};
export const skillVal = (ch, lv, star) => {
  const s = SKILLS[ch.skill];
  const v = (s.base + s.per * (lv - 1)) * starFx(star || ch.rar).skillMul;
  return Math.round(v * 10) / 10;
};

// 직업 — 달리는 중 게이지가 차면 쓰는 특수 스킬(가운데 아래 단추). kind 는 run.js 의 useSkill 이 읽는다
export const JOBS = {
  knight: { name: '기사',     skill: '방패 돌진',   text: '4초 동안 돌진! 장애물을 모두 부숴요',            kind: 'dash',    v: 4,  icon: 'u25' },
  mage:   { name: '마법사',   skill: '별 마법',     text: '앞에 있는 장애물을 모두 별로 바꿔요',             kind: 'convert', v: 0,  icon: 'u17' },
  archer: { name: '궁수',     skill: '꿰뚫는 화살', text: '장애물을 쏘아 없애고 6초 동안 젤리를 끌어와요',   kind: 'burst',   v: 6,  icon: 'u15' },
  rogue:  { name: '닌자',     skill: '분신술',      text: '분신 2개가 부딪힘을 대신 막아 줘요',              kind: 'shield',  v: 2,  icon: 'u26' },
  healer: { name: '사제',     skill: '치유의 빛',   text: '체력을 35 채워요',                                kind: 'heal',    v: 35, icon: 'u11' },
  fairy:  { name: '요정',     skill: '하늘 날기',   text: '5초 동안 하늘을 날며 별 길을 달려요',             kind: 'fly',     v: 5,  icon: 'j28' },
  bard:   { name: '음유시인', skill: '신나는 연주', text: '바로 피버 타임이 시작돼요',                       kind: 'fever',   v: 0,  icon: 'u19' },
  spirit: { name: '정령',     skill: '원소 폭발',   text: '화면의 장애물을 터뜨려 점수로 바꾸고 번개처럼 달려요', kind: 'boom', v: 2.5, icon: 'j62' },
  giant:  { name: '거인',     skill: '거대화',      text: '5초 동안 커져서 쿵쿵! 무엇이든 밟고 지나가요',    kind: 'giant',   v: 5,  icon: 'u08' },
};

// 캐릭터 46명 (이름은 모두 새로 지은 것). rar = 처음 별, run = 달리기 컷(r01~r27), fam = 계열
const C = (id, name, rar, skill, job, fam, run, rig) => ({ id, name, rar, skill, job, fam, run, rig });   // rig = 관절 캐릭터(rig.js)
export const CHARS = [
  // 🐾 수인
  C('c37', '당근 토끼 깡총', 1, 'jump', 'archer', 'beast', 'r18'), C('c25', '고양이 검사 냥이', 1, 'score', 'knight', 'beast'),
  C('c31', '여우 소녀 단풍', 1, 'coin', 'bard', 'beast'), C('c17', '늑대 전사 으르렁', 1, 'hp', 'giant', 'beast', 'r14', 'wolf'),
  C('c36', '복면 고양이 살금', 2, 'coin', 'rogue', 'beast', 'r17'), C('c38', '곰 수호자 우람', 2, 'hp', 'knight', 'beast', 'r19'),
  C('c39', '여우불 주술사 아롱', 3, 'fever', 'mage', 'beast', 'r20'), C('c35', '그림자 고양이 까망', 3, 'coin', 'mage', 'beast'),
  // 🌿 자연
  C('c41', '꽃의 요정 꽃잎', 1, 'magnet', 'fairy', 'nature', 'r22'), C('c03', '숲의 궁수 리프', 1, 'magnet', 'archer', 'nature', 'r03'),
  C('c24', '버섯 주술사 송이', 1, 'hp', 'healer', 'nature', 'r16'), C('c07', '요정 공주 반짝', 2, 'heal', 'fairy', 'nature', 'r07'),
  C('c30', '보랏빛 인어 라라', 2, 'magnet', 'fairy', 'nature'), C('c33', '하늘 요정 포르르', 2, 'jump', 'archer', 'nature'),
  C('c40', '숲의 드루이드 새싹', 3, 'heal', 'healer', 'nature', 'r21'), C('c22', '바다 인어 물결', 3, 'magnet', 'fairy', 'nature', 'r15'),
  // ✨ 원소
  C('c43', '물방울 슬라임 몽글', 1, 'hp', 'giant', 'element', 'r24'), C('c09', '불꽃 정령 화르르', 3, 'score', 'spirit', 'element', 'r10'),
  C('c11', '바위 골렘 쿵', 3, 'hp', 'giant', 'element', 'r12'), C('c15', '불새 정령 이글', 3, 'fever', 'spirit', 'element'),
  C('c10', '얼음 마녀 눈꽃', 4, 'heal', 'spirit', 'element', 'r11'), C('c42', '번개 정령 찌릿', 4, 'score', 'spirit', 'element', 'r23'),
  // 🍰 음식
  C('c45', '초코칩 마법사 바삭', 2, 'score', 'mage', 'food', 'r26'), C('c46', '커피 바리스타 라떼', 2, 'coin', 'bard', 'food', 'r27'),
  C('c44', '딸기 케이크 기사 말랑', 3, 'shield', 'knight', 'food', 'r25'),
  // ⚔️ 판타지 영웅
  C('c29', '방패 소년 루카', 1, 'shield', 'knight', 'hero'), C('c32', '분홍 마법소녀 미미', 1, 'heal', 'mage', 'hero'),
  C('c06', '꼬마 닌자 슉', 1, 'jump', 'rogue', 'hero'), C('c08', '떠돌이 악사 도레', 1, 'coin', 'bard', 'hero', 'r08'),
  C('c27', '뿔난 창잡이 우직', 1, 'shield', 'giant', 'hero'), C('c34', '방랑 검객 바람', 1, 'score', 'knight', 'hero'),
  C('c04', '연금술 마녀 보라', 2, 'magnet', 'mage', 'hero', 'r04'), C('c05', '황금 성기사 단단', 2, 'shield', 'knight', 'hero', 'r05'),
  C('c12', '빛의 사제 온유', 2, 'heal', 'healer', 'hero', 'r13'), C('c14', '그림자 닌자 밤', 2, 'jump', 'rogue', 'hero', 'r06'),
  C('c18', '별 마법사 미르', 2, 'fever', 'mage', 'hero'), C('c20', '강철 기사 철컥', 2, 'hp', 'knight', 'hero'),
  C('c21', '태엽 로봇 똑딱', 2, 'coin', 'giant', 'hero'), C('c26', '은발 현자 서리', 2, 'score', 'mage', 'hero'),
  C('c28', '바람 발키리 휘', 2, 'fever', 'knight', 'hero'),
  C('c02', '별빛 마법사 루미', 3, 'fever', 'mage', 'hero', 'r02'), C('c13', '달밤의 백작', 3, 'revive', 'rogue', 'hero', 'r09'),
  C('c23', '황금 발키리 해나', 3, 'shield', 'knight', 'hero'),
  C('c01', '붉은 용기사 불꽃', 4, 'score', 'knight', 'hero', 'r01'), C('c16', '불사조 피닉스', 4, 'revive', 'fairy', 'hero'),
  C('c19', '별빛 천사 은하', 4, 'fever', 'healer', 'hero'),
];
export const CHAR = Object.fromEntries(CHARS.map((c) => [c.id, c]));
// 그림 이름: 달리기 컷이 있으면 첫 컷이 얼굴
export const face = (id) => (CHAR[id] && CHAR[id].run ? CHAR[id].run + 'f1' : id);
export const STARTERS = ['c17', 'c37', 'c41', 'c43'];   // c17 늑대 = 관절 캐릭터 시험(2026-12-17)
export const MAX_LV = 10;
export const lvCost = (lv) => ({ coins: 150 * lv, shards: lv });          // lv → lv+1
export const DUP_SHARDS = { 1: 2, 2: 3, 3: 5, 4: 8 };
export const famCount = (fam) => CHARS.filter((c) => c.fam === fam).length;

// 뽑기
export const GACHA = {
  coin: { name: '젤리 캡슐', cost: 300, cur: 'coins', rate: { 1: 62, 2: 28, 3: 8.5, 4: 1.5 }, icon: 'j46' },
  gem:  { name: '무지개 캡슐', cost: 10, cur: 'gems', rate: { 2: 62, 3: 30, 4: 8 }, icon: 'j43' },
};
export const PITY = 30;     // 이만큼 뽑는 동안 영웅 이상이 없으면 다음은 영웅 이상

// 공통 강화 (레벨 0~10)
export const UPS = [
  { id: 'hp',     name: '체력 물약',   icon: 'u07', text: (l) => `최대 체력 +${l * 6}` },
  { id: 'magnet', name: '자석 강화',   icon: 'j31', text: (l) => `자석 시간 +${(l * 0.5).toFixed(1)}초` },
  { id: 'fever',  name: '피버 강화',   icon: 'u19', text: (l) => `피버 시간 +${(l * 0.4).toFixed(1)}초` },
  { id: 'coin',   name: '코인 주머니', icon: 'u27', text: (l) => `코인 +${l * 5}%` },
  { id: 'jelly',  name: '젤리 연구',   icon: 'u01', text: (l) => `젤리 점수 +${l * 8}%` },
];
export const upCost = (lv) => Math.round(120 * Math.pow(lv + 1, 1.6) / 10) * 10;
export const MAX_UP = 10;

// 의상 — slot: hat(머리)·back(등)·pet(친구)·aura(발밑)
const K = (id, name, slot, cost, cur = 'coins') => ({ id, name, slot, cost, cur });
export const COSTUMES = [
  K('k01', '마법사 모자', 'hat', 400), K('k02', '황금 왕관', 'hat', 15, 'gems'), K('k03', '해적 모자', 'hat', 600),
  K('k04', '흰 고양이 귀', 'hat', 500), K('k05', '검은 고양이 귀', 'hat', 500), K('k06', '꽃 화관', 'hat', 400),
  K('k07', '깃털 모자', 'hat', 700), K('k08', '모험가 모자', 'hat', 600), K('k20', '분홍 리본', 'hat', 300),
  K('k09', '별빛 망토', 'back', 800), K('k10', '붉은 망토', 'back', 800), K('k11', '요정 날개', 'back', 12, 'gems'),
  K('k12', '박쥐 날개', 'back', 12, 'gems'),
  K('k29', '아기 고양이', 'pet', 20, 'gems'), K('k30', '흰 강아지', 'pet', 20, 'gems'),
  K('k31', '물방울 고리', 'aura', 900), K('k32', '보랏빛 불꽃', 'aura', 18, 'gems'),
];
export const COS = Object.fromEntries(COSTUMES.map((c) => [c.id, c]));
export const SLOTS = { hat: '머리', back: '등', pet: '친구', aura: '발밑' };

// 맵 테마 — top: 바닥 그림에서 발이 닿는 높이(그림 위에서부터 비율)
export const THEMES = [
  { id: 'forest',  name: '속삭이는 숲',   bg: 'm28', ground: 'm10', top: 0.38, plat: 'm05', ptop: 0.42, jelly: ['j01', 'j04', 'j23'], deco: ['m25'], sky: ['#bfe9d6', '#6fbf9a'], soil: '#6b4226', tint: '#2f7d5b' },
  { id: 'candy',   name: '달콤 구름 나라', bg: 'm30', ground: 'm03', top: 0.47, plat: 'm14', ptop: 0.42, jelly: ['j02', 'j33', 'j35'], deco: [], sky: ['#ffd9ec', '#f7a8d0'], soil: '#e88bb5', tint: '#d95f9c' },
  { id: 'lava',    name: '용암 동굴',     bg: 'm29', ground: 'm11', top: 0.2, plat: 'm02', ptop: 0.42, jelly: ['j58', 'j20', 'j18'], deco: ['m26', 'm27'], sky: ['#5a2418', '#c7481f'], soil: '#4a3a33', tint: '#a3341a' },
  { id: 'crystal', name: '수정 동굴',     bg: 'm31', ground: 'm13', top: 0.47, plat: 'm14', ptop: 0.42, jelly: ['j05', 'j10', 'j42'], deco: [], sky: ['#2a2f6b', '#5b63c9'], soil: '#3d86c9', tint: '#4b54b8' },
];

// 오늘의 미션 (날마다 처음부터)
export const MISSIONS = [
  { id: 'ok',    name: '한 번에 정답 10개',   need: 10,  key: 'ok',    reward: { coins: 150 } },
  { id: 'jelly', name: '젤리 300개 먹기',     need: 300, key: 'jelly', reward: { coins: 100 } },
  { id: 'fever', name: '피버 타임 2번',       need: 2,   key: 'fever', reward: { coins: 100 } },
  { id: 'pass',  name: '단원 드릴 통과 1번',  need: 1,   key: 'pass',  reward: { gems: 3 } },
];
export const ATTEND = [{ coins: 100 }, { coins: 150 }, { gems: 2 }, { coins: 200 }, { coins: 250 }, { gems: 3 }, { gems: 10 }];

export const PASS_OK = 8;         // 10문제 중 한 번에 맞힌 수가 이만큼이면 통과 (PLAN §3.1 드릴 8/10)
export const CONTINUE_COST = 100; // 이어 달리기
