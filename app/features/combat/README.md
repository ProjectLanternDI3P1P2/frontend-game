# Combat

> **Owner squad:** Combat (ADR-FE-009)

### Purpose

The turn-based fight between the party and a pack of monsters, or a boss, drawn as in
the art team's mock-up: the dungeon room in the background, the party on the left, the
monsters on the right, and a parchment at the bottom with the party's gauges and the
**Fight / Object / Run** commands.

The Combat service resolves everything (ADR-FE-008): the client picks an action, the
service plays it together with the monsters' turns that follow and returns the events,
which the screen replays one by one (who strikes, who is hit, the numbers floating, the
gauges going down) before settling on the new state.

### Routes

| Route              | Rendering          | Why                                                     |
| ------------------ | ------------------ | ------------------------------------------------------- |
| `/combat/:fightId` | CSR (`ssr: false`) | Turn-by-turn game state, nothing to prerender or index. |

A fight is never opened by the client: the Dungeon service opens it on a contact with
a pack of 1 to N mobs (or the boss). The dungeon page sees `encounter.status = active`
in its snapshot and navigates to `/combat/:fightId?returnTo=/dungeon/:runId`; a reload
in mid-fight lands on the dungeon again and comes back to the same fight. Once the
fight is over, Combat reports the outcome to Dungeon: the "Continue" button goes back
to the run, whose snapshot carries the result (mobs gone, HP kept, or the run lost).

### APIs consumed

Gameplay over the Combat Hub `/hubs/combats` (ADR-GLOB-010), through
`api/combatHub.ts` (it maps the wire snapshot to the screen model):

| Call                | Hub method                  | Answer                                     |
| ------------------- | --------------------------- | ------------------------------------------ |
| `fetchFight`        | `JoinCombat`                | State with the whole log; resynchronizes.  |
| `submitFightAction` | `SubmitAction` / `PassTurn` | State with the events of this action only. |
| `onFightChanged`    | event `CombatStateChanged`  | State pushed to the fight's group.         |

Every action carries a fresh `commandId`: a double click or a retry is applied once.
The turn timer comes from the server deadline (`deadlineUtc`): at zero the screen joins
again and the server passes the expired turn. The hero sprite uses the Player appearance and the
equipment Rewards captured alongside the combat stats at the start of the fight. Resuming the same
fight restores those sprite layers from the combat snapshot.

### Files

| File                                 | Responsibility                                               |
| ------------------------------------ | ------------------------------------------------------------ |
| `types.ts`                           | Hand-written mirror of the Combat contract (ADR-FE-011).     |
| `api/combatApi.ts`                   | API boundary of the feature (delegates to the Hub client).   |
| `api/combatHub.ts`                   | Combat Hub client and wire-to-screen mapping.                |
| `combatRules.ts`                     | Targets, gauges replay, item and log texts. Pure.            |
| `combatSprites.ts`                   | Animated sprites of the heroes and of each monster type.     |
| `composables/useCombat.ts`           | Fight state, command steps, replay beat by beat, resync.     |
| `composables/useBattleStage.ts`      | The stage: stances, placements, effects, shakes, timings.    |
| `composables/useMotionPreference.ts` | Full or reduced animations: system default, player choice.   |
| `combatChoreography.ts`              | How each beat is staged: run in, strike, react, run back.    |
| `components/CombatEffect.vue`        | Slash, claws, fireball, frost, heal, shield, smoke (CSS).    |
| `components/CombatScene.vue`         | The room (dungeon tiles) and the fighters in their slots.    |
| `components/CombatFighter.vue`       | One fighter: sprite, name, level, odds, gauges, numbers.     |
| `components/CombatCommandPanel.vue`  | The parchment: party gauges, commands, last log line.        |
| `components/CombatEffects.vue`       | The active buffs and debuffs of a hero, with the turns left. |

The room reuses the Dungeon feature's tiles (`features/dungeon/tiles/tileset.ts`) so the
fight happens in the same stones as the floor around it. Data only is imported.

### Staging

The events of an action are grouped into beats (`groupIntoBeats`): an action and the
hits, heals and knock-outs it caused. Each beat is a choreography: a melee attacker runs
to its target (a CSS transition on its position), strikes, the target flashes and
recoils under the slash or the claws, the numbers pop, then the attacker runs back. A
spell gathers a magic circle under its caster, then a fireball flies across the room, or
a ring of frost bursts over every monster. Heavy hits shake the board, knocked-out
monsters flicker and melt into smoke, the party cheers on a victory.

Monsters faster than every hero play before the first command: the service resolves
their blows when it creates the fight, and the screen stages them on arrival
(`openingGauges`). So does a player who arrives a moment after the one who opened the
fight: during the first round, the screen stages the whole log from its start.

Every state Combat pushes carries the whole log, and the screen stages the blows it has
not shown yet (by `sequence`): a teammate's action, the monsters after a passed turn. A
push received while a beat plays waits for the end of it.

Animations follow `prefers-reduced-motion` by default (ADR-FE-015), and the
"Animations" switch in the HUD lets the player choose: many systems turn reduced motion
on without the player knowing. Reduced, the same beats play four times faster, without
runs or shakes.

### Reading the fight

- **Gauges:** HP and mana over every hero, HP alone over the monsters, none once knocked
  out. The HP bar is green above 50 %, yellow above 20 %, then red (`hpTone`), on the
  board and in the party list alike. They follow the replayed `gauges`, not the snapshot.
- **Name and level:** over every fighter still standing, e.g. `Cave Goblin Lv 3`.
- **Odds:** badges over the name, sent by the service and never computed here. Over a
  monster: a burst with its chance of a critical blow, a curved arrow with its chance to
  dodge the blow of the active hero, a shield with the active hero's chance to dodge its
  blow (`Critical 15%, dodge 8%, you dodge 6%` for screen readers, `describeOdds`). Over
  a hero: the burst alone. A value the service does not send has no badge. During a
  replay both dodge chances stay those of the hero who struck.
- **XP:** a bar under the gauges of each hero of the panel, by `externalId`, and what a won
  fight gave in the end-of-fight dialog: `+118 XP`, `Level up!`, or `XP on its way…` after
  15 seconds. Read and followed by the Player feature (`useHeroProgress`); without an answer
  the fight is played as usual.
- **Items:** "Object" lists everything the hero carries, with what each item gives to this
  hero (`describeItem`, e.g. `+25 HP`).
- **Blocked items:** greyed out beside a red cross, with the reason in words
  (`itemBlockReason`): `None left`, `No usable effect`, `HP already full` or
  `Mana already full`. They are `aria-disabled`, not `disabled`: the keyboard and screen
  readers still reach the reason, and a click does nothing. The service has the last word.

### Light and "shaders" (CSS and SVG only)

ADR-FE-005/006 rule out Canvas and WebGL, so the post-processing is done with CSS
blending and SVG filters, all in `components/`:

| Effect                             | How                                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Torchlight, vignette, colour grade | `CombatAtmosphere.vue`: a cool shade multiplied over the room, warm pools added with `screen`, flickering |
| Dust and embers                    | `CombatAtmosphere.vue`: a few dozen DOM particles, CSS keyframes                                          |
| Flame wobble                       | `#combat-heat` (`CombatFilters.vue`): animated `feTurbulence` + `feDisplacementMap` on torches and fire   |
| Bloom                              | `#combat-bloom`: a blurred, saturated copy merged under the effect, with `mix-blend-mode: screen`         |
| Casting glow                       | `#combat-glow-edge`: a dilated, blurred outline                                                           |
| Dissolve of a beaten monster       | a noise mask per fighter (`CombatFighter.vue`), its threshold animated once with SMIL                     |
| Critical hit                       | rays, a shockwave bending the room (`backdrop-filter`), a hit-stop, the camera punching in                |

The layers of the scene carry no `z-index`: one would make an isolated group, and the
light could no longer blend with the room. The camera (`combat-scene__camera`) is the
single isolated group; elements inside stack themselves (fighters by row, light at 800,
effects at 900).

The service adds critical hits (x1.5, `isCritical`; `criticalChance` per fighter) and dodges (`Missed`, 3 to
20 % from the speed gap); the turn order of the round shows at the top
(`CombatTurnOrder.vue`).

### Sprites

Monsters use the art team's sheets already in the repository (slimes and bats of
`objects.png`, `placeholder_mob.png`), one look per monster type in `MONSTER_LOOKS`.
Giving a type its own animated sheet is one entry there.

### Test coverage

| Level     | File                               | What it proves                                                                              |
| --------- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| Unit      | `tests/combatRules.spec.ts`        | Active hero, targets per action, gauge replay, HP tones, item texts and block reasons, log. |
| Component | `tests/CombatFighter.spec.ts`      | Gauges, name, level and odds over a fighter, label of a target.                             |
| Component | `tests/CombatPageXp.spec.ts`       | XP in the panel and at the end of a fight: late, never there, level gained, defeat.         |
| Component | `tests/CombatCommandPanel.spec.ts` | Commands, party gauges, item list, a blocked item deaf to clicks.                           |
