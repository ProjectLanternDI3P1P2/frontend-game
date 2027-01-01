"""Sync the public leaderboard's sprite rules and cropped sprites from the game.

Run with Pillow installed:
  python scripts/hero-portraits/sync.py ../frontend-public
"""

import argparse
import json
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageOps


CELL_SIZE = 64
FRONT_CELL = (0, 0, CELL_SIZE, CELL_SIZE)
WEAPON_OFFSETS = {
    "sw01": (-3, 1),
    "sw02": (-2, 0),
    "ax01": (-3, -1),
    "mc01": (-3, 1),
    "wand": (-2, 4),
}


def standing_armor(front):
    """Keep the breastplate and fit the sleeve and boot to both sides of the standing body."""
    pose = Image.new("RGBA", (CELL_SIZE, CELL_SIZE))
    pose.paste(front.crop((29, 27, 36, 36)), (29, 27))
    for bounds, (x, y) in (
        ((24, 26, 30, 35), (25, 26)),  # Shoulder and sleeve.
        ((24, 35, 32, 44), (24, 35)),  # Belt, greave and planted boot.
    ):
        part = front.crop(bounds)
        pose.alpha_composite(part, (x, y))
        pose.alpha_composite(ImageOps.mirror(part), (CELL_SIZE - x - part.width, y))
    return pose


def podium_pose(path, guard):
    """Render the same piece and palette in the front-facing podium pose."""
    # Bow and polearm layers must keep their matching two-handed body pose.
    if "_pONE2_" not in path.name:
        return guard
    slot = path.parent.name
    standing_path = path.with_name(path.name.replace("_pONE2_", "_p1_"))
    if standing_path.is_file():
        with Image.open(standing_path) as sheet:
            pose = sheet.convert("RGBA").crop(FRONT_CELL)
        if slot == "body":
            # Lower the leading foot one pixel so both soles rest on the same row.
            pose.paste(pose.crop((32, 40, 40, 43)), (32, 41))
        return pose

    if slot == "outfit":
        return standing_armor(guard)

    if slot == "weapon":
        style = path.stem.split("_")[-2]
        offset = WEAPON_OFFSETS[style]
    elif slot == "shield":
        offset = (-1, 2)
    else:
        raise ValueError(f"No standing pose for {path.name}")

    # Move the grip to the lowered hand without changing the piece's artwork.
    pose = Image.new("RGBA", (CELL_SIZE, CELL_SIZE))
    pose.paste(guard, offset)
    return pose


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
    sheets = sorted(
        path for page in ("pONE2", "pBOW2", "pPOL2")
        for path in source.glob(f"*/char_a_{page}_*.webp")
    )
    left, top, width, height = 8, 8, 48, 48
    crop = (left, top, left + width, top + height)
    columns = 8
    rows_per_pose = (len(sheets) + columns - 1) // columns
    pose_offsets = {"guard": 0, "podium": rows_per_pose}
    rows = rows_per_pose * len(pose_offsets)
    atlas = Image.new("RGBA", (columns * width, rows * height))
    pieces = {}
    for index, path in enumerate(sheets):
        column, row = index % columns, index // columns
        with Image.open(path) as sheet:
            guard = sheet.convert("RGBA").crop(FRONT_CELL)
        poses = {"guard": guard, "podium": podium_pose(path, guard)}
        for pose, pixels in poses.items():
            atlas.paste(pixels.crop(crop), (column * width, (row + pose_offsets[pose]) * height))
        pieces[str(path.relative_to(source))] = [column, row]

    assets = target / "app/assets/heroes"
    assets.mkdir(parents=True, exist_ok=True)
    atlas.save(assets / "portrait-atlas.webp", lossless=True, method=6)
    (rules / "portrait-atlas.json").write_text(
        json.dumps(
            {
                "columns": columns,
                "rows": rows,
                "poseOffsets": pose_offsets,
                "pieces": pieces,
            },
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
