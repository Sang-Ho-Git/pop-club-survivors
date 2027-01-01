"""옛 소리와 새 소리를 수로 견준다: python3 compare.py 옛.wav 새.wav"""
import sys, wave
import numpy as np
from scipy.signal import find_peaks

def load(f):
    w = wave.open(f); r = w.getframerate()
    return np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2).T / 32768, r
rows = {}
for f in sys.argv[1:3]:
    x, r = load(f)
    m = x.mean(0)
    N, H = 8192, 2048
    win = np.hanning(N)
    fr = np.fft.rfftfreq(N, 1 / r)
    S = np.stack([np.abs(np.fft.rfft(m[i : i + N] * win)) for i in range(0, len(m) - N, H)])
    e = (S ** 2).sum(1)
    on = e > np.percentile(e, 35)
    P = S[on] ** 2
    cen = np.median((P * fr).sum(1) / P.sum(1))
    peaks = []
    for s in S[on]:
        d = 20 * np.log10(s / s.max() + 1e-9)
        k, _ = find_peaks(d, height=-50, prominence=9, distance=3)
        peaks.append(len(k[fr[k] < 12000]))
    tot = P.sum()
    band = lambda a, b: 10 * np.log10(P[:, (fr >= a) & (fr < b)].sum() / tot)
    # 잦아드는 시간: 크게 울린 뒤 -20dB까지 걸린 시간의 중앙값을 60dB로 늘려 잡는다
    h = int(0.01 * r)
    env = 10 * np.log10(np.convolve(m ** 2, np.ones(h) / h, "same")[::h] + 1e-10)
    rt = []
    top, _ = find_peaks(env, height=np.percentile(env, 80), prominence=12, distance=12)
    for k in top:
        seg = env[k : k + 200]
        a, b = np.argmax(seg < env[k] - 5), np.argmax(seg < env[k] - 20)
        if b > a > 0:
            rt.append((b - a) * 0.01 * 4)
    side = (x[0] - x[1]) / 2
    flat = np.median(np.exp(np.log(P + 1e-12).mean(1)) / P.mean(1))
    rows[f] = [f"{cen:.0f}Hz", f"{np.median(peaks):.0f}개", f"{np.median(rt):.2f}초", f"{20*np.log10(np.sqrt((side**2).mean())/np.sqrt((m**2).mean())):.1f}dB", f"{band(20,200):.1f}dB", f"{band(200,3000):.1f}dB", f"{band(3000,5000):.1f}dB", f"{band(5000,20000):.1f}dB"]
print("| 무엇 | 옛 소리 | 새 소리 |\n| --- | --- | --- |")
for n, a, b in zip(["밝기 (스펙트럼 중심, 중앙값)", "한순간에 울리는 배음·음 (봉우리 수, 중앙값)", "잦아드는 시간 (RT60 어림)", "좌우 폭 (옆/가운데)", "200Hz 아래", "200~3000Hz", "3~5kHz (날카로움)", "5kHz 위 (공기감)"], *rows.values()):
    print(f"| {n} | {a} | {b} |")
