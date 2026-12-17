# Player foundations

Shared contracts and typed Gateway calls for US-PLAYER-07 to US-PLAYER-11.

| API function   | Gateway route                                           | Used by |
| -------------- | ------------------------------------------------------- | ------- |
| `createHero`   | `POST /api/player/v1/:playerId/heroes`                  | US-07   |
| `listHeroes`   | `GET /api/player/v1/:playerId/heroes`                   | US-08   |
| `getHeroSheet` | `GET /api/player/v1/:playerId/heroes/:heroId`           | US-09   |
| `deleteHero`   | `DELETE /api/player/v1/:playerId/heroes/:heroId`        | US-10   |
| `startSoloRun` | `POST /api/player/v1/:playerId/heroes/:heroId/sessions` | US-11   |

## From the home to the dungeon

`useQuickRun` opens a solo lobby and starts it at once, or goes back to the run the hero
is already in. When the run refuses to start, the player lands on the lobby screen, which
explains and retries. The lobby screen also takes a dungeon code to replay.

## Hero appearance

`createHero` sends an optional `appearance` (`gender` `female` | `male`,
`skinTone` 1–10, `hairStyle` `bald` | `bob1` | `dap1`, `hairColor` 1–13 or `null`
when bald); the sheet and the list return it. `appearance.ts` maps it, with the class
headwear, to the Mana Seed sheets in `app/assets/heroes/mana-seed/`, and `HeroSprite`
draws every layer of a frame in one canvas pass. Headwear hides the hair. No other file
imports the sheets. The art has a single body: the gender only picks the underwear
(`undi` or `boxr`).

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
and `endedAt`, then returns to "Join a game" (`lobbyClosure.ts`). For example,
`HeroDeleted` means that deleting a hero closed the lobby.

A hero can only be in one open session. When `CreateSoloLobby` or `ChangeSessionHero` is refused with
`COMMAND_CONFLICT` and an `activeSessionId`, `PlayerHubClient` throws a `PlayerCommandRejectedError`
carrying `code` and `activeSessionId`; `composables/useActiveSessionResume.ts` turns it into a
notice that resumes that session (lobby page, or the dungeon once the run has started).

This client contract ships with the backend pull request that adds the delete
endpoint: merge both together.
