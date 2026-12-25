# In-game leaderboard

Open **Leaderboard** in the authenticated header or press **L** while exploring. The dialog blocks movement and closes if a party encounter takes priority. The anonymous header links directly to the public site.

## Ranking and navigation

The dialog reads `GET /api/leaderboard/v1/heroes` through the authenticated gateway. Search by hero or player name, select a class, period or sort and browse pages of 50. Changing a filter or submitting a new search returns to page one. The service supplies ranks, the sortable catalogue, the matching count and the player's matching heroes in `me`, including those outside the current page. If the last page disappears after a refresh, the dialog requests the last valid page.

The links below the ranking open the full leaderboard and personal achievements on the website under `NUXT_PUBLIC_PUBLIC_SITE_URL`. The ranking link carries the period, sort and class. It includes the page only when no search is active. Search text stays out of links and tab storage. The UI never exposes internal player IDs or gateway error details.

## Personal journal

Open **Statistics** or **Achievements** without leaving the dialog. The hero picker uses `GET /api/player/v1/me/heroes`, including heroes with no rank. It selects the current dungeon hero if owned, otherwise the selected roster hero or the first available hero. Changing this picker has no effect on the hero you play.

- **Statistics** reads `GET /api/leaderboard/v1/players/me/heroes/{heroId}/statistics/explorer?category=1&locale=en`. The response lists all 312 metrics in 17 families. Only the requested family carries readings. Search runs locally across the entire catalogue. Choose **View family** on a result to fetch its family and focus that metric. Each row identifies the scope (hero, account or wallet). Expand **Breakdown** for multiple readings. A measured zero, a partial measurement and an unavailable value have distinct presentations. Numeric strings retain the precision of large counters.
- **Achievements → Hero** reads `GET /api/leaderboard/v1/players/me/heroes/{heroId}/achievements`. Each hero has 36 common rules and eight additional rules once the service knows the hero's class. Class-specific cards name the class. The server supplies English titles and full conditions including thresholds. Local English copy covers the first 36 rules in older hero-only responses.
- **Achievements → Account** reads `GET /api/leaderboard/v1/players/me/achievements` independently of the roster. This view opens automatically for an empty roster and remains selectable during a roster outage. It includes 40 rules. Multi-class objectives show which of warrior, mage and shaman are complete. An empty `classProgress` array leaves all three pending. A null value omits this checklist.

The two achievement buttons show separate progress totals. Only `grantedAt` proves an unlock. A missing measurement leaves progression unavailable. Retired grants remain visible outside the active totals. Each view retains its search, status filter and sort order while the journal is open. **Rarest first** orders published rates from lowest to highest, with unknown and retired entries last. Rates refer to the current population of heroes or accounts. The rarest unlock for that scope is independent of filtering.

Opening **Achievements** fetches both publications when a hero is available. Switching between hero and account reuses them. **Refresh** reloads only the visible publication. Changing hero clears the hero achievement filters and readings while keeping the account publication intact. Leaving a view aborts outstanding reads. The client rejects responses with inconsistent scope, hero or family metadata. Closing the journal discards the selection and filters. Ranking refreshes pause during journal use.

## Publication and accuracy

Both tables use the same publication. Week and season views show the period's score and XP alongside the hero's career level. Results with inconsistent period or page metadata are rejected. Live XP can include more recent fights. Coverage warnings distinguish partial publications from complete ones. A dash indicates missing or invalid values, an uncovered metric or a win rate without a run. Published zeroes remain visible.

The ranking controls and number formats follow the browser locale. Statistics and achievement definitions use English copy. A new sortable metric uses the service label until its translation is added.

While visible, the ranking refreshes 30 seconds after each completed read, on returning to the tab and on manual refresh. A failed ranking refresh retains the previous publication with a warning. A filter change discards it immediately. New requests and dialog closure cancel in-flight reads. Only the class, period and sort survive in tab storage. A saved sort rejected by the service or removed from the catalogue falls back to score once.

Run `npm run test:unit -- app/features/leaderboard` for component coverage.
