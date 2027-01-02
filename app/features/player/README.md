# Player foundations

Shared contracts and typed Gateway calls for US-PLAYER-07 to US-PLAYER-11.

| API function   | Gateway route                                           | Used by    |
| -------------- | ------------------------------------------------------- | ---------- |
| `createHero`   | `POST /api/player/v1/:playerId/heroes`                  | US-07      |
| `listHeroes`   | `GET /api/player/v1/:playerId/heroes`                   | US-08      |
| `getHeroSheet` | `GET /api/player/v1/:playerId/heroes/:heroId`           | US-09      |
| `deleteHero`   | `DELETE /api/player/v1/:playerId/heroes/:heroId`        | US-10      |
| `renameHero`   | `PUT /api/player/v1/me/heroes/:heroId/name`             | Hero sheet |
| `startSoloRun` | `POST /api/player/v1/:playerId/heroes/:heroId/sessions` | US-11      |

## Camp

`/players/play` is also available at `/` and `/home`. Solo play
opens a lobby and starts it at once via `useQuickRun`. A start refusal opens the
solo retry screen. Creating or joining a multiplayer lobby opens the room without
starting it. Joining uses a lobby code. Replaying a dungeon uses a dungeon code
and lets the player choose solo or multiplayer. Resuming a session only opens
its lobby or dungeon, according to its current state.

Camp contains the roster, hero sheet, inventory and departure controls. The hero
and tab in the URL survive a return from a lobby via Vue Router history. A lobby
or hero creation opened directly returns to Camp. Viewing a hero previews their
loadout. Departing explicitly saves that hero for the next game. Legacy hero URLs
open the relevant tab in Camp.

## Hero XP

Leaderboard owns the XP: `heroProgressApi.ts` reads
`GET /api/leaderboard/v1/heroes/progress?heroId=…&heroId=…` (1 to 10 heroes per request) and
the client computes neither a level nor a threshold. `useHeroProgress` holds the answer by
hero id:

- `refresh(heroIds)` retains known values and retries transient failures or incomplete
  responses after 1, 2, 4 and 8 seconds. Changing heroes or leaving cancels pending retries.
- `followCombat(combatId, heroIds)` asks every second until the XP of that fight is credited,
  for 15 seconds at most, then sets `isLate`.

`HeroXpBar` draws one hero, in full or `compact`. In Camp, the sheet shows the Player
level and its NG+ badge beside the XP from Leaderboard. In the dungeon, `SelectedHeroXp`
finds the hero selected in the roster and tells the HUD which hero that is (`selected`).
The dungeon HUD opens its own inventory dialog. Camp keeps the last successful XP
per hero while the player switches tabs. After the retries, the sheet and inventory
offer a manual retry without inventing XP for a hero that has no response yet.

## Hero stats

The sheet and inventory share the combat and secondary stat tabs, the XP bar and
the side-by-side health and mana gauges. Player provides the base stats. The class picker shows `startingHealth` and `startingMana`
(mana only above 0). The Camp sheet applies the equipped items from Reward to attack,
defense and speed. When Reward cannot provide the active weapon damage, the sheet shows
base attack. A field an older Player does not send is omitted.

`NewGamePlusBadge` shows the NG+ rank, `dungeonLevel - 1`, beside the name, class or level of a hero, and
nothing at rank 0. The dungeon HUD gives it the level of the run, the highest of the party.

## Hero appearance

`createHero` sends an optional `appearance` (`gender` `female` | `male`,
`skinTone` 1–10, `hairStyle` `bald` | `bob1` | `dap1`, `hairColor` 1–13 or `null`
when bald); the sheet and the list return it. `appearance.ts` maps it, with the class
headwear, to the Mana Seed sheets in `app/assets/heroes/mana-seed/`, and `HeroSprite`
draws every layer of a frame in one canvas pass. Headwear hides the hair. No other file
imports the sheets. The art has a single body: the gender only picks the underwear
(`undi` or `boxr`).

## Hero name

`HeroRenameModal`, opened from the hero sheet, renames a hero at any time, even in session.
Creation and renaming share `HERO_NAME_RULES` (`utils/heroName.ts`). Player answers 422 for
an invalid name and 400 for the name of another hero of the player: both show under the
field. Renaming is idempotent, so it can be sent again after an uncertain outcome.

## Hero deletion

US-PLAYER-10 deletion is idempotent (a replay answers `alreadyDeleted: true`).
A hero waiting in a lobby is deleted after the lobby is closed for every member;
a hero playing a running dungeon is refused with 409. Reading a deleted hero
answers 410 Gone instead of 404.

## Hero sheets

The hero is a stack of Mana Seed sheets, never a single image. `appearance.ts`
is the only file that imports them and turns their codes (slot, style, colour)
into URLs; every view, the dungeon's included, goes through it.

- The sheets live in `app/assets/heroes/mana-seed/<slot>/` (`body`, `outfit`,
  `hair`, `hat`, `weapon`, `shield`), under the art's own names:
  `char_a_{page}_{layer}_{style}_v{NN}.webp`.
- To add a sheet, drop it in the folder of its slot and list it in
  `HERO_CATALOGUE`; `tests/appearance.spec.ts` checks that every listed sheet
  exists.
- A style needs a combat sheet (`pONE2`) as well as a `p1` one, or the fights and the
  dungeon break. `docs/hero-sprites.md` lists which styles of the pack have one.
- Colours start at `v01`: `v00` is the artist's palette template.
- `heroCombatPieces` lists what an armed hero wears and holds. Combat and the dungeon
  both draw from it, so the hero looks the same on the two screens.

The hero list tells which open session holds a hero through `activeSession`
(`{ id, state }`). The open states are `Lobby`, `Pending`, `Active` and `Paused`.
Player derives `isEngagedInActiveSession` from this field. The deletion flow in
`composables/useHeroDeletion.ts` closes a lobby and blocks deletion in the other
open states. For an active or paused run, choose **View session**, then
**Resume game** and **Leave → Abandon run** before retrying deletion.

For a terminal state (`Completed`, `Defeated`, `Abandoned` or `Failed`, see
`sessionState.ts`), the lobby page explains the ending using `failureReason`
and `endedAt`, then returns to Play (`lobbyClosure.ts`). For example,
`HeroDeleted` means that deleting a hero closed the lobby.

A hero can only be in one open session. When `CreateSoloLobby` or `ChangeSessionHero` is refused with
`COMMAND_CONFLICT` and an `activeSessionId`, `PlayerHubClient` throws a `PlayerCommandRejectedError`
carrying `code` and `activeSessionId`; `composables/useActiveSessionResume.ts` turns it into a
notice that resumes that session (lobby page, or the dungeon once the run has started).

This client contract ships with the backend pull request that adds the delete
endpoint: merge both together.

### Public leaderboard portraits

The leaderboard vendors the pure rules from `heroLook.ts` and `equipmentLook.ts` alongside a
cropped atlas of the existing sprites. After changing one of those files or the armed sprite sheets,
regenerate the public assets from the game checkout with Pillow installed.

```sh
python3 scripts/hero-portraits/sync.py ../frontend-public
```
