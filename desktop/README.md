# 팡클럽 데스크톱판 (Electron)

웹 빌드(`dist/pop-club-survivors.html`)를 창에 띄운다. 게임 코드는 그대로이고, 여기에는 창·세이브 파일·스팀 연결만 있다.

```
cd desktop
npm install          # Electron (스팀까지 쓰려면 steamworks.js도 함께 깔린다)
npm start            # 웹 빌드 → 복사 → 실행
npm run smoke        # 점검: 앱을 띄워 제목 화면·세이브·주요 화면·일시정지·설정 유지·판 도중의 전체 화면과 최소화·종료를 확인한다 (화면이 없으면 xvfb-run -a node smoke.cjs)
# CI(데스크톱 빌드)는 만든 설치 파일도 설치해 본다: install-check.cjs (진짜 세이브 자리를 써서 CI에서만 돈다)
npm run dist:linux   # 리눅스 AppImage (desktop/dist/)
npm run dist:win     # 윈도우 설치 프로그램 + zip (윈도우에서, 또는 아래 GitHub 작업으로)
```

- 이름 (12/27에 한 벌로 맞춤. 영어 제목은 12/28에 "Pop Club Survivors"로 확정):

| 보이는 곳 | 한국어 | 영어 |
| --- | --- | --- |
| 게임 안 제목·창 제목 (화면 언어를 따른다) | 팡클럽 | Pop Club Survivors |
| 설치 프로그램·바로가기 (`productName`, 언어에 따라 바꿀 수 없다) | 팡클럽 | 팡클럽 |
| 설치 파일 이름 (`artifactName`)·내보낸 세이브 | pop-club-survivors-… | pop-club-survivors-… |
| 만든 곳 (`author`) | Pop Club | Pop Club |

  `productName`을 영어로 할지는 아직 정하지 않았다. 세이브 폴더는 `PopClubSurvivors`로 따로 정해 두어 이름을 바꿔도 잃지 않는다.
- 세이브: 브라우저 저장소와 함께 `userData/save.json`에도 쓴다. 시작할 때 이 파일이 있으면 그것이 기준이다 (지난번에 파일 쓰기가 실패했고 브라우저 저장의 판 수가 파일보다 적지 않으면 브라우저 저장으로 시작해 파일에 다시 적는다). 스팀 자동 클라우드에 이 파일을 등록하면 된다. 임시 파일에 쓰고 바꿔치기하며, 실패하면 바로 덮어쓰고 남은 임시 파일은 다음에 켤 때 더 새것이면 쓴다. 깨진 세이브는 원본을 따로 남기고 새로 시작한다.
- 세이브 위치 (Electron `userData`): 영문 폴더 `PopClubSurvivors`. 제품 이름·창 제목은 "팡클럽" 그대로다.
  - 윈도우 `%APPDATA%\PopClubSurvivors\save.json`, 리눅스 `~/.config/PopClubSurvivors/save.json` (`XDG_CONFIG_HOME`이 있으면 그 아래).
  - 예전 빌드의 폴더(`PopClub`, 그보다 전의 `팡클럽`)에 세이브가 있고 새 폴더에 없으면 켤 때 복사해 온다 (`save.json.bak`, `window.json`, 설정이 든 `Local Storage`도). 옛 폴더는 지우지 않는다. 브라우저 저장소의 옛 열쇠(`pop-fizzy-*`)는 화면이 한 번 새 열쇠로 옮긴다 (`web/old-keys.ts`).
  - `appId`는 `games.popclubsurvivors.app`이다. 그런 도메인을 가진 것은 아니고 겹치지 않게 지은 역도메인 꼴이다. 이 값이 바뀌면 윈도우는 다른 프로그램으로 보아, 예전 시험 설치본은 따로 지워야 한다.
  - 스팀 자동 클라우드를 켤 때 스팀웍스에 넣을 값(안): 루트 `WinAppDataRoaming`, 하위 폴더 `PopClubSurvivors`, 패턴 `save.json`. 리눅스는 Root Override로 `LinuxHome`의 `.config/PopClubSurvivors` (`docs/스팀-연동.md`).
  - `save.broken.json`(읽지 못한 원본)은 클라우드 패턴에 넣지 않는다.
- 이어 할 판도 `save.json`(`resume` 칸, 1~3KB)에 들어간다. 정비 상점이 뜰 때마다 쓰므로 창을 닫거나(Alt+F4) 강제 종료해도 남고, 내보내기·가져오기와 클라우드에 함께 간다.
- 설정의 "내보내기 · 가져오기"로 글이나 파일로 옮길 수 있다 (웹판과 데스크톱판 공용). 가져오면 `save.json`도 같이 바뀐다.
- 스팀: `desktop/steam_appid.txt`에 앱 ID 한 줄을 넣으면 붙는다(`steam.cjs`). 없거나 스팀이 꺼져 있으면 스팀 없이 실행된다. 자세한 것은 `docs/스팀-연동.md`.
- 업적: 52개. 스팀웍스 등록 표는 `docs/steam-achievements.md`(코드에서 생성: `node tools/steam-achievements.ts`), 조건은 `docs/achievements.md`.
- 라이선스 고지: 저장소의 `assets/THIRD-PARTY-NOTICES.txt`를 설치 폴더에 함께 넣고, 게임의 설정 → 정보에서도 본다.
- 스팀에 올리기 전에 사람이 할 일: `docs/스팀-올리기-전-할-일.md`.
- 두 번 켜면 뒤에 켠 것은 바로 끝나고 먼저 창이 앞으로 온다 (두 창이 세이브를 번갈아 덮어쓰지 않게).
- 창: 처음에는 화면 안쪽 1280×720을 가운데에 (작업 영역보다 크면 그 안으로 줄인다). 크기·위치·최대화·전체 화면은 `window.json`에 남겨 다음에 되살리고, 저장한 자리가 화면 밖이면 기본 창이다.
- 키: F11 또는 Alt+Enter 전체 화면. 제목 화면에 종료 버튼이 생긴다.
- 아이콘: `build/icon.png`(512). 상점 바로가기 아이콘과 같은 그림이고 `tools/build-store.mjs`가 굽는다.
- 설치 파일: 리눅스 AppImage는 여기서 만들어 실행까지 확인했다. 윈도우는 `.github/workflows/desktop.yml`이 만든다 (Actions에서 "데스크톱 빌드"를 손으로 돌리거나 `desktop-v0.1.0` 같은 태그를 올린다. 결과는 그 실행의 Artifacts에 붙는다).
- 아직 안 한 것: 실제 스팀 앱 ID로 업적·오버레이 확인, 사람 눈으로 하는 윈도우 확인(설치 마법사·배율·패드. 설치·실행·세이브·삭제는 CI가 `install-check.cjs`로 본다), 코드 서명(없으면 윈도우가 "알 수 없는 게시자" 경고를 띄운다).
