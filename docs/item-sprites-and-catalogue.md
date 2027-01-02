# Item sprites and the fixed catalogue

## Existing artwork

Inventory icons use `app/assets/items/icons.png`: a 6-column, 21-row sheet of 24-pixel
cells. `ItemIcon.vue` selects a cell with CSS. Weapon icons are complete loose-item
versions of the Mana Seed art; the hero keeps the original animation layers, whose
grips and bowstrings have gaps for the hands. Shields and outfits reuse their layers.

The equipment artwork includes eleven weapon styles, three shields and two
outfits. Wands have four palettes; the other pieces have five. Rings and amulets have
five icon variants and are represented by jewelry markers on the hero. Consumables
use six liquid colors, selected from their effect, with separate potion and vial shapes.

`scripts/item-icons/build.py` rebuilds all 54 weapon colour variants in rows 0–4 and
15–20. Inventory-only grip masks complete the handles, polearm shafts and bowstrings
using colours sampled from each original palette. The script never writes to hero
animation sheets. Shields, outfits, jewelry and consumables in rows 5–14 are preserved
pixel for pixel. Weapons fit within 22×22 pixels inside their 24×24 cells, using
nearest-neighbour sampling where required and one transparent pixel of padding.
After shrinking a spear or halberd, its inventory shaft is redrawn on the final grid:
three opaque pixels per row, with two pixels of overlap between neighbouring rows.
This avoids corner-only diagonal joins that look like holes at inventory scale.

`ItemSlot.vue` limits the icon to an integer scale that fits the slot: 1 below 48px,
2 below 72px and 3 otherwise. This prevents long weapons from bleeding into the next
slot, without introducing fractional source pixels. The standalone icon component
still respects a smaller requested scale in item details and other views.

With Pillow installed, rebuild and verify the atlas with:

```sh
python scripts/item-icons/build.py
python -m unittest discover -s scripts/item-icons -v
```

The asset checks cover every variant's restored grip, connected silhouette, padding,
original palette, build repeatability and preservation of non-weapons and animations.
See `hero-sprites.md` for page and pose constraints before adding a new weapon family.

## Stable appearance

Previously, `equipmentLook.ts` selected generic weapon, shield and outfit styles by
hashing the display name. Chest icons guessed the item category from English words
in its name. Renaming or translating an object could therefore change its drawing,
and an evocative boss name could show a bag instead of equipment.

The catalogue now supplies a `visualKey`, independent of the display name:

| Key                         | Hero style      | Category                  |
| --------------------------- | --------------- | ------------------------- |
| `sword`                     | `sw01`          | Weapon / sword            |
| `twinblade`                 | `sw02`          | Weapon / two-handed sword |
| `axe`                       | `ax01`          | Weapon                    |
| `mace`                      | `mc01`          | Weapon                    |
| `wand`                      | `wand`          | Weapon                    |
| `buckler`                   | `sh01`          | Shield                    |
| `guard-shield`              | `sh02`          | Shield                    |
| `ward-shield`               | `sh03`          | Shield                    |
| `forester-tunic`            | `fstr`          | Armor                     |
| `traveler-garb`             | `pfpn`          | Armor                     |
| `ring-*` / `amulet-*`       | Jewelry icon    | Ring / amulet             |
| `potion` / `vial` / `flask` | Consumable icon | Potion / vial             |

The weapon, armor and shield palettes follow rarity. A jewel's stone follows its
catalogue key, e.g. `ring-emerald` or `amulet-sapphire`. Older generic keys use the
first atlas column for all rarities. The key must belong to the item's
category, and never names a file. Unknown or absent keys retain the legacy behavior
for compatibility with old services and saved fights. New chest results carry both
`type` and `visualKey`, captured with the reward for stable replay.

Reward sends these fields through inventory and equipment reads. Combat, Dungeon,
Player's lobby and Leaderboard preserve them; the public site's cosmetic payload
filter also retains `visualKey`. Its shared equipment rules must stay identical to
`app/features/player/equipmentLook.ts` (the portrait sync script copies this file).

## Catalogue and upgrade

`reward-backend/Reward.Infrastructure/Persistence/Seeding/EquipmentCatalogue.cs`
defines 95 original ordinary entries. Its partial files add 135 specializations
and bring the boss pool to 30 signatures. The new models reuse existing sprite keys.
Names stay in English like the current game. Profiles define weapon coefficients,
attributes, resources and secondary combat stats. See the [V1 rules](item-stats-v1.md)
and [V2 sets and powers](item-powers-v2.md).

Every definition has a permanent UUID, a catalogue code, its visual key, description,
stats and rarity. Boss rewards are confined to the seeded boss loot table. All
ordinary profiles are reachable from the seeded chest tables. Custom loot entries
are retained; the seeded table IDs and draw counts do not change.

The additive Reward migration adds catalogue/visual metadata and reward snapshots.
On startup, the catalogue initializer inserts missing definitions and recognizes
the 40 former Bogus names by reproducing the exact old generator. Recognized rows
are updated in place: item UUIDs, instances, quantities, ownership, equipment,
listings, categories, rarities, required levels and class restrictions are retained.
Fake potions/vials acquire a coherent name and usable effect while remaining out of
the managed loot pools. Other custom objects are left alone.

Old reward names and quantities remain historical snapshots. Missing type/visual
metadata is filled without rewriting those names. Managed stat links are updated
without changing shared modifier rows or touching another object's bonuses.
Repeated starts must not create duplicate definitions, loot entries or inventory
instances. PostgreSQL upgrade and in-memory ownership tests cover these guarantees.

V1 requires Player.Contracts 9.1.0 and Reward.Contracts 15.2.1. Keep the two
frontend copies of the hero sprite catalogue in sync on each release.

## Bows and polearms

The additive extension introduces `BOW`, `SPEAR` and `HALBERD` categories. Shortbows take
the right hand only. Other bows and all polearms occupy both hands, returning the
former weapon and shield to the bag. Bonuses and weapon damage are counted once. Existing item UUIDs,
catalogue codes and inventory instances are retained. The categories and 36 new
definitions are inserted by the idempotent catalogue initializer; this extension
requires no additional schema migration or contract version.

| Visual key      | Sprite | Combat page |
| --------------- | ------ | ----------- |
| `shortbow`      | `bo01` | `pBOW2`     |
| `longbow`       | `bo02` | `pBOW2`     |
| `recurve-bow`   | `bo03` | `pBOW2`     |
| `hunting-spear` | `sp01` | `pPOL2`     |
| `sentinel-pike` | `sp02` | `pPOL2`     |
| `halberd`       | `hb01` | `pPOL2`     |

`heroCombatPage` selects the page from the weapon style. The hero preview, dungeon,
combat and public ranking follow this page. A shortbow with a shield uses a
translated one-handed shield layer. Other bow poses use a cosmetic quiver.
Polearms have no offhand layer. Shared layer
ordering handles all four directions. The public portrait synchronization script
includes all three pages and retains the matching guard pose for two-handed weapons
on the podium. Its 48×48 crop includes polearm shafts.

See [the extension notes](item-expansion/README.md) for the item profiles and research.
