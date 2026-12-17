// 게임 데이터 — 캐릭터·강화·의상·테마·미션. 숫자 밸런스는 여기만 고치면 된다.

export const RAR = {
  1: { name: '일반', color: '#8fa3b8' },
  2: { name: '희귀', color: '#3b9bf5' },
  3: { name: '영웅', color: '#a25cf0' },
  4: { name: '전설', color: '#f5a623' },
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
export const skillVal = (ch, lv) => {
  const s = SKILLS[ch.skill];
  const v = s.base + s.per * (lv - 1);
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

// 캐릭터 35명 (이름은 모두 새로 지은 것). run = 달리기 8컷이 있는 친구(r01~r16)
const C = (id, name, rar, skill, job, run) => ({ id, name, rar, skill, job, run });
export const CHARS = [
  C('c29', '방패 소년 루카', 1, 'shield', 'knight'), C('c32', '분홍 마법소녀 미미', 1, 'heal', 'mage'), C('c25', '고양이 검사 냥이', 1, 'score', 'knight'),
  C('c03', '숲의 궁수 리프', 1, 'magnet', 'archer', 'r03'), C('c06', '꼬마 닌자 슉', 1, 'jump', 'rogue'), C('c08', '떠돌이 악사 도레', 1, 'coin', 'bard', 'r08'),
  C('c17', '늑대 전사 으르렁', 1, 'hp', 'giant', 'r14'), C('c24', '버섯 주술사 송이', 1, 'hp', 'healer', 'r16'), C('c27', '뿔난 창잡이 우직', 1, 'shield', 'giant'),
  C('c31', '여우 소녀 단풍', 1, 'coin', 'bard'), C('c34', '방랑 검객 바람', 1, 'score', 'knight'),
  C('c04', '연금술 마녀 보라', 2, 'magnet', 'mage', 'r04'), C('c05', '황금 성기사 단단', 2, 'shield', 'knight', 'r05'), C('c07', '요정 공주 반짝', 2, 'heal', 'fairy', 'r07'),
  C('c12', '빛의 사제 온유', 2, 'heal', 'healer', 'r13'), C('c14', '그림자 닌자 밤', 2, 'jump', 'rogue', 'r06'), C('c18', '별 마법사 미르', 2, 'fever', 'mage'),
  C('c20', '강철 기사 철컥', 2, 'hp', 'knight'), C('c21', '태엽 로봇 똑딱', 2, 'coin', 'giant'), C('c26', '은발 현자 서리', 2, 'score', 'mage'),
  C('c28', '바람 발키리 휘', 2, 'fever', 'knight'), C('c30', '보랏빛 인어 라라', 2, 'magnet', 'fairy'), C('c33', '하늘 요정 포르르', 2, 'jump', 'archer'),
  C('c02', '별빛 마법사 루미', 3, 'fever', 'mage', 'r02'), C('c09', '불꽃 정령 화르르', 3, 'score', 'spirit', 'r10'), C('c11', '바위 골렘 쿵', 3, 'hp', 'giant', 'r12'),
  C('c13', '달밤의 백작', 3, 'revive', 'rogue', 'r09'), C('c15', '불새 정령 이글', 3, 'fever', 'spirit'), C('c22', '바다 인어 물결', 3, 'magnet', 'fairy', 'r15'),
  C('c23', '황금 발키리 해나', 3, 'shield', 'knight'), C('c35', '그림자 고양이 까망', 3, 'coin', 'mage'),
  C('c01', '붉은 용기사 불꽃', 4, 'score', 'knight', 'r01'), C('c16', '불사조 피닉스', 4, 'revive', 'fairy'),
  C('c10', '얼음 마녀 눈꽃', 4, 'heal', 'spirit', 'r11'), C('c19', '별빛 천사 은하', 4, 'fever', 'healer'),
];
export const CHAR = Object.fromEntries(CHARS.map((c) => [c.id, c]));
// 그림 이름: 달리기 컷이 있으면 첫 컷이 얼굴
export const face = (id) => (CHAR[id] && CHAR[id].run ? CHAR[id].run + 'f1' : id);
export const STARTERS = ['c03', 'c08', 'c24'];
export const MAX_LV = 10;
export const lvCost = (lv) => ({ coins: 150 * lv, shards: lv });          // lv → lv+1
export const DUP_SHARDS = { 1: 2, 2: 3, 3: 5, 4: 8 };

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
