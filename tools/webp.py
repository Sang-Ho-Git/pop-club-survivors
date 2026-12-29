"""PNG(표준 입력)를 webp(표준 출력)로 꼼꼼히 압축한다. 같은 품질 값에서 브라우저가 굽는 것보다 작다.
  python3 tools/webp.py <품질 1~100> [투명도 품질 | avif]
avif면 색을 줄이지 않는(4:4:4) avif로 담는다: 작은 그림이 빽빽한 아이콘 시트는 webp보다 색 경계가 또렷하고 절반 크기다.
tools/webp.mjs가 부른다. pip install pillow 필요."""
import io, sys
from PIL import Image

im = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGBA")
# 비치는 곳이 없으면 투명도를 아예 뺀다
if im.getextrema()[3][0] == 255:
    im = im.convert("RGB")
    alpha = 100
else:
    # 테두리만 비치는 그림은 투명도를 거칠게 담아도 같아 보인다. 옅게 비치는 넓은 곳(그림자, 보름달의 무늬)이 있으면 곱게
    h = im.getchannel("A").histogram()
    alpha = 70 if sum(h[16:240]) > 0.06 * sum(h[16:]) else 20
out = io.BytesIO()
if sys.argv[2:] == ["avif"]:
    im.save(out, "AVIF", quality=int(sys.argv[1]), subsampling="4:4:4", speed=2)
else:
    im.save(out, "WEBP", quality=int(sys.argv[1]), alpha_quality=int(sys.argv[2]) if len(sys.argv) > 2 else alpha, method=6)
sys.stdout.buffer.write(out.getvalue())
