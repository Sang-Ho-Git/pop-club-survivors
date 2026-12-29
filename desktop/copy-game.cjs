// 웹 빌드를 데스크톱 폴더로 복사한다 (패키지에 함께 넣기 위해)
const fs = require("node:fs");
const path = require("node:path");
fs.copyFileSync(path.join(__dirname, "..", "dist", "pop-club-survivors.html"), path.join(__dirname, "game.html"));
// 글꼴·라이브러리 라이선스 고지: 설치 파일에 함께 넣는다
fs.copyFileSync(path.join(__dirname, "..", "assets", "THIRD-PARTY-NOTICES.txt"), path.join(__dirname, "THIRD-PARTY-NOTICES.txt"));
// 저장소에서 --dev로 켰을 때의 스테이지 시험용. 설치 파일에는 넣지 않는다 (package.json의 files에 없다)
fs.copyFileSync(path.join(__dirname, "..", "dist", "dev-builds.js"), path.join(__dirname, "dev-builds.js"));
