"""이야기 영상의 소리를 눈과 수로: make.mjs --soundmap이 부른다. 인자는 s.wav와 score.json이 든 폴더.
멜 스펙트로그램(mel.png)을 굽고, 컷마다 음표와 빠르기, 조성, 효과음과 선율이 부딪치는 곳을 적는다."""
import json, sys, wave
from collections import Counter, defaultdict
import numpy as np
from PIL import Image

work = sys.argv[1]
w = wave.open(f"{work}/s.wav")
rate = w.getframerate()
d = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2).mean(1) / 32768
s = json.load(open(f"{work}/score.json"))

# ── 멜 스펙트로그램
TOP, N, COLS, BANDS = 9000, 4096, 3000, 260
hop = len(d) / COLS
pad = np.concatenate([np.zeros(N // 2), d, np.zeros(N)])
win = np.hanning(N)
spec = np.stack([np.abs(np.fft.rfft(pad[int(i * hop) : int(i * hop) + N] * win)) for i in range(COLS)], 1)
mel = lambda f: 2595 * np.log10(1 + f / 700)
edge = 700 * (10 ** (np.linspace(0, mel(TOP), BANDS + 2) / 2595) - 1)
f = np.fft.rfftfreq(N, 1 / rate)
bank = np.maximum(0, np.minimum((f[None] - edge[:-2, None]) / (edge[1:-1] - edge[:-2])[:, None], (edge[2:, None] - f[None]) / (edge[2:] - edge[1:-1])[:, None]))
thin = bank.sum(1) == 0
for b in np.where(thin)[0]:
    bank[b, np.argmin(abs(f - edge[b + 1]))] = 1
db = 20 * np.log10(bank @ spec / np.maximum(1e-9, bank.sum(1))[:, None] + 1e-6)
k = np.clip((db - db.max() + 72) / 72, 0, 1)
stops = np.array([[18, 12, 48], [74, 38, 128], [198, 60, 140], [255, 143, 90], [255, 246, 200]], float)
p = k * (len(stops) - 1)
i = np.minimum(p.astype(int), len(stops) - 2)
rgb = stops[i] + (stops[i + 1] - stops[i]) * (p - i)[..., None]
Image.fromarray(rgb[::-1].astype("uint8")).save(f"{work}/mel.png")

# ── 음표
NAME = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
say = lambda x: f"{NAME[round(x) % 12]}{4 + round(x) // 12}" + ("" if abs(x - round(x)) < 0.02 else f"{(x - round(x)) * 100:+.0f}c")
cuts = s["cuts"] + [[s["secs"], ""]]
notes = sorted(n for n in s["notes"] if 0 <= n[0] < s["secs"])
print("## 컷마다의 음표 (음표: 가장 높은 줄. 괄호는 앞 음과의 간격, 초)\n| 컷 | 음표 수 | 간격의 중앙값 | 빠르기(간격을 8분음표로) | 온음계 밖 | 윗줄 |\n| --- | --- | --- | --- | --- | --- |")
SCALE = {0, 2, 4, 5, 7, 9, 11}
total = Counter()
for (a, name), (b, _) in zip(cuts, cuts[1:]):
    g = [n for n in notes if a <= n[0] < b]
    if not g:
        print(f"| {name} | 0 | | | | (음악 없음) |")
        continue
    byt = defaultdict(list)
    for n in g:
        byt[round(n[0] / 0.03)].append(n)
    line = [max(v, key=lambda n: n[1]) for _, v in sorted(byt.items())]
    on = [n[0] for n in line]
    gap = np.diff(on)
    m = float(np.median(gap)) if len(gap) else 0
    for n in g:
        if abs(n[1] - round(n[1])) < 0.02:
            total[round(n[1]) % 12] += n[2] * n[3]
    out = sum(1 for n in g if abs(n[1] - round(n[1])) > 0.02 or round(n[1]) % 12 not in SCALE)
    text = " ".join(say(n[1]) + (f"({dt:.2f})" if dt is not None else "") for n, dt in zip(line[:26], [None, *gap])) + (" …" if len(line) > 26 else "")
    print(f"| {name} | {len(g)} | {m:.2f}초 | {f'♩={30/m:.0f}' if m > 0.08 else '(펼친 화음)'} | {out} | {text} |")

# ── 조성: 크럼핸슬 윤곽과 견줌
MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
h = np.array([total[q] for q in range(12)])
fit = sorted(((np.corrcoef(np.roll(pr, q), h)[0, 1], f"{NAME[q]} {t}") for q in range(12) for pr, t in ((MAJ, "장조"), (MIN, "단조"))), reverse=True)
print(f"\n조성: {fit[0][1]} (맞음 {fit[0][0]:.2f}), 다음 {fit[1][1]} ({fit[1][0]:.2f})")

# ── 부딪침: 높이가 분명한 효과음(미끄럼 6% 이내, 0.12초 이상)이 그때 울리는 음악과 반음(±0.35) 이나 어긋난 같은 음(30~70센트)인가
print("\n## 효과음과 선율")
semi = lambda fr: 12 * np.log2(fr / 261.63)
held, slid, clash = 0, 0, Counter()
where = defaultdict(list)
for t, f0, f1, dur, who in s["tones"]:
    if who == "음악" or f0 < 120 or f0 > 4300 or not 0 <= t < s["secs"]:
        continue
    if abs(np.log(f1 / f0)) > 0.06 or dur < 0.12:
        slid += 1
        continue
    held += 1
    x = semi(f0)
    for n in notes:
        # 음은 빠르게 잦아드니 앞의 절반만 들리는 것으로 친다
        over = min(t + dur * 0.5, n[0] + n[2] * 0.5) - max(t, n[0])
        if over < 0.06:
            continue
        gap = abs(x - n[1])
        r = min(gap % 12, 12 - gap % 12)
        if (0.3 < r < 1.35) and gap < 26:
            clash[who] += 1
            where[who].append((round(t, 2), say(x), say(n[1]), f"{r*100:.0f}센트"))
            break
print(f"높이가 분명한 효과음의 음 {held}개, 미끄러지거나 짧아 높이가 흐린 것 {slid}개. 부딪친 음 {sum(clash.values())}개")
for who, n in clash.most_common():
    print(f"- {who} {n}개: " + ", ".join(f"{a}초 {b}↔{c} ({e})" for a, b, c, e in where[who][:5]))
