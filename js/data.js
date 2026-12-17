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

// 관절 친구 49명 (#01~#50, 이름은 모두 새로 지은 것). id = 'm' + 시트 번호 = 관절 그림 이름(js/rigs.js).
// rar = 처음 별, fam = 마을, lock = 특별한 기록을 세워야 뽑기에 나오는 친구(UNLOCKS)
const C = (id, name, rar, skill, job, fam, lock) => ({ id, name, rar, skill, job, fam, rig: id, lock });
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
  { id: 'pass',  name: '원정(단원) 통과 1번',  need: 1,   key: 'pass',  reward: { gems: 3 } },
];
export const ATTEND = [{ coins: 100 }, { coins: 150 }, { gems: 2 }, { coins: 200 }, { coins: 250 }, { gems: 3 }, { gems: 10 }];

export const PASS_OK = 8;         // 10문제 중 한 번에 맞힌 수가 이만큼이면 통과 (PLAN §3.1 드릴 8/10)
export const CONTINUE_COST = 100; // 이어 달리기
