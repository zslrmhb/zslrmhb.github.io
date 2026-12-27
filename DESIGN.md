---
name: One stroke
description: Hongbin Miao’s portfolio, notes, and photographs, on one handscroll drawn with a single line.
colors:
  paper: 'var(--paper)'
  ink: 'var(--ink)'
  muted: 'var(--muted)'
  rule: 'var(--line)'
typography:
  hand:
    fontFamily: 'Scroll Letters, Scroll Brush, Kaiti SC, KaiTi, cursive'
    fontSize: '21px'
  brush:
    fontFamily: 'Scroll Brush, Kaiti TC, Kaiti SC, KaiTi, serif'
  body:
    fontFamily: 'Spectral, Songti SC, serif'
    fontSize: '17px'
---

Point, line, plane. A boat is the point, its wake is the line, and the line closes into a skylight, which is the plane. The empty paper between things is part of the design: a gap is as important as what stands beside it. The ground is paper (#f7f7f4) and the drawing is ink (#28323a). The photographs bring all the other colour.

- **Brush:** One brush draws everything: the long line, the small drawings, and each photograph before it appears. A stroke comes down firmly, is heavier on the way down than on the way up, presses where it turns and lifts off thin. On a long stretch it runs dry and streaks of paper show, but the line never breaks. New drawings go through `hand()` in `src/lib/scroll/pen.ts` and get all of this by themselves.
- **Handscroll:** The paper moves sideways while the brush runs ahead. It follows any hand: scrolling down, a sideways swipe on a trackpad, a finger pulling the paper, and the arrow keys all do the same. Projects, jobs, schools and notes hang under the line, and each project is a small drawing the line makes on its way past. Pressing the water moves the boat. At the end the skylight opens and the reader goes through it into the album. This is the one large interactive moment; everything after it scrolls normally.
- **Photographs:** Every photograph keeps the outline and colours it was taken with. Do not crop one into a fan, a circle or any other shape. The brush draws a photograph first and carries its horizon past the edges, so it belongs to the line. Choose photographs that fit the part they stand beside. The animals, trees and clouds that step out of photographs are cut from the author’s own pictures; the kayaker is the only person treated this way.
- **Album:** Photographs are grouped by season, newest first, on one line that winds down the page. Long seasons fold, and older ones show fewer rows until opened; what goes beyond a full season unfolds as small prints. Visual echoes remains an optional way to follow a colour, a palette or contours from a photograph.
- **Hills:** The album can be seen from three distances. From far away every photograph is one dab of the brush in its main colour, a point; the dabs pile up into a hill for every season. The boat rows past them on the same long line as everything else, and the photograph it is at rises from its dab. Opened, it is a plane, and the hills stay below it, so that Previous and Next have a place. The hills can be piled up again by the five traditional colours, 青赤黃白黑, each from light to dark. They always fit into one screen: as the album grows, the dabs get smaller.
- **Notes:** One column of text. The contents list floats to the left as short brush marks and opens into numbered headings; on small screens it is one folding line above the text.
- **Handwriting:** One brush writes the Chinese lines and every English title, label and note in the margin. It keeps to regular script (楷書): each letter stands upright and by itself, in English as in Chinese. Do not use joined or cursive letters. Longer text is set in Spectral.
- **Chinese:** Classical lines in Traditional characters, set vertically, with an English line on hover or tap. The first one shows its English by itself for a few seconds, so that readers learn there is some. Lines are evocative, never word-for-word labels. Check every line against its source, and give a season only a verse about that season. A longer quote gets a column for every phrase. The author’s name is 繆鴻彬, in Traditional characters like everything else.
- **Growth:** Nothing is placed by hand for one entry. Lists, seasons, menus and drawings follow the data, so adding a note, a job or a photograph needs no design work.
- **Motion:** The brush moves at an even, unhurried pace. With reduced motion everything is already drawn and the skylight opens at once. Without JavaScript the paper can be pushed sideways, there are no hills, and every photograph is visible.
- **Controls:** Words, not boxes. The current choice is underlined; the menu follows the order of the scroll and underlines the part the reader is in. Keep keyboard focus visible, and bring whatever has focus into view on the scroll. Sheets close with Escape and with the browser’s Back, and return focus to where it was.
