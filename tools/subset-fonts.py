"""글꼴 내장: 게임에 실제로 나오는 글자만 남긴 Jua·고운돋움을 web/fonts.css에 넣는다 (오프라인 실행용).
  python3 tools/subset-fonts.py <BagelFatOne-Regular.ttf> <Jua-Regular.ttf>
원본은 google/fonts 저장소의 ofl/bagelfatone, ofl/jua (SIL OFL). pip install fonttools brotli 필요.
새 글자가 생기면 build:web이 알려 주니 다시 돌린다."""
import base64, glob, io, sys
from fontTools import subset
from fontTools.ttLib import TTFont

files = glob.glob("web/*.ts") + ["web/index.html"] + glob.glob("src/**/*.ts", recursive=True) + glob.glob("data/**/*.json", recursive=True)
chars = set(chr(c) for c in range(0x20, 0x7F))
for f in files:
    chars |= set(open(f, encoding="utf8").read())
chars = sorted(c for c in chars if c >= " " and not (0xD800 <= ord(c) <= 0xDFFF))
open("web/fonts.chars.txt", "w", encoding="utf8").write("".join(chars))
css = ["/* tools/subset-fonts.py가 만든 파일. 손으로 고치지 않는다. Bagel Fat One, Jua: SIL Open Font License 1.1 */"]
for name, path in (("Bagel Fat One", sys.argv[1]), ("Jua", sys.argv[2])):
    font = TTFont(path)
    have = set(font.getBestCmap())
    lack = [c for c in chars if "가" <= c <= "힣" and ord(c) not in have]
    if lack: print(name, "에 없는 한글:", "".join(lack))
    opt = subset.Options()
    opt.flavor = "woff2"
    opt.layout_features = ["*"]
    opt.hinting = False  # 화면용이라 힌팅을 빼 크기를 줄인다
    s = subset.Subsetter(opt)
    s.populate(text="".join(chars))
    s.subset(font)
    font.flavor = "woff2"
    buf = io.BytesIO()
    font.save(buf)
    b = buf.getvalue()
    print(name, len(b) // 1024, "KB", len(chars), "글자")
    # Bagel의 숫자는 두꺼워 5·6·8·9가 헷갈린다: 숫자는 Jua로 그리게 범위에서 뺀다
    rng = ' unicode-range: U+20-2F, U+3A-10FFFF;' if name == 'Bagel Fat One' else ''
    css.append(f'@font-face {{ font-family: "{name}"; font-style: normal; font-weight: 400; font-display: swap;{rng} src: url(data:font/woff2;base64,{base64.b64encode(b).decode()}) format("woff2"); }}')
open("web/fonts.css", "w", encoding="utf8").write("\n".join(css) + "\n")
