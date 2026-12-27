#!/usr/bin/env python3
"""Rebuild the brush fonts after adding Chinese characters to src/lib/scroll/words.ts.

- scroll-brush.woff2 has the Chinese: only the characters in words.ts, 50 KB instead of 14 MB.
- scroll-letters.woff2 has the English, with five letters replaced that were hard to read.

1. Download these open fonts:
   Bakudai-Regular.ttf       https://github.com/max32002/bakudaifont
   the Kouzan brush font     https://opentype.jp/freemouhitufont.htm (Bakudai is made from it)
   LiuJianMaoCao-Regular.ttf https://fonts.google.com/specimen/Liu+Jian+Mao+Cao
2. python3 -m pip install fonttools brotli
3. npm run font:brush -- Bakudai-Regular.ttf Kouzan.ttf LiuJianMaoCao-Regular.ttf

Bakudai's licence asks that changed versions carry another name, so these are called Scroll Brush and
Scroll Letters. The licences are in static/scroll/font.
"""

import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static/scroll/font"
LICENCE = "SIL Open Font License, Version 1.1. http://scripts.sil.org/OFL"
LETTERS = [*range(0x20, 0x7F), *range(0xA0, 0x250), *range(0x2010, 0x2027), 0x20AC, 0x2212]


def cut(font, characters, features=()):
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = list(features)
    options.notdef_outline = True
    options.hinting = False
    options.drop_tables += ["FFTM"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=characters)
    subsetter.subset(font)


def save(font, name):
    names = {1: name, 2: "Regular", 3: f"{name} subset", 4: name, 6: name.replace(" ", ""), 13: LICENCE}
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID]
    font.flavor = "woff2"
    font.save(OUT / f"{name.lower().replace(' ', '-')}.woff2")


def draw(font, character, transform):
    pen = TTGlyphPen(None)
    font.getGlyphSet()[font.getBestCmap()[ord(character)]].draw(TransformPen(pen, transform))
    glyph = pen.glyph()
    glyph.recalcBounds(font["glyf"])
    return glyph


def put(font, character, glyph, advance=None):
    name = font.getBestCmap()[ord(character)]
    glyph.recalcBounds(font["glyf"])
    font["glyf"][name] = glyph
    font["hmtx"][name] = (advance or font["hmtx"][name][0], glyph.xMin)


def lay_brackets(font):
    """Where the words run down, brackets lie on their side. The font has only the upright ones."""
    size, top = font["head"].unitsPerEm, font["hhea"].ascent
    known = font.getBestCmap()
    rules = []
    for character in "（）《》「」":
        if ord(character) not in known:
            continue
        name = known[ord(character)]
        lying = f"{name}.vert"
        glyph = draw(font, character, (0, -1, 1, 0, size - top, top))
        font["glyf"][lying] = glyph
        font["hmtx"][lying] = (size, glyph.xMin)
        font["vmtx"][lying] = (size, top - glyph.yMax)
        rules.append(f"sub {name} by {lying};")
    if rules:
        addOpenTypeFeaturesFromString(font, f"feature vert {{ {' '.join(rules)} }} vert;")


def chinese(path, original_path):
    words = (ROOT / "src/lib/scroll/words.ts").read_text(encoding="utf8")
    lines = re.findall(r"\b(?:text|by): '([^']+)'", words)
    characters = sorted({c for line in lines for c in line.replace("\\n", "")})
    font = TTFont(path)
    known = font.getBestCmap()
    missing = [c for c in characters if ord(c) not in known]
    if missing:
        sys.exit(f"The font has no {' '.join(missing)}; choose another line.")

    # Bakudai draws 厢 in the place of 相. The font it was made from has the right one.
    original = TTFont(original_path)
    scale = font["head"].unitsPerEm / original["head"].unitsPerEm
    put(font, "相", draw(original, "相", (scale, 0, 0, scale, 0, 0)))
    cut(font, [ord(c) for c in characters])
    lay_brackets(font)
    save(font, "Scroll Brush")
    (OUT / "characters.txt").write_text("".join(characters) + "\n", encoding="utf8")
    return len(characters)


def english(path):
    font = TTFont(path)
    cut(font, LETTERS, ["kern", "liga", "mark"])
    # Some of its letters are hard to tell: x looks like p, y like z, F like 7. The same hand has plainer ones.
    # The sign for “times” does for x, a small Y for y, a large z for Z.
    for given, taken, scale, x, y, advance in [
        ("x", "×", 1.12, -34, -48, 420),
        ("X", "×", 1.55, -54, -44, 580),
        ("y", "Y", 0.87, 0, -59, 440),
        ("Z", "z", 1.3, -10, 21, 650),
    ]:
        put(font, given, draw(font, taken, (scale, 0, 0, scale, x, y)), advance)
    # And F is E without its lowest stroke
    e = font["glyf"][font.getBestCmap()[ord("E")]]
    points = [(*point, flag & 1) for point, flag in zip(e.coordinates, e.flags)]
    stem = points[3 : points.index((70, 32, 1)) + 1]
    outline = [(30, -60, 1), (20, 0, 0), *stem, (69, -20, 0), (61, -66, 1), (44, -86, 0)]
    f = TTGlyphPen(None).glyph()
    f.numberOfContours = 1
    f.coordinates = GlyphCoordinates([(x, y) for x, y, _ in outline])
    f.flags = bytearray(on for _, _, on in outline)
    f.endPtsOfContours = [len(outline) - 1]
    f.program = e.program
    put(font, "F", f, font["hmtx"][font.getBestCmap()[ord("E")]][0])
    save(font, "Scroll Letters")
    return len(font.getBestCmap())


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    print(f"{chinese(*sys.argv[1:3])} Chinese characters, {english(sys.argv[3])} letters and signs")


if __name__ == "__main__":
    main()
