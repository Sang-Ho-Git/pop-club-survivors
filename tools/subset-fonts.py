"""글꼴 내장: 게임 화면에 실제로 나오는 글자만 남긴 Bagel Fat One·Jua를 web/fonts.css에 넣는다 (오프라인 실행용).
  npm run build:web && python3 tools/subset-fonts.py && npm run build:web
글자는 빌드한 파일(dist)에서 모은다: 주석에만 있는 글자는 들어가지 않는다 (전에는 소스 파일째 모아 셋 중 하나가 안 쓰는 글자였다).
원본은 tools/fonts/*.woff2 (자주 쓰는 한글 2,350자. google/fonts의 ofl/bagelfatone·ofl/jua, SIL OFL 1.1).
pip install fonttools brotli 필요. 새 글자가 생기면 build:web이 알려 주니 다시 돌린다."""
import base64, io, os, re
from fontTools import subset
from fontTools.ttLib import TTFont

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
page = re.sub(r"data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+", "", open("dist/pop-club-survivors.html", encoding="utf8").read())
chars = set(chr(c) for c in range(0x20, 0x7F)) | set(page)
chars = sorted(c for c in chars if c >= " " and not (0xD800 <= ord(c) <= 0xDFFF))
open("web/fonts.chars.txt", "w", encoding="utf8").write("".join(chars))
css = ["/* tools/subset-fonts.py가 만든 파일. 손으로 고치지 않는다. Bagel Fat One, Jua: SIL Open Font License 1.1 */"]
for name in ("Bagel Fat One", "Jua"):
    font = TTFont(f"tools/fonts/{name.replace(' ', '')}.woff2")
    have = set(font.getBestCmap())
    lack = [c for c in chars if "가" <= c <= "힣" and ord(c) not in have]
    if lack: print(name, "에 없는 한글 (다른 말로 바꾸는 것이 좋다):", "".join(lack))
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
    # Bagel은 18px 아래에서 뭉개진다 (5·6·8·9): 작은 글자는 화면 쪽(--display-sm)에서 Jua로 그린다
    css.append(f'@font-face {{ font-family: "{name}"; font-style: normal; font-weight: 400; font-display: swap; src: url(data:font/woff2;base64,{base64.b64encode(b).decode()}) format("woff2"); }}')
open("web/fonts.css", "w", encoding="utf8").write("\n".join(css) + "\n")
