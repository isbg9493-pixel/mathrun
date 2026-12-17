// 설정값 — 비밀이 아니다(브라우저에 보이는 값). 보안은 각 Firebase 의 보안 규칙이 지킨다.

// MKL WORLD 학급 허브(우리반 체크보드 classcheck) 연결 코드 — 학급 로그인·MKL 적립
export const HUB_DEFAULT = 'AIzaSyD5dz7lP6ms7ugJcKFAJkzSB1kgjJUqdpM.classcheck-a6747.asia-southeast1';

// 체크보드 은행에 등록될 이 앱의 id (classcheck bank/apps/{id} 가 켜져 있어야 MKL 이 쌓인다)
export const BANK_APP = 'mathrun';

// 수학 엔진(wonri-engine) 주소 — 같은 GitHub Pages 출처의 형제 저장소를 먼저, 안 되면 원본 주소
export const ENGINE_URLS = [
  new URL('../../wonri-engine/v1/', import.meta.url).href,
  'https://isbg9493-pixel.github.io/wonri-engine/v1/',
  'https://cdn.jsdelivr.net/gh/isbg9493-pixel/wonri-engine@main/v1/',
];

// 반 랭킹용 Firebase 연결 코드(apiKey.projectId.region). 비워 두면 랭킹만 꺼지고 나머지는 그대로 된다.
export const RANK_FB = '';

export const VERSION = '0.1.0';
