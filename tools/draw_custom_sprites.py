"""Hand-drawn 16x16 sprites for Digimon with no sprite in the set.

Each Digimon is a 16x16 text grid (one letter per pixel, '.' = transparent) plus a palette.
Four frames go into a 32x32 sheet: idle, blink, attack, idle. A dark outline and edge
shading are added automatically. Sprites face left, like the rest of the set.

Drawn from the official artwork on Wikimon:
  Monmon = Koemon, Armormon = Assaultmon, Hookmon, Kyukimon, Cannondramon.

Usage: python tools/draw_custom_sprites.py assets
"""
import os, sys
from PIL import Image

OUTLINE = (20, 12, 16, 255)
NO_SHADE = set('kwryRy')  # eyes, highlights and accents keep their exact colour


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


SPRITES = {
    # Koemon: green monkey, palm-leaf hair, red face paint, leopard loincloth, wooden club
    'Monmon': {
        'pal': {'l': '#8ee060', 'g': '#4cae44', 'f': '#f2d2a2', 'k': '#101010', 'w': '#ffffff',
                'r': '#e03030', 'y': '#f8d038', 'o': '#a8703a', 'b': '#7a4a28'},
        'base': [
            "................",
            ".....l.l.l......",
            "....lllllll.....",
            "...llgllllgl....",
            "...gggggggg.....",
            "..gffffffgg..oo.",
            "..fwkffwkfg.oo..",
            "..frfffffrg.o...",
            "...ffkkfffgoo...",
            "...gggggggo.....",
            "..ggyyyyygog....",
            "..gyykyyyogg....",
            "...yyyyyky.g....",
            "...ggg..ggg.....",
            "..bbbb..bbbb....",
            "................"],
        'blink': {6: "..fkkffkkfg.oo.."},
        'attack': {5: "..gffffffgg.....", 6: "..fwkffwkfg.....", 7: "..frfffffrg.....",
                   8: "oo.ffkkfffg.....", 9: ".ooggggggg......", 10: "..ooyyyyyg.g....",
                   11: "..gyykyyyyg....."},
    },
    # Hookmon: pirate captain, skull tricorn, purple coat, gold hook, silver horn-cannon arm
    'Hookmon': {
        'pal': {'P': '#54429a', 'w': '#ffffff', 'k': '#101010', 's': '#f2dccc', 'y': '#f0c040',
                'R': '#d03030', 'g': '#d6dce8', 'G': '#8a92a4', 'b': '#34343e'},
        'base': [
            "................",
            "...P......P.....",
            "...PPPPPPPPP....",
            "..PPPPwwPPPPP...",
            "..yyyyyyyyyyy...",
            "....sksssks.....",
            "....sssssss.....",
            "...yPPPPPPPy....",
            "..PPPyPPPyPPP...",
            ".RPPPyPPPyPPPgg.",
            ".yRPPkyykPPPggg.",
            ".y.PPPPPPPPRgGG.",
            ".yy.wwwwwww.GG..",
            "....RRR.RRR.....",
            "...bbbb.bbbb....",
            "................"],
        'blink': {5: "....sGsssGs....."},
        'attack': {6: "....ssskkss.....", 8: ".yPPPyPPPyPPP...", 9: ".yRPPyPPPyPPPgg.",
                   10: "..RPPkyykPPPggg.", 11: "...PPPPPPPPRgGG.", 12: "....wwwwwww.GG.."},
    },
    # Kyukimon: pink weasel-dragon, spiky blue mane, blue spiral tail, scythe blades, gold nose ring
    'Kyukimon': {
        'pal': {'p': '#f4a4c4', 'P': '#cc6890', 'B': '#3a5aaa', 'g': '#e2e8f2', 'G': '#8a92a8',
                'y': '#f0c040', 'r': '#d83040', 'k': '#101010'},
        'base': [
            "............BB..",
            "...BB......B..B.",
            "..BBBB.....B.BB.",
            "..pBBBBB...BB...",
            ".ppkpBBBB...B...",
            ".yppppPBBB..B...",
            "..ppprpppBBBB...",
            "...pppprppppB...",
            "...ppppppprpp...",
            "..gpPp.pppPpgg..",
            ".gg.Pp..pPp.ggG.",
            "....pp..pp......",
            "....pp..pp......",
            "...PP..PP.......",
            "................",
            "................"],
        'blink': {4: ".ppPpBBBB...B..."},
        'attack': {5: ".ykpppPBBB..B...", 8: ".g.ppppppprpp...", 9: ".ggpPp.pppPp....",
                   10: "....Pp..pPp....."},
    },
    # Assaultmon (Armormon): grey mech suit, red helmet, gas mask, gatling arm, raptor legs
    'Armormon': {
        'pal': {'R': '#e04a6a', 'g': '#cdd1da', 'G': '#8a909c', 'd': '#50566a', 'm': '#2a2a30',
                'v': '#9aa040', 'w': '#ffffff', 'y': '#fff070'},
        'base': [
            "................",
            ".....RRR........",
            "....RRRRR.......",
            "....dmmmd.......",
            "....dmgmd.d.....",
            ".gggGdGGGdd.....",
            ".GGGGdgGvGGdG...",
            "..dd.dGGvvGGdGG.",
            "....dGGvvGGGdGG.",
            "....dGGd.dGGd...",
            "....dgd...dgd...",
            "...dGd...dGd....",
            "..dgd....dgd....",
            ".wdw....wdw.....",
            "................",
            "................"],
        'blink': {4: "....dmwmd.d....."},
        'attack': {4: "y...dmgmd.d.....", 5: "yggggGdGGGdd....", 6: "yGGGGdgGvGGdG..."},
    },
    # Cannondramon: orange armoured dinosaur, gold plates, grey back cannons, grey metal head
    'Cannondramon': {
        'pal': {'o': '#f08a30', 'O': '#b85a1a', 'y': '#f0c848', 'Y': '#b08a28', 'g': '#bcc4d0',
                'G': '#6a7284', 'b': '#3a6ad0', 'w': '#ffffff', 'r': '#e83030', 'k': '#101010'},
        'base': [
            "................",
            "..gggggg........",
            ".gGGGGGGgbb.....",
            "..gggggggGb.....",
            "..gg...bGGbb....",
            ".gGrg.yyyyyyo...",
            ".ggggoyYyyyyoo..",
            "..kkgooooooooog.",
            "...goyyooooooOg.",
            "...yYoOOoooOOg..",
            "...yYo..ooO.....",
            "...yy...yyY.....",
            "..w.w...w.w.....",
            "................",
            "................",
            "................"],
        'blink': {5: ".gGGg.yyyyyyo..."},
        'attack': {1: ".ygggggg........", 2: "ywGGGGGGgbb.....", 3: ".ygggggggGb.....",
                   7: "..rkgooooooooog."},
    },
}


def frame(spec, overrides):
    rows = list(spec['base'])
    for i, r in overrides.items():
        rows[i] = r
    bad = [(i, len(r)) for i, r in enumerate(rows) if len(r) != 16]
    assert len(rows) == 16 and not bad, bad
    pal = {k: hexc(v) for k, v in spec['pal'].items()}
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = im.load()
    filled = {(x, y): ch for y, row in enumerate(rows) for x, ch in enumerate(row) if ch != '.'}
    for (x, y), ch in filled.items():
        c = pal[ch]
        if ch not in NO_SHADE:
            if (x + 1, y) not in filled or (x, y + 1) not in filled:      # bottom/right edge: darker
                c = tuple(int(v * 0.72) for v in c[:3]) + (255,)
            elif (x - 1, y) not in filled or (x, y - 1) not in filled:    # top/left edge: lighter
                c = tuple(min(255, int(v + (255 - v) * 0.35)) for v in c[:3]) + (255,)
        px[x, y] = c
    for (x, y) in filled:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < 16 and 0 <= ny < 16 and (nx, ny) not in filled:
                px[nx, ny] = OUTLINE
    return im


def main(out):
    for name, spec in SPRITES.items():
        sheet = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        frames = [frame(spec, {}), frame(spec, spec['blink']), frame(spec, spec['attack']), frame(spec, {})]
        for i, f in enumerate(frames):
            sheet.paste(f, ((i % 2) * 16, (i // 2) * 16))
        sheet.save(os.path.join(out, f'{name}_custom.png'))
        print('wrote', name)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'assets')
