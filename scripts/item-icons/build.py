"""Build complete inventory weapons from the existing art, on its 24px grid.

Run with Pillow installed: python scripts/item-icons/build.py
Held weapon layers omit the pixels covered by hands. Restore those small grip masks
only for the inventory; never change the hero's animation sheets. Non-weapon rows
are preserved pixel for pixel. All added pixels use colours sampled from the art.
"""

from pathlib import Path

from PIL import Image, ImageDraw


CELL = 24
BASE_ROWS = 15
POLEARMS = ("sp01", "sp02", "hb01")
STYLES = [
    (0, "pONE2", "sw01", 5),
    (1, "pONE2", "sw02", 5),
    (2, "pONE2", "ax01", 5),
    (3, "pONE2", "mc01", 5),
    (4, "pONE2", "wand", 4),
    (15, "pBOW2", "bo01", 5),
    (16, "pBOW2", "bo02", 5),
    (17, "pBOW2", "bo03", 5),
    (18, "pPOL2", "sp01", 5),
    (19, "pPOL2", "sp02", 5),
    (20, "pPOL2", "hb01", 5),
]

# Coordinates belong to the first south-facing 64px frame, not the cropped icon.
# Each family shares its grip geometry across every existing colour variant.
GRIPS = {
    "sw01": ((35, 27), (40, 32), ((40, 33), (41, 32), (41, 31))),
    "sw02": ((35, 28), (40, 33), ((40, 33), (39, 33), (40, 32))),
    "ax01": ((36, 29), (41, 34), ((43, 36), (42, 35), (42, 34))),
    "mc01": ((36, 29), (41, 34), ((45, 37), (40, 33), (39, 33))),
    "wand": ((37, 35), (40, 30), ((41, 27), (40, 29), (39, 29))),
}
BOWS = {
    "bo01": {
        "wood": ((22, 35), (24, 36), (23, 37)),
        "string": (24, 33),
        "tips": ((18, 35), (32, 29)),
        "grip": ((24, 35), (30, 32)),
    },
    "bo02": {
        "wood": ((23, 37), (25, 35), (22, 35)),
        "string": (24, 33),
        "tips": ((19, 39), (35, 31)),
        "grip": ((25, 35), (30, 32)),
    },
    "bo03": {
        "wood": ((23, 35), (20, 37), (26, 35)),
        "string": (22, 34),
        "tips": ((15, 38), (40, 26)),
        "grip": ((25, 35), (30, 33)),
    },
}


def colours_at(frame, positions):
    colours = tuple(frame.getpixel(position) for position in positions)
    if any(colour[3] != 255 for colour in colours):
        raise ValueError(f"Grip palette sample is not opaque: {positions}")
    return colours


def grip(frame, start, end, colours):
    """Restore a shaded three-pixel handle, without smoothing or new colours."""
    distance = max(abs(end[0] - start[0]), abs(end[1] - start[1]))
    for step in range(distance + 1):
        x = round(start[0] + (end[0] - start[0]) * step / distance)
        y = round(start[1] + (end[1] - start[1]) * step / distance)
        for offset, colour in zip((-1, 0, 1), colours):
            frame.putpixel((x + offset, y), colour)


def inventory_frame(source, style):
    """A complete loose weapon, independent of the hero's hand occlusion."""
    frame = source.copy()
    if style in GRIPS:
        start, end, samples = GRIPS[style]
        grip(frame, start, end, colours_at(source, samples))
    elif style in BOWS:
        recipe = BOWS[style]
        wood_colours = colours_at(source, recipe["wood"])
        string_colour = colours_at(source, (recipe["string"],))[0]
        # The held bow's string is also masked by the arms. Replace that string
        # with its complete loose chord; keep the original wooden limbs.
        for y in range(frame.height):
            for x in range(frame.width):
                if frame.getpixel((x, y)) not in wood_colours:
                    frame.putpixel((x, y), (0, 0, 0, 0))
        grip(frame, *recipe["grip"], wood_colours)
        complete = Image.new("RGBA", frame.size)
        ImageDraw.Draw(complete).line(recipe["tips"], fill=string_colour)
        complete.alpha_composite(frame)
        frame = complete
    elif style in POLEARMS:
        shaft_colours = colours_at(source, ((26, 40), (27, 40), (28, 40)))
        # Both masked hand positions interrupt the same diagonal shaft.
        for y in range(28, 37):
            for offset, colour in enumerate(shaft_colours):
                frame.putpixel((66 - y + offset, y), colour)
    else:
        raise ValueError(f"No inventory grip for {style}")
    return frame


def icon_from_frame(frame, style):
    bounds = frame.getbbox()
    if bounds is None:
        raise ValueError("Empty weapon frame")
    icon = frame.crop(bounds)
    icon.thumbnail((CELL - 2, CELL - 2), Image.Resampling.NEAREST)
    cell = Image.new("RGBA", (CELL, CELL))
    cell.paste(icon, ((CELL - icon.width) // 2, (CELL - icon.height) // 2))
    if style in POLEARMS:
        # Downsampling a diagonal shaft makes alternating two-pixel blocks that
        # touch only at their corners. Draw this inventory-only shaft on the final
        # 24px grid instead: three opaque pixels per row, with two pixels shared
        # by neighbouring rows. Keep the original spear/halberd head below it.
        shaft_colours = colours_at(frame, ((26, 40), (27, 40), (28, 40)))
        cell.paste((0, 0, 0, 0), (0, 0, CELL, 14))
        for y in range(1, 17):
            centre = CELL - 2 - y
            for offset, colour in zip((-1, 0, 1), shaft_colours):
                cell.putpixel((centre + offset, y), colour)
    return cell


def build_atlas(base, weapon_root):
    atlas = Image.new("RGBA", (6 * CELL, 21 * CELL))
    atlas.paste(base.crop((0, 0, 6 * CELL, BASE_ROWS * CELL)), (0, 0))

    for row, page, style, variants in STYLES:
        # Also clears unused cells, such as the wand's nonexistent fifth palette.
        atlas.paste((0, 0, 0, 0), (0, row * CELL, 6 * CELL, (row + 1) * CELL))
        for variant in range(1, variants + 1):
            path = weapon_root / (
                f"char_a_{page}_6tla_{style}_v{variant:02}.webp"
            )
            with Image.open(path) as sheet:
                frame = sheet.convert("RGBA").crop((0, 0, 64, 64))
            icon = icon_from_frame(inventory_frame(frame, style), style)
            atlas.paste(icon, ((variant - 1) * CELL, row * CELL))
    return atlas


def main():
    game = Path(__file__).resolve().parents[2]
    atlas_path = game / "app/assets/items/icons.png"
    with Image.open(atlas_path) as base:
        atlas = build_atlas(base, game / "app/assets/heroes/mana-seed/weapon")
    atlas.save(atlas_path)


if __name__ == "__main__":
    main()
