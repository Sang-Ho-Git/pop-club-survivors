# 스팀 업적 52개

판정은 `src/progression/achievements.ts`의 `earned(세이브)` 하나다. id는 스팀웍스에 같은 이름으로 등록한다. 숨김 업적은 없다.
아이콘은 `assets/store/achievements/`에 256×256로 둔다. 52개 모두 달성·미달성 한 쌍이 있다.

## 언제 달성되나
- 판 중: 레벨업·보스/엘리트 처치·진화·큰 연쇄·스테이지 클리어·도전 성공·상자·상점 때 확인하고, 새 것은 한 줄로 알린다 (데스크톱판).
- 판 끝: 판 기록을 세이브에 더한 뒤 확인하고 결과 화면에 적는다.
- 켤 때: 옛 세이브에 남은 기록으로 소급하고, 이미 달성한 것을 스팀에 다시 알린다.
- 시험 판(스테이지 시험)과 자동 플레이(#auto-)에서는 달성되지 않는다.
- 소급할 수 없는 것: 옛 세이브에는 레벨·무피해·진화·도전·엘리트 수·캐릭터별 하드 완주 기록이 없어 0부터 센다.

## 문턱을 정한 근거
영구 강화 없는 봇 56판(일곱 캐릭터 × 8시드, 색 공 규칙)의 분위수(25·50·75·90%): 최고 연쇄 6·9·11·12, 마지막 레벨 37·49·52·59, 판당 팝 3875·6487·9003·10265, 판당 엘리트 9·23·25·25.
봇은 사람보다 훨씬 오래 버티므로(중앙값 13스테이지) 사람에게는 더 어렵다. 도전은 화면에만 있어 봇으로 못 쟀다 (한 판 기회 5번 중 3번).

## 목록

| ID | 이름 | 설명 | 조건 (코드) | 아이콘 파일 | 그릴 것 |
| --- | --- | --- | --- | --- | --- |
| `WIN_RUN` | 밤을 지켰다 | 15스테이지를 완주한다 | `wins > 0` (save.ts `recordRun`) | `WIN_RUN.png`, `WIN_RUN_locked.png` | (있음) 우승컵에 방울 |
| `WIN_HARD` | 매운 밤도 거뜬 | 하드 모드로 완주한다 | `hardWins > 0` (save.ts `recordRun`) | `WIN_HARD.png`, `WIN_HARD_locked.png` | (있음) 뿔 달린 방울과 불꽃 |
| `UNLOCK_FIZZY` | 뽀글 합류 | 뽀글을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_FIZZY.png`, `UNLOCK_FIZZY_locked.png` | (있음) 뽀글 얼굴 |
| `UNLOCK_CUE` | 통통 합류 | 통통을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_CUE.png`, `UNLOCK_CUE_locked.png` | (있음) 통통 얼굴 |
| `UNLOCK_PALE` | 알록 합류 | 알록을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_PALE.png`, `UNLOCK_PALE_locked.png` | (있음) 알록 얼굴 |
| `UNLOCK_FROST` | 꽁꽁 합류 | 꽁꽁을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_FROST.png`, `UNLOCK_FROST_locked.png` | (있음) 꽁꽁 얼굴 |
| `UNLOCK_BOOMER` | 펑펑 합류 | 펑펑을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_BOOMER.png`, `UNLOCK_BOOMER_locked.png` | (있음) 펑펑 얼굴 |
| `UNLOCK_BREEZE` | 살랑 합류 | 살랑을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_BREEZE.png`, `UNLOCK_BREEZE_locked.png` | (있음) 살랑 얼굴 |
| `UNLOCK_SPARK` | 파직 합류 | 파직을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_SPARK.png`, `UNLOCK_SPARK_locked.png` | (있음) 파직 얼굴 |
| `UNLOCK_SPROUT` | 새록 합류 | 새록을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_SPROUT.png`, `UNLOCK_SPROUT_locked.png` | (있음) 새록 얼굴 |
| `UNLOCK_YOYO` | 빙글 합류 | 빙글을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_YOYO.png`, `UNLOCK_YOYO_locked.png` | (있음) 빙글 얼굴 |
| `UNLOCK_TWINKLE` | 총총 합류 | 총총을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_TWINKLE.png`, `UNLOCK_TWINKLE_locked.png` | (있음) 총총 얼굴 |
| `UNLOCK_PRANK` | 까불 합류 | 까불을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_PRANK.png`, `UNLOCK_PRANK_locked.png` | (있음) 까불 얼굴 |
| `UNLOCK_GULP` | 후룩 합류 | 후룩을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_GULP.png`, `UNLOCK_GULP_locked.png` | 후룩 얼굴 |
| `UNLOCK_ECHO` | 야호 합류 | 야호를 연다 | `unlocked` (unlocks.ts) | `UNLOCK_ECHO.png`, `UNLOCK_ECHO_locked.png` | 야호 얼굴 |
| `UNLOCK_STACK` | 차곡 합류 | 차곡을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_STACK.png`, `UNLOCK_STACK_locked.png` | 차곡 얼굴 |
| `UNLOCK_THUMP` | 두근 합류 | 두근을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_THUMP.png`, `UNLOCK_THUMP_locked.png` | 두근 얼굴 |
| `UNLOCK_STRING` | 주렁 합류 | 주렁을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_STRING.png`, `UNLOCK_STRING_locked.png` | 주렁 얼굴 |
| `UNLOCK_WAVE` | 넘실 합류 | 넘실을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_WAVE.png`, `UNLOCK_WAVE_locked.png` | 넘실 얼굴 |
| `UNLOCK_CLAP` | 신나 합류 | 신나를 연다 | `unlocked` (unlocks.ts) | `UNLOCK_CLAP.png`, `UNLOCK_CLAP_locked.png` | 신나 얼굴 |
| `UNLOCK_SAND` | 느긋 합류 | 느긋을 연다 | `unlocked` (unlocks.ts) | `UNLOCK_SAND.png`, `UNLOCK_SAND_locked.png` | 느긋 얼굴 |
| `CHAIN_6` | 팡팡 연쇄 | 연쇄 ×6을 만든다 | `bests.maxChain`, 판 중에는 web/main.ts `liveFeats` | `CHAIN_6.png`, `CHAIN_6_locked.png` | 방울 세 개가 사슬처럼 차례로 터지는 모습 |
| `CHAIN_12` | 연쇄 장인 | 연쇄 ×10을 만든다 | `bests.maxChain`, 판 중에는 web/main.ts `liveFeats` | `CHAIN_12.png`, `CHAIN_12_locked.png` | 금색 사슬과 크게 터지는 방울 |
| `LEVEL_40` | 레벨 부자 | 한 판에서 레벨 40이 된다 | `feats.level` (web/main.ts `liveFeats`) | `LEVEL_40.png`, `LEVEL_40_locked.png` | 위로 쑥 자라는 화살표와 별 |
| `NO_HIT_STAGE` | 털끝 하나 안 닿고 | 3스테이지부터, 한 번도 안 맞고 넘긴다 | `feats.noHit` (web/main.ts `handleEvents`의 stage-clear) | `NO_HIT_STAGE.png`, `NO_HIT_STAGE_locked.png` | 방울막에 둘러싸인 주인공과 반짝임 |
| `FIRST_EVOLVE` | 반짝 진화 | 무기를 진화시킨다 | `feats.evolved` (web/main.ts `liveFeats`) | `FIRST_EVOLVE.png`, `FIRST_EVOLVE_locked.png` | 빛나며 모양이 바뀌는 무기 방울 |
| `FIRST_BOSS` | 첫 보스 처치 | 5스테이지 보스를 쓰러뜨린다 | `feats.boss` 또는 `bestStage ≥ 5` | `FIRST_BOSS.png`, `FIRST_BOSS_locked.png` | 왕관을 떨어뜨린 큰 솜뭉치 보스 |
| `MISSION_3` | 도전왕 | 한 판에서 도전에 3번 성공한다 | `feats.missions` (web/main.ts `missionWin`) | `MISSION_3.png`, `MISSION_3_locked.png` | 과녁에 꽂힌 별 세 개 |
| `POP_50000` | 방울 5만 팡 | 방울을 모두 합쳐 50,000개 터뜨린다 | `totals.poppedEnemies` | `POP_50000.png`, `POP_50000_locked.png` | 산처럼 쌓인 터진 방울 조각 |
| `ELITE_100` | 엘리트 해결사 | 엘리트를 모두 합쳐 100마리 쓰러뜨린다 | `feats.elites` (web/main.ts `addRunStats`) | `ELITE_100.png`, `ELITE_100_locked.png` | 대장 방울 위에 꽂은 깃발 |
| `ALL_EVOLVE` | 진화 도감 | 무기 27종을 모두 한 번씩 진화시킨다 | `feats.evolved`가 무기 27종 전부 | `ALL_EVOLVE.png`, `ALL_EVOLVE_locked.png` | 펼친 도감에 가득한 반짝 아이콘 |
| `META_FULL` | 끝까지 키웠다 | 한 캐릭터의 영구 강화를 100% 채운다 | save.ts `treeProgress` ≥ 1 | `META_FULL.png`, `META_FULL_locked.png` | 꽉 찬 별 트리 |
| `ALL_WIN` | 스무 친구의 밤 | 스무 캐릭터 모두로 완주한다 | `characters[id].wins > 0` 스무 모두 | `ALL_WIN.png`, `ALL_WIN_locked.png` | (있음) 별 아래 화면 가득 모인 친구들 (일곱을 크게. 스무 명을 다 넣으면 64px에서 뭉개진다) |
| `ALL_HARD_WIN` | 스무 친구의 매운 밤 | 스무 캐릭터 모두로 하드를 완주한다 | `feats.hardWinners` 스무 모두 (save.ts `recordRun`) | `ALL_HARD_WIN.png`, `ALL_HARD_WIN_locked.png` | (있음) 불꽃과 왕관 앞의 친구 셋 |
| `STAR_FIVE` | 별 다섯 친구 | 한 캐릭터의 솜씨 별 다섯을 모두 채운다 | mastery.ts `starCount` = 5인 캐릭터 | `STAR_FIVE.png`, `STAR_FIVE_locked.png` | (있음) 몽글 머리 위에 금색 별 다섯 |
| `STAR_ALL` | 모두의 별 셋 | 모든 캐릭터의 솜씨 별을 셋 이상 채운다 | 모든 캐릭터의 `starCount` ≥ 3 | `STAR_ALL.png`, `STAR_ALL_locked.png` | (있음) 세 친구 머리 위의 별 셋 |
| `ENDLESS_20` | 잠 못 드는 밤 | 끝없는 밤에서 20스테이지를 넘긴다 | `endlessBest ≥ 20` (save.ts `recordRun`, 판 중에는 `liveFeats`) | `ENDLESS_20.png`, `ENDLESS_20_locked.png` | 눈 뜬 초승달과 별 |
| `ENDLESS_25` | 새벽이 올 때까지 | 끝없는 밤에서 25스테이지를 넘긴다 | `endlessBest ≥ 25` | `ENDLESS_25.png`, `ENDLESS_25_locked.png` | 언덕 위로 뜨는 웃는 해 |
| `PRANK_3` | 장난꾸러기 | 오늘의 장난을 3개 이상 켜고 완주한다 | `characters[*].prankBest ≥ 3` | `PRANK_3.png`, `PRANK_3_locked.png` | (있음) 웃는 가면 |
| `PRANK_ALL` | 장난의 달인 | 오늘의 장난을 모두 켜고 완주한다 | `prankBest` = 장난 수(6) | `PRANK_ALL.png`, `PRANK_ALL_locked.png` | (있음) 광대 모자를 쓴 방울 |
| `DAILY_FIRST` | 오늘도 팡 | 오늘의 도전에서 스테이지를 하나라도 넘긴다 | `daily.days ≥ 1` (daily.ts `recordDaily`) | `DAILY_FIRST.png`, `DAILY_FIRST_locked.png` | (있음) 해 뜬 달력 한 장 |
| `DAILY_7` | 일곱 번의 오늘 | 서로 다른 날 7번, 오늘의 도전에서 스테이지를 하나라도 넘긴다 | `daily.days ≥ 7` | `DAILY_7.png`, `DAILY_7_locked.png` | (있음) 도장 일곱 개 |
| `WEEKLY_FIRST` | 이번 주의 첫 도장 | 주간 도전에서 도장을 처음 받는다 | `weekly.stamps[0] > 0` (weekly.ts `recordWeekly`) | `WEEKLY_FIRST.png`, `WEEKLY_FIRST_locked.png` | (있음) 달력에 찍힌 동 도장 하나 |
| `WEEKLY_GOLD` | 금빛 한 주 | 주간 도전에서 금 도장을 받는다 | `weekly.stamps[2] > 0` | `WEEKLY_GOLD.png`, `WEEKLY_GOLD_locked.png` | (있음) 달력에 찍힌 큰 금 도장 |
| `WEEKLY_GOLD_4` | 네 번의 금빛 | 서로 다른 주에 금 도장을 4번 받는다 | `weekly.stamps[2] ≥ 4` | `WEEKLY_GOLD_4.png`, `WEEKLY_GOLD_4_locked.png` | (있음) 달력의 네 주에 찍힌 금 도장 넷 |
| `WEEKLY_STAMPS_10` | 도장 수집가 | 주간 도전 도장을 모두 합쳐 10개 모은다 | `weekly.stamps` 합 ≥ 10 | `WEEKLY_STAMPS_10.png`, `WEEKLY_STAMPS_10_locked.png` | (있음) 도장 열 개가 찍힌 도장첩 |
| `ENDLESS_30` | 보라색 한밤 | 끝없는 밤에서 30스테이지를 넘긴다 | `endlessBest ≥ 30` | `ENDLESS_30.png`, `ENDLESS_30_locked.png` | (있음) 보라색 하늘의 큰 초승달과 달무리 |
| `DECOR_ALL` | 방울 나라 꾸미기 왕 | 꾸미기 장식 10가지를 모두 산다 | `decor.owned` 10가지 (decor.ts `buyDecor`) | `DECOR_ALL.png`, `DECOR_ALL_locked.png` | (있음) 리본과 등불로 꾸민 방울과 왕관 |
| `WIN_10` | 열 친구의 밤 | 서로 다른 캐릭터 10명으로 완주한다 | `완주한 캐릭터 ≥ 10` | `WIN_10.png`, `WIN_10_locked.png` | (있음) 큰 달 아래 언덕에 두 줄로 모인 친구 열 명 |
| `QUESTS_10` | 손발이 척척 | 친구 미션을 모두 합쳐 10개 끝낸다 | `끝낸 친구 미션 ≥ 10` | `QUESTS_10.png`, `QUESTS_10_locked.png` | (있음) 두 손바닥이 마주치는 순간과 별 모양 반짝임 |
| `QUESTS_30` | 이심전심 | 친구 미션을 모두 합쳐 30개 끝낸다 | `끝낸 친구 미션 ≥ 30` | `QUESTS_30.png`, `QUESTS_30_locked.png` | (있음) 나란히 웃는 몽글과 뽀글, 둘 사이 하트에 찍힌 발바닥 |
| `PRANK_CREW` | 장난 원정대 | 서로 다른 캐릭터 5명으로 장난 2개 이상을 켜고 완주한다 | `prankBest ≥ 2인 캐릭터 ≥ 5` | `PRANK_CREW.png`, `PRANK_CREW_locked.png` | (있음) 광대 모자를 쓴 친구 다섯이 언덕을 줄지어 감 |

## 받은 날

도감의 업적 카드에 보이는 날짜는 세이브의 `achievedOn`(업적 id → `YYYY-MM-DD`, 그 기기의 시계와 시간대)이다. 2027-01-01에 더한 칸이라 그 전에 받은 것과 켤 때 소급한 것에는 날짜가 없다.

스팀 프로필에 보이는 달성 시각과 다를 수 있다. 스팀은 자기에게 알려 온 때를 따로 적는다.
- 웹판이나 스팀 없이 켠 판에서 받은 업적은 다음에 스팀으로 켤 때 알리므로 스팀 쪽이 더 늦다.
- 다른 기기의 세이브를 가져오면 게임에는 옛 날짜가, 스팀에는 알린 때가 남는다.
- 기기의 시계가 틀렸거나 시간대가 다르면 게임 쪽 날짜만 달라진다.

게임은 스팀의 시각을 읽어 오지 않고, 날짜는 보여 주기만 한다(판정에 쓰지 않는다). 달력에 없는 날이나 깨진 값은 세이브를 읽을 때 버린다.
