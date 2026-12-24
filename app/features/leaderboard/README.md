# In-game leaderboard

Open **Leaderboard** from the authenticated header or press **L** while exploring. The dialog blocks movement and closes if a party encounter takes priority. The anonymous header still links to the public site.

The modal reads `GET /api/leaderboard/v1/heroes` on opening and after every filter change. Page one includes 50 heroes and the separate `me` collection. Both are ranked by the service for the same publication, class, period and statistic. The HUD uses the server's ranks and catalogue, including for heroes outside the top 50. Live combat XP can be newer. Period results without matching metadata are rejected to prevent presenting lifetime scores as weekly or seasonal ranks.

Requests use the authenticated gateway, disable HTTP caching and are cancelled on filter changes and close. Only the selected filters survive in tab storage. The UI never exposes identifiers or gateway error details.

Run `npm run test:unit -- app/features/leaderboard` for component coverage.
