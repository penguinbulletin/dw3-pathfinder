"""Builds og-image.png: the 1200x630 picture shown when the site's link is shared.

Shows the title, the 8 starter sprites (same order as the credits page) and the site address.
Uses the first animation frame of each sprite in assets/.

Usage (from the project folder): python tools/make_og_image.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
SITE = 'dw3-pathfinder.penguinbulletin.com'
STARTERS = ['Monmon_custom.png', 'Kotemon_219.png', 'Kumamon_234.png', 'Agumon_050.png',
            'Veemon_114.png', 'Guilmon_090.png', 'Renamon_391.png', 'Patamon_096.png']

W, H = 1200, 630


def first_frame(name, size):
    im = Image.open(os.path.join(ASSETS, name)).convert('RGBA').crop((0, 0, 16, 16))
    return im.resize((size, size), Image.NEAREST)


def font(name, size):
    try:
        return ImageFont.truetype(name, size)
    except OSError:
        return ImageFont.load_default()


def main():
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):  # navy gradient
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(11 - 6 * t), int(24 - 13 * t), int(71 - 40 * t)))
    for x in range(0, W, 30):  # digital grid
        d.line([(x, 0), (x, H)], fill=(20, 52, 100))
    for y in range(0, H, 30):
        d.line([(0, y), (W, y)], fill=(20, 52, 100))
    d.rounded_rectangle([40, 40, W - 40, H - 40], radius=18, outline=(201, 220, 255), width=6)

    d.text((W // 2, 135), 'DIGIMON WORLD 3', font=font('arialbd.ttf', 44), fill=(56, 232, 255), anchor='mm')
    title = font('arialbd.ttf', 104)
    d.text((W // 2 + 5, 240 + 5), 'PATHFINDER', font=title, fill=(122, 29, 0), anchor='mm')  # drop shadow
    d.text((W // 2, 240), 'PATHFINDER', font=title, fill=(255, 204, 26), anchor='mm')

    size, gap = 112, 20
    x0 = (W - (len(STARTERS) * size + (len(STARTERS) - 1) * gap)) // 2
    for i, name in enumerate(STARTERS):
        sprite = first_frame(name, size)
        img.paste(sprite, (x0 + i * (size + gap), 340), sprite)

    d.text((W // 2, 535), SITE, font=font('arial.ttf', 30), fill=(159, 179, 230), anchor='mm')
    out = os.path.join(ROOT, 'og-image.png')
    img.save(out, optimize=True)
    print('wrote', out)


if __name__ == '__main__':
    main()
