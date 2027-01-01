# 상점 이미지

스팀 상점과 라이브러리에 올릴 그림이다. **게임 빌드에는 들어가지 않는다.**

> 크기와 형식은 **2026-12-24에 스팀웍스 공식 문서와 대조했다** (partner.steamgames.com/doc/store/assets 의 standard, libraryassets, features/achievements/ach_guide). 12-27에 community, eventassets, trailer까지, 12-28에 전부 다시 봤다 (바뀐 것 없음). 12-30에 standard·libraryassets·community·ach_guide의 크기와 규칙을 다시 대조했다 (이벤트 그림 두 장의 크기는 12-27 확인 그대로).

지킬 것:
- 캡슐에는 게임 제목 말고 다른 글(인용문, 홍보 문구)을 넣지 않는다.
- 라이브러리 히어로는 png이고 글자·로고가 없어야 한다. 창 크기가 바뀌어도 안 잘리는 **안전 영역은 가운데 860×380** (반크기 1920×620 기준. 원본에서는 가운데 1720×760, x 1060~2780, y 240~1000)이다. 주인공 얼굴은 모두 그 안에 둔다.
- 라이브러리 로고는 투명 png, 너비 1280 또는 높이 720.
- 작은 캡슐에서 184×69와 120×45가 자동으로 만들어진다. 그 크기에서도 제목이 읽혀야 한다.
- 라이브러리 로고의 자리는 올린 뒤 스팀 미리보기에서 **왼쪽 아래**로 고른다. 가운데 아래로 두면 친구들 얼굴을 가린다.
- 라이브러리 로고에는 제목 글자와 '로고마크'만 넣을 수 있다. 우리 로고에 붙은 작은 방울 셋이 로고마크로 받아들여지는지는 **확인 필요** (글자는 제목뿐이다).
- 바로가기 아이콘은 png로 올리면 스팀이 ico를 만든다. 맥에도 낸다면 ICNS가 따로 필요하다 (지금 없음).
- 업적 아이콘은 256×256 png. 한꺼번에 올릴 때는 파일 이름이 `<ID>_ACHIEVED.png` / `<ID>_UNACHIEVED.png`여야 한다: 저장소의 `<ID>.png` / `<ID>_locked.png`를 이름만 바꿔 올린다.
- 스크린샷은 1920×1080 이상. `screenshots/`(한국어)·`screenshots-en/`(영어)에 15장씩 (아래 장면 목록). `node tools/screenshots.mjs --out <폴더>`로 후보를 다시 찍어 고른다.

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

52개. ID·이름·설명·조건·아이콘에 그릴 것은 `docs/achievements.md`에 있다. 이름은 게임이 부르는 ID와 같다 (`src/progression/achievements.ts`).
52개 모두 `<ID>.png`와 `<ID>_locked.png`가 있다. 미달성(`_locked`)은 같은 그림을 어두운 회색으로 구운 것이다.
몽글은 처음부터 열려 있어 해금 업적이 없다. 하드 모드로 완주하면 WIN_RUN과 WIN_HARD가 함께 불린다.

## 저장소의 스크린샷 (1/1 저녁, 그림 66: 무대 조명 바닥·위쪽 대장 줄·새 고르기 차례까지 든 빌드. 언어마다 15장, 1920×1080 jpg)

`screenshots/`(한국어)와 `screenshots-en/`(영어)에 같은 이름·같은 차례로 있다. 상점에 올릴 때는 아래 차례.

**상점에 올릴 열한 장과 차례: 01 · 04 · 14 · 02 · 08 · 03 · 06 · 07 · 05 · 09 · 15.** 파일 이름은 그대로 두고 이 차례로 올린다. 10~13번은 올리지 않고 남겨 둔다.

앞의 다섯 장이 먼저 보이므로 메뉴 없이 판 안 장면만, 바닥 색과 볼거리가 서로 다르게 놓았다:

| 차례 | 파일 | 한눈에 보여 주는 것 | 바닥 |
| --- | --- | --- | --- |
| 1 | 01-early | 색 공 하나로 이어지는 연쇄 ×6·×5. 이 게임이 무엇인지 | 보라, 젤리 길 |
| 2 | 04-boss-moon | 이름과 큰 체력 줄이 있는 대장전, 대장 곁에서 터지는 연쇄 | 남색 |
| 3 | 14-wave | 방울이 가장 많이 몰린 장면, ×8 연쇄 | 청록 숲 |
| 4 | 02-cushion | 벽에 튕겨 각을 재는 공(4쿠션 +120%): 다른 서바이벌과 다른 점 | 푸른 블록 |
| 5 | 08-endless | 대장 둘이 함께 나오는 끝없는 밤: 오래 할 거리 | 보랏빛 한밤 |

여섯째의 03(친구 스무 명)은 파는 힘이 크지만 메뉴 화면이라 다섯 장 밖에 두었다. **스팀은 메뉴 화면 스크린샷을 게임만의 요소일 때만 받는다: 03-select가 반려되면 10-thump로 바꾸고, 15-upgrades가 반려되면 그냥 뺀다.**

| 파일 | 보여 주는 것 |
| --- | --- |
| 01-early | 방울 떼와 색 공의 연쇄 ×6·×5 (9스테이지, 보통 난이도). 첫 장 |
| 02-cushion | 당구처럼 쿠션으로 각 재기: 4쿠션 +120%, 꽃밭과 한 색 소나기 (새록, 7스테이지) |
| 03-select | 캐릭터 고르기: 얼굴·이름·별 카드 스무 장과 초점 간 친구(느긋)의 특징 (그림 51의 새 화면 그대로) |
| 04-boss-moon | 보름달 방울 보스전: 대장이 가운데, 연쇄가 터지는 순간 |
| 05-friend | 잠깐 도우러 온 친구(알록)와 선물 방울 (9스테이지) |
| 06-stack | 차곡의 저금 팡에서 이어진 ×7 연쇄 (14스테이지) |
| 07-boss-rainbow | 마지막 보스 무지개 대왕: 무지개 보호막을 두른 순간 (×3 연쇄) |
| 08-endless | 끝없는 밤 30: 대왕과 ×6·×5 연쇄 |
| 09-card | 레벨업 카드 (레벨 12, 무지개 테의 카드가 셋째 칸). 창을 크게 잘라 찍는다 |
| 10-thump | 두근의 젤리 길 위 ×5 연쇄와 갑옷 방울 (11스테이지, 올리지 않음) |
| 11-drum | 13스테이지의 둥둥 방울 (올리지 않음) |
| 12-ending | 완주의 순간: 밤이 밝고 스무 친구가 모인다 (올리지 않음) |
| 13-weekly | 주간 도전과 도장 (올리지 않음). 창을 크게 잘라 찍는다 |
| 14-wave | 넘실의 물결 속 연쇄 ×8·×4 (12스테이지) |
| 15-upgrades | 판이 끝나도 남는 영구 강화: 친구 스무 명이 저마다 다른 %로 자라 있고, 몽글은 '두 번째 기회 · 판마다 한 번 더 되살아난다'를 살 차례. 나무 전체가 보이게 글자 크기 설정을 조금 줄여 찍는다 (그림 66). 설명 글을 붙일 곳이 있으면 ko "쓰러져도 코인은 남는다. 친구마다 키워 더 멀리." / en "Coins stay even when you fall. Grow each friend and go farther." |

## 설명 글에 끼우는 움직임 그림 (gif, 그림 68)

`clips/`(한국어)·`clips-en/`(영어)에 셋씩. 너비 616px(상점 설명 칸의 너비), 각 4초쯤, 4.3MB 아래, 끝없이 되풀이된다. `node tools/store-clips.mjs [--lang en]`로 다시 굽는다.

| 파일 | 설명 글의 어디에 |
| --- | --- |
| match.gif | 색을 맞춰 터뜨린다 (맨 위) |
| cushion.gif | 벽에 튕겨 더 세게 |
| boss.gif | 다섯 스테이지마다 대장 |

올리는 곳: 스팀웍스 상점 페이지 편집 → '설명' → '게임 정보(About This Game)'의 그림 넣기. 2027-01-01에 스팀 문서(partner.steamgames.com/doc/store/page/description)와 대조했다: gif를 넣을 수 있고, 한 장 5MB 아래, 설명의 그림을 모두 합쳐 15MB 아래를 권한다. 그림 안의 글은 언어마다 따로 올린다 (그래서 영어판이 따로 있다).

## 장면 목록 (도구가 찍는 후보)

판 장면의 시드·시각 (`exact(남길 무기, 초)`, 12/30 빌드. 01·07·08은 새 규칙에서 판이 달라져 다시 골랐다). 영상 구간은 같은 판을 조금 앞에서 시작한다. 대왕 구간만은 안내 띠가 없는 다른 판(시드 3)이다.

| 장 | 시드 | 시각(초) | 영상 구간 | 영상 시작(초) |
| --- | --- | --- | --- | --- |
| 01-early | 1 | 107.4 | early (2.2초) | 106.2 |
| 02-cushion (pick-sprout) | 4 | 70.5 | - | - |
| 04-boss-moon | 1 | 106 | boss (시드 8) | 136.8 |
| 06-stack (pick-stack) | 3 | 55.5 | - | - |
| 07-boss-rainbow | 12 | 81 | bossking (시드 3) | 45.5 |
| 08-endless | 8 | 26 | endless | 23.5 |
| 10-thump (pick-thump) | 2 | 52.5 | - | - |
| 14-wave | 5 | 105.5 | - | - |

`node tools/screenshots.mjs`의 `SCENES`에 있는 장면. 위 15장은 `01-early.jpg`처럼 번호를 붙인 이름으로 저장된다. 01·02·04·06·07·08·10·14는 시각을 정해 찍으므로(`exact`), 시뮬·데이터가 바뀌면 장면이 어긋난다. 그때는 시드·시각을 다시 고른다. evolve·shop·dex는 `--only`로 부를 때만 찍는다.

| 이름 | 보여 주는 것 |
| --- | --- |
| early | 첫 방울 터뜨리기: 색 공과 연쇄 (몽글) |
| cushion | 쿠션으로 각 재기 (통통). `--only`로 부를 때만 |
| late | 후반의 꽉 찬 화면과 진화 무기. `--only`로 부를 때만 |
| friend | 도우러 온 친구와 선물 방울 (05-friend) |
| newhero | 새 친구의 다른 놀이 (느긋의 모래 자리). `--only`로 부를 때만 |
| boss10 | 보름달 방울 보스전 |
| boss15 | 마지막 보스 무지개 대왕 |
| card | 레벨업 카드 |
| endless | 끝없는 밤의 보라색 한밤 |
| commotion | 판 중간의 소동. `--only`로 부를 때만 |
| pick-sprout·pick-stack·pick-thump | 02-cushion·06-stack·10-thump |
| pick-string·pick-gulp | 주렁·후룩의 판 (후보). `--only`로 부를 때만 |
| drum | 13스테이지의 둥둥 방울 (11-drum) |
| evolve | 상자에서 무기 진화 |
| shop | 정비 상점 |
| ending | 완주의 순간 (12-ending) |
| result | 15스테이지를 지킨 결과 화면. `--only`로 부를 때만 |
| select | 캐릭터 고르기 (카드 두 줄 × 열 칸) |
| meta | 영구 강화 (15-upgrades) |
| dex | 도감 |
| wave | 넘실의 물결 (14-wave) |
| weekly | 주간 도전과 도장 |

판 장면은 영구 강화 없는 세이브로 찍고, 시계를 멈춘 채 (화면 안 방울 수 × 방금 0.5초의 팡 수)가 가장 큰 순간을 도구가 고른다(`tools/shot-clock.mjs`). 난수를 고정해 ko·en이 같은 장면이다.

상점에는 판 장면을 앞에 두고 메뉴 화면은 서너 장만 고른다.

## 다시 굽기

    node tools/build-store.mjs                 # 전부
    node tools/build-store.mjs capsule logo    # 이름이 이 글자로 시작하는 것만
    node tools/build-art.mjs keyart            # 대표 그림

주인공 20명이 다 나오는 것: 대표 그림, 헤더, 메인 캡슐, 라이브러리 히어로. 좁은 세로 캡슐과 라이브러리 캡슐에는 넷(세로: 파직·총총·몽글·펑펑, 라이브러리: 통통·까불·몽글·뽀글)과 보스 보름달 방울만 크게 넣었고, 작은 캡슐에는 로고만 있다.
구도(로고·주인공·방울 자리)는 `tools/build-store.mjs`의 `LAYOUT`에 크기마다 따로 있다. 주인공과 풍경 원화는 `tools/build-art.mjs`의 것을 같이 쓴다.
로고 글자는 게임에 들어 있는 Bagel Fat One(SIL Open Font License 1.1)의 윤곽선을 바탕으로 그렸다 (`python3 tools/logo-glyphs.py`).

## 영어판 (12/26)
- `node tools/build-store.mjs --en` → `en/`: 영어 제목이 들어간 로고·캡슐·라이브러리 표지 8장. 제목은 "Pop Club Survivors"(12/28 확정). 둘째 줄 "Survivors"는 작게, 'p'의 꼬리 오른쪽에 끼운다. 작은 캡슐(462×174)만 두 줄을 비슷한 크기로 쌓는다: 스팀이 120×45까지 줄이고, 그 크기에서도 읽혀야 한다. 대표 그림·라이브러리 히어로·배경·아이콘은 글자가 없어 같은 것을 쓴다. 글자 윤곽선은 `tools/logo-glyphs.mjs` (제목이 바뀌면 다시 뽑아야 한다).
- `node tools/screenshots.mjs --lang en` → `screenshots-en/`. 저장소의 15장은 모두 1/1 저녁 촬영분 (그림 66).

## 예고 영상

| 파일 | 언어 | 길이 | 해상도 | 크기 | 소리 |
| --- | --- | --- | --- | --- | --- |
| `trailer/trailer-ko.webm` | 한국어 | 41.6초 | 1920×1080, 30fps (VP9, 약 2.1Mbps) | 10.9MB | **없음** |
| `trailer/trailer-en.webm` | 영어 | 41.6초 | 1920×1080, 30fps (VP9, 약 2.1Mbps) | 11.3MB | **없음** |

- 스팀에 올릴 mp4(저장소에 넣지 않음, 아래 명령으로 만든다). 12/31에 ffprobe로 확인한 규격:

| 파일 | 코덱 | 해상도·fps | 비트레이트 | 길이 | 크기 |
| --- | --- | --- | --- | --- | --- |
| trailer-ko.mp4 | H.264 High, yuv420p | 1920×1080, 30fps | 약 7.5Mbps | 41.6초 | 39.8MB |
| trailer-en.mp4 | H.264 High, yuv420p | 1920×1080, 30fps | 약 7.5Mbps | 41.6초 | 39.7MB |

- 장면(12/31 촬영. 첫머리에 제목 팡 쇼, 마지막 준비 1.5초):

| 이름 | 초 | 보여 주는 것 |
| --- | --- | --- |
| show | 2 | 제목 화면의 팡 쇼 |
| first | 2 | 1스테이지: 시작 배너가 걷힌 뒤 무리가 터지고 ×2 연쇄 |
| early | 2.2 | 방울 떼에 연쇄 (스크린샷 01번과 같은 판) |
| cushion | 3 | 쿠션으로 각 재기 |
| newhero | 3 | 신나의 박수 |
| bossking | 3 | 무지개 대왕 곁의 ×3 연쇄 |
| drum | 2.8 | 13스테이지의 둥둥 방울 (11-drum과 같은 판) |
| friend | 3.5 | 도우러 온 친구가 비눗방울을 타고 나타난다. 선물 방울 |
| card | 1.5 | 레벨업 카드 |
| evolve | 2 | 상자에서 진화 |
| commotion | 3 | 소동 '깜깜 시간' (×6 연쇄) |
| boss | 2.5 | 보름달 방울 |
| newfriend | 2.6 | 결과 창의 새 친구 카드 뒤집힘: 시험 함수 없이 한 판을 해서 통통이 열린다 |
| select | 2 | 스무 친구 선택 |
| prep | 1.5 | 마지막 준비: 셋 가운데 하나에 손이 간다 |
| endless | 2.5 | 끝없는 밤 30 |
| end | 2.5 | 제목 |

- 다시 만들기: `npm run build:web && node tools/trailer.mjs --lang ko|en` (ffmpeg 필요, 하나에 6~7분). 게임 시계를 1/30초씩 넘기며 한 장씩 찍어 GPU 없이도 끊기지 않고, 난수를 고정해 같은 장면이 나온다. 장면 주소·길이는 파일 안 `SCENES` 표에서 고친다. 저장소 용량을 위해 화면이 크게 바뀐 때만 다시 넣는다.
- 스팀은 H.264의 mp4, 5000kbps 이상을 권한다. 저장소의 webm은 약 2200kbps라 바꿔 올리지 말고, 프레임에서 바로 굽는다: `node tools/trailer.mjs --lang ko --mp4 <경로>.mp4` (1080p, 8000kbps 목표, 한 편 약 40MB라 저장소에는 넣지 않는다). 섬네일은 영상의 한 장면(1920×1080 jpg·png)을 따로 올릴 수 있다.
- 스팀에 올리기 전에: 배경 음악, 끝 화면(제목·출시일).

## 홍보 영상 (promo, 2027-01-01)

스팀에 올릴 본편. 위의 `trailer-*.webm` 초안을 대신한다. 콘티와 고른 판은 `docs/2026-12-31-홍보영상-콘티.md`.

| 파일 | 언어 | 길이 | 규격 |
| --- | --- | --- | --- |
| `trailer/promo-ko.mp4` | 한국어 | 34.2초 | 1920×1080, 60fps, H.264 High 약 6.3Mbps, AAC 256k 스테레오 48kHz, 약 28MB |
| `trailer/promo-en.mp4` | 영어 | 34.2초 | 〃 |
| `trailer/promo-ko-short.mp4` | 한국어 | 14.5초 | 〃 |
| `trailer/promo-en-short.mp4` | 영어 | 14.5초 | 〃 |

- **화면은 전부 게임이고, 소리는 게임을 바탕으로 새로 구운 것이다.** 외부 음원·생성 그림·내레이션이 없다. 효과음은 게임이 낸 시각·종류·단계 그대로이고 음색만 물방울·마림바·글로켄 같은 울리는 소리로 새로 만든다(`tools/promo/sfx.js`. `--voice game`이면 게임 합성기 `web/audio.ts`의 소리로 굽는다). 통통의 쿠션 0.6초만 반 빠르기이고, 새 친구 카드에서 8프레임을 덜어냈다. 음악은 게임 배경 음악의 빠르기·화음·가락 돌림을 칼림바·마림바·피치카토·콘트라베이스·건반·패드로 편곡한 것이고, 구간마다 반주가 바뀐다(대장 구간은 단조)(`tools/promo/music.js`). 악기는 녹음이 아니라 울림을 계산해 만들어(`tools/promo/instruments.js`) 라이선스가 걸리지 않는다.
- 플레이는 '사람 손' 입력(`tools/promo/page.js`)이다: 거리만큼 걸리는 마우스, 지나쳤다 고치기, 멈칫, 가끔 빗나감. 게임의 실제 마우스 자리와 이동 키로 넣는다.
- 화면에서 손댄 것: 확대(당겨 보기), 십자 마우스 모양 되살리기, 로고와 글 네 군데(글꼴·문구·로고 자리는 이야기 영상과 한 벌). 대장 두 장면은 처음부터 끝까지 실제로 싸운 판이다. 끝 카드 바탕은 완주 장면에서 글자('ALL CLEAR!' 등)만 뺀 것, 로고 바탕은 제목 화면에서 단추 판만 걷은 것이다.
- 다시 만들기 (ffmpeg 필요. 코어 4개에서 한 언어의 본편이 처음 약 9분, 찍은 장면은 `dist/promo/work`에 남아 편집만 바꾸면 약 4분):

```bash
node tools/promo/cut.mjs --lang ko              # 본편 → assets/store/trailer/promo-ko.mp4
node tools/promo/cut.mjs --lang en --cut short  # 15초 컷 → promo-en-short.mp4
node tools/promo/cut.mjs --lang ko --only sound # 소리만 (35초쯤). --only mux: 화면은 두고 소리만 갈아 묶기 (2분쯤)
node tools/promo/instruments-check.mjs          # 악기 음높이·길이·밝기 점검
node tools/promo/find.mjs 목록.json 결과.jsonl 4 # 새 장면 찾기: 판을 그리지 않고 돌려 볼 만한 순간을 적는다 (60초 판 하나에 5~10초)
node tools/promo/shoot.mjs --sheet 목록.json 폴더 # 고른 순간을 프레임 시트로
```

- 장면(판의 캐릭터·스테이지·시드)과 편집표는 `tools/promo/edit.mjs`. **규칙·수치가 바뀌면 같은 시드라도 다른 판이 나온다**: 다시 구운 뒤 프레임 시트로 꼭 확인한다.
## 이야기 영상

게임 플레이 대신 방울 나라와 친구들을 보여 주는 짧은 애니메이션. 줄거리·컷 표·지어낸 설정은 `docs/2026-12-31-이야기-영상-콘티.md`.

| 파일 | 언어 | 길이 | 규격 | 소리 |
| --- | --- | --- | --- | --- |
| `trailer/story-ko.mp4` | 한국어 자막 | 74.5초 | 1920×1080, 60fps, H.264 High 약 5.2Mbps (yuv420p, bt709) · 약 50MB | AAC 48kHz 스테레오, 약 -16 LUFS, 최고 -1dB |
| `trailer/story-en.mp4` | 영어 자막 | 위와 같음 | 위와 같음 | 위와 같음 |
| `trailer/story-15-ko.mp4` | 한국어 자막 | 15.0초 줄임판 (SNS·스팀 소식) | 위와 같음 · 약 10MB | 약 -16 LUFS, 최고 -1dB |
| `trailer/story-15-en.mp4` | 영어 자막 | 위와 같음 | 위와 같음 | 위와 같음 |

- 다시 만들기 (4코어에서 긴 것은 한 편에 약 6분, 줄임판은 약 1분):
  - `node tools/story/make.mjs --lang ko --out assets/store/trailer/story-ko.mp4` (영어는 `--lang en`)
  - `node tools/story/make.mjs --short --lang ko --out assets/store/trailer/story-15-ko.mp4`
- 소리에는 다른 이의 음원이 들어 있다: MuseScore_General 사운드폰트(MIT)와 Kenney의 효과음(CC0). 원문은 `trailer/THIRD-PARTY-NOTICES.txt`. 굽기 전에 `apt install fluidsynth musescore-general-soundfont-lossless`와 `pip install numpy scipy pyfluidsynth`가 필요하다.
- **다시 구울 때 mp4는 한 번만 올린다.** 구울 때마다 네 파일 약 120MB가 저장소 역사에 그대로 쌓인다. 다듬는 동안에는 도구와 문서만 커밋하고, `--sheet`·`--draft`로 확인을 끝낸 뒤 네 파일을 한 커밋으로 올린다. 파일 하나는 50MB 미만.
- 소리 그림과 음표: `docs/2026-12-31-이야기-영상-소리.md`. 스팀에 쓸 제목·설명·표지 그림: `docs/2026-12-31-이야기-영상-스팀-글.md`.
- 크기: 30MB(3,000kbps)로 줄이면 윤곽선이 거칠어지고(중간본과 견준 SSIM 0.989 → 0.983) 스팀 권장 5,000kbps에도 못 미쳐 5,150kbps로 두었다. 더 줄이려면 `--rate`.
- 움직임 점검: `--motion m.json` 다음에 `python3 tools/story/motion.py m.json` (약 15초).
- 빨리 보기: `--draft` (540p 30fps), `--sheet 시트.jpg --from 12 --to 20 --step 0.5` (프레임 시트, 몇 초), `--still 31.4 --out 한장.png`, `--wav 소리.wav`, `--shots` (컷마다 시작과 길이).
- 그림은 `tools/build-art.mjs`의 벡터 원화를 부위별로 나눠 움직인 것이고, 소리는 위의 녹음 악기와 `tools/story/sound/`의 효과음이다. 화면을 녹화하지 않고 프레임마다 시각을 넣어 그리므로 어느 기기에서 만들어도 끊김이 없다. 게임 빌드에는 들어가지 않는다.
- 자막은 `tools/story/page/shots-*.js`의 `caps`, 로고는 `logo.png`·`en/logo.png`.

## 시안: 한국어 로고 + 작은 영어 이름 (`ko-with-en/`)

아직 쓰지 않는다. `node tools/build-store.mjs --duo`로 굽고, 이름과 크기는 위 표와 같다. 고르면 여덟 장을 이 폴더에 덮어쓴다.
