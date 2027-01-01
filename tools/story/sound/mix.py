"""이야기 영상의 소리를 굽는다: python3 tools/story/sound/mix.py 시각표.json 나올소리.wav
음악은 녹음된 악기(MuseScore_General 사운드폰트, MIT)를 사람 손처럼 조금씩 흩어 연주하고, 효과음은 foley.py의 질감으로 낸다.
필요한 것: apt install fluidsynth musescore-general-soundfont-lossless / pip install numpy scipy pyfluidsynth"""
import json, sys, wave
from collections import defaultdict
import numpy as np
from scipy.signal import fftconvolve, sosfilt, butter
import fluidsynth
import foley as F
from foley import SR, T, norm, add, soft, rec, band, noise, drip

tl = json.load(open(sys.argv[1]))
SECS = tl["secs"]
N = int((SECS + 0.02) * SR)
SF = "/usr/share/sounds/sf2/MuseScore_General_Full.sf2"
rng = np.random.default_rng(20261231)


def at(name, u):
    """컷 안의 시각 u → 영상의 시각. 그 컷(토막)에 없으면 None"""
    for c in tl["cuts"]:
        if c["name"] != name:
            continue
        o, i = zip(*c["warp"])
        if i[0] - 0.01 <= u < i[-1]:
            return c["at"] + float(np.interp(u, i, o))
    return None


# ───────── 악단 ─────────
# 이름: (뱅크, 프로그램, 크기, 자리 -1~1, 울림)
BAND = {
    "kalimba": (0, 108, 1.0, -0.18, 0.30), "marimba": (0, 12, 0.95, 0.24, 0.26), "piano": (8, 0, 0.62, -0.1, 0.34), "celesta": (0, 8, 0.75, 0.3, 0.42),
    "glock": (0, 9, 0.36, 0.22, 0.45), "musicbox": (0, 10, 0.8, 0.0, 0.5), "xylo": (0, 13, 0.5, 0.1, 0.3), "uke": (8, 24, 0.85, -0.38, 0.2), "guitar": (0, 24, 0.7, 0.4, 0.22),
    "pizz": (0, 45, 0.9, 0.12, 0.34), "bass": (0, 32, 1.0, 0.0, 0.08), "harp": (0, 46, 0.8, -0.3, 0.42), "strings": (0, 49, 0.5, 0.0, 0.5), "trem": (0, 44, 0.55, 0.0, 0.42),
    "choir": (0, 52, 0.4, 0.0, 0.55), "flute": (0, 73, 0.6, 0.15, 0.4), "clar": (0, 71, 0.62, -0.2, 0.36), "bassoon": (0, 70, 0.75, 0.2, 0.3), "tuba": (0, 58, 0.7, -0.05, 0.25),
    "horn": (0, 60, 0.55, 0.25, 0.45), "timp": (0, 47, 0.9, -0.15, 0.4), "drum": (8, 116, 0.8, 0.0, 0.35), "kit": (128, 40, 0.8, 0.0, 0.16), "orch": (128, 48, 0.6, 0.0, 0.4), "whistle": (0, 78, 0.34, -0.1, 0.4), "ocarina": (0, 79, 0.5, 0.05, 0.35),
}
score = defaultdict(list)  # 악기 → [(때, 건반, 길이, 세기, [미끄러짐 반음…], 갈래)]


def play(inst, t, key, dur, vel, bend=None, lane="music", loose=1.0):
    """key: 가운데 다 = 60. 사람 손처럼 때와 세기를 조금 흩는다"""
    if t is None or t < 0 or t >= SECS:
        return
    t = max(0.0, t + rng.normal(0, 0.006) * loose)
    vel = int(np.clip(vel + rng.normal(0, 5) * loose, 8, 124))
    score[inst, lane].append((t, key, dur, vel, bend))


def perform():
    """악기마다 따로 울린다: (악기, 갈래) → [2, N]"""
    out = {}
    for (inst, lane), notes in score.items():
        bank, prog, gain, pan, wet = BAND[inst]
        fs = fluidsynth.Synth(gain=0.55, samplerate=float(SR))
        fs.setting("synth.reverb.active", 0)
        fs.setting("synth.chorus.active", 0)
        fs.setting("synth.polyphony", 256)
        sf = fs.sfload(SF)
        # 미끄러지는 음은 따로 떼어 낸 줄에서: 한 줄에 하나씩 돌려 쓴다
        for ch in range(16):
            if ch == 9 and bank != 128:
                continue
            fs.program_select(ch, sf, bank, prog)
            for cc, v in ((101, 0), (100, 0), (6, 12), (38, 0)):  # 휘는 폭을 위아래 한 옥타브로
                fs.cc(ch, cc, v)
        ev = []
        lane_no = 0
        for t, key, dur, vel, bend in notes:
            k = int(np.floor(key + 0.5))
            frac = key - k
            if bend is None and abs(frac) < 0.02:
                ch = 0
            else:
                lane_no += 1
                ch = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11][lane_no % 10]
                curve = [b + frac for b in (bend or [0])]
                for q in np.linspace(0, 1, 24 if bend else 1):
                    b = float(np.interp(q, np.linspace(0, 1, len(curve)), curve))
                    ev.append((t - 0.001 + q * dur, 1, ch, int(np.clip(b / 12 * 8192, -8192, 8191)), 0))
            ev.append((t, 2, ch, k, vel))
            ev.append((t + dur, 0, ch, k, 0))
        ev.sort(key=lambda e: (e[0], e[1]))
        buf, now = [], 0
        for t, kind, ch, a, b in ev + [(SECS + 0.01, 9, 0, 0, 0)]:
            i = min(N, int(t * SR))
            if i > now:
                buf.append(fs.get_samples(i - now))
                now = i
            if kind == 2:
                fs.noteon(ch, a, b)
            elif kind == 0:
                fs.noteoff(ch, a)
            elif kind == 1:
                fs.pitch_bend(ch, a)
        fs.delete()
        x = np.concatenate(buf).reshape(-1, 2).T.astype(float) / 32768
        x = np.pad(x, ((0, 0), (0, max(0, N - x.shape[1]))))[:, :N]
        # 자리: 폭을 조금 좁혀 놓고 한쪽으로 민다
        mid, side = x.mean(0), (x[0] - x[1]) / 2
        out[inst, lane] = (gain * np.stack([mid * np.sqrt((1 - pan) / 1) + side * 0.8, mid * np.sqrt((1 + pan) / 1) - side * 0.8]), wet)
    return out


# ───────── 곡 ─────────
SONG = [7, 9, 12, None, 16, 14, 12, 9, 7, None, 4, 7, 9, None, None, None, 9, 12, 14, None, 19, 16, 14, 12, 14, None, 16, 14, 12, None, None, None]
CH = {"C": (0, [4, 7, 12, 16]), "F": (5, [5, 9, 12, 17]), "G": (7, [2, 7, 11, 14]), "Am": (9, [4, 9, 12, 16]), "Dm": (2, [5, 9, 14, 17])}
PLAN = ["C", "F", "C", "G", "Am", "F", "G", "C"]
# 변주: 같은 노래지만 고개가 다르게 넘어간다. 아침은 더 높이 올라가고, 젤리는 종종거리고, 오르골은 다 못 부르고 망설인다
SONG_DAWN = [7, 9, 12, 14, 16, None, 21, 16, 19, None, 16, 12, 14, None, 11, 14, 16, 19, 21, None, 19, 16, 14, 12, 14, None, 16, 14, 12, None, None, None]
SONG_WADDLE = [7, 9, 12, None, 9, 12, 16, None, 12, 7, None, 4, 7, None, 2, None] + SONG[16:]
BD, SN, TAP, HH, SHK, TAMB, TRI, WBH, WBL, CRASH, SPLASH = 36, 38, 37, 42, 82, 54, 81, 76, 77, 49, 55


def long_note(i, song=SONG):
    n = 1
    while n < 4 and song[(i + n) % 32] is None:
        n += 1
    return n


# 우쿨렐레가 치는 자리 (8분음표 여덟 칸: D 내림, U 올림, m 손으로 막고 톡). 마디마다 돌아간다
STRUM = {"fly": ["D..U..D.", "D..U.UDU"], "dance": ["D.DU.UDU", "D..Dm.DU", "DmDU.UD."]}
# 베이스: 으뜸음에서 몇 반음 위인가. fly는 셋·셋·둘로 뛰고, dance는 걸어 다니다 다음 화음으로 건너간다
BASS = {"fly": [[0, None, None, 7, None, None, 12, None]], "dance": [[0, None, 7, None, 0, None, 7, 9], [0, None, 4, None, 7, None, 9, 7], [0, 0, None, 7, 12, None, 7, None]]}


def tune(t0, t1, step, lead=(("kalimba", 88, 0), ("flute", 62, 0)), full=1.0, drums=1.0, pads=1.0, song=SONG, style="fly", answer="clar"):
    """온전한 합주. 8분음표 step초. 마디마다 반주 꼴이 바뀌고, 가락이 쉬는 자리에는 answer가 답하고, 마디 끝은 채움으로 넘긴다"""
    n = 0
    while t0 + n * step < t1 - step * 0.4:
        t = t0 + n * step + (step * 0.1 if n % 2 else 0)
        bar, e, b = n // 8, n % 8, n % 4
        root, voice = CH[PLAN[(n // 4) % 8]]
        low = 36 + root if root < 8 else 24 + root
        accent = 8 if e == 0 else 0
        line = BASS[style][bar % len(BASS[style])]
        if line[e] is not None or b == 0:
            play("bass", t, low + (0 if b == 0 else line[e] or 0), step * (1.6 if b == 0 else 1.1), (92 if b == 0 else 76) * full + accent)
        if b == 0:
            # 현은 화음의 자리바꿈으로 조금씩 올라간다
            turn = (n // 4) % 3
            for q, v in enumerate(voice[:3]):
                play("strings", t, 60 + v + (12 if q < turn and v < 7 else 0), step * 4.1, 52 * pads)
            play("strings", t, 48 + root % 12, step * 4.1, 46 * pads)
        hit = STRUM[style][bar % len(STRUM[style])][e]
        if hit == "m":
            play("kit", t, TAP, 0.05, 44 * full)
        elif hit != ".":
            down = hit == "D"
            for q, v in enumerate(voice if down else voice[::-1][:3]):
                play("uke", t + q * (0.013 if down else 0.009), 60 + v, step * (1.2 if down else 0.7), (76 if e == 0 else 64 if down else 52) * full - q * 3)
        # 마림바: 홀수 마디는 엇박, 짝수 마디는 굴러 오르는 펼침
        if bar % 2 == 0 and b in (1, 3):
            play("marimba", t, 60 + voice[(n // 2) % 4], step * 0.8, 58 * full)
        elif bar % 2 and b != 0:
            play("marimba", t, 60 + voice[b], step * 0.8, (46 + 5 * b) * full)
        s = song[n % 32]
        if s is not None:
            d = long_note(n, song) * step
            for inst, v, o in lead:
                play(inst, t, 72 + s + o, d * 0.95, v + accent)
        elif song[(n - 1) % 32] is not None:
            # 답가: 가락의 끝소리를 받아 화음 안에서 두 음. 오르고 내리기를 번갈아
            two = (voice[1], voice[2]) if (n // 4) % 2 else (voice[2], voice[1])
            for q, v in enumerate(two):
                play(answer, t + q * step * 0.5, 60 + v, step * (0.45 if q == 0 else 0.9), 74 * full)
        if drums:
            if b == 0 or (bar % 2 and e == 3):
                play("kit", t, BD, 0.2, (86 if b == 0 else 64) * drums)
            if b == 2:
                play("kit", t, TAMB, 0.2, 62 * drums)
                play("kit", t, TAP, 0.2, 50 * drums)
            play("kit", t, SHK, 0.1, (58 if n % 2 == 0 else 40) * drums)
            if e == 7:  # 채움: 한 번은 북, 한 번은 나무토막
                for q in range(3):
                    inst, k = ("drum", (55, 52, 47)[q]) if bar % 2 == 0 else ("kit", (WBH, WBH, WBL)[q])
                    play(inst, t + q * step / 3, k, 0.1, (54 + 9 * q) * drums)
        n += 1


def music():
    # 1 밤 언덕: 하프와 첼레스타가 드문드문. 짝꿍이 미는 걸음마다 칼림바가 한 음씩 오른다
    A = lambda u: at("1 밤 언덕", u)
    for u, k in [(0.55, 48), (0.72, 55), (0.9, 64), (1.08, 67), (1.3, 74), (1.75, 79)]:
        play("harp", A(u), k, 2.2, 62)
    for u, ks in [(0.5, (48, 55, 60, 64)), (3.1, (45, 57, 60, 64)), (4.9, (41, 57, 60, 65)), (6.3, (43, 55, 59, 62)), (7.1, (48, 55, 60, 64))]:
        for k in ks:
            play("strings", A(u), k, 1.75, 34)
    for u, k in [(2.36, 84), (2.5, 88)]:
        play("celesta", A(u), k, 0.6, 58)
    for u, k in [(3.98, 67), (4.3, 69), (4.62, 72), (4.94, 76), (5.28, 79)]:
        play("kalimba", A(u), k, 0.7, 84)
        play("pizz", A(u), k - 24, 0.4, 62)
    for u, k in [(6.1, 72), (6.28, 76), (6.46, 79), (7.12, 84)]:
        play("kalimba", A(u), k, 1.2, 80)
    play("celesta", A(7.14), 96, 1.2, 56)
    play("bass", A(7.12), 36, 1.2, 62)
    # 2 방울 하나: 피치카토 셋이 말을 건다. 그다음은 비운다
    B = lambda u: at("2 방울 하나", u)
    for u, k in [(0.3, 60), (0.58, 64), (0.98, 67), (1.75, 72), (2.1, 71)]:
        play("pizz", B(u), k, 0.35, 66)
    for k in (33, 34, 40):
        play("trem", B(2.8), k + 12, 1.4, 44)
    # 3 떼: 낮은 현과 큰북이 몰아친다. 짝꿍의 눈이 반짝일 때만 첼레스타. 끊기고 나면 클라리넷 하나
    C = lambda u: at("3 떼", u)
    for i in range(25):
        u = 0.22 + i * 0.185
        g = min(1, 0.45 + i / 9)
        # 같은 걸음이 네 마디 되풀이되지 않게: 반음 위로, 거꾸로, 마지막에는 치닫는다
        k = [[45, 45, 57, 45, 46, 46, 58, 46], [45, 57, 45, 48, 46, 58, 46, 51], [57, 56, 54, 51, 50, 48, 46, 45]][i // 8 % 3][i % 8]
        play("pizz", C(u), k, 0.2, 92 * g)
        play("bassoon", C(u), k - 12 if i % 2 == 0 else k, 0.13, 74 * g)
        if i % 4 == 0:
            play("drum", C(u), 43, 0.4, 96 * g)
        if i % 8 in [(3, 6, 7), (2, 3, 5), (1, 3, 5, 6, 7)][i // 8 % 3]:
            play("drum", C(u), 50, 0.3, 66 * g)
        if i % 8 == 4:
            for k in [(57, 60, 63, 69), (58, 61, 64, 70), (60, 63, 66, 72)][i // 8 % 3]:
                play("horn", C(u), k, 0.24, 72 * g)
    for k in (57, 60, 63):
        play("trem", C(0.4), k, 1.7, 58)
        play("trem", C(3.4), k, 1.3, 70)
    for q, k in enumerate((79, 84, 88)):
        play("celesta", C(2.74 + q * 0.06), k, 0.6, 84)
    play("clar", C(6.08), 69, 0.5, 56)
    play("clar", C(6.6), 64, 0.85, 50)
    for u, k in [(7.44, 57), (7.6, 60), (7.76, 64), (7.92, 69)]:
        play("pizz", C(u), k, 0.2, 80)
    # 4 젤리 길: 바순과 피치카토의 뒤뚱 걸음 노래가 젤리에 빠져 통째로 늘어지고 처진다
    D = lambda u: at("4 젤리 길", u)
    u, i = 0.28, 0
    while u < 6.3:
        deep = max(0, u - 2.02)
        low = -min(5.0, deep * 1.15)
        step = 0.215 if u < 2 else min(0.62, 0.34 + deep * 0.08)
        root, voice = CH[PLAN[(i // 8) % 8]]
        sag = [0, 0] if not deep else [0, -0.7]
        if i % 2 == 0:
            k = 36 + root + (7 if i % 4 else 0)
            play("tuba", D(u), k + low, step * 0.8, 78, sag if deep else None)
            play("pizz", D(u), k + 12 + low, step * 0.8, 82, sag if deep else None)
        else:
            # 뒤쪽 반 마디는 한 번에 긁지 않고 하나씩 뜯는다
            for q, v in enumerate(voice[:3]):
                play("uke", None if D(u) is None else D(u) + (q * step * 0.28 if i // 4 % 2 else 0), 60 + v + low, step * 0.5, 58, sag if deep else None)
        s = SONG_WADDLE[i % 32]
        if s is None and SONG_WADDLE[(i - 1) % 32] is not None:  # 바순이 뒤뚱뒤뚱 받는다
            play("bassoon", D(u), 48 + voice[(i // 4) % 3] + low, step * 0.5, 66, [0, -0.7] if deep else None)
        if s is not None:
            play("clar", D(u), 60 + s + low, step * long_note(i, SONG_WADDLE) * 0.9, 84, [0, -0.6] if deep else None)
            if not deep:
                play("kalimba", D(u), 72 + s, step * 1.4, 70)
        if u < 2:
            play("kit", D(u), WBH if i % 2 else WBL, 0.1, 56)
        u += step
        i += 1
    # 5 돌방울 사태: 현의 떨림과 팀파니가 조여 오고, 막는 순간 호른
    E = lambda u: at("5 돌방울 사태", u)
    for k in (45, 52, 57):
        play("trem", E(0.05), k, 1.0, 50)
        play("trem", E(1.0), k + 1, 1.0, 74)
    for i in range(6):
        play("timp", E(0.1 + i * 0.3125), 45 if i % 2 == 0 else 46, 0.4, 66 + i * 7)
    for u, r in [(2.55, 0), (2.7, 0), (2.85, 5), (3.05, 7)]:
        for k in (55, 60, 64, 67):
            play("horn", E(u), k + r - (12 if r == 7 else 0), 0.95 if r == 7 else 0.15, 88)
    for i in range(7):
        play("timp", E(3.2 + i * 0.055), 43, 0.2, 48 + i * 5)
    for u, k in [(3.98, 67), (4.12, 72), (4.26, 76), (4.42, 79)]:
        play("harp", E(u), k, 1.4, 70)
    for k in (60, 64, 67):
        play("strings", E(4.0), k, 1.5, 40)
    # 6 각 재기: 살금살금 피치카토와 나무토막. 치고 나면 아무 소리도 없다
    G = lambda u: at("6 각 재기", u)
    for i, k in enumerate([48, None, 55, None, 52, None, 55, 54, 53, None, None, 57, 56, 55]):
        u = 0.42 + i * 0.27
        if u > 3.85:
            break
        if k:
            play("pizz", G(u), k, 0.18, 84)
            play("bassoon", G(u), k - 12, 0.12, 56)
        if i % 2 if i < 8 else i in (8, 10, 11, 13):
            play("kit", G(u), WBH if i % 4 == 1 else WBL, 0.1, 58)
        if i == 9:  # 답답한 하품처럼 클라리넷이 한 번 끼어든다
            play("clar", G(u), 60, 0.4, 50, [0, 0.5, -2])
    for q, k in enumerate((67, 69, 72, 76)):
        play("marimba", G(8.84 + q * 0.12), k, 0.5, 82)
        play("uke", G(8.84 + q * 0.12), k, 0.5, 70)
    for v in (60, 64, 67, 72):
        play("uke", G(9.34), v, 0.6, 72)
    # 7 폭죽 통: 심지가 짧아질수록 피치카토가 잦아진다
    H = lambda u: at("7 폭죽 통", u)
    u, i = 0.9, 0
    while u < 2.92:
        play("pizz", H(u), 48 + (i % 2), 0.1, 58 + i * 3)
        play("kit", H(u), WBL, 0.1, 34 + i * 3)
        u += max(0.075, 0.3 - i * 0.021)
        i += 1
    # 밤하늘: 노래가 처음으로 활짝
    J = lambda u: at("7 밤하늘", u)
    if J(0.05) is not None:
        tune(J(0.05), J(2.5), 0.172, lead=(("kalimba", 96, 0), ("whistle", 74, 0), ("glock", 58, 12)), full=1.05, drums=1.1, style="fly", answer="horn")
    for u, k in [(3.05, 79), (3.35, 83), (3.65, 86)]:
        play("celesta", J(u), k, 1.2, 60)
    play("choir", J(2.95), 67, 1.4, 44)
    play("choir", J(2.95), 71, 1.4, 40)
    # 8 대왕: 낮은 현과 합창. 짝꿍이 나오는 두 초만 오르골. 달빛이 훑으면 하프가 쓸어 올린다
    K = lambda u: at("8 무지개 대왕", u)
    for k in (33, 40, 45, 46):
        play("trem", K(2.0), k, 2.6, 62)
    for k in (45, 52, 58):
        play("choir", K(2.9), k, 1.6, 74)
    for u, k in [(2.95, 33), (3.5, 45), (3.72, 43), (3.94, 41), (4.16, 40)]:
        play("timp", K(u), k + 5, 0.5, 92)
    # 혼자 부르는 노래: 뒤로 갈수록 태엽이 풀려 느려지고, 끝을 올려 묻는다
    for q, (d, s) in enumerate([(0, 7), (0.22, 9), (0.44, 12), (0.88, 16), (1.11, 12), (1.36, 14), (1.64, 7), (1.96, 14)]):
        play("musicbox", K(5.66 + d), 72 + s, 1.0, 92 - 2 * q)
    for u, k in [(5.66, 48), (6.1, 55), (6.55, 53), (7.0, 55)]:
        play("harp", K(u), k, 0.8, 56)
    for i, k in enumerate((48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 88, 91)):
        play("harp", K(7.92 + i * 0.075), k, 1.6, 64 + i * 2)
    for k in (48, 55, 60, 64, 67):
        play("strings", K(8.0), k, 1.2, 62)
    for q, k in enumerate((84, 88, 91)):
        play("celesta", K(8.86 + q * 0.07), k, 1.0, 66)
    # 9 공 하나: 색마다 화음이 한 칸씩 오르고, 유리와 실로폰이 음계를 타고 뛴다
    L = lambda u: at("9 공 하나", u)
    play("pizz", L(0.3), 55, 0.3, 60)
    play("pizz", L(0.6), 59, 0.3, 66)
    for n, (u, root, v) in enumerate([(2.42, 48, (60, 64, 67, 72)), (3.04, 41, (60, 65, 69, 77)), (3.44, 43, (62, 67, 71, 79)), (3.78, 48, (64, 67, 72, 84))]):
        t = L(u)
        play("bass", t, root - 12 if root > 44 else root, 0.6, 104)
        play("drum", t, 40, 0.5, 100)
        play("timp", t, root, 0.6, 84 + n * 6)
        for q, k in enumerate(v):
            play("marimba", None if t is None else t + q * 0.03, k, 0.6, 96)
            play("harp", None if t is None else t + q * 0.03, k, 0.9, 84)
            play("strings", t, k, 0.75, 70 + n * 8)
            play("horn", t, k - 12, 0.5, 62 + n * 10)
        for q in range(6):
            s = [0, 2, 4, 7, 9][(n * 2 + q) % 5] + 12 * ((n * 2 + q) // 5)
            play("xylo", None if t is None else t + 0.05 + q * 0.052, 72 + s, 0.3, 82)
            play("glock", None if t is None else t + 0.05 + q * 0.052, 84 + s, 0.5, 70)
        play("orch", t, SPLASH, 0.8, 60 + n * 10)
    for i in range(9):
        play("timp", L(4.42 + i * 0.065), 36, 0.2, 50 + i * 6)
    play("orch", L(5.04), CRASH, 2.0, 110)
    # 10 아침: 따뜻한 현과 피아노로 열리고, 짝꿍이 돌아오면 온전한 합주. 빨강을 보는 순간 멈추고, 마지막은 정적
    M = lambda u: at("10 아침", u)
    for k in (48, 55, 60, 64, 67, 72):
        play("strings", M(0.3), k, 1.15, 58)
        play("choir", M(0.4), k, 1.0, 40)
    for u, k in [(0.45, 60), (0.62, 64), (0.79, 67), (0.96, 72), (1.13, 76)]:
        play("piano", M(u), k, 1.2, 68)
    for v in (60, 64, 67, 72):
        play("uke", M(1.34), v, 0.6, 84)
    if M(1.38) is not None:
        tune(M(1.38), M(5.28), 0.19, lead=(("flute", 80, 0), ("kalimba", 90, 0), ("glock", 50, 12)), full=1.0, drums=0.9, pads=1.35, song=SONG_DAWN, style="dance", answer="clar")
        for i, c in enumerate(["C", "F", "C", "G", "Am"]):
            # 피아노: 한 번은 화음으로, 한 번은 펼쳐서
            for q, v in enumerate(CH[c][1][:3]):
                play("piano", M(1.38 + i * 0.76 + (q * 0.19 if i % 2 else 0)), 60 + v, 0.7 - (q * 0.19 if i % 2 else 0), 60)
    for u, k in [(5.62, 48), (5.86, 55), (6.1, 51), (6.22, 52), (6.46, 57), (6.7, 56), (6.82, 55)]:
        play("pizz", M(u), k, 0.18, 84)
        play("bassoon", M(u), k - 12, 0.12, 54)
    # 11 로고: 노래의 마지막 마디
    P = lambda u: at("11 팡", u)
    for i, s in [(0, 7), (1, 9), (2, 12), (4, 16), (5, 14), (6, 16), (8, 24)]:
        for inst, v, o in (("kalimba", 100, 0), ("flute", 76, 0), ("glock", 62, 12), ("piano", 74, -12)):
            play(inst, P(0.34 + i * 0.17), 72 + s + o - (12 if inst == "flute" and s == 24 else 0), 2.0 if i == 8 else 0.32, v)
    for u, c, d in [(0.34, "F", 0.7), (1.02, "G", 0.7), (1.7, "C", 1.5)]:
        root, voice = CH[c]
        play("bass", P(u), 36 + root - (12 if root > 6 else 0), d, 100)
        play("kit", P(u), BD, 0.2, 90)
        play("kit", P(u), TAMB, 0.2, 70)
        for q, v in enumerate(voice):
            play("uke", None if P(u) is None else P(u) + q * 0.012, 60 + v, d, 84)
            play("strings", P(u), 60 + v, d, 70)
    play("orch", P(1.7), CRASH, 1.5, 64)
    for q, k in enumerate((96, 100, 103)):
        play("celesta", P(2.3 + q * 0.06), k, 0.8, 60)
    if tl["short"]:
        # 줄임판: 앞 여섯 초를 우쿨렐레와 잰걸음으로 잇는다
        for i in range(30):
            t = 0.06 + i * 0.19
            root, voice = CH[PLAN[(i // 4) % 8]]
            bar = i // 8
            if i % 2 == 0:
                play("bass", t, 36 + root - (12 if root > 6 else 0) + ((7, 4, 9)[bar % 3] if i % 4 else 0), 0.24, 80)
            if (i % 2 == 1) if bar % 2 == 0 else i % 8 in (1, 3, 4, 6, 7):
                for q, v in enumerate(voice):
                    play("uke", t + q * 0.01, 60 + v, 0.16, 60)
            play("kit", t, SHK, 0.1, 46 if i % 2 else 60)


# ───────── 효과음 ─────────
fx = np.zeros((2, N + SR * 3))


def put(t, x, gain=1.0, pan=0.0):
    if t is None or t < 0 or t >= SECS:
        return
    i = int(t * SR)
    if x.ndim == 1:
        x = np.stack([x * np.sqrt((1 - pan) / 2), x * np.sqrt((1 + pan) / 2)]) * 1.2
    n = min(x.shape[1], fx.shape[1] - i)
    fx[:, i : i + n] += x[:, :n] * gain


def note(inst, t, key, dur, vel, bend=None):
    play(inst, t, key, dur, vel, bend, "fx", 0.5)


def cues():
    pat = 0
    for t, name, a, cut in tl["cues"]:
        r = rng.uniform
        if name == "blip": put(t, drip(900, 0.06), 0.16); put(t + 0.09, drip(1250, 0.06), 0.14)
        elif name == "hop": put(t, F.whoosh(0.16, 500, 1500, 0.9, 0.35), 0.2); put(t, soft(1.5), 0.3)
        elif name == "tap": put(t, soft(1.7), 0.42)
        elif name == "land": put(t, soft(1.2), 0.5); put(t + 0.01, F.cloth(1.3), 0.14)
        elif name == "bump": put(t, soft(1.35), 0.6); put(t, norm(rec("impactPunch_medium", 1.5)), 0.2)
        elif name == "step": put(t, soft(1.6 + 0.12 * (a[0] if a else 0)), 0.4)
        elif name == "stick": put(t, soft(1.15), 0.5); put(t + 0.012, drip(420, 0.08, 1.25), 0.24)
        elif name == "pop":
            n = a[0] if a else 1
            big = a[1] if len(a) > 1 else 0.9
            chain = cut == "9 공 하나"
            put(t, F.pop(1.0 + 0.5 * chain), 0.8 * big, float(np.clip(-0.35 + 0.1 * n, -0.4, 0.6)))
            if chain:
                for q in range(5):
                    put(t + r(0.02, 0.2), F.pop(r(0.6, 1.0)), r(0.12, 0.3), r(-0.6, 0.7))
            elif cut != "1 밤 언덕":
                s = [0, 2, 4, 7, 9][n % 5] + 12 * (n // 5)
                note("xylo", t, 72 + s, 0.3, 84); note("glock", t, 84 + s, 0.6, 58)
            else:
                put(t + 0.035, F.pop(0.8), 0.5, 0.35); put(t + 0.065, F.pop(0.9), 0.5, 0.15)
                note("glock", t + 0.02, 91, 0.8, 62)
        elif name == "tinywave": put(t, F.cloth(1.6), 0.12)
        elif name == "far": put(t, norm(F.sweep(80, 36, 0.8, 0.09) * np.exp(-T(0.8) / 0.2)), 0.5 * a[0]); put(t, F.rumble(1.1, 140) * F.bell(1.1, 0.12), 0.3 * a[0], -0.5)
        elif name == "flood": put(t, F.flood(a[0]), 1.05)
        elif name == "gleam": note("celesta", t, 84, 0.6, 74); note("celesta", t + 0.055, 88, 0.6, 72); note("celesta", t + 0.11, 91, 0.9, 78)
        elif name == "thud":
            p = a[0] if a else 1
            put(t, soft(0.9 * p, True), 0.9); put(t, norm(rec("impactPunch_medium", 0.8 * p)), 0.35); put(t + 0.02, F.cloth(0.9), 0.2)
        elif name == "pat": put(t, soft(1.9), 0.42); put(t, F.cloth(1.5), 0.16)
        elif name == "gasp": note("ocarina", t, 76, 0.2, 76, [-3, 2, 3]); put(t, F.whoosh(0.18, 900, 2600, 0.8, 0.5), 0.14)
        elif name == "patter":
            pat += 1
            put(t, norm(rec("footstep_carpet", 1.25 + 0.1 * (pat % 2))), 0.3, 0.16 if pat % 2 else -0.16)
        elif name == "sploop": put(t, F.splosh(a[0]), 0.85)
        elif name == "boing":
            if a[0] == 3:
                note("timp", t, 45, 0.9, 112, [-7, 3, -1, 1, 0]); note("pizz", t, 38, 0.8, 110, [-9, 2, -2, 0]); put(t, soft(0.6, True), 0.9); put(t, F.cloth(0.7), 0.3)
            else:
                note("pizz", t, 43 + 2 * a[0], 0.5, 92, [-6, 1, -0.5, 0]); put(t, soft(0.8, True), 0.35)
        elif name == "snorepop": put(t, F.pop(0.45), 0.24)
        elif name == "wind":
            d = a[0]
            for f0, f1, g, p in [(260, 420, 0.5, 0.4), (620, 380, 0.3, -0.5), (1300, 800, 0.12, 0.1)]:
                x = F.filtsweep(rng.standard_normal(int(d * SR)), f0, f1, 0.7, 30)
                m = np.interp(T(d), np.linspace(0, d, 14), r(0.35, 1.0, 14)) * np.interp(T(d), [0, 0.4, d * 0.62, d], [0, 1, 0.8, 0])
                put(t, norm(x[: len(m)] * m[: len(x)]), g * 0.42, p)
        elif name == "slide": put(t, band(norm(rec("footstep_snow", 0.75)), 200, 6000), 0.5); put(t, F.whoosh(0.32, 1800, 420, 0.8, 0.25), 0.34)
        elif name == "clang":
            v = a[1]
            put(t, norm(rec("impactMetal_light", 0.62)), 0.3 * v, 0.15); put(t, norm(rec("impactPlank_medium", 1.1)), 0.7 * v, 0.1)
            if a[0] == 0: note("timp", t, 43, 0.6, 105); note("orch", t, SPLASH, 0.6, 70)
        elif name == "stone": put(t, norm(rec("impactMining", 0.8)), 0.42 * a[0], 0.35); put(t, soft(0.7, True), 0.3 * a[0], 0.35)
        elif name == "tinyland": put(t, soft(2.0), 0.34); put(t + 0.24, soft(2.2), 0.16)
        elif name == "aim":
            for q in range(6): put(t + q * 0.055, norm(rec("impactWood_light", 1.9 + 0.06 * q)), 0.09, -0.1 + q * 0.06)
        elif name == "yawn": note("ocarina", t, 67, 0.62, 44, [0, 2.5, -6]); put(t, F.whoosh(0.7, 700, 420, 0.9, 0.4), 0.09)
        elif name == "cue": put(t, norm(rec("impactWood_light", 1.15)), 0.7); put(t, norm(rec("impactPlank_medium", 1.5)), 0.5); put(t, F.whoosh(0.3, 700, 2600, 0.7, 0.2), 0.2)
        elif name == "cushion":
            n = a[0]
            g = [0, 0.8, 0.75, 0.5, 0.6, 0.34, 0.6, 0.85, 0.75][n]
            p = [0, 0.3, 0, 0.4, 0, -0.9, 0, -0.5, 0.1][n]
            put(t, norm(rec("impactWood_light", 1.3)), g * 0.8, p); put(t, norm(rec("impactGlass_light", 1.2)), g * 0.28, p)
            note("xylo", t, 72 + [0, 4, 7, 12, 0, 7, 0, 12, 16][n], 0.3, int(100 * g))
        elif name == "ahem": put(t, band(noise(0.09), 250, 1500) * F.bell(0.09, 0.3) * 0.3, 0.5); put(t + 0.16, band(noise(0.12), 220, 1300) * F.bell(0.12, 0.25) * 0.3, 0.6)
        elif name == "tip": note("kit", t + 0.1, TRI, 0.8, 74); put(t, F.cloth(1.7), 0.14)
        elif name == "kegdown": put(t, norm(rec("impactPlank_medium", 0.8)), 0.85); put(t, soft(0.8, True), 0.5)
        elif name == "fuse":
            d = a[0]
            put(t, noise(d, 3800, 10000) * np.linspace(0.25, 1, int(d * SR)) * 0.2, 0.22); put(t, F.crackle(d, 60, 2800, 12000, lambda q: q ** 0.6), 0.2, 0.1)
        elif name == "turn": put(t, F.cloth(1.5), 0.13, [0.2, 0, -0.2][a[0]])
        elif name == "bang": put(t, F.bang(), 1.35)
        elif name == "whoosh":
            d = a[0]
            put(t, F.whoosh(d, 380, 1500, 0.9, 0.35), 0.3, -0.2)
            if d > 1: put(t + 0.05, F.whistle(1.25, 850, 2300), 0.13, 0.3); put(t + 0.3, F.crackle(1.6, 40, 4000, 13000), 0.08, -0.3)
        elif name == "moonopen": note("celesta", t, 79, 0.9, 60); note("celesta", t + 0.13, 83, 0.9, 58); note("celesta", t + 0.26, 86, 1.2, 62)
        elif name == "moonsigh": put(t, F.whoosh(0.6, 900, 330, 0.8, 0.3), 0.17); note("choir", t, 67, 0.5, 52, [0, -4])
        elif name == "plop": put(t, soft(0.65, True), 1.0); put(t, norm(rec("impactPunch_medium", 0.65)), 0.5); put(t + 0.03, F.cloth(0.8), 0.3); note("tuba", t + 0.02, 34, 0.18, 84, [0, -4])
        elif name == "drone": put(t, F.rumble(a[0] * 0.6, 95, 5) * F.bell(a[0] * 0.6, 0.4), 0.4)
        elif name == "eyes":
            for q in range(10): put(t + 0.05 + q * 0.05 + r(0, 0.03), drip(r(700, 1500), 0.03, 1.2), 0.09, r(-0.9, 0.9))
        elif name == "kingcome": put(t, F.rumble(1.4, 130, 7) * F.bell(1.4, 0.3), 0.7); put(t, norm(F.sweep(90, 40, 1.0, 0.12) * np.exp(-T(1.0) / 0.3)), 0.6)
        elif name == "ho":
            k = [43, 41, 40, 38][a[0]]
            note("tuba", t, k - 5, 0.17, 108, [2, -1]); note("bassoon", t, k, 0.17, 104, [2, -1]); note("choir", t, k + 5, 0.16, 104, [1, -2]); put(t, soft(0.6, True), 0.5)
        elif name == "ribbon": note("celesta", t, 84, 0.9, 80); note("celesta", t + 0.09, 88, 1.0, 82)
        elif name == "strain": put(t, norm(rec("cloth", 1.9)), 0.16); note("bassoon", t, 58, 0.24, 52, [-1, 1.5])
        elif name == "lastpush": put(t, F.whoosh(0.14, 600, 1500, 0.8, 0.7), 0.16); put(t + 0.14, soft(1.2), 0.6); put(t + 0.15, drip(520, 0.08, 1.25), 0.22)
        elif name == "tinyhop": put(t, soft(1.9), 0.3); put(t + 0.32, soft(1.9), 0.3); note("musicbox", t, 91, 0.4, 70); note("musicbox", t + 0.32, 96, 0.5, 74)
        elif name == "reveal": put(t, F.whoosh(1.2, 900, 4200, 0.9, 0.6), 0.1); put(t + 0.2, F.crackle(1.2, 26, 5000, 14000), 0.05)
        elif name == "gulpking": note("tuba", t, 41, 0.2, 92, [0, -7]); put(t, drip(230, 0.14, 0.7), 0.34)
        elif name == "charge": put(t, F.cloth(1.1), 0.2); put(t + 0.32, F.whoosh(0.3, 300, 800, 0.8, 0.8), 0.16)
        elif name == "throwBall": put(t, F.whoosh(0.34, 600, 2200, 0.8, 0.25), 0.42); put(t, F.cloth(1.6), 0.24)
        elif name == "kingthud": put(t, soft(0.5, True), 1.3); put(t, norm(F.sweep(120, 34, 0.9, 0.07) * np.exp(-T(0.9) / 0.2)), 0.9); put(t, norm(rec("impactMining", 0.6)), 0.4); note("tuba", t + 0.06, 36, 0.35, 88, [3, -3, 0])
        elif name == "kingpop": put(t, F.bang(), 1.2); [put(t + d, F.pop(1.8), 0.8, p) for d, p in ((0, -0.4), (0.05, 0.4), (0.1, -0.1), (0.15, 0.2))]; put(t + 0.1, F.crackle(1.4, 90, 3500, 14000, lambda q: q ** 1.6), 0.22)
        elif name == "home": put(t, soft(1.3), 0.6); note("musicbox", t + 0.02, 81, 0.9, 92); note("musicbox", t + 0.05, 84, 1.0, 92)
        elif name == "crowndrop": put(t, norm(rec("impactMetal_light", 1.25)), 0.3); note("glock", t, 89, 0.7, 84); note("glock", t + 0.06, 93, 0.7, 70); put(t, soft(1.6), 0.3)
        elif name == "crownoff": put(t, F.whoosh(0.3, 700, 1900, 0.8, 0.3), 0.18); put(t + 0.45, norm(rec("impactMetal_light", 1.5)), 0.13, -0.6)
        elif name == "scrape": put(t - 0.3, band(norm(rec("footstep_snow", 1.1)), 300, 5000), 0.3)
        elif name == "finalpop": put(t, F.pop(2.2), 1.3); put(t, F.bang(), 0.6); [put(t + r(0.02, 0.22), F.pop(r(0.7, 1.1)), 0.3, r(-0.7, 0.7)) for _ in range(6)]
        else: raise SystemExit(f"없는 소리 {name}")
    # 아침의 새
    for u, k, p in [(0.55, 1, -0.6), (1.1, 0, 0.7), (1.85, 2, -0.3), (2.7, 0, 0.5), (3.6, 1, 0.8), (4.6, 2, -0.7), (5.5, 0, 0.6), (6.3, 1, -0.5)]:
        put(at("10 아침", u), F.bird(k), 0.055, p)


def room(secs=1.15):
    """작은 나무 방의 울림: 처음 되튐 몇 개 + 높은 소리부터 사그라지는 꼬리"""
    n = int(secs * SR)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    for ch in range(2):
        for lo, hi, rt in [(90, 500, secs), (500, 2200, secs * 0.85), (2200, 6000, secs * 0.55), (6000, 14000, secs * 0.3)]:
            ir[ch] += band(rng.standard_normal(n), lo, hi, 1) * 10 ** (-3 * t / rt)
        ir[ch] *= np.minimum(1, t / 0.012)
        for d in (0.011, 0.017, 0.023, 0.031, 0.042):
            ir[ch, int((d + 0.0015 * ch) * SR)] += 6 * (0.6 - d * 8) * (1 if rng.random() < 0.5 else -1)
    return ir / np.sqrt((ir ** 2).sum(1, keepdims=True))


def loud(x):
    """ITU-R BS.1770의 통합 크기(LUFS)"""
    from scipy.signal import lfilter
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x)
    y = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y)
    w, h = int(0.4 * SR), int(0.1 * SR)
    c = np.concatenate([[0], np.cumsum((y ** 2).sum(0))])
    p = (c[w::h][: (len(c) - w - 1) // h + 1] - c[: len(c) - w : h]) / w
    L = -0.691 + 10 * np.log10(p + 1e-12)
    p = p[L > -70]
    g = -0.691 + 10 * np.log10(p.mean()) - 10
    return -0.691 + 10 * np.log10(p[-0.691 + 10 * np.log10(p) > g].mean())


def main():
    music()
    cues()
    stems = perform()
    ir = room()
    dry = {"music": np.zeros((2, N)), "fx": fx[:, :N].copy()}
    send = np.zeros((2, N))
    for (inst, lane), (x, wet) in stems.items():
        dry[lane] += x * (1.5 if lane == "fx" else 1.0)
        send += x * wet * (1.2 if lane == "fx" else 1.0)
    send += fx[:, :N] * 0.13
    # 효과음이 날 때 음악을 살짝 누른다 (최대 -5dB, 12ms에 누르고 0.28초에 돌아온다)
    e = np.sqrt(np.convolve((dry["fx"] ** 2).mean(0), np.ones(960) / 960, "same"))
    step = 96
    env = e[::step] / (np.percentile(e, 99) + 1e-9)
    g = np.ones(len(env))
    cur = 0.0
    for i, v in enumerate(np.minimum(1, env)):
        cur += (v - cur) * (0.15 if v > cur else 0.007)
        g[i] = 10 ** (-5 * min(1, cur * 1.4) / 20)
    duck = np.interp(np.arange(N), np.arange(len(g)) * step, g)
    wetx = np.stack([fftconvolve(send[c], ir[c])[:N] for c in range(2)])
    # 조용한 컷의 음악은 손으로 올리듯 키운다 (dB). 컷 사이는 부드럽게 잇는다
    lift = {"1 밤 언덕": 7, "2 방울 하나": 7, "3 떼": 1.5, "4 젤리 길": 4, "5 돌방울 사태": 5, "6 각 재기": 6, "7 폭죽 통": 7, "8 무지개 대왕": 8, "9 공 하나": 1.5}
    ride = np.zeros(N)
    for c in tl["cuts"]:
        ride[int(c["at"] * SR) :] = lift.get(c["name"], 0)
    w = SR // 8
    ride = np.convolve(np.pad(ride, w // 2, mode="edge"), np.ones(w) / w, "valid")[:N]
    dry["music"] *= 10 ** (ride / 20)
    x = dry["music"] * duck * 1.55 + dry["fx"] * 0.84 + wetx * 0.75
    # 가운데는 그대로 두고 옆을 넓힌다 (낮은 소리는 가운데에 남긴다)
    side = sosfilt(butter(2, 220, "high", fs=SR, output="sos"), (x[0] - x[1]) / 2) * 1.6
    mid = x.mean(0)
    x = np.stack([mid + side, mid - side])
    # 점검: 컷마다 음악과 효과음의 크기 (dB)
    db = lambda v: 20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-6)
    ends = [c["at"] for c in tl["cuts"][1:]] + [SECS]
    for c, b in zip(tl["cuts"], ends):
        q = slice(int(c["at"] * SR), int(b * SR))
        print(f"{c['name']}: 음악 {db((dry['music'] * duck * 1.55)[:, q]):.0f} · 효과음 {db((dry['fx'] * 0.84)[:, q]):.0f} · 울림 {db(wetx[:, q] * 0.75):.0f}")
    # 저음 뭉침과 날카로움을 다듬는다
    x = np.stack([sosfilt(butter(2, 34, "high", fs=SR, output="sos"), c) for c in x])
    x -= 0.5 * np.stack([sosfilt(butter(1, 170, "low", fs=SR, output="sos"), c) for c in x])
    x += 0.35 * np.stack([sosfilt(butter(1, 6500, "high", fs=SR, output="sos"), c) for c in x])
    x -= 0.16 * np.stack([sosfilt(butter(1, [2900, 5200], "band", fs=SR, output="sos"), c) for c in x])
    # -16 LUFS로 올리고, 넘치는 순간만 5ms 앞서 누른다
    CEIL = 10 ** (-1.8 / 20)
    from scipy.ndimage import minimum_filter1d
    raw = x / (abs(x).max() + 1e-9)
    gain = 10 ** ((-16 - loud(raw)) / 20)
    for _ in range(3):
        need = np.minimum(1, CEIL / np.maximum(abs(raw * gain).max(0), 1e-9))
        need = minimum_filter1d(need, 481)
        k = np.hanning(481)
        need = np.convolve(np.pad(need, 240, mode="edge"), k / k.sum(), "valid")
        x = raw * gain * need
        gain *= 10 ** ((-16 - loud(x)) / 20)
    fade = np.interp(np.arange(N), [0, 240, N - int(0.25 * SR), N], [0, 1, 1, 0])
    x = np.clip(x * fade, -CEIL, CEIL)
    n = int(round(SECS * SR))
    w = wave.open(sys.argv[2], "wb")
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x[:, :n].T * 32767).astype("<i2").tobytes())
    w.close()
    print(f"{loud(x):.1f} LUFS, 최고 {20*np.log10(abs(x).max()):.1f}dB, 악기 {len(stems)}줄, 음 {sum(len(v) for v in score.values())}개, 가장 눌린 음악 {20*np.log10(duck.min()):.1f}dB")


main()
