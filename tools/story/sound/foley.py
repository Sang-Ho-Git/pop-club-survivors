"""효과음: 짧은 녹음(Kenney, CC0)과 흙·물·바람 같은 잡음으로 만든 질감. '삑' 하는 맨 파형은 쓰지 않는다.
함수마다 (소리, 시작까지의 앞선 시간)이 아니라 그냥 1차원 배열을 돌려주고, 자리와 크기는 cue()가 정한다."""
import glob, os, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)
_c = {}


def rec(name, speed=1.0):
    """녹음 하나 (이름이 같은 여러 벌 가운데 돌아가며). speed로 높낮이를 바꾼다"""
    if name not in _c:
        out = []
        for f in sorted(glob.glob(f"{HERE}/foley/{name}*.mp3")):
            raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
            x = np.frombuffer(raw, "<f4").astype(float)
            out.append(x / (abs(x).max() + 1e-9))
        assert out, name
        _c[name] = [out, 0]
    lot = _c[name]
    x = lot[0][lot[1] % len(lot[0])]
    lot[1] += 1
    speed *= rng.uniform(0.95, 1.05)
    n = int(len(x) / speed)
    return np.interp(np.arange(n) * speed, np.arange(len(x)), x)


T = lambda d: np.arange(int(d * SR)) / SR
def band(x, lo=None, hi=None, order=2):
    if not lo and not hi:
        return x
    if lo and hi:
        s = butter(order, [lo, hi], "band", fs=SR, output="sos")
    elif lo:
        s = butter(order, lo, "high", fs=SR, output="sos")
    else:
        s = butter(order, hi, "low", fs=SR, output="sos")
    return sosfilt(s, x)
def noise(d, lo=None, hi=None, order=2):
    return band(rng.standard_normal(int(d * SR)), lo, hi, order)
def add(*parts):
    """[(늦춤 초, 소리, 크기)]를 겹친다"""
    n = max(int(d * SR) + len(x) for d, x, _ in parts)
    o = np.zeros(n)
    for d, x, g in parts:
        i = int(d * SR)
        o[i : i + len(x)] += x * g
    return o
def norm(x, p=1.0):
    return x * p / (abs(x).max() + 1e-9)
def sweep(f0, f1, d, tau):
    """미끄러지는 몸통 울림: 위상은 이어지고 배음이 조금 섞인다"""
    t = T(d)
    f = f1 + (f0 - f1) * np.exp(-t / tau)
    p = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(p) + 0.22 * np.sin(2 * p + 0.4) + 0.07 * np.sin(3 * p)
def drip(f, d=0.07, up=1.45):
    """물방울: 공기 방울이 닫히며 높이가 치솟는다 (진짜 물소리의 까닭)"""
    t = T(d)
    p = 2 * np.pi * np.cumsum(f * (1 + (up - 1) * (t / d) ** 1.8)) / SR
    return np.sin(p) * np.exp(-t / (d * 0.28)) * np.minimum(1, t / 0.0015)
def filtsweep(x, f0, f1, q=0.5, steps=48):
    """거르는 높이가 미끄러지는 잡음: 토막마다 거른 것을 겹쳐 잇는다"""
    n = len(x)
    out = np.zeros(n)
    w = n // steps + 1
    for k in range(steps + 1):
        f = f0 * (f1 / f0) ** (k / steps)
        a, b = max(0, (k - 1) * w), min(n, (k + 1) * w)
        if b - a < 64:
            continue
        a2 = max(0, a - 2000)
        y = band(x[a2:b], max(30, f * (1 - q / 2)), min(20000, f * (1 + q / 2)), 1)[a - a2 :]
        out[a:b] += y * np.interp(np.arange(a, b), [(k - 1) * w, k * w, (k + 1) * w], [0, 1, 0])
    return out
def bell(d, rise=0.5):
    """부풀었다 잦아드는 크기"""
    t = T(d) / d
    return np.where(t < rise, np.sin(t / rise * np.pi / 2), np.cos((t - rise) / (1 - rise) * np.pi / 2)) ** 1.5


# ── 재료
def soft(speed=1.0, heavy=False):
    """부드러운 툭"""
    x = rec("impactSoft_heavy" if heavy else "impactSoft_medium", speed)
    y = rec("footstep_carpet", speed * 0.9)
    return add((0, norm(band(x, None, 2600)), 1), (0.004, norm(band(y, 120, 4200)), 0.4))
def pop(size=1.0):
    """폭: 짧은 저음 주먹 + 막이 찢기는 밝은 잡음 + 튀는 물기"""
    t = T(0.16)
    body = sweep(330 / size ** 0.4, 92 / size ** 0.3, 0.16, 0.022) * np.exp(-t / 0.036) * np.minimum(1, t / 0.0012)
    skin = noise(0.012, 2200, 9000) * np.exp(-T(0.012) / 0.0035)
    wet = noise(0.2, 1300, 6500) * np.exp(-T(0.2) / 0.034) * np.minimum(1, T(0.2) / 0.004)
    parts = [(0, norm(body), 1), (0, norm(skin), 0.5), (0.004, norm(wet), 0.3), (0, norm(rec("footstep_carpet", 1.3)), 0.35)]
    for _ in range(rng.integers(4, 8)):
        parts.append((rng.uniform(0.018, 0.15), drip(rng.uniform(650, 2300), rng.uniform(0.03, 0.075)), rng.uniform(0.05, 0.17)))
    return norm(add(*parts))
def whoosh(d, f0, f1, q=0.9, rise=0.6):
    return norm(filtsweep(rng.standard_normal(int(d * SR)), f0, f1, q) * bell(d, rise))
def cloth(speed=1.0):
    return norm(band(rec("cloth", speed), 180, 7000))
def rumble(d, hi=170, rough=9):
    x = noise(d, 32, hi, 3)
    m = np.interp(T(d), np.linspace(0, d, int(d * rough) + 2), 0.55 + 0.45 * rng.random(int(d * rough) + 2))
    return norm(x * m)
def crackle(d, dens, lo=2600, hi=11000, curve=None):
    """타닥거림·반짝이: 아주 짧은 튐을 흩뿌린다"""
    o = np.zeros(int(d * SR) + 4000)
    for _ in range(int(d * dens)):
        u = rng.random() if curve is None else curve(rng.random())
        i = int(u * d * SR)
        n = rng.integers(60, 900)
        b = rng.standard_normal(n) * np.exp(-np.arange(n) / (n * 0.22))
        o[i : i + n] += b * rng.uniform(0.15, 1) ** 2
    return norm(band(o, lo, hi))


def flood(d):
    """떼: 멀리서 굴러오는 우르르 위로 말랑한 몸들이 부딪고 구른다"""
    D = d + 0.7
    env = lambda t: np.sin(min(1, max(0, t / D)) * np.pi) ** 0.7
    L = np.zeros(int((D + 0.6) * SR))
    R = L.copy()
    low = rumble(D, 150, 11) * bell(D, 0.42)
    air = noise(D, 250, 1500, 1) * bell(D, 0.45)
    for ch in (L, R):
        ch[: len(low)] += low * 1.0
        ch[: len(air)] += np.roll(norm(air), int(rng.integers(0, 900))) * 0.1
    for k in range(330):
        u = rng.random()
        a = env(u * D)
        x = soft(rng.uniform(0.75, 1.9), rng.random() < 0.25) if rng.random() < 0.72 else drip(rng.uniform(280, 900), rng.uniform(0.05, 0.1), 1.3)
        g = a * rng.uniform(0.05, 0.26)
        p = np.clip(-0.9 + 1.5 * u + rng.normal(0, 0.45), -1, 1)
        i = int(u * D * SR)
        x = x[: len(L) - i]
        L[i : i + len(x)] += x * g * np.sqrt((1 - p) / 2)
        R[i : i + len(x)] += x * g * np.sqrt((1 + p) / 2)
    m = max(abs(L).max(), abs(R).max())
    return np.stack([L, R]) / m
def bang():
    t = T(1.5)
    boom = sweep(150, 34, 1.5, 0.05) * np.exp(-t / 0.23)
    air = noise(1.5, 60, 900) * np.exp(-t / 0.2)
    crack = noise(0.09, 900, 9000) * np.exp(-T(0.09) / 0.014)
    return norm(add((0, norm(boom), 1), (0, norm(air), 0.75), (0, norm(crack), 0.6), (0, norm(rec("impactSoft_heavy", 0.6)), 0.6), (0.12, crackle(1.5, 130, 3000, 13000, lambda r: r ** 1.7), 0.2)))
def whistle(d, f0, f1):
    """쏘아 올린 폭죽의 휘파람: 숨 섞인 소리가 떨며 오른다"""
    t = T(d)
    f = f0 * (f1 / f0) ** ((t / d) ** 0.7) * (1 + 0.012 * np.sin(2 * np.pi * 7.5 * t))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR)
    breath = filtsweep(rng.standard_normal(len(t)), f0, f1, 0.16)
    return norm((s * 0.5 + norm(breath) * 0.8) * bell(d, 0.3))
def bird(kind):
    """새소리 비슷한 것: 짧게 미끄러지는 지저귐"""
    out = []
    at = 0
    for _ in range((3, 2, 5)[kind]):
        d = (0.075, 0.16, 0.05)[kind] * rng.uniform(0.85, 1.2)
        t = T(d)
        a, b = ((3300, 4300), (4100, 2900), (3800, 4700))[kind]
        f = a + (b - a) * (t / d) + 260 * np.sin(2 * np.pi * (34 if kind == 1 else 18) * t)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 1.3
        out.append((at, s, rng.uniform(0.6, 1)))
        at += d + (0.06, 0.1, 0.035)[kind] * rng.uniform(0.8, 1.4)
    return norm(add(*out))
def splosh(p):
    """젤리에 푹: 빨려드는 낮은 물컹 + 기포"""
    d = 0.5
    suck = filtsweep(rng.standard_normal(int(d * SR)), 520 * p, 170 * p, 0.7) * np.exp(-T(d) / 0.12)
    out = filtsweep(rng.standard_normal(int(0.3 * SR)), 200 * p, 760 * p, 0.5) * bell(0.3, 0.7)
    parts = [(0, norm(suck), 0.8), (0, norm(sweep(150 * p, 62 * p, 0.3, 0.05) * np.exp(-T(0.3) / 0.08)), 0.85), (0.24, norm(out), 0.3)]
    for _ in range(7):
        parts.append((rng.uniform(0.05, 0.5), drip(rng.uniform(260, 800) * p, rng.uniform(0.05, 0.11), 1.6), rng.uniform(0.07, 0.2)))
    return norm(add(*parts))
