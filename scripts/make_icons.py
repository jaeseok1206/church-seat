"""앱 아이콘 생성 (Pillow 필요): 어두운 배경 + 주황색 좌석 격자, 가운데 한 칸은 선택(파랑).
사용법: python3 scripts/make_icons.py
"""
import pathlib
from PIL import Image, ImageDraw

root = pathlib.Path(__file__).resolve().parent.parent / 'icons'
root.mkdir(exist_ok=True)
BG, AMBER, WHITE, BLUE = (18, 20, 28, 255), (255, 181, 71, 255), (241, 242, 244, 255), (77, 163, 255, 255)

def icon(size, scale):
    S = size * 4
    im = Image.new('RGBA', (S, S), BG)
    d = ImageDraw.Draw(im)
    box = S * scale
    x0, y0 = (S - box) / 2, (S - box) / 2
    d.rounded_rectangle([x0, y0, x0 + box, y0 + box * 0.14], radius=box * 0.04, fill=WHITE)  # 무대
    n, gap = 4, box * 0.06
    cell = (box - gap * (n - 1)) / n
    for r in range(3):
        for c in range(n):
            x = x0 + c * (cell + gap)
            y = y0 + box * 0.26 + r * (cell * 0.78 + gap)
            color = BLUE if (r, c) == (1, 1) else AMBER if (r + c) % 3 else WHITE
            d.rounded_rectangle([x, y, x + cell, y + cell * 0.78], radius=cell * 0.18, fill=color)
    return im.resize((size, size), Image.LANCZOS)

for size in (192, 512):
    icon(size, 0.68).save(root / f'icon-{size}.png')
icon(512, 0.52).save(root / 'icon-maskable-512.png')
icon(180, 0.68).save(root / 'apple-touch-icon.png')
print('done')
