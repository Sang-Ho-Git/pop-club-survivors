"""이야기 영상의 움직임을 수치로: node tools/story/make.mjs --motion m.json 다음에 python3 tools/story/motion.py m.json
한 프레임에 화면 폭의 8%를 넘게 옮기는 곳, 3프레임 안에 끝나는 뛰기, 0.5초 넘게 멈춘 구간을 찾고, 뛰기마다 예비 동작·떠 있음·착지를 표로 낸다."""
import json, re, signal, sys
from collections import defaultdict

signal.signal(signal.SIGPIPE, signal.SIG_DFL)
FPS = 60
rows = json.load(open(sys.argv[1]))
frames = [(i, s, {r[0]: r[1:] for r in log}) for i, s, log in rows]
seen = lambda p: -100 < p[0] < 2020 and -100 < p[1] < 1300

print("## 한 프레임에 화면 폭의 8%(154px) 넘게 옮긴 곳 (카메라 컷 제외)")
cuts, jumps = [], defaultdict(list)
still, stills = 0, []
for (i0, s0, a), (i, s, b) in zip(frames, frames[1:]):
    if s != s0:
        still = 0
        continue
    both = [k for k in a if k in b and seen(a[k]) and seen(b[k])]
    d = {k: ((b[k][0] - a[k][0]) ** 2 + (b[k][1] - a[k][1]) ** 2) ** 0.5 for k in both}
    w = {k: ((b[k][3] - a[k][3]) ** 2 + (b[k][4] - a[k][4]) ** 2) ** 0.5 for k in both}
    far = [k for k in both if d[k] > 154]
    # 무대에서는 그대로인데 화면에서만 뛰면 카메라 컷이다
    if far and all(w[k] < 60 for k in far):
        cuts.append((i / FPS, s))
    elif far:
        for k in far:
            jumps[s].append((round(i / FPS, 2), k, round(d[k]), round(w[k])))
    moving = max([*d.values(), *(abs(b[k][2] - a[k][2]) * 200 for k in both)], default=99)
    if moving < 0.6:
        still += 1
    else:
        if still >= FPS / 2:
            stills.append((round((i - still) / FPS, 2), round(still / FPS, 2), s))
        still = 0
for s, l in jumps.items():
    print(f"- {s}: {l}")
print("없음" if not jumps else "")
print("컷 안의 카메라 컷:", ", ".join(f"{t:.2f}" for t, _ in cuts) or "없음")
print("\n## 0.5초 넘게 아무도 움직이지 않은 구간\n" + ("\n".join(f"- {t}초부터 {n}초 ({s})" for t, n, s in stills) or "없음"))

group = lambda k: re.sub(r"\d+$", "", k)
top = defaultdict(lambda: (0, 0))
for (i0, s0, a), (i, s, b) in zip(frames, frames[1:]):
    if s != s0:
        continue
    for k in b:
        if k in a and re.search("[가-힣]", k) and seen(a[k]) and seen(b[k]):
            w = ((b[k][3] - a[k][3]) ** 2 + (b[k][4] - a[k][4]) ** 2) ** 0.5
            top[s, group(k)] = max(top[s, group(k)], (round(w), round(i / FPS, 2)))
print("\n## 색 방울과 대왕: 무대에서 가장 빠른 한 프레임\n| 컷 | 무엇 | px/프레임 | 때(초) |\n| --- | --- | --- | --- |")
for (s, k), (w, t) in top.items():
    print(f"| {s} | {k} | {w} | {t} |")
print("\n## 뛰기와 착지 (떠오름 12px 이상)\n| 컷 | 누구 | 때(초) | 움츠림(프레임, 최대) | 떠 있음(프레임) | 높이(px) | 늘어남 | 착지 눌림 | 되튐(프레임) |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |")
short, all_hops = [], 0
for who in ["pal", "olly", "fizzy", "cue", "boomer", "sand"]:
    tr = [(i, s, f.get(who)) for i, s, f in frames]
    k = 1
    while k < len(tr) - 2:
        i, s, p = tr[k]
        q = tr[k - 1][2]
        if not p or not q or tr[k - 1][1] != s or q[4] - p[4] < 2.2:
            k += 1
            continue
        # 뜨기 시작: 무대의 y가 줄어드는 동안 위로, 다시 그 자리로 올 때까지
        a = k
        base = q[4]
        e = k
        top = p[4]
        while e < len(tr) - 1 and tr[e][2] and tr[e][1] == s:
            y = tr[e][2][4]
            top = min(top, y)
            nxt = tr[e + 1][2]
            if e > a + 1 and (not nxt or nxt[4] - y < 0.8) and y > top + 3:
                break
            e += 1
        if base - top >= 12:
            all_hops += 1
            pre = [tr[j][2][2] for j in range(max(0, a - 16), a) if tr[j][2] and tr[j][1] == s]
            n = 0
            for v in reversed(pre):
                if v > 0.03:
                    n += 1
                else:
                    break
            airf = e - a + 1
            stretch = min([tr[j][2][2] for j in range(a, e) if tr[j][2]], default=0)
            post = [tr[j][2][2] for j in range(e, min(len(tr), e + 40)) if tr[j][2] and tr[j][1] == s]
            land = max(post[:6], default=0)
            back = next((j for j, v in enumerate(post) if j > 2 and all(abs(x) < 0.03 for x in post[j : j + 6])), len(post))
            if airf <= 3:
                short.append((round(i / FPS, 2), who, airf))
            print(f"| {s} | {who} | {i/FPS:.2f} | {n}, {max(pre[-n:], default=0) if n else 0:.2f} | {airf} | {base-top:.0f} | {-stretch:.2f} | {land:.2f} | {back} |")
        k = e + 1
print(f"\n뛰기 {all_hops}번. 3프레임 안에 끝나는 것: {short or '없음'}")
