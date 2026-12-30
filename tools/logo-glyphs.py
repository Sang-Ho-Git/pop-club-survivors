"""로고 글자 윤곽선 뽑기: web/fonts.css에 든 Bagel Fat One(SIL OFL 1.1)에서 팡·클·럽과 영어 글자를 꺼내 tools/logo-glyphs.mjs로 쓴다.
  python3 tools/logo-glyphs.py      (게임 제목의 글꼴을 바꾼 뒤에)
한글은 글자 가운데가 (0, 0)이고 높이 160. 영어는 대문자 높이 160, 가로 가운데가 0이고 세로 0은 대문자의 한가운데다."""
import base64, io, json, re
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

css = open("web/fonts.css", encoding="utf8").read()
font = TTFont(io.BytesIO(base64.b64decode(re.search(r'"Bagel Fat One".*?base64,([^)]+)\)', css).group(1))))
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()


def box(ch):
    pen = BoundsPen(glyphs)
    glyphs[cmap[ord(ch)]].draw(pen)
    return pen.bounds


def path(ch, k, cx, cy):
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    glyphs[cmap[ord(ch)]].draw(TransformPen(pen, (k, 0, 0, -k, -cx * k, cy * k)))
    return pen.getCommands()


hangul = {}
for name, ch in (("pang", "팡"), ("keul", "클"), ("reop", "럽")):
    x0, y0, x1, y1 = box(ch)
    hangul[name] = path(ch, 160 / (y1 - y0), (x0 + x1) / 2, (y0 + y1) / 2)
_, c0, _, c1 = box("P")
k = 160 / (c1 - c0)
latin = {}
for ch in sorted(set("PopClubSurvivors")):
    x0, _, x1, _ = box(ch)
    latin[ch] = {"d": path(ch, k, (x0 + x1) / 2, (c0 + c1) / 2), "w": round((x1 - x0) * k, 1)}
with open("tools/logo-glyphs.mjs", "w", encoding="utf8") as f:
    f.write("// tools/logo-glyphs.py가 만든 파일 (Bagel Fat One, SIL OFL 1.1)\n")
    f.write(f"export const HANGUL = {json.dumps(hangul)};\nexport const LATIN = {json.dumps(latin)};\n")
