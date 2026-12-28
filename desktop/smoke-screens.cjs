// 스모크 점검에서 열어 볼 화면 목록 (main.cjs가 점검 때만 읽는다)
/** 점검할 화면: [이름, 차례로 누를 단추의 이름표 data-act나 [고르기 식] (@esc는 Esc 키), 열린 뒤 있어야 할 글(@play는 판이 도는지), 스크롤 없이 맞아야 하는가] */
module.exports = [
  ["오늘의 도전", ["daily"], "도전 시작"],
  ["오늘의 도전 판", ["daily", "daily-start"], "@play"],
  ["끝없는 밤 판", ["endless", '[data-char="olly"]'], "@play"],
  ["일시정지", ["start", '[data-char="olly"]', "@esc"], "PAUSE"],
  ["꾸미기", ["decor"], "방울 나라 꾸미기"],
  ["도감", ["dex"], "수집률"],
  ["도감 업적", ["dex", '[data-dex-tab="achievements"]'], "밤을 지켰다"],
  ["선택 화면 장난 펼침", ["start", "pranks"], "날쌘 방울", true],
  ["설정", ["settings"], "화면 흔들림", true],
  ["세이브 내보내기", ["settings", "saves"], "파일로 저장"],
  // 데스크톱판에만 있는 폴더 단추가 설정의 세이브 줄에 보인다
  ["설정 폴더 단추", ["settings"], "기록 위치 열기", true],
  // 버전이 설치 파일(package.json)과 같고 글꼴 라이선스가 보여야 한다
  ["정보·라이선스", ["settings", "about"], `버전 ${require("./package.json").version}`],
];
