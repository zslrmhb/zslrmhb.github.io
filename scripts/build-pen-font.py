#!/usr/bin/env python3
"""Rebuild the pen font after adding Chinese characters to src/lib/scroll/words.ts.

The site ships only the characters it uses, which keeps the font near 50 KB instead of 9 MB.

1. Download the Chenyuluoyan TTF: https://github.com/Chenyu-otf/chenyuluoyan_thin/releases
2. python3 -m pip install fonttools brotli
3. npm run font:pen -- path/to/ChenYuluoyan-Thin.ttf

Its licence (static/scroll/font/OFL-chenyuluoyan.txt) asks that changed versions carry another name, so the
subset is called Scroll Pen.
"""

import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static/scroll/font"
NAMES = {
    1: "Scroll Pen",
    2: "Regular",
    3: "Scroll Pen subset",
    4: "Scroll Pen",
    6: "ScrollPen",
    13: "SIL Open Font License, Version 1.1. http://scripts.sil.org/OFL",
}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    words = (ROOT / "src/lib/scroll/words.ts").read_text(encoding="utf8")
    lines = re.findall(r"\b(?:text|by): '([^']+)'", words)
    characters = sorted({c for line in lines for c in line.replace("\\n", "")})

    font = TTFont(sys.argv[1])
    known = font.getBestCmap()
    missing = [c for c in characters if ord(c) not in known]
    if missing:
        sys.exit(f"The font has no {' '.join(missing)}; choose another line.")

    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = ["vert"]
    options.notdef_outline = True
    # The font's own hinting is broken: a browser that runs it draws none of the characters
    options.hinting = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(text="".join(characters))
    subsetter.subset(font)
    for name in font["name"].names:
        if name.nameID in NAMES:
            name.string = NAMES[name.nameID]
    font.flavor = "woff2"
    font.save(OUT / "scroll-pen.woff2")
    (OUT / "characters.txt").write_text("".join(characters) + "\n", encoding="utf8")
    print(f"{len(characters)} characters")


if __name__ == "__main__":
    main()
