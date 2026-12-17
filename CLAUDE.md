# CLAUDE.md — 달려라! 원리 원정대 (mathrun)

**wonri-engine 드릴 문제로만** 달리는 수학 판타지 러너(달리기 게임). MKL WORLD 가족 앱.
문제는 이 저장소에 없다. 전부 `wonri-engine/v1` 의 `drillSet()` 에서 온다. 설계는 `PLAN.md` 가 기준.

## 1. 한눈에 보기
| 파일 | 하는 일 |
|---|---|
| `index.html` + `css/style.css` | 화면 틀(시작·로그인·로비·공통 창·달리기·결과)과 디자인 시스템 |
| `js/main.js` | 화면 흐름과 모든 메뉴(단원·뽑기·캐릭터·강화·옷장·미션·랭킹), 결과 계산·보상 |
| `js/run.js` | 달리기 한 판(캔버스): 코스 만들기·충돌·문제 구간·피버·직업 스킬·그리기 |
| `js/data.js` | **밸런스 숫자와 목록은 전부 여기**: 캐릭터 35·직업 9·강화·의상·테마·미션 |
| `js/store.js` | 저장(이 기기 localStorage, 학생마다 `mathrun_save_{sid}`), 출석·뽑기 확률 |
| `js/engine.js` | 엔진 다리: `units(grade)` · `drill(unitId, sid, round)` · `check` · `pretty` |
| `js/hub.js` | 체크보드(classcheck) 학급 로그인 · MKL 적립(`BANK_APP='mathrun'`) — 엔진의 `bank-client.js` 사용 |
| `js/rank.js` + `database.rules.json` | 이번 주 반 랭킹(선택). `config.js` 의 `RANK_FB` 가 비면 꺼짐 |
| `js/sfx.js` | 효과음(WebAudio, 파일 없음) |
| `js/atlas.js` + `assets/sprites.webp` | 그림 조각 좌표와 한 장 그림. **`tools/slice.py` 가 만든다(손으로 고치지 않기)** |
| `tools/slice.py` | 스프라이트 시트 → 배경 지우기 → 한 장으로 모으기. `python3 tools/slice.py 모음시트.png 달리기시트.png` |

빌드 도구 없음. 고쳐서 푸시하면 GitHub Pages 에 그대로 올라간다. js/css 를 고치면 `index.html` 의 `?v=` 값을 올린다.

## 2. 꼭 지킬 것
1. **문제를 여기서 만들지 않는다.** 엔진 `drillSet` 이 준 10문제를 순서대로만 쓴다. 보기(`options`)가 없는 문제는 뺀다.
2. **틀려도 벌이 없다.** 빨간 X·체력 깎기 금지. 틀리면 그 젤리만 흐려지고 힌트 사다리(`hintText` → `hint3Text` + 정답 젤리 빛남).
3. 통과 기준은 PLAN §3.1 드릴과 같다: **한 번에 맞힌 문제 8/10 + 결승선**(`PASS_OK`).
4. 재화 둘을 섞지 않는다: 코인·보석(게임 안) / MKL(체크보드 은행, 단원 통과 하루 한 번 1 MKL, 상한은 체크보드가 지킨다).
5. 깨봉 이름·캐릭터·문제 금지. 다른 게임의 캐릭터·이름도 쓰지 않는다(캐릭터 이름은 모두 새로 지은 것).
6. 화면 글은 초등학생이 읽는 말로. 숫자 밸런스는 `data.js` 만 고친다.

## 3. 그림 이름
- `c01~c35` 캐릭터(서 있는 그림) · `r01~r16` + `f1~f8` 달리기 8컷(`data.js` 의 `run`) · `j` 젤리·아이템 · `m` 맵 · `u` 강화 아이콘 · `k` 의상
- 달리기 컷이 있는 친구는 얼굴도 첫 컷을 쓴다(`face(id)`). 새 달리기 시트를 받으면 slice.py 를 다시 돌리고 `data.js` 의 `run` 만 붙인다.

## 4. 고칠 때
- `for f in js/*.js; do node --check $f; done`
- 화면 확인: 형제 폴더에 wonri-engine 을 두고 위 폴더에서 `python3 -m http.server` → `/mathrun/`. 점검용 `window.__run()` 이 달리기 상태를 돌려준다.
