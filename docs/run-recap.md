# End of expedition

Winning or losing a dungeon opens a full-screen result animation, followed after
2.6 seconds by the run recap. **View recap** or Escape skips the animation.
Reduced-motion preferences open the recap immediately. An abandoned run opens a
neutral recap immediately as well.

The recap reads the authoritative Dungeon snapshot: floor reached, bosses defeated,
exploration turns and heroes still standing. Rooms explored and chests opened are
explicitly scoped to the last floor. The seed and dungeon NG+ rank identify the
expedition. No reward or XP total is estimated by the screen.

**Leave** returns directly to camp. It does not send an abandon command: Dungeon
has already ended the run. The report also opens after reloading a completed run
or returning from its final combat. The background cannot receive gameplay or
keyboard focus while the report is open.

## Quick visual check

With the game frontend running, open
<http://localhost:3000/game/demo/run-end> (also linked from the component library).
The three preview buttons use sample data; they do not start or modify a run.
Leave returns to camp, or to sign-in when signed out.

1. Choose **Preview victory**: a gold trophy and rising sparks announce Victory,
   then the recap appears with all four floors cleared.
2. Choose **Preview defeat**: the red sword and falling ashes announce Defeat.
   Skip with **View recap** or Escape. Only the first boss is cleared and the
   party has no hero standing.
3. Check at 375 × 667: scroll the report and use **Leave**. There should be no
   horizontal page overflow and the action remains reachable.
4. Enable the system's reduced-motion preference (or the remembered combat
   animation preference), then preview again: the recap appears immediately.
5. Choose **Preview abandonment**: the neutral recap appears without a win or
   defeat animation.

## Real run

Sign in, select a hero and start a solo or multiplayer run. After defeating the
last boss, use **Continue** on the combat result: the dungeon shows the victory
sequence and recap. A party wipe shows the defeat sequence in the same way.
In multiplayer, a knocked-out hero can still see the party's final result.

Check the metrics against the run, reload its URL, and use **Leave** to return to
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
ambience, navigation without abandonment and retry after a navigation failure.
