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

// 🏝️ 몽몽섬 마을(몽몽 카드섬 세계관 확장) — 친구는 모두 어느 마을 사람. 달리는 친구의 마을 특성이 켜지고,
// 그 마을 친구를 많이 모을수록 특성이 세진다(도감 단계 1~3). 뽑기도 마을마다 따로(그 마을 원정 티켓으로만)
export const FAMS = {
  forest:  { name: '도토리 숲 마을',   short: '숲',   icon: '🌲', color: '#2f9e44', trait: '숲의 숨결',   text: (t) => `정답을 맞히면 체력 +${[3, 5, 8][t - 1]} 더` },
  sea:     { name: '조개 바다 마을',   short: '바다', icon: '🌊', color: '#1c7ed6', trait: '파도 자석',   text: (t) => `자석 시간 +${[1, 2, 3][t - 1]}초` },
  field:   { name: '해바라기 들판 마을', short: '들판', icon: '🌻', color: '#e8a10c', trait: '들판의 용기', text: (t) => `방패 ${[1, 1, 2][t - 1]}개로 출발${t > 1 ? ' · 최대 체력 +' + [0, 10, 15][t - 1] : ''}` },
  kitchen: { name: '보글보글 부엌 마을', short: '부엌', icon: '🍳', color: '#e64980', trait: '맛있는 냄새', text: (t) => `코인 +${[8, 12, 20][t - 1]}%` },
  moon:    { name: '달그림자 마을',     short: '달',   icon: '🌙', color: '#7048e8', trait: '달빛 질주',   text: (t) => `피버 시간 +${[1, 1.5, 2.5][t - 1]}초` },
};
export const VILLAGES = Object.keys(FAMS);
// 단원 → 마을: 학년 단원 목록의 차례대로 돌아가며(1단원 숲, 2단원 바다 …). 그 단원 원정을 통과하면 그 마을 티켓
export const villageOf = (i) => VILLAGES[i % VILLAGES.length];
// 도감 단계: 그 마을 친구를 절반 넘게 모으면 2단계, 모두 모으면 3단계
export const famTier = (have, all) => (have >= all ? 3 : have * 2 >= all ? 2 : 1);
export const FAM_FX = {
  forest:  (t) => ({ heal: [3, 5, 8][t - 1] }),
  sea:     (t) => ({ magnet: [1, 2, 3][t - 1] }),
  field:   (t) => ({ shields: [1, 1, 2][t - 1], hp: [0, 10, 15][t - 1] }),
  kitchen: (t) => ({ coin: [8, 12, 20][t - 1] }),
  moon:    (t) => ({ fever: [1, 1.5, 2.5][t - 1] }),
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
  knight: { name: '기사',     skill: '방패 돌진',   text: '장애물을 모두 부수며 돌진해요',            kind: 'dash',    v: 4,  icon: 'u25' },
  mage:   { name: '마법사',   skill: '별 마법',     text: '앞에 있는 장애물을 모두 별로 바꿔요',             kind: 'convert', v: 0,  icon: 'u17' },
  archer: { name: '궁수',     skill: '꿰뚫는 화살', text: '장애물을 쏘아 없애고 6초 동안 젤리를 끌어와요',   kind: 'burst',   v: 6,  icon: 'u15' },
  rogue:  { name: '닌자',     skill: '분신술',      text: '분신 2개가 부딪힘을 대신 막아 줘요',              kind: 'shield',  v: 2,  icon: 'u26' },
  healer: { name: '사제',     skill: '치유의 빛',   text: '체력을 35 채워요',                                kind: 'heal',    v: 35, icon: 'u11' },
  fairy:  { name: '요정',     skill: '하늘 날기',   text: '5초 동안 하늘을 날며 별 길을 달려요',             kind: 'fly',     v: 5,  icon: 'j28' },
  bard:   { name: '음유시인', skill: '신나는 연주', text: '바로 피버 타임이 시작돼요',                       kind: 'fever',   v: 0,  icon: 'u19' },
  spirit: { name: '정령',     skill: '원소 폭발',   text: '화면의 장애물을 터뜨려 점수로 바꾸고 번개처럼 달려요', kind: 'boom', v: 2.5, icon: 'j62' },
  giant:  { name: '거인',     skill: '거대화',      text: '5초 동안 커져서 쿵쿵! 무엇이든 밟고 지나가요',    kind: 'giant',   v: 5,  icon: 'u08' },
};

// 🔮 속성(2026-12-20): 친구마다 하나. 특수 스킬을 쓸 때 그 속성 색·모양의 이펙트가 터진다(run.js skillFx).
// c = [가장자리(진함), 가운데, 심(밝음)] — 불꽃 줄기 3겹을 이 색으로 그림. p = 같이 흩날리는 것
export const ELEMENTS = {
  fire:    { name: '불',   icon: '🔥', c: ['#b3170a', '#ff7a1a', '#ffe36e'], p: 'ember' },
  water:   { name: '물',   icon: '💧', c: ['#0b4fa8', '#3fa9f5', '#d6f3ff'], p: 'drop' },
  ice:     { name: '얼음', icon: '❄️', c: ['#2a6fb0', '#8fd3ff', '#ffffff'], p: 'shard' },
  thunder: { name: '번개', icon: '⚡', c: ['#8a5a00', '#ffd21f', '#fffbe0'], p: 'bolt' },
  wind:    { name: '바람', icon: '🍃', c: ['#0e7a4f', '#5fe39a', '#eafff4'], p: 'leaf' },
  earth:   { name: '땅',   icon: '🪨', c: ['#5b3416', '#c9893f', '#ffe7c2'], p: 'rock' },
  light:   { name: '빛',   icon: '✨', c: ['#b88a00', '#ffe066', '#ffffff'], p: 'spark' },
  dark:    { name: '어둠', icon: '🌑', c: ['#2a0f4d', '#8250ff', '#e8dcff'], p: 'smoke' },
  sweet:   { name: '달콤', icon: '🍭', c: ['#c2185b', '#ff8fbf', '#fff0f7'], p: 'heart' },
};
const EL = {
  m01: 'wind', m03: 'wind', m10: 'earth', m20: 'earth', m34: 'earth', m04: 'earth', m08: 'dark', m16: 'earth', m28: 'fire', m05: 'fire', m18: 'thunder', m30: 'wind',
  m11: 'ice', m22: 'water', m31: 'water', m35: 'ice', m13: 'water', m24: 'water', m27: 'water', m40: 'ice', m26: 'thunder',
  m14: 'light', m15: 'thunder', m17: 'wind', m25: 'dark', m29: 'earth', m32: 'thunder', m33: 'wind', m07: 'fire', m39: 'earth', m12: 'thunder', m06: 'fire', m19: 'light',
  m41: 'sweet', m46: 'sweet', m47: 'fire', m42: 'fire', m43: 'sweet', m45: 'fire', m50: 'water', m44: 'ice', m49: 'fire', m48: 'ice',
  m23: 'dark', m21: 'dark', m38: 'fire', m36: 'dark', m02: 'dark', m37: 'fire',
};

// 관절 친구 49명 (#01~#50, 이름은 모두 새로 지은 것). id = 'm' + 시트 번호 = 관절 그림 이름(js/rigs.js).
// rar = 처음 별, fam = 마을, lock = 특별한 기록을 세워야 뽑기에 나오는 친구(UNLOCKS)
const C = (id, name, rar, skill, job, fam, lock) => ({ id, name, rar, skill, job, fam, rig: id, lock, el: EL[id] || 'light' });
export const CHARS = [
  // 🌲 도토리 숲 마을
  C('m01', '늑대 전사 으르렁', 1, 'hp', 'knight', 'forest'), C('m03', '토끼 정찰병 깡총', 1, 'jump', 'archer', 'forest'),
  C('m10', '다람쥐 정찰병 도토', 1, 'magnet', 'archer', 'forest'), C('m20', '오소리 광부 탕탕', 1, 'coin', 'giant', 'forest'),
  C('m34', '두더지 발굴가 파파', 1, 'coin', 'giant', 'forest'), C('m04', '곰 수호자 우람', 2, 'shield', 'giant', 'forest'),
  C('m08', '너구리 도적 살금', 2, 'coin', 'rogue', 'forest'), C('m16', '고슴도치 전사 뾰족', 2, 'hp', 'knight', 'forest'),
  C('m28', '레드판다 연금술사 퐁', 2, 'heal', 'healer', 'forest'), C('m05', '여우 주술사 아롱', 3, 'fever', 'mage', 'forest'),
  C('m18', '멧돼지 기사 돌진', 3, 'shield', 'knight', 'forest'), C('m30', '스라소니 사냥꾼 휙', 3, 'score', 'archer', 'forest'),
  // 🌊 조개 바다 마을
  C('m11', '펭귄 전사 뒤뚱', 1, 'shield', 'knight', 'sea'), C('m22', '개구리 도적 폴짝', 1, 'jump', 'rogue', 'sea'),
  C('m31', '오리너구리 선원 꽥', 1, 'magnet', 'bard', 'sea'), C('m35', '바다표범 러너 몽실', 1, 'hp', 'fairy', 'sea'),
  C('m13', '수달 해적 출렁', 2, 'coin', 'rogue', 'sea'), C('m24', '거북 방패병 단단', 2, 'shield', 'giant', 'sea'),
  C('m27', '게 검사 집게', 2, 'score', 'knight', 'sea'), C('m40', '수달 마법사 물보라', 3, 'magnet', 'mage', 'sea'),
  C('m26', '상어 해적 으쓱', 4, 'score', 'knight', 'sea', 'sea7'),
  // 🌻 해바라기 들판 마을
  C('m14', '양 사제 몽글', 1, 'heal', 'healer', 'field'), C('m15', '코알라 권투가 꾹꾹', 1, 'hp', 'giant', 'field'),
  C('m17', '원숭이 장난꾼 끼끼', 2, 'jump', 'rogue', 'field'), C('m25', '카멜레온 첩보원 쓱', 2, 'coin', 'rogue', 'field'),
  C('m29', '숫양 검투사 뿔뿔', 2, 'hp', 'knight', 'field'), C('m32', '얼룩말 창병 줄무늬', 2, 'score', 'archer', 'field'),
  C('m33', '캥거루 투사 통통', 2, 'jump', 'giant', 'field'), C('m07', '호랑이 무승 어흥', 3, 'fever', 'knight', 'field'),
  C('m39', '하마 전사 쿵쾅', 3, 'hp', 'giant', 'field'), C('m12', '치타 러너 쌩쌩', 3, 'magnet', 'fairy', 'field', 'runs30'),
  C('m06', '사자 무투가 으랏차', 4, 'hp', 'knight', 'field', 'pass10'), C('m19', '코끼리 성기사 뿌우', 4, 'shield', 'knight', 'field', 'star5'),
  // 🍳 보글보글 부엌 마을
  C('m41', '딸기 케이크 러너 말랑', 1, 'heal', 'fairy', 'kitchen'), C('m46', '도넛 러너 동글', 1, 'coin', 'bard', 'kitchen'),
  C('m47', '타코 약탈자 바삭', 1, 'magnet', 'archer', 'kitchen'), C('m42', '햄버거 격투가 두툼', 2, 'hp', 'giant', 'kitchen'),
  C('m43', '피자 닌자 쭈욱', 2, 'coin', 'rogue', 'kitchen'), C('m45', '라면 창병 후루룩', 2, 'fever', 'archer', 'kitchen'),
  C('m50', '딤섬 도적 찜찜', 2, 'jump', 'rogue', 'kitchen'), C('m44', '초밥 암살자 와사비', 3, 'score', 'rogue', 'kitchen'),
  C('m49', '카레 기사 보글', 3, 'heal', 'knight', 'kitchen'), C('m48', '아이스크림 성기사 사르르', 4, 'shield', 'knight', 'kitchen', 'kitchen9'),
  // 🌙 달그림자 마을
  C('m23', '생쥐 도적 찍찍', 1, 'coin', 'rogue', 'moon'), C('m21', '박쥐 암살자 파닥', 2, 'fever', 'fairy', 'moon'),
  C('m38', '붉은여우 정찰병 단풍', 2, 'magnet', 'archer', 'moon'), C('m36', '까마귀 강령술사 까악', 3, 'revive', 'spirit', 'moon'),
  C('m02', '고양이 닌자 까망', 3, 'jump', 'rogue', 'moon', 'streak7'), C('m37', '불사조 전사 화르르', 4, 'revive', 'spirit', 'moon', 'dex25'),
];
export const CHAR = Object.fromEntries(CHARS.map((c) => [c.id, c]));
// 카드에 쓰는 그림 이름(관절 친구는 시트의 달리기 완성 그림)
export const face = (id) => id;
export const STARTERS = ['m01', 'm03', 'm11', 'm46'];
// 🔒 특별한 친구: 기록·도감을 이뤄야 그 마을 뽑기에 나온다. now(S, 도우미) → 지금 값
export const UNLOCKS = {
  dex25:    { need: 25, text: '친구를 25명 모으면',              now: (S) => Object.keys(S.chars).length },
  pass10:   { need: 10, text: '서로 다른 단원 10개를 통과하면',   now: (S) => Object.values(S.stages).filter((s) => s.pass).length },
  star5:    { need: 5,  text: '별 3개(★★★) 단원을 5개 만들면',   now: (S) => Object.values(S.stages).filter((s) => s.stars >= 3).length },
  kitchen9: { need: 9,  text: '부엌 마을 친구를 9명 모으면',      now: (S, have) => have('kitchen') },
  sea7:     { need: 7,  text: '바다 마을 친구를 7명 모으면',      now: (S, have) => have('sea') },
  streak7:  { need: 7,  text: '7일 연속 출석하면',                now: (S) => Math.max(S.att.streak || 0, S.stats.streak || 0) },
  runs30:   { need: 30, text: '30번 달리면',                      now: (S) => S.stats.runs || 0 },
};
export const MAX_LV = 10;
export const lvCost = (lv) => ({ coins: 150 * lv, shards: lv });          // lv → lv+1
export const DUP_SHARDS = { 1: 2, 2: 3, 3: 5, 4: 8 };
// 예전(컷 그림) 친구 → 보석으로 돌려받기
export const OLD_REFUND = (rar, lv) => rar * 5 + (lv - 1) * 2;
export const famCount = (fam) => CHARS.filter((c) => c.fam === fam).length;

// 뽑기 — 마을 캡슐은 그 마을 '원정 티켓'으로만 뽑는다(코인·보석으로는 못 뽑음: 문제를 풀어야 친구가 온다)
export const GACHA_RATE = { 1: 58, 2: 30, 3: 10, 4: 2 };
export const PITY = 20;     // 이만큼 뽑는 동안 ★3 이상이 없으면 다음은 ★3 이상(그 마을에 있으면)
export const TIX_PASS = 1, TIX_FIRST = 2, TIX_DAY_UNIT = 2;   // 통과마다 1장, 처음 통과한 단원은 2장 더, 한 단원에서 하루 2번까지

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

// 🐾 펫 — 달리는 친구 뒤를 따라다니며 도와주는 꼬마 친구. 하나만 데리고 달린다.
// 보석으로 '펫 알'을 깨서 만나고, 같은 펫이 또 나오면 레벨 업(최대 PET_MAX). kind 는 run.js 의 petTick 이 읽는다
//   every 가 있으면 그 초마다 한 번 도와줌(magnet 자석 v초 · heal 체력 +v · gauge 스킬 게이지 +v · shield 방패 · bomb 앞 장애물 부수기)
//   없으면 늘 켜진 능력(coin 코인 +v% · score 젤리 점수 +v% · fever 피버 +v초)
// flip: 그림이 왼쪽을 보고 있어 뒤집어야 달리는 쪽(오른쪽)을 보는 펫(2026-12-20 — 고양이·강아지·얼음 요정)
const FLIP = new Set(['p01', 'p02', 'p07']);
const PT = (id, name, spr, rar, kind, base, per, every, text) => ({ id, name, spr, rar, kind, base, per, every, text, flip: FLIP.has(id) });
export const PETS = [
  PT('p01', '줄무늬 아기 고양이', 'k29', 1, 'magnet', 2.5, 0.5, 12, (v) => `12초마다 ${v}초 동안 젤리를 끌어와요`),
  PT('p02', '하얀 강아지 뭉치',   'k30', 1, 'coin',   10,  4,   0,  (v) => `코인 +${v}%`),
  PT('p03', '꼬마 버섯 송송',     'c24', 1, 'heal',   8,   3,   15, (v) => `15초마다 체력 +${v}`),
  PT('p04', '태엽 로봇 똑딱',     'c21', 2, 'gauge',  12,  4,   10, (v) => `10초마다 스킬 게이지 +${v}`),
  PT('p05', '꼬마 바위 골렘',     'c11', 2, 'shield', 1,   0,   24, () => '24초마다 방패를 하나 만들어요(하나까지)'),
  PT('p06', '불꽃 도깨비 화륵',   'c09', 2, 'bomb',   1,   0,   14, () => '14초마다 앞의 장애물을 하나 부숴요'),
  PT('p07', '얼음 요정 서리',     'c10', 3, 'score',  12,  4,   0,  (v) => `젤리 점수 +${v}%`),
  PT('p08', '아기 불새 퐁퐁',     'c16', 3, 'fever',  1.5, 0.5, 0,  (v) => `피버 시간 +${v}초`),
  PT('p09', '그림자 요정 쉿',     'c35', 3, 'magnet', 3,   0.6, 9,  (v) => `9초마다 ${v}초 동안 젤리를 끌어와요`),
  PT('p10', '아기 용 불씨',       'c01', 4, 'bomb',   2,   0,   10, (v) => `10초마다 앞의 장애물을 ${v}개 부숴요`),
];
export const PET = Object.fromEntries(PETS.map((p) => [p.id, p]));
export const PET_MAX = 5;
export const PET_EGG = { cost: 30, rate: { 1: 55, 2: 30, 3: 12, 4: 3 }, dupMax: 10 };   // 다 키운 펫이 또 나오면 보석 10개로
// 🐾 모든 펫의 공통 능력(2026-12-20, 게임 결과에 영향): 정답 응원 = 한 번에 맞힌 문제마다 점수 +cheer,
// 보물 줍기 = 끝나면 그 판에 번 코인의 gift% 를 더 주고, gem% 확률로 보석 1개(연습 모드는 보석 없음).
// 레벨·등급이 높을수록 커진다. 문제를 맞혀야 커지는 응원이 가장 큰 몫 — 펫이 공부를 대신하지 않게
export const petCheer = (p, lv) => 20 + 10 * (lv - 1) + 15 * (p.rar - 1);
export const petGift = (p, lv) => 4 + 2 * (lv - 1) + 3 * (p.rar - 1);
export const petGem = (p, lv) => 3 * p.rar + 2 * (lv - 1);
export const petVal = (p, lv) => Math.round((p.base + p.per * (lv - 1)) * 10) / 10;

// 옷장(의상)은 2026-12-17 에 없앴다 — 관절 친구는 부위가 움직여 모자·망토를 맞춰 붙일 수 없어서. 예전에 산 옷은 보석으로 돌려준다(store.js)

// 맵 테마 — top: 바닥 그림에서 발이 닿는 높이(그림 위에서부터 비율)
// 스테이지 배경(테마). 단원 차례대로 돌아가며 쓴다. bg = 그림 배경(작은 그림 4장 + 2장), far = 코드로 그리는 먼 풍경
// (hills·mountains 의 layers = [색, 땅에서 높이, 굴곡, 파장, 따라 움직이는 빠르기] — 먼 것부터), sun = 해·달, clouds, fx = 날리는 것
export const THEMES = [
  { id: 'forest',  name: '속삭이는 숲',   bg: 'm28', ground: 'm10', top: 0.38, plat: 'm05', ptop: 0.42, jelly: ['j01', 'j04', 'j23'], deco: ['m25'], sky: ['#bfe9d6', '#6fbf9a'], soil: '#6b4226', tint: '#2f7d5b', fx: 'leaves' },
  { id: 'meadow',  name: '햇살 들판',     bg: 'm18', ground: 'm01', top: 0.45, plat: 'm05', ptop: 0.42, jelly: ['j02', 'j05', 'j23'], deco: ['m25'], sky: ['#8fd0ff', '#e3f4ff'], soil: '#6b4226', tint: '#3a9bdc', clouds: true, sun: { x: 0.8, y: 0.16, r: 38, c: '#fff6bf', glow: 'rgba(255,240,170,.6)' }, fx: 'petals' },
  { id: 'candy',   name: '달콤 구름 나라', bg: 'm30', ground: 'm03', top: 0.47, plat: 'm14', ptop: 0.42, jelly: ['j02', 'j33', 'j35'], deco: [], sky: ['#ffd9ec', '#f7a8d0'], soil: '#e88bb5', tint: '#d95f9c', clouds: true },
  { id: 'sea',     name: '조개 바닷가',   far: { type: 'sea', h: 150, c: ['#3fa9e6', '#7fd6f5', '#5e9e6e'] }, ground: 'm01', top: 0.45, plat: 'm05', ptop: 0.42, jelly: ['j05', 'j10', 'j42'], deco: [], sky: ['#6ec8ff', '#d6f2ff'], soil: '#d9b27c', tint: '#1c7ed6', clouds: true, sun: { x: 0.18, y: 0.18, r: 34, c: '#fff9db', glow: 'rgba(255,245,200,.55)' }, fx: 'bubbles' },
  { id: 'lava',    name: '용암 동굴',     bg: 'm29', ground: 'm11', top: 0.2, plat: 'm02', ptop: 0.42, jelly: ['j58', 'j20', 'j18'], deco: ['m26', 'm27'], sky: ['#5a2418', '#c7481f'], soil: '#4a3a33', tint: '#a3341a', fx: 'embers' },
  { id: 'cliff',   name: '하늘 절벽',     bg: 'm19', ground: 'm01', top: 0.45, plat: 'm14', ptop: 0.42, jelly: ['j01', 'j33', 'j05'], deco: [], sky: ['#9ccfff', '#eaf6ff'], soil: '#5c4033', tint: '#4c6ef5', clouds: true },
  { id: 'ruins',   name: '노을 유적',     far: { type: 'hills', layers: [['#c76b7a', 150, 40, 260, 0.05], ['#9c4f6b', 95, 34, 180, 0.12], ['#6e3a5c', 48, 26, 120, 0.22]] }, ground: 'm02', top: 0.42, plat: 'm05', ptop: 0.42, jelly: ['j04', 'j23', 'j02'], deco: ['m26', 'm27'], sky: ['#ffcf8a', '#ff7c93'], soil: '#5b4a45', tint: '#e8590c', sun: { x: 0.7, y: 0.42, r: 54, c: '#ffe8a3', glow: 'rgba(255,200,120,.7)' }, fx: 'leaves' },
  { id: 'crystal', name: '수정 동굴',     bg: 'm31', ground: 'm13', top: 0.47, plat: 'm14', ptop: 0.42, jelly: ['j05', 'j10', 'j42'], deco: [], sky: ['#2a2f6b', '#5b63c9'], soil: '#3d86c9', tint: '#4b54b8', fx: 'stars' },
  { id: 'snow',    name: '눈꽃 산',       far: { type: 'mountains', caps: '#ffffff', layers: [['#9fb8d9', 160, 120, 210, 0.04], ['#7d9cc7', 90, 70, 150, 0.1], ['#d7e6f5', 30, 22, 110, 0.2]] }, ground: 'm13', top: 0.47, plat: 'm14', ptop: 0.42, jelly: ['j02', 'j58', 'j04'], deco: [], sky: ['#b9dcff', '#f3f9ff'], soil: '#7fb3e0', tint: '#339af0', clouds: true, fx: 'snow' },
  { id: 'night',   name: '별빛 밤 숲',     far: { type: 'mountains', layers: [['#2c2f6e', 150, 90, 230, 0.04], ['#1f2257', 90, 60, 160, 0.1], ['#151a40', 40, 30, 110, 0.2]] }, ground: 'm10', top: 0.38, plat: 'm05', ptop: 0.42, jelly: ['j02', 'j23', 'j58'], deco: ['m25'], sky: ['#0b1d4d', '#3e3a8c'], soil: '#3a2a1f', tint: '#5f3dc4', sun: { x: 0.82, y: 0.18, r: 30, c: '#fff8db', glow: 'rgba(255,250,220,.35)', moon: 1 }, fx: 'stars' },
];

// 🐲 스테이지 보스(2026-12-20): 테마마다 하나. 마지막 문제를 풀면 결승선 앞에 나타난다(run.js boss*).
// type = boss.js 그림 종류, pal = 색(a 몸·b 어두운·c 밝은·e 눈빛·공격), el = 쏘는 공의 속성(ELEMENTS)
export const BOSSES = {
  forest:  { name: '이끼 바위 거인', type: 'golem',  el: 'earth',   pal: { a: '#8d8a7e', b: '#5f5b50', c: '#c9c4b2', e: '#74f0b0', m: '#69db7c' } },
  meadow:  { name: '풀잎 젤리 왕',   type: 'slime',  el: 'wind',    pal: { a: '#40c057', b: '#2b8a3e', c: '#a9f5b3', e: '#2b1747' } },
  candy:   { name: '딸기 젤리 여왕', type: 'slime',  el: 'sweet',   pal: { a: '#ff6fae', b: '#c2185b', c: '#ffd0e6', e: '#2b1747' } },
  sea:     { name: '문어 대왕 꾸물', type: 'octo',   el: 'water',   pal: { a: '#ff6b5b', b: '#c0392b', c: '#ffb3a7', e: '#2b1747' } },
  lava:    { name: '불꽃 용 화르릉', type: 'dragon', el: 'fire',    pal: { a: '#e8483a', b: '#9c2219', c: '#ff9a7a', e: '#ffd43b', y: '#ffe8a3' } },
  cliff:   { name: '하늘 용 쉬이잉', type: 'dragon', el: 'wind',    pal: { a: '#4c9be8', b: '#2a5fa0', c: '#a8d8ff', e: '#b2f2bb', y: '#e7f5ff' } },
  ruins:   { name: '모래 바위 거인', type: 'golem',  el: 'earth',   pal: { a: '#d0a46a', b: '#9a7140', c: '#f1d6a8', e: '#ff922b', m: '#c49a5c' } },
  crystal: { name: '수정 바위 거인', type: 'golem',  el: 'ice',     pal: { a: '#7b8fd6', b: '#4c5aa8', c: '#c5d2ff', e: '#9ff0ff', m: '#b197fc' } },
  snow:    { name: '눈보라 용 서리', type: 'dragon', el: 'ice',     pal: { a: '#e3f1ff', b: '#8db6e0', c: '#ffffff', e: '#4dabf7', y: '#bfe1ff' } },
  night:   { name: '그림자 마왕 쉿쉿', type: 'lich', el: 'dark',    pal: { a: '#3c3a7a', b: '#1f1d4a', c: '#8c84e8', e: '#9b6bff' } },
};
// 보스 밸런스: 마지막 qs(3)문제는 보스와 싸우며 푸는 '공격 문제'. 앞에서 한 번에 맞힌 문제마다 charge 만큼 먼저 깎고,
// 공격 문제는 한 번에 맞히면 q1, 다시 풀어 맞히면 q2. 구슬 orb · 대시 dash(1.2초에 한 번) · 특수 스킬 skill.
// 공격 문제를 다 풀고도 남으면 after 초 동안 더 싸우고, 못 이기면 벌 없이 보스가 도망감
export const BOSS = { qs: 3, charge: 0.05, q1: 0.22, q2: 0.12, orb: 0.05, dash: 0.04, skill: 0.2, after: 10, coins: 120, score: 3000, runCoins: 40 };

// 🎓 학년 돌파(2026-12-20): 우리 반 학년(손님은 1학년)까지는 열려 있고, 그 위 학년은 보석으로 하나씩 연다.
// 보석은 단원을 처음 통과할 때 passGem, 새 별마다 2개(result). cost = 다음 학년 하나 여는 데 드는 보석
export const GRADE_UP = { cost: 30, passGem: 5 };

// 오늘의 미션 (날마다 처음부터)
export const MISSIONS = [
  { id: 'ok',    name: '한 번에 정답 10개',   need: 10,  key: 'ok',    reward: { coins: 150 } },
  { id: 'jelly', name: '젤리 300개 먹기',     need: 300, key: 'jelly', reward: { coins: 100 } },
  { id: 'fever', name: '피버 타임 2번',       need: 2,   key: 'fever', reward: { coins: 100 } },
  { id: 'pass',  name: '원정(단원) 통과 1번',  need: 1,   key: 'pass',  reward: { gems: 3 } },
];
export const ATTEND = [{ coins: 100 }, { coins: 150 }, { gems: 2 }, { coins: 200 }, { coins: 250 }, { gems: 3 }, { gems: 10 }];

export const PASS_OK = 8;         // 10문제 중 한 번에 맞힌 수가 이만큼이면 통과 (PLAN §3.1 드릴 8/10)
export const CONTINUE_COST = 100; // 이어 달리기
