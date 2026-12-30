# 스팀웍스 업적 등록 표 (52개)

`node tools/steam-achievements.ts`가 코드에서 만든 파일이다. 손으로 고치지 않는다.
스팀웍스 '업적' 화면에서 API Name을 그대로 넣고, 언어는 English와 Korean(koreana)을 채운다. 아이콘은 `assets/store/achievements/`(256×256).

| # | API Name | 이름 | Name | 설명 | Description | 숨김 | 열림 아이콘 | 잠김 아이콘 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `WIN_RUN` | 밤을 지켰다 | Night Guardian | 15스테이지를 완주한다 | Clear all 15 stages | 아니오 | `WIN_RUN.png` | `WIN_RUN_locked.png` |
| 2 | `WIN_HARD` | 매운 밤도 거뜬 | Spicy Night | 하드 모드로 완주한다 | Win in Hard Mode | 아니오 | `WIN_HARD.png` | `WIN_HARD_locked.png` |
| 3 | `UNLOCK_FIZZY` | 뽀글 합류 | Fizzy joins | 뽀글을 연다 | Unlock Fizzy | 아니오 | `UNLOCK_FIZZY.png` | `UNLOCK_FIZZY_locked.png` |
| 4 | `UNLOCK_CUE` | 통통 합류 | Bouncy joins | 통통을 연다 | Unlock Bouncy | 아니오 | `UNLOCK_CUE.png` | `UNLOCK_CUE_locked.png` |
| 5 | `UNLOCK_PALE` | 알록 합류 | Dotty joins | 알록을 연다 | Unlock Dotty | 아니오 | `UNLOCK_PALE.png` | `UNLOCK_PALE_locked.png` |
| 6 | `UNLOCK_FROST` | 꽁꽁 합류 | Chilly joins | 꽁꽁을 연다 | Unlock Chilly | 아니오 | `UNLOCK_FROST.png` | `UNLOCK_FROST_locked.png` |
| 7 | `UNLOCK_BOOMER` | 펑펑 합류 | Boomy joins | 펑펑을 연다 | Unlock Boomy | 아니오 | `UNLOCK_BOOMER.png` | `UNLOCK_BOOMER_locked.png` |
| 8 | `UNLOCK_BREEZE` | 살랑 합류 | Breezy joins | 살랑을 연다 | Unlock Breezy | 아니오 | `UNLOCK_BREEZE.png` | `UNLOCK_BREEZE_locked.png` |
| 9 | `UNLOCK_SPARK` | 파직 합류 | Zappy joins | 파직을 연다 | Unlock Zappy | 아니오 | `UNLOCK_SPARK.png` | `UNLOCK_SPARK_locked.png` |
| 10 | `UNLOCK_SPROUT` | 새록 합류 | Sprouty joins | 새록을 연다 | Unlock Sprouty | 아니오 | `UNLOCK_SPROUT.png` | `UNLOCK_SPROUT_locked.png` |
| 11 | `UNLOCK_YOYO` | 빙글 합류 | Twirly joins | 빙글을 연다 | Unlock Twirly | 아니오 | `UNLOCK_YOYO.png` | `UNLOCK_YOYO_locked.png` |
| 12 | `UNLOCK_TWINKLE` | 총총 합류 | Twinkly joins | 총총을 연다 | Unlock Twinkly | 아니오 | `UNLOCK_TWINKLE.png` | `UNLOCK_TWINKLE_locked.png` |
| 13 | `UNLOCK_PRANK` | 까불 합류 | Cheeky joins | 까불을 연다 | Unlock Cheeky | 아니오 | `UNLOCK_PRANK.png` | `UNLOCK_PRANK_locked.png` |
| 14 | `UNLOCK_GULP` | 후룩 합류 | Gulpy joins | 후룩을 연다 | Unlock Gulpy | 아니오 | `UNLOCK_GULP.png` | `UNLOCK_GULP_locked.png` |
| 15 | `UNLOCK_ECHO` | 야호 합류 | Echo joins | 야호를 연다 | Unlock Echo | 아니오 | `UNLOCK_ECHO.png` | `UNLOCK_ECHO_locked.png` |
| 16 | `UNLOCK_STACK` | 차곡 합류 | Stacky joins | 차곡을 연다 | Unlock Stacky | 아니오 | `UNLOCK_STACK.png` | `UNLOCK_STACK_locked.png` |
| 17 | `UNLOCK_THUMP` | 두근 합류 | Thumpy joins | 두근을 연다 | Unlock Thumpy | 아니오 | `UNLOCK_THUMP.png` | `UNLOCK_THUMP_locked.png` |
| 18 | `UNLOCK_STRING` | 주렁 합류 | Stringy joins | 주렁을 연다 | Unlock Stringy | 아니오 | `UNLOCK_STRING.png` | `UNLOCK_STRING_locked.png` |
| 19 | `UNLOCK_WAVE` | 넘실 합류 | Wavy joins | 넘실을 연다 | Unlock Wavy | 아니오 | `UNLOCK_WAVE.png` | `UNLOCK_WAVE_locked.png` |
| 20 | `UNLOCK_CLAP` | 신나 합류 | Clappy joins | 신나를 연다 | Unlock Clappy | 아니오 | `UNLOCK_CLAP.png` | `UNLOCK_CLAP_locked.png` |
| 21 | `UNLOCK_SAND` | 느긋 합류 | Sandy joins | 느긋을 연다 | Unlock Sandy | 아니오 | `UNLOCK_SAND.png` | `UNLOCK_SAND_locked.png` |
| 22 | `CHAIN_6` | 팡팡 연쇄 | Pop Pop Chain | 연쇄 ×6을 만든다 | Make a ×6 chain | 아니오 | `CHAIN_6.png` | `CHAIN_6_locked.png` |
| 23 | `CHAIN_12` | 연쇄 장인 | Chain Artist | 연쇄 ×10을 만든다 | Make a ×10 chain | 아니오 | `CHAIN_12.png` | `CHAIN_12_locked.png` |
| 24 | `LEVEL_40` | 레벨 부자 | Level Legend | 한 판에서 레벨 40이 된다 | Reach level 40 in one run | 아니오 | `LEVEL_40.png` | `LEVEL_40_locked.png` |
| 25 | `NO_HIT_STAGE` | 털끝 하나 안 닿고 | Untouchable | 3스테이지부터, 한 번도 안 맞고 넘긴다 | Clear a stage (from 3 on) without being hit | 아니오 | `NO_HIT_STAGE.png` | `NO_HIT_STAGE_locked.png` |
| 26 | `FIRST_EVOLVE` | 반짝 진화 | Shiny Evolution | 무기를 진화시킨다 | Evolve a weapon | 아니오 | `FIRST_EVOLVE.png` | `FIRST_EVOLVE_locked.png` |
| 27 | `FIRST_BOSS` | 첫 보스 처치 | First Boss Down | 5스테이지 보스를 쓰러뜨린다 | Defeat the stage 5 boss | 아니오 | `FIRST_BOSS.png` | `FIRST_BOSS_locked.png` |
| 28 | `MISSION_3` | 도전왕 | Goal Getter | 한 판에서 도전에 3번 성공한다 | Complete 3 goals in one run | 아니오 | `MISSION_3.png` | `MISSION_3_locked.png` |
| 29 | `POP_50000` | 방울 5만 팡 | 50,000 Pops | 방울을 모두 합쳐 50,000개 터뜨린다 | Pop 50,000 bubbles in total | 아니오 | `POP_50000.png` | `POP_50000_locked.png` |
| 30 | `ELITE_100` | 엘리트 해결사 | Elite Buster | 엘리트를 모두 합쳐 100마리 쓰러뜨린다 | Defeat 100 elites in total | 아니오 | `ELITE_100.png` | `ELITE_100_locked.png` |
| 31 | `ALL_EVOLVE` | 진화 도감 | Evolution Album | 무기 27종을 모두 한 번씩 진화시킨다 | Evolve all 27 weapons | 아니오 | `ALL_EVOLVE.png` | `ALL_EVOLVE_locked.png` |
| 32 | `META_FULL` | 끝까지 키웠다 | Fully Grown | 한 캐릭터의 영구 강화를 100% 채운다 | Max one character's upgrades | 아니오 | `META_FULL.png` | `META_FULL_locked.png` |
| 33 | `ALL_WIN` | 스무 친구의 밤 | Twenty Friends | 스무 캐릭터 모두로 완주한다 | Win with all twenty characters | 아니오 | `ALL_WIN.png` | `ALL_WIN_locked.png` |
| 34 | `ALL_HARD_WIN` | 스무 친구의 매운 밤 | Twenty Spicy Friends | 스무 캐릭터 모두로 하드를 완주한다 | Win Hard with all twenty characters | 아니오 | `ALL_HARD_WIN.png` | `ALL_HARD_WIN_locked.png` |
| 35 | `STAR_FIVE` | 별 다섯 친구 | Five-Star Friend | 한 캐릭터의 솜씨 별 다섯을 모두 채운다 | Earn all five mastery stars with one character | 아니오 | `STAR_FIVE.png` | `STAR_FIVE_locked.png` |
| 36 | `STAR_ALL` | 모두의 별 셋 | Three Stars for Everyone | 모든 캐릭터의 솜씨 별을 셋 이상 채운다 | Earn at least three mastery stars with every character | 아니오 | `STAR_ALL.png` | `STAR_ALL_locked.png` |
| 37 | `ENDLESS_20` | 잠 못 드는 밤 | Sleepless Night | 끝없는 밤에서 20스테이지를 넘긴다 | Pass stage 20 in Endless Night | 아니오 | `ENDLESS_20.png` | `ENDLESS_20_locked.png` |
| 38 | `ENDLESS_25` | 새벽이 올 때까지 | Until Dawn | 끝없는 밤에서 25스테이지를 넘긴다 | Pass stage 25 in Endless Night | 아니오 | `ENDLESS_25.png` | `ENDLESS_25_locked.png` |
| 39 | `PRANK_3` | 장난꾸러기 | Little Rascal | 오늘의 장난을 3개 이상 켜고 완주한다 | Win with 3 or more pranks on | 아니오 | `PRANK_3.png` | `PRANK_3_locked.png` |
| 40 | `PRANK_ALL` | 장난의 달인 | Master Prankster | 오늘의 장난을 모두 켜고 완주한다 | Win with every prank on | 아니오 | `PRANK_ALL.png` | `PRANK_ALL_locked.png` |
| 41 | `DAILY_FIRST` | 오늘도 팡 | Daily Pop | 오늘의 도전에서 스테이지를 하나라도 넘긴다 | Clear at least one stage in a Daily Challenge | 아니오 | `DAILY_FIRST.png` | `DAILY_FIRST_locked.png` |
| 42 | `DAILY_7` | 일곱 번의 오늘 | A Week of Dailies | 서로 다른 날 7번, 오늘의 도전에서 스테이지를 하나라도 넘긴다 | Clear at least one Daily Challenge stage on 7 different days | 아니오 | `DAILY_7.png` | `DAILY_7_locked.png` |
| 43 | `WEEKLY_FIRST` | 이번 주의 첫 도장 | First Stamp of the Week | 주간 도전에서 도장을 처음 받는다 | Earn your first Weekly Challenge stamp | 아니오 | `WEEKLY_FIRST.png` | `WEEKLY_FIRST_locked.png` |
| 44 | `WEEKLY_GOLD` | 금빛 한 주 | A Golden Week | 주간 도전에서 금 도장을 받는다 | Earn a gold stamp in the Weekly Challenge | 아니오 | `WEEKLY_GOLD.png` | `WEEKLY_GOLD_locked.png` |
| 45 | `WEEKLY_GOLD_4` | 네 번의 금빛 | Four Golden Weeks | 서로 다른 주에 금 도장을 4번 받는다 | Earn gold stamps in 4 different weeks | 아니오 | `WEEKLY_GOLD_4.png` | `WEEKLY_GOLD_4_locked.png` |
| 46 | `WEEKLY_STAMPS_10` | 도장 수집가 | Stamp Collector | 주간 도전 도장을 모두 합쳐 10개 모은다 | Collect 10 Weekly Challenge stamps in total | 아니오 | `WEEKLY_STAMPS_10.png` | `WEEKLY_STAMPS_10_locked.png` |
| 47 | `ENDLESS_30` | 보라색 한밤 | Violet Midnight | 끝없는 밤에서 30스테이지를 넘긴다 | Pass stage 30 in Endless Night | 아니오 | `ENDLESS_30.png` | `ENDLESS_30_locked.png` |
| 48 | `DECOR_ALL` | 방울 나라 꾸미기 왕 | Decorator of Bubble Land | 꾸미기 장식 10가지를 모두 산다 | Buy all 10 menu decorations | 아니오 | `DECOR_ALL.png` | `DECOR_ALL_locked.png` |
| 49 | `WIN_10` | 열 친구의 밤 | Ten Friends | 서로 다른 캐릭터 10명으로 완주한다 | Win with 10 different characters | 아니오 | `WIN_10.png` | `WIN_10_locked.png` |
| 50 | `QUESTS_10` | 손발이 척척 | In Step | 친구 미션을 모두 합쳐 10개 끝낸다 | Finish 10 buddy missions in total | 아니오 | `QUESTS_10.png` | `QUESTS_10_locked.png` |
| 51 | `QUESTS_30` | 이심전심 | Without a Word | 친구 미션을 모두 합쳐 30개 끝낸다 | Finish 30 buddy missions in total | 아니오 | `QUESTS_30.png` | `QUESTS_30_locked.png` |
| 52 | `PRANK_CREW` | 장난 원정대 | Prank Crew | 서로 다른 캐릭터 5명으로 장난 2개 이상을 켜고 완주한다 | Win with 2+ pranks as 5 different characters | 아니오 | `PRANK_CREW.png` | `PRANK_CREW_locked.png` |
