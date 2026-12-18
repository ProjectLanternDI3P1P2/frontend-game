# Hero sprites: what can be used in a fight

Inventory of the Mana Seed character pack bought by the team, against what the game needs.
Checked sheet by sheet on 2026-12-17.

## The rule

A hero is drawn on three screens: the Player screens, the fights and the dungeon. The fights
and the dungeon, **moving between tiles included**, draw every hero from the page `pONE2` (on
guard and moving, a weapon in one hand). The Player screens use the page `p1`.

**A style without a `pONE2` sheet cannot be offered to a player.** `heroSheetUrl` throws on a
missing sheet, which breaks the fight and the dungeon for that hero. Walking sheets (`p1`) are
not enough: the body has another pose in a fight, so the layers would not line up.

Before adding a style to `HERO_CATALOGUE`, check that the pack has both its `p1` and `pONE2`
sheets. Bows need `pBOW2` and polearms `pPOL2`, but no class uses them yet.

## Usable: the combat and movement sheets exist

| Layer      | Styles                                                                      | Colours              | In the game today                      |
| ---------- | --------------------------------------------------------------------------- | -------------------- | -------------------------------------- |
| Body       | `humn` human                                                                | 10                   | yes                                    |
| Underwear  | `undi` with a top, `boxr` boxers                                            | 1 each               | yes: female and male heroes            |
| Outfit     | `pfpn` peasant, `fstr` forester tunic                                       | 5 each               | no, only on `/demo/dungeon`            |
| Hair       | `bob1` bob, `dap1` updo                                                     | 13 each              | yes                                    |
| Hat        | `pfht` peasant headwear, `pnty` pointy hat                                  | 5 each               | `pfht` v04 (shaman), `pnty` v01 (mage) |
| One hand   | `sw01` sword, `mc01` mace, `wand` wand, `sw02` twin-blade sword, `ax01` axe | 5 each, 4 for wand   | `sw01`, `mc01` and `wand`, v01 only    |
| Shield     | `sh01`, `sh02`, `sh03`                                                      | 5 each               | `sh01` v01 (warrior)                   |
| Bow stance | `bo01`, `bo02`, `bo03` bows, `qv01` quiver                                  | 5 each, 8 for quiver | no, only on `/demo/dungeon`            |
| Polearm    | `sp01`, `sp02` spears, `hb01` halberd                                       | 5 each               | no, only on `/demo/dungeon`            |

`pfpn` and `fstr` still need their `p1` sheets copied from the pack for the Player screens.

## Not usable: no combat or movement sheet

None of these has a `pONE2`, `pBOW2` or `pPOL2` sheet in the pack.

| Layer  | Styles                                                                                                          | Colours |
| ------ | --------------------------------------------------------------------------------------------------------------- | ------- |
| Hair   | `bob2` short bob, `flat` flat top, `fro1` afro, `pon1` ponytail, `spk2` spiky                                   | 13 each |
| Outfit | `pfdr` peasant dress, `angl` angler, `bksm` blacksmith apron, `alch` alchemist coat                             | 5 each  |
| Cloak  | `lnpl` long (with its back layer `0bot`), `mnpl` short                                                          | 10 each |
| Hat    | `pfbn` bonnet, `rnht` rain hat, `band` bandana                                                                  | 5 each  |
| Hood   | `hdpl` up, `hddn` down                                                                                          | 10 each |
| Face   | `gogl` goggles                                                                                                  | 5       |
| Body   | `demn` demon, `gbln` goblin                                                                                     | 2 and 1 |
| Tools  | `farm`, `mine`, `wood`, `smth` (farming, mining, woodcutting, smithing), `roda` (fishing rod), `bnet` (bug net) | 1 each  |

The wand effects (`elec`, `fire`, `heal`, `pois`) are a case apart: they only exist on the attack
page `pONE3`, which the game does not draw.

### What it would take

- **Hair:** the head is rigid, so a `pONE2` sheet can be built by moving the cells of the `p1`
  one. A trial on the five styles looks right facing the player and sideways; the back was not
  checked. Until those sheets are made and reviewed, these styles stay unusable.
- **Outfits and cloaks:** the body changes pose, so they have to be drawn again by hand.
- **Hats, hoods and goggles:** not tried.

## Gender

The pack has a single body. The gender chosen at creation only changes the underwear: `undi` for a
female hero, `boxr` for a male one. Both have every sheet the game needs. Heroes created before
this choice are female, which is the look they already had.
