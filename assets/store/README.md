# 상점 이미지

스팀 상점과 라이브러리에 올릴 그림이다. **게임 빌드에는 들어가지 않는다.**

> 크기와 형식은 **2026-12-24에 스팀웍스 공식 문서와 대조했다** (partner.steamgames.com/doc/store/assets 의 standard, libraryassets, features/achievements/ach_guide). 12-27에 community, eventassets, trailer까지, 12-28에 전부 다시 봤다 (바뀐 것 없음).

지킬 것:
- 캡슐에는 게임 제목 말고 다른 글(인용문, 홍보 문구)을 넣지 않는다.
- 라이브러리 히어로는 png이고 글자·로고가 없어야 한다. 창 크기가 바뀌어도 안 잘리는 **안전 영역은 가운데 860×380** (반크기 1920×620 기준. 원본에서는 가운데 1720×760, x 1060~2780, y 240~1000)이다. 주인공 얼굴은 모두 그 안에 둔다.
- 라이브러리 로고는 투명 png, 너비 1280 또는 높이 720.
- 작은 캡슐에서 184×69와 120×45가 자동으로 만들어진다. 그 크기에서도 제목이 읽혀야 한다.
- 업적 아이콘은 256×256 png.
- 스크린샷은 1920×1080 이상. `screenshots/`(한국어)·`screenshots-en/`(영어)에 13장 안팎 (아래 장면 목록). `node tools/screenshots.mjs --out <폴더>`로 후보를 다시 찍어 고른다.

| 파일 | 크기 | 쓰이는 곳 |
| --- | --- | --- |
| capsule_header.jpg | 920×430 | 상점 헤더 캡슐 |
| capsule_small.jpg | 462×174 | 상점 작은 캡슐. 로고가 거의 가득 (184×69, 120×45로 줄여도 읽힌다) |
| capsule_main.jpg | 1232×706 | 상점 메인 캡슐 |
| capsule_vertical.jpg | 748×896 | 상점 세로 캡슐 |
| library_capsule.jpg | 600×900 | 라이브러리 캡슐 |
| library_header.jpg | 920×430 | 라이브러리 헤더 (상점 헤더와 같은 그림) |
| library_hero.png | 3840×1240 | 라이브러리 히어로. 글자·로고 없음 |
| library_logo.png | 1280×560 | 라이브러리 로고 (투명) |
| logo.png | 1280×560 | 로고 원본 (투명) |
| app_icon.jpg | 184×184 | 앱 아이콘 |
| shortcut_icon.png | 256×256 | 바로가기 아이콘 (앱 아이콘과 같은 그림) |
| page_background.jpg | 1438×810 | 상점 페이지 배경 (선택 항목). 어둡고 잔잔하게, 글자·로고 없음 |
| event_cover.jpg | 800×450 | 이벤트·공지 표지 (공지마다 필수). 글자 없음: 게임 이름과 아이콘은 스팀이 붙인다 |
| event_header.jpg | 1920×622 | 이벤트·공지 머리 그림 (권장) |
| keyart.webp | 1920×1080 | 대표 그림. 글자 없음 |
| achievements/*.png | 256×256 | 업적 아이콘. `_locked`는 미달성 |

## 업적

48개. ID·이름·설명·조건·아이콘에 그릴 것은 `docs/achievements.md`에 있다. 이름은 게임이 부르는 ID와 같다 (`src/progression/achievements.ts`).
48개 모두 `<ID>.png`와 `<ID>_locked.png`가 있다. 미달성(`_locked`)은 같은 그림을 어두운 회색으로 구운 것이다.
몽글은 처음부터 열려 있어 해금 업적이 없다. 하드 모드로 완주하면 WIN_RUN과 WIN_HARD가 함께 불린다.

## 저장소의 스크린샷 (12/28 마지막 촬영, 언어마다 14장, 1920×1080 jpg)

`screenshots/`(한국어)와 `screenshots-en/`(영어)에 같은 이름·같은 차례로 있다. 상점에 올릴 때도 이 차례.

**1~9번이 상점에 올릴 아홉 장**이고 번호가 올리는 차례다 (그림 세션 검토, `docs/2026-12-26-주말-작업.md` '스토어 그림 재검토'). 10~14번은 올리지 않고 남겨 둔다. **스팀은 메뉴 화면 스크린샷을 게임만의 요소일 때만 받는다: 03-select가 반려되면 14-wave로 바꾼다.**

| 파일 | 보여 주는 것 |
| --- | --- |
| 01-early | 방울 떼와 색 공의 연쇄 ×4 둘 (9스테이지, 보통 난이도). 첫 장 |
| 02-cushion | 당구처럼 쿠션으로 각 재기 (통통) |
| 03-select | 스무 친구 선택 화면 (10×2) |
| 04-boss-moon | 보름달 방울 보스전 (큰 팝) |
| 05-newhero | 느긋의 모래 자리에 쌓인 방울 |
| 06-commotion | 소동 '깜깜 시간' (×3·×4 연쇄) |
| 07-boss-rainbow | 마지막 보스 무지개 대왕 |
| 08-endless | 끝없는 밤 30 |
| 09-card | 레벨업 카드 |
| 10-late | 후반의 연쇄 (올리지 않음) |
| 11-fork | 갈림길 (올리지 않음) |
| 12-result | 15스테이지를 지킨 결과 화면 (올리지 않음) |
| 13-weekly | 주간 도전과 도장 (올리지 않음) |
| 14-wave | 넘실의 물결 속 연쇄 ×4·×5 (03이 반려될 때 대신) |

## 장면 목록 (도구가 찍는 후보)

`node tools/screenshots.mjs`의 `SCENES`에 있는 장면. 위 14장은 `01-early.jpg`처럼 번호를 붙인 이름으로 저장된다. 01·02·04·06·07·14는 시각을 정해 찍으므로(`exact`), 시뮬·데이터가 바뀌면 장면이 어긋난다. 그때는 시드·시각을 다시 고른다. evolve·shop·meta·dex는 `--only`로 부를 때만 찍는다.

| 이름 | 보여 주는 것 |
| --- | --- |
| early | 첫 방울 터뜨리기: 색 공과 연쇄 (몽글) |
| cushion | 쿠션으로 각 재기 (통통) |
| late | 후반의 꽉 찬 화면과 진화 무기 (알록) |
| newhero | 새 친구의 다른 놀이 (느긋의 모래 자리) |
| boss10 | 보름달 방울 보스전 |
| boss15 | 마지막 보스 무지개 대왕 |
| card | 레벨업 카드 |
| endless | 끝없는 밤의 보라색 한밤 |
| commotion | 판 중간의 소동 |
| fork | 갈림길 |
| evolve | 상자에서 무기 진화 |
| shop | 정비 상점 |
| result | 15스테이지를 지킨 결과 화면 |
| select | 스무 친구 선택 화면 (10×2) |
| meta | 영구 강화 |
| dex | 도감 |
| wave | 넘실의 물결 (14-wave) |
| weekly | 주간 도전과 도장 |

판 장면은 영구 강화 없는 세이브로 찍고, 시계를 멈춘 채 (화면 안 방울 수 × 방금 0.5초의 팝 수)가 가장 큰 순간을 도구가 고른다(`tools/shot-clock.mjs`). 난수를 고정해 ko·en이 같은 장면이다(결과 화면만 실제 자동 플레이라 숫자가 다르다).

상점에는 판 장면을 앞에 두고 메뉴 화면은 서너 장만 고른다.

## 다시 굽기

    node tools/build-store.mjs                 # 전부
    node tools/build-store.mjs capsule logo    # 이름이 이 글자로 시작하는 것만
    node tools/build-art.mjs keyart            # 대표 그림

주인공 20명이 다 나오는 것: 대표 그림, 헤더, 메인 캡슐, 라이브러리 히어로. 좁은 세로 캡슐과 라이브러리 캡슐에는 넷(세로: 파직·총총·몽글·펑펑, 라이브러리: 통통·까불·몽글·뽀글)과 보스 보름달 방울만 크게 넣었고, 작은 캡슐에는 로고만 있다.
구도(로고·주인공·방울 자리)는 `tools/build-store.mjs`의 `LAYOUT`에 크기마다 따로 있다. 주인공과 풍경 원화는 `tools/build-art.mjs`의 것을 같이 쓴다.
로고 글자는 게임에 들어 있는 Jua(SIL Open Font License 1.1)의 윤곽선을 바탕으로 그렸다.

## 영어판 (12/26)
- `node tools/build-store.mjs --en` → `en/`: 영어 제목이 들어간 로고·캡슐·라이브러리 표지 8장. 제목은 "Pop Club Survivors"(12/28 확정). 둘째 줄 "Survivors"는 작게, 'p'의 꼬리 오른쪽에 끼운다. 작은 캡슐(462×174)만 두 줄을 비슷한 크기로 쌓는다: 스팀이 120×45까지 줄이고, 그 크기에서도 읽혀야 한다. 대표 그림·라이브러리 히어로·배경·아이콘은 글자가 없어 같은 것을 쓴다. 글자 윤곽선은 `tools/logo-latin.mjs` (제목이 바뀌면 다시 뽑아야 한다).
- `node tools/screenshots.mjs --lang en` → `screenshots-en/`. 저장소의 14장은 12/28 빌드.

## 예고 영상

| 파일 | 언어 | 길이 | 해상도 | 크기 | 소리 |
| --- | --- | --- | --- | --- | --- |
<<<<<<< HEAD
| `trailer/trailer-ko.webm` | 한국어 | 40초 | 1920×1080, 30fps (VP9, 약 2.2Mbps) | 11.2MB | **없음** |
| `trailer/trailer-en.webm` | 영어 | 40초 | 1920×1080, 30fps (VP9, 약 2.2Mbps) | 11.2MB | **없음** |
=======
| `trailer/trailer-ko.webm` | 한국어 | 40초 | 1920×1080, 30fps (VP9, 약 2.2Mbps) | 11.0MB | **없음** |
| `trailer/trailer-en.webm` | 영어 | 40초 | 1920×1080, 30fps (VP9, 약 2.2Mbps) | 11.1MB | **없음** |
>>>>>>> origin/claude/keen-fermi-kozt4p

- 스팀에 올릴 mp4(저장소에 넣지 않음, 아래 명령으로 만든다). 12/28에 ffprobe로 확인한 규격:

| 파일 | 코덱 | 해상도·fps | 비트레이트 | 길이 | 크기 |
| --- | --- | --- | --- | --- | --- |
<<<<<<< HEAD
| trailer-ko.mp4 | H.264 High, yuv420p | 1920×1080, 30fps | 7.36Mbps | 40초 | 36.8MB |
| trailer-en.mp4 | H.264 High, yuv420p | 1920×1080, 30fps | 7.34Mbps | 40초 | 36.8MB |
=======
| trailer-ko.mp4 | H.264 High, yuv420p | 1920×1080, 30fps | 7.35Mbps | 40초 | 36.8MB |
| trailer-en.mp4 | H.264 High, yuv420p | 1920×1080, 30fps | 7.36Mbps | 40초 | 36.8MB |
>>>>>>> origin/claude/keen-fermi-kozt4p

- 장면(12/28 촬영):

| 이름 | 초 | 보여 주는 것 |
| --- | --- | --- |
| early | 4 | 방울 떼에 연쇄 (스크린샷 01번과 같은 판) |
| cushion | 4 | 쿠션으로 각 재기 |
| newhero | 3.5 | 신나의 박수 |
<<<<<<< HEAD
| bossking | 3 | 무지개 대왕 약점 타격과 ×4·×5 연쇄 |
=======
| bossking | 3 | 무지개 대왕 |
>>>>>>> origin/claude/keen-fermi-kozt4p
| late | 3 | 방울이 가득한 후반의 연쇄 |
| title | 1.5 | 제목 |
| card | 1.5 | 레벨업 카드 |
| evolve | 2 | 상자에서 진화 |
| fork | 1 | 갈림길 (고르기 직전까지) |
| commotion | 3.5 | 소동 '깜깜 시간' (×3 → ×5) |
| boss | 3 | 보름달 방울 |
| select | 3 | 스무 친구 선택 |
| endless | 4 | 끝없는 밤 30 |
| end | 3 | 제목 |

- 다시 만들기: `npm run build:web && node tools/trailer.mjs --lang ko|en` (ffmpeg 필요, 하나에 6~7분). 게임 시계를 1/30초씩 넘기며 한 장씩 찍어 GPU 없이도 끊기지 않고, 난수를 고정해 같은 장면이 나온다. 장면 주소·길이는 파일 안 `SCENES` 표에서 고친다. 저장소 용량을 위해 화면이 크게 바뀐 때만 다시 넣는다.
- 스팀은 H.264의 mp4, 5000kbps 이상을 권한다. 저장소의 webm은 약 2200kbps라 바꿔 올리지 말고, 프레임에서 바로 굽는다: `node tools/trailer.mjs --lang ko --mp4 <경로>.mp4` (1080p, 8000kbps 목표, 한 편 약 40MB라 저장소에는 넣지 않는다). 섬네일은 영상의 한 장면(1920×1080 jpg·png)을 따로 올릴 수 있다.
- 스팀에 올리기 전에: 배경 음악, 끝 화면(제목·출시일).

## 시안: 한국어 로고 + 작은 영어 이름 (`ko-with-en/`)

아직 쓰지 않는다. `node tools/build-store.mjs --duo`로 굽고, 이름과 크기는 위 표와 같다. 고르면 여덟 장을 이 폴더에 덮어쓴다.
