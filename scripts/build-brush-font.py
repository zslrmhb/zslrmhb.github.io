#!/usr/bin/env python3
"""Rebuild the brush fonts after adding Chinese characters to src/lib/scroll/words.ts.

Both are cut from Bakudai, so the Chinese and the English are written with the same brush.

- scroll-brush.woff2 has the Chinese: only the characters in words.ts, 50 KB instead of 14 MB.
- scroll-letters.woff2 has the English: the upright letters of the same font. There each one fills a
  cell of the same width; here it gets the room it needs.

1. Download these open fonts:
   Bakudai               https://github.com/max32002/bakudaifont (ExtraLight, Light, Regular, Medium)
   the Kouzan brush font https://opentype.jp/freemouhitufont.htm (Bakudai is made from it)
2. python3 -m pip install fonttools brotli
3. npm run font:brush -- folder-with-Bakudai Kouzan.ttf

Bakudai's licence asks that changed versions carry another name, so these are called Scroll Brush and
Scroll Letters. The licence is in static/scroll/font.
"""

import re
import sys
import unicodedata
from pathlib import Path

from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.basePen import BasePen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static/scroll/font"
LICENCE = "SIL Open Font License, Version 1.1. http://scripts.sil.org/OFL"

SMALL = "abcdefghijklmnopqrstuvwxyz"
CAPITALS = SMALL.upper()
FIGURES = "0123456789"
OTHERS = "ßæœøÆŒØ!\"#$%&'()*+,-./:;<=>?@[\\]_{|}·×÷°…‘’“”–—−€"
# Some letters were pressed harder than others. Taking these from a lighter or a heavier weight makes a
# word look written in one go. The rest are Regular.
WEIGHTS = {"ExtraLight": "qCHOPZ!:;", "Light": "biBEIL.,-–—−+", "Medium": "mrtwyzMTUWX0467?/()"}
# The letters are tall and narrow to fill their cells. These make them a little wider and lower.
WIDTH, HEIGHT = 1.12, 0.93
# Signs that stand differently in English: taken from, times as wide, times as high, moved up (in ems).
# The font's own dashes are ruled lines, so all of them are made from the brushed hyphen.
SIGNS = {
    ",": (",", 1.15, 1.45, -0.085),
    ":": (":", 1, 1, -0.13),
    ";": (";", 1, 1, -0.09),
    "…": ("…", 1, 1, -0.335),
    "·": ("·", 0.72, 0.72, 0.085),
    "×": ("×", 0.72, 0.72, 0.07),
    "-": ("-", 0.7, 1, -0.09),
    "−": ("-", 1, 1, -0.04),
    "–": ("-", 1.15, 1, -0.04),
    "—": ("-", 2.1, 1, -0.07),
    "´": ("´", 0.6, 1, 0),
    "ˆ": ("ˆ", 0.6, 1, 0),
    "ˇ": ("ˆ", 0.6, -1, 0),
    "˜": ("˜", 0.65, 1, 0),
    "¨": ("¨", 0.6, 1, 0),
}
# Which of his marks stands for which accent in Unicode
ACCENTS = {"\u0300": "`", "\u0301": "´", "\u0302": "ˆ", "\u0303": "˜"}
ACCENTS |= {"\u0308": "¨", "\u030a": "°", "\u030c": "ˇ", "\u0327": "¸"}


def cut(font, characters):
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = []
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


class Edges(BasePen):
    """How far a glyph reaches left and right, in slices of a fiftieth of an em"""

    def __init__(self, em):
        super().__init__(None)
        self.slice, self.left, self.right = em / 50, {}, {}

    def _moveTo(self, _):
        pass

    def _lineTo(self, end):
        self.mark(self._getCurrentPoint(), end)

    def _curveToOne(self, a, b, end):
        start = self._getCurrentPoint()
        middle = tuple((p + 3 * q + 3 * r + s) / 8 for p, q, r, s in zip(start, a, b, end))
        self.mark(start, middle)
        self.mark(middle, end)

    def mark(self, start, end):
        steps = int(abs(end[1] - start[1]) / self.slice * 2) + 1
        for i in range(steps + 1):
            x, y = (p + (q - p) * i / steps for p, q in zip(start, end))
            at = round(y / self.slice)
            self.left[at] = min(self.left.get(at, x), x)
            self.right[at] = max(self.right.get(at, x), x)


def average(numbers):
    numbers = list(numbers)
    return sum(numbers) / len(numbers)


def set_letters(font):
    """Give every letter its own width, then move pairs such as To and AV closer together."""
    em, known = font["head"].unitsPerEm, font.getBestCmap()
    glyphs = {chr(code): font["glyf"][name] for code, name in known.items() if code not in (0x20, 0xA0)}
    letters = SMALL + CAPITALS + FIGURES
    edges = {}

    def body(*characters):
        """The slices that all these letters fill, from the line up. Those without a tall stem stop low."""
        return range(1, 21 if set(characters) & set("acegmnopqrsuvwxyz") else 32)

    for character, glyph in glyphs.items():
        base = unicodedata.normalize("NFD", character)[0]
        edge = Edges(em)
        glyph.draw(edge, font["glyf"])
        left = right = (0.08 if character in "–—−" else 0.05) * em
        if base in letters:
            # White inside a letter's outline, as beside r or L, counts as room; past a point it does not
            deep = 0.13 * em
            inside = [min(deep, edge.left.get(at, 9 * em) - glyph.xMin) for at in body(base)]
            left = max(0.07 * em - average(inside), 0.012 * em)
            inside = [min(deep, glyph.xMax - edge.right.get(at, -9 * em)) for at in body(base)]
            right = max(0.07 * em - average(inside), 0.012 * em)
        move, width = round(left - glyph.xMin), round(left + glyph.xMax - glyph.xMin + right)
        glyph.coordinates.translate((move, 0))
        put(font, character, glyph, width)
        before = {at: width - x - move for at, x in edge.right.items()}
        edges[character] = {at: x + move for at, x in edge.left.items()}, before
    for space in " \u00a0":
        font["hmtx"][known[ord(space)]] = (round(0.27 * em), 0)

    def white(a, b):
        """The white between two letters: on average, and where they come closest"""
        after, before = edges[b][0], edges[a][1]
        near = {}
        for at in range(-8, 40):
            sides = [[side[i] for i in (at - 1, at, at + 1) if i in side] for side in (before, after)]
            near[at] = min(sides[0]) + min(sides[1]) if all(sides) else em
        return average(min(near[at], 0.17 * em) for at in body(a, b)), min(near.values())

    even = average(white(a, b)[0] for a in "nohe" for b in "nohe")
    pairs = []
    for a in letters:
        for b in letters:
            room, closest = white(a, b)
            move = 0.75 * (even - room)
            move = max(min(move, 0.04 * em), -0.13 * em, min(0, 0.035 * em - closest))
            if abs(move) > 0.012 * em:
                pairs.append((a, b, move))
    pairs += [(a, b, -0.05 * em) for a in "TFPVWYrfvwy" for b in ".,"]
    rules = " ".join(f"pos {known[ord(a)]} {known[ord(b)]} {round(move)};" for a, b, move in pairs)
    addOpenTypeFeaturesFromString(font, f"feature kern {{ {rules} }} kern;")


def add_accent(font, letter, mark, below):
    """The letter with a mark over the middle of it, or under it"""
    table, em, pen = font["glyf"], font["head"].unitsPerEm, TTGlyphPen(None)
    letter.recalcBounds(table)
    mark.recalcBounds(table)
    x = (letter.xMin + letter.xMax - mark.xMin - mark.xMax) / 2
    y = 0.02 * em - mark.yMax if below else letter.yMax + 0.05 * em - mark.yMin
    letter.draw(pen, table)
    mark.draw(TransformPen(pen, (1, 0, 0, 1, x, y)), table)
    return pen.glyph()


def english(folder):
    weights = {name: TTFont(Path(folder) / f"Bakudai-{name}.ttf") for name in [*WEIGHTS, "Regular"]}
    weight = {c: weights[name] for name, characters in WEIGHTS.items() for c in characters}
    font = weights["Regular"]
    em, known = font["head"].unitsPerEm, font.getBestCmap()

    def write(character):
        source, wide, high, up = SIGNS.get(character, (character, 1, 1, 0))
        change = (WIDTH * wide, 0, 0, HEIGHT * high, 0, up * em)
        return draw(weight.get(character, font), source, change)

    glyphs = {c: write(c) for c in SMALL + CAPITALS + FIGURES + OTHERS if ord(c) in known}
    marks = {accent: write(c) for accent, c in ACCENTS.items()}
    for code in range(0xC0, 0x180):
        base, *accent = unicodedata.normalize("NFD", chr(code))
        if code in known and len(accent) == 1 and accent[0] in marks:
            letter = write({"i": "ı", "j": "ȷ"}.get(base, base))
            glyphs[chr(code)] = add_accent(font, letter, marks[accent[0]], accent[0] == "\u0327")
    for character, glyph in glyphs.items():
        put(font, character, glyph)
    cut(font, [0x20, 0xA0, *map(ord, glyphs)])
    for table in ("vhea", "vmtx"):
        del font[table]
    set_letters(font)

    lines, metrics = font["hhea"], font["OS/2"]
    lines.ascent, lines.descent, lines.lineGap = round(0.88 * em), round(-0.12 * em), 0
    metrics.sTypoAscender, metrics.sTypoDescender, metrics.sTypoLineGap = lines.ascent, lines.descent, 0
    metrics.usWinAscent, metrics.usWinDescent = em, round(0.3 * em)
    save(font, "Scroll Letters")
    return len(glyphs)


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    folder, original = sys.argv[1:]
    count = chinese(Path(folder) / "Bakudai-Regular.ttf", original)
    print(f"{count} Chinese characters, {english(folder)} letters and signs")


if __name__ == "__main__":
    main()
