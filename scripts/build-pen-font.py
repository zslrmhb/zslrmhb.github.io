#!/usr/bin/env python3
"""Rebuild the pen fonts, after adding Chinese characters to src/lib/scroll/words.ts.

One pen writes both languages. The site ships only what it uses of the font, 74 KB instead of 9 MB:

- scroll-pen.woff2 has the Chinese characters in words.ts;
- scroll-hand.woff2 has the letters, enlarged so that a size means the same as in other fonts.

1. Download the Chenyuluoyan TTF: https://github.com/Chenyu-otf/chenyuluoyan_thin/releases
2. python3 -m pip install fonttools brotli
3. npm run font:pen -- path/to/ChenYuluoyan-Thin.ttf

Its licence (static/scroll/font/OFL-chenyuluoyan.txt) asks that changed versions carry another name, so these are
called Scroll Pen and Scroll Hand.
"""

import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static/scroll/font"
LICENCE = "SIL Open Font License, Version 1.1. http://scripts.sil.org/OFL"
LETTERS = [*range(0x20, 0x7F), *range(0xA0, 0x250), *range(0x2010, 0x2027), 0x20AC, 0x2190, 0x2192]
ENLARGE = 1.36


def cut(source, characters, features):
    font = TTFont(source)
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = features
    options.notdef_outline = True
    # The font's own hinting is broken: a browser that runs it draws none of the characters
    options.hinting = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=characters)
    subsetter.subset(font)
    return font


def save(font, name):
    names = {1: name, 2: "Regular", 3: f"{name} subset", 4: name, 6: name.replace(" ", ""), 13: LICENCE}
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID]
    font.flavor = "woff2"
    font.save(OUT / f"{name.lower().replace(' ', '-')}.woff2")


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    source = sys.argv[1]
    words = (ROOT / "src/lib/scroll/words.ts").read_text(encoding="utf8")
    lines = re.findall(r"\b(?:text|by): '([^']+)'", words)
    characters = sorted({c for line in lines for c in line.replace("\\n", "")})
    known = TTFont(source).getBestCmap()
    missing = [c for c in characters if ord(c) not in known]
    if missing:
        sys.exit(f"The font has no {' '.join(missing)}; choose another line.")

    save(cut(source, [ord(c) for c in characters], ["vert"]), "Scroll Pen")
    (OUT / "characters.txt").write_text("".join(characters) + "\n", encoding="utf8")

    letters = cut(source, LETTERS, ["ccmp", "kern", "liga", "mark"])
    size = letters["head"].unitsPerEm = round(letters["head"].unitsPerEm / ENLARGE)
    # Capitals stand in the middle of their line
    capital = letters["glyf"][letters.getBestCmap()[ord("H")]].yMax
    ascent, descent = round(size * 0.6 + capital / 2), round(size * 0.6 - capital / 2)
    header, metrics = letters["hhea"], letters["OS/2"]
    header.ascent, header.descent, header.lineGap = ascent, -descent, 0
    metrics.sTypoAscender, metrics.sTypoDescender, metrics.sTypoLineGap = ascent, -descent, 0
    metrics.usWinAscent, metrics.usWinDescent = ascent, descent
    save(letters, "Scroll Hand")
    print(f"{len(characters)} Chinese characters, {len(letters.getBestCmap())} letters and signs")


if __name__ == "__main__":
    main()
