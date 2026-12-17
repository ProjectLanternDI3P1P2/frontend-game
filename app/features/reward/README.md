# Reward feature

This feature owns the presentation of rewards received by the player. Chest
interaction rules remain in Dungeon: the frontend calls Dungeon, Dungeon validates
and persists the opening, then synchronously asks Reward for the immutable loot.

`components/ChestLootModal.vue` displays the loading, error, replay and item states
returned by that flow. Opening goes through Dungeon only; once the loot is shown, the
**Take the loot** button claims it into the opening player's hero inventory
(`POST /api/rewards/v1/heroes/{heroId}/runs/{runId}/chests/{chestId}/claim`). The
claim is idempotent and the hero's first chest creates the bag.

Dungeon resolves the authenticated subject against the run's roster. Reward records the
opener under the chest generation lock. Only this hero receives a claim action, and
Reward verifies ownership and opener identity again on every claim. Closing the modal
without taking the loot leaves it available to the opener while the chest is in reach.
A development run without a roster can preview the loot.

A chest request dropped because an earlier move
was refused closes the modal, a request that does not answer within 15 s turns into
"Retry", and closing the modal gives the keyboard focus back to the board.

## Marketplace

From the active dungeon, choose **Marketplace** or press **B** on the board.
The modal requests `GET /api/rewards/v1/marketplace/listings` with the current
player session on open, refresh and retry. Reward returns the active listings.
Players can search by item, category or rarity and sort by price locally.
The browser does not submit purchases or sales.

The board is inert while browsing. Escape or **Back to dungeon** restores board
focus. Chest interactions, encounters and ended runs prevent opening the market.
Closing or leaving the page cancels pending reads.

## Hero inventory (US-INV-01, 05 to 09)

> **Owner squad:** Rewards

### Purpose

Shows a hero's bag (items, consumables, rarity, state, equipped slot, capacity)
and lets the player equip, unequip, remove and use items. The Reward service
decides every rule; the screen only offers what makes sense and shows the
reason of a refusal.

### Routes

| Route                                         | Rendering                      | Why                                                                                                    |
| --------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `/players/:playerId/heroes/:heroId/inventory` | CSR (covered by `/players/**`) | Authenticated, personal, mutable game state with no SEO value (ADR-FE-004, `docs/rendering-modes.md`). |

### APIs consumed

| Call           | Gateway route                                              | Resolved at |
| -------------- | ---------------------------------------------------------- | ----------- |
| Read inventory | `GET /api/rewards/v1/heroes/{heroId}/inventory`            | Client      |
| Equip          | `PUT .../items/{itemId}/equipment` `{ slotId }`            | Client      |
| Unequip        | `DELETE .../items/{itemId}/equipment`                      | Client      |
| Remove         | `DELETE .../items/{itemId}`                                | Client      |
| Use consumable | `POST .../items/{itemId}/consume` `{ idempotencyKey }`     | Client      |
| Claim chest    | `POST heroes/{heroId}/runs/{runId}/chests/{chestId}/claim` | Client      |

`capacity`, `equippedSlots` and `compatibleSlots` (and `stats`, the bonuses an item gives once
equipped: ATTACK, DEFENSE, MAX_HP, MAX_MANA, SPEED) come from the Reward
inventory read model extension (reward-backend ADR-0037). Older Reward versions
omit them: the screen then hides the counters and the equip action.

### The bag and the hero

- `HeroInventoryView.vue` lays the bag out in squares (`ItemSlot.vue`), one per unit of
  capacity: the potions apart, and vials with the items, as Reward counts them. A worn item
  moves to the hero's slots and leaves a faint drawing in the square it still takes.
- `itemLooks.ts` decides what an item looks like, from its type, name and rarity: its icon,
  and the piece of the art it puts on the hero (`EquippedHero.vue`, on the hero sheet and
  here). Rings and amulets glint. The dungeon and the fights do not draw this equipment.
- `HeroEffect.vue` plays a burst on the hero once Reward has accepted the use of a
  consumable: red for health, blue for mana, and one of its own for each other effect.
- The icons are drawn by `scripts/item-icons/build.py` from the sheets the hero wears. To
  add one, draw it there, then give it its cell in `itemLooks.ts`.

### Behaviour worth knowing

- **Server authority (ADR-FE-008):** after every action — success, refusal or
  uncertain outcome — the inventory is re-read; nothing is patched locally.
- **Uncertain outcome:** network error, timeout or 5xx is never shown as a
  failure; the player is told to check the refreshed list.
- **Refresh failure** keeps a read-only copy of the previous list with a retry button
  for transient errors. Only `INVENTORY_NOT_CREATED` indicates a hero without a bag.
- **No double submission:** one action at a time; buttons are busy/disabled.
- **Idempotent use:** each "Use" sends a fresh idempotency key, so a replayed
  request never consumes twice.
- **Removal** needs a second, explicit click.
- **Full bag:** the `INVENTORY_CAPACITY_INSUFFICIENT` code is turned into a clear
  message.

### Test coverage

| Level | File                                | What it proves                                                       |
| ----- | ----------------------------------- | -------------------------------------------------------------------- |
| Unit  | `tests/inventoryRules.spec.ts`      | Offered actions, free-slot choice, error messages                    |
| Unit  | `tests/inventoryApi.spec.ts`        | Routes, identifier encoding, idempotency key                         |
| Unit  | `tests/useHeroInventory.spec.ts`    | Load states, re-read after actions, uncertain outcome, double click  |
| Unit  | `tests/InventoryItemDetail.spec.ts` | Display, equip slot, removal confirmation, reserved and locked items |
| Unit  | `tests/HeroInventoryView.spec.ts`   | Squares, worn slots, double click, effect only once accepted         |
| Unit  | `tests/itemLooks.spec.ts`           | Every worn piece exists in the art, effects by consumable            |
