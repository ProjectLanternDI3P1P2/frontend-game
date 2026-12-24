/** "NG+2" for dungeon level 3; empty at level 1 or when an older backend sends no level. */
export function newGamePlusLabel(dungeonLevel = 1): string {
  return dungeonLevel > 1 ? `NG+${dungeonLevel - 1}` : "";
}
