# End of expedition

Winning or losing a dungeon opens a full-screen result animation, followed after
at least 2.6 seconds by the run recap, once all results are confirmed. **View recap**
or Escape can skip the animation, never the data-readiness check. Reduced-motion
preferences skip the animation and still wait for the full report. An abandoned
run uses a neutral result.

The recap combines confirmed service data:

- Dungeon: floor reached, bosses cleared, exploration turns and the original roster.
- Combat: all recorded fights of the run, damage dealt/taken, effective healing,
  enemies defeated (boss / sub-boss / ordinary), rounds, critical hits, attacks,
  abilities, items and mana restored in combat. Each hero also shows damage and healing.
- Player: the session heroes' names, classes, appearances and confirmed end time.
- Leaderboard: each hero's current level and XP bar, plus XP credited specifically
  for this run. Every expected combat credit must be settled, including confirmed
  zero-XP exclusions. The final loot read happens after XP settlement.
- Rewards: awarded loot, rarity, quantities and recipients. Shared rewards count
  one copy per recipient; consumed items remain part of the awarded-loot history.

The party section includes knocked-out heroes and marks departed heroes separately.
No account nicknames are invented: the displayed names are the heroes' names.
Party XP is the sum of per-hero credits, rather than a last-combat reward. Current
level/XP bars can evolve if an old run is reopened after another expedition.
The report is published atomically after the session is terminal, Combat has
finished, every hero has valid progress, all expected XP decisions have settled,
and the final loot read succeeds. There is no manual refresh button or timeout
that reveals incomplete data. Failed or pending reads retry automatically with
a capped delay. While waiting, the result screen says **Preparing your recap…**
and keeps **Back to camp** available. Gold and unsupported
enemy tiers are not inferred from inventory or lifetime statistics.

**Back to camp** returns directly to camp. It does not send an abandon command: Dungeon
has already ended the run. The report also opens after reloading a completed run
or returning from its final combat. The background cannot receive gameplay or
keyboard focus while the report is open.

## Quick visual check

With the game frontend running, open
<http://localhost:3000/game/demo/run-end> (also linked from the component library).
The three preview buttons use sample data; they do not start or modify a run.
Back to camp returns to camp, or to sign-in when signed out.

1. Choose **Preview victory**: a gold trophy and rising sparks announce Victory,
   then the complete sample recap appears with all four floors cleared.
2. Choose **Preview defeat**: the red sword and falling ashes announce Defeat.
   Skip with **View recap** or Escape. Only the first boss is cleared and the
   party has no hero standing. Check the combat totals, loot, four hero cards, XP bars and run XP gains.
3. Check at 375 × 667: scroll the report and use **Back to camp**. There should be no
   horizontal page overflow and the action remains reachable.
4. Enable the system's reduced-motion preference (or the remembered combat
   animation preference), then preview again: the ready sample recap appears immediately.
5. Choose **Preview abandonment**: the neutral recap appears without a win or
   defeat animation.

## Real run

Sign in, select a hero and start a solo or multiplayer run. After defeating the
last boss, use **Continue** on the combat result: the dungeon shows the victory
sequence and recap. A party wipe shows the defeat sequence in the same way.
In multiplayer, a knocked-out hero can still see the party's final result.

Check the metrics against the run, reload its URL, and use **Back to camp** to return to
camp. The board and its original Leave button should not be needed. An owner
abandoning a multiplayer run should show the neutral report to the other members.

## Automated checks

```sh
npm run lint
npm run typecheck
npm run test:unit
```

`DungeonRunOutcome.spec.ts` covers the animation/recap transition, skip, focus,
reduced motion, data scope, repeated snapshots, and timer cleanup.
`DungeonPageOutcome.spec.ts` covers terminal snapshots, reloads, blocked gameplay,
ambience, navigation without abandonment and retry after a navigation failure. It
also mounts the actual result screen through the dungeon page and checks that
loaded statistics, loot, hero names and XP only appear after the readiness signal.
The composable tests also cover delayed and failed reads, waiting beyond the old
15-second deadline, confirmed zero-XP exclusions and cancellation on leaving.

## Service rollout

The detailed report requires the Combat run-summary endpoint and Leaderboard's
optional `runId` filter on hero progress. Deploy these backends before the frontend.
The gateway must route `/api/v1/combats/runs/` to Combat; local Compose configuration
and the GitOps Combat ingress carry this route with the existing authentication.
After changing local routes, reload the gateway with
`docker compose -f compose.dev.yaml restart traefik` so its active routing table
includes the new endpoint.
If a service cannot confirm its data, the result stays on the preparation screen
with automatic retries and Back to camp remains usable. No schema migration or new gRPC package is required.
