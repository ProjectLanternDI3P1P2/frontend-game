"""Sync the public leaderboard's sprite rules and cropped sprites from the game.

Run with Pillow installed:
  python scripts/hero-portraits/sync.py ../frontend-public
"""

import argparse
import json
from pathlib import Path
from shutil import copyfile

from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frontend_public", type=Path)
    target = parser.parse_args().frontend_public
    game = Path(__file__).resolve().parents[2]

    rules = target / "app/features/leaderboard/hero-look"
    rules.mkdir(parents=True, exist_ok=True)
    for name in ("heroLook.ts", "equipmentLook.ts"):
        copyfile(game / "app/features/player" / name, rules / name)

    source = game / "app/assets/heroes/mana-seed"
    sheets = sorted(source.glob("*/char_a_pONE2_*.webp"))
    # Guard pose. The podium uses the side views, whose feet share a baseline.
    left, top, width, height = 8, 8, 48, 40
    facing_rows = {"south": 0, "east": 2, "west": 3}
    columns = 8
    rows_per_facing = (len(sheets) + columns - 1) // columns
    facing_offsets = {
        facing: index * rows_per_facing for index, facing in enumerate(facing_rows)
    }
    rows = rows_per_facing * len(facing_rows)
    atlas = Image.new("RGBA", (columns * width, rows * height))
    pieces = {}
    for index, path in enumerate(sheets):
        column, row = index % columns, index // columns
        with Image.open(path) as sheet:
            pixels = sheet.convert("RGBA")
            for facing, facing_row in facing_rows.items():
                frame_top = facing_row * 64 + top
                frame = pixels.crop((left, frame_top, left + width, frame_top + height))
                atlas.paste(frame, (column * width, (row + facing_offsets[facing]) * height))
        pieces[str(path.relative_to(source))] = [column, row]

    assets = target / "app/assets/heroes"
    assets.mkdir(parents=True, exist_ok=True)
    atlas.save(assets / "portrait-atlas.webp", lossless=True, method=6)
    (rules / "portrait-atlas.json").write_text(
        json.dumps(
            {
                "columns": columns,
                "rows": rows,
                "facingOffsets": facing_offsets,
                "pieces": pieces,
            },
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
