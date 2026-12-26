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
    # Guard pose, front-facing. Same crop as the in-game armed portrait.
    left, top, width, height = 8, 8, 48, 40
    columns = 8
    rows = (len(sheets) + columns - 1) // columns
    atlas = Image.new("RGBA", (columns * width, rows * height))
    pieces = {}
    for index, path in enumerate(sheets):
        column, row = index % columns, index // columns
        with Image.open(path) as sheet:
            frame = sheet.convert("RGBA").crop((left, top, left + width, top + height))
            atlas.paste(frame, (column * width, row * height))
        pieces[str(path.relative_to(source))] = [column, row]

    assets = target / "app/assets/heroes"
    assets.mkdir(parents=True, exist_ok=True)
    atlas.save(assets / "portrait-atlas.webp", lossless=True, method=6)
    (rules / "portrait-atlas.json").write_text(
        json.dumps({"columns": columns, "rows": rows, "pieces": pieces}, indent=2) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
