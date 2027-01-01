"""Regression checks for complete inventory weapons and untouched animation art.

Run with Pillow installed: python -m unittest discover -s scripts/item-icons
"""

import hashlib
from pathlib import Path
import unittest

from PIL import Image

import build


GAME = Path(__file__).resolve().parents[2]
WEAPONS = GAME / "app/assets/heroes/mana-seed/weapon"


def pixels(image):
    return (image.getpixel((x, y)) for y in range(image.height) for x in range(image.width))


def component_count(image, diagonal=True):
    remaining = {
        (x, y) for y in range(image.height) for x in range(image.width)
        if image.getpixel((x, y))[3]
    }
    count = 0
    while remaining:
        count += 1
        pending = [remaining.pop()]
        while pending:
            x, y = pending.pop()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    if not diagonal and abs(dx) + abs(dy) != 1:
                        continue
                    neighbour = (x + dx, y + dy)
                    if neighbour in remaining:
                        remaining.remove(neighbour)
                        pending.append(neighbour)
    return count


class InventoryWeaponTests(unittest.TestCase):
    def test_all_palettes_have_a_complete_grip_and_fit_inside_their_cell(self):
        for _, page, style, variants in build.STYLES:
            for variant in range(1, variants + 1):
                with self.subTest(style=style, variant=variant):
                    path = WEAPONS / f"char_a_{page}_6tla_{style}_v{variant:02}.webp"
                    with Image.open(path) as sheet:
                        source = sheet.convert("RGBA").crop((0, 0, 64, 64))
                    complete = build.inventory_frame(source, style)
                    # Check actual hand holes in the original art, before shrinking.
                    if style in build.BOWS:
                        missing = (28, 34)
                    elif style in build.GRIPS:
                        missing = build.GRIPS[style][0]
                    else:
                        missing = (34, 33)
                    self.assertEqual(source.getpixel(missing)[3], 0)
                    self.assertEqual(complete.getpixel(missing)[3], 255)
                    icon = build.icon_from_frame(complete, style)
                    self.assertEqual(icon.size, (24, 24))
                    left, top, right, bottom = icon.getbbox()
                    self.assertGreaterEqual(min(left, top), 1)
                    self.assertLessEqual(max(right, bottom), 23)
                    self.assertEqual(component_count(icon), 1, "A grip or string is disconnected")
                    source_colours = {p for p in pixels(source) if p[3]}
                    self.assertTrue(all(p in source_colours for p in pixels(icon) if p[3]))
                    self.assertTrue(all(p[3] in (0, 255) for p in pixels(icon)))

    def test_polearm_shafts_stay_thick_and_connected_after_downsampling(self):
        for _, page, style, variants in build.STYLES:
            if style not in build.POLEARMS:
                continue
            for variant in range(1, variants + 1):
                with self.subTest(style=style, variant=variant):
                    path = WEAPONS / f"char_a_{page}_6tla_{style}_v{variant:02}.webp"
                    with Image.open(path) as sheet:
                        frame = sheet.convert("RGBA").crop((0, 0, 64, 64))
                    icon = build.icon_from_frame(build.inventory_frame(frame, style), style)
                    previous = None
                    for y in range(1, 14):
                        shaft = {x for x in range(24) if icon.getpixel((x, y))[3]}
                        self.assertGreaterEqual(len(shaft), 3, "Shaft becomes a thin diagonal")
                        self.assertEqual(max(shaft) - min(shaft) + 1, len(shaft), "Hole inside shaft")
                        if previous is not None:
                            self.assertGreaterEqual(len(previous & shaft), 2, "Rows only touch at a corner")
                        previous = shaft
                    self.assertEqual(component_count(icon, diagonal=False), 1,
                                     "A polearm part is only connected diagonally")

    def test_build_is_repeatable_and_keeps_non_weapons_and_animation_sheets(self):
        source_hashes = {path: hashlib.sha256(path.read_bytes()).digest() for path in WEAPONS.glob("*.webp")}
        with Image.open(GAME / "app/assets/items/icons.png") as base:
            original = base.copy()
        first = build.build_atlas(original, WEAPONS)
        second = build.build_atlas(first, WEAPONS)
        self.assertEqual(first.size, (144, 504))
        self.assertEqual(first.tobytes(), second.tobytes())
        self.assertEqual(original.crop((0, 120, 144, 360)).tobytes(), first.crop((0, 120, 144, 360)).tobytes())
        for path, digest in source_hashes.items():
            self.assertEqual(hashlib.sha256(path.read_bytes()).digest(), digest)


if __name__ == "__main__":
    unittest.main()
