# In-game leaderboard

Open **Leaderboard** in the authenticated header or press **L** while exploring. The dialog blocks movement and closes if a party encounter takes priority. The anonymous header links directly to the public site.

## Ranking and navigation

The dialog reads `GET /api/leaderboard/v1/heroes` through the authenticated gateway. Search by hero or player name, select a class, period or sort and browse pages of 50. Changing a filter or submitting a new search returns to page one. The service supplies ranks, the sortable catalogue, the matching count and the player's matching heroes in `me`, including those outside the current page. If the last page disappears after a refresh, the dialog requests the last valid page.

The full leaderboard and personal achievements open in new tabs under `NUXT_PUBLIC_PUBLIC_SITE_URL`, preserving the game. The ranking link carries the period, sort and class. It includes the page only when no search is active. Search text stays out of links and tab storage. The UI never exposes internal player IDs or gateway error details.

## Publication and accuracy

Both tables use the same publication. Week and season views show the period's score and XP alongside the hero's career level. Results with inconsistent period or page metadata are rejected. Live XP can include more recent fights. Coverage warnings distinguish partial publications from complete ones. A dash indicates missing or invalid values, an uncovered metric or a win rate without a run. Published zeroes remain visible.

French browser locales use French labels and number formats. Other locales use English. A new sortable metric uses the service label until its translation is added.

While visible, the dialog refreshes 30 seconds after each completed read, on returning to the tab and on manual refresh. A failed refresh retains the previous publication with a warning. A filter change discards it immediately. New requests and dialog closure cancel in-flight reads. Only the class, period and sort survive in tab storage. A saved sort rejected by the service or removed from the catalogue falls back to score once.

Run `npm run test:unit -- app/features/leaderboard` for component coverage.
