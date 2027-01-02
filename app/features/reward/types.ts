export type ChestLootDifficulty = "NORMAL" | "HARD";

export interface ChestLootItem {
  itemId: string;
  name: string;
  rarity: string;
  quantity: number;
  visualKey?: string | null;
  /** Catalogue category; older Dungeon versions may omit it. */
  type?: string;
}

/** Immutable Reward snapshot returned through Dungeon after a chest interaction. */
export interface ChestLootResult {
  rewardId: string;
  dungeonRunId: string;
  chestId: string;
  floor: number;
  difficulty: ChestLootDifficulty;
  alreadyGenerated: boolean;
  /** Only present when the caller's participant is the original opener. */
  openerHeroId?: string | null;
  alreadyClaimed?: boolean;
  reservedForAnotherHero?: boolean;
  items: ChestLootItem[];
}

export type ChestLootStatus = "loading" | "success" | "error";

/** State of the Reward-owned modal for one Dungeon chest interaction. */
export interface ChestLootInteraction {
  chestElementId: string | number;
  status: ChestLootStatus;
  result: ChestLootResult | null;
  errorMessage: string | null;
}

/* ------------------------------------------------------------------ */
/* Hero inventory — mirror of GET /api/rewards/v1/heroes/{id}/inventory */
/* (ADR-FE-011: hand-written, versioned public contract).               */
/* ------------------------------------------------------------------ */

/** An equipment slot, identified by the id the equip command expects. */
export interface InventorySlot {
  id: string;
  name: string;
}

export interface WeaponScaling {
  strength: number;
  agility: number;
  intelligence: number;
  magical: boolean;
}

export interface EquipmentSet {
  code: string;
  name: string;
  pieces: { code: string; name: string }[];
  bonuses: InventoryItemStat[];
  power: { name: string; description: string };
}

export interface InventoryItem {
  catalogueCode?: string | null;
  equipmentSet?: EquipmentSet | null;
  baseDamage?: number;
  power?: {
    catalogueCode?: string;
    name: string;
    description: string;
    operation: string;
    amount: number;
  } | null;
  scaling?: WeaponScaling | null;
  twoHanded?: boolean;
  id: string;
  visualKey?: string | null;
  type: string;
  name: string;
  rarity: string;
  state: string;
  quantity: number;
  isEquipped: boolean;
  isReserved: boolean;
  /** Added in the inventory contract extension; absent on older Reward versions. */
  equippedSlots?: InventorySlot[];
  compatibleSlots?: InventorySlot[];
  /** Bonuses the item gives once equipped; absent on older Reward versions. */
  stats?: InventoryItemStat[];
  /** Item sheet; absent on older Reward versions. */
  description?: string | null;
  levelRequired?: number;
  /** What a consumable gives; empty for other items. */
  effects?: InventoryItemEffect[];
  /** Why this hero cannot equip the item (`Requires level 5`), or null. */
  equipBlockReason?: string | null;
}

/** One effect of a consumable. */
export interface InventoryItemEffect {
  /** RESTORE_HP, RESTORE_MANA, REGEN_HP, BUFF_ATTACK, BUFF_DEFENSE */
  effect: string;
  /** FLAT or PERCENT. */
  valueType: string;
  value: number;
  /** 0 for an immediate effect. */
  durationTurns: number;
}

/** One bonus of an item, named like the stats Combat fights with. */
export interface InventoryItemStat {
  /** ATTACK, DEFENSE, MAX_HP, MAX_MANA, SPEED… */
  stat: string;
  value: number;
  /** FLAT (added as is) or PERCENT. */
  type: string;
}

/** POST /api/rewards/v1/heroes/{heroId}/runs/{runId}/chests/{chestId}/claim */
export interface ClaimChestContentsResult {
  chestId: string;
  state: string;
  items: { itemInstanceId: string; itemId: string; quantity: number }[];
  /** The chest was already emptied (by this hero or a teammate): nothing new was added. */
  alreadyEmpty: boolean;
}

export interface CapacityUsage {
  used: number;
  limit: number;
}

export interface InventoryCapacity {
  items: CapacityUsage;
  potions: CapacityUsage;
}

export interface HeroInventory {
  heroId: string;
  items: InventoryItem[];
  consumables: InventoryItem[];
  /** Base damage of the right-hand weapon, or zero when unarmed. */
  activeWeaponBaseDamage?: number;
  /** Absent on older Reward versions: the screen then hides the counters. */
  capacity?: InventoryCapacity | null;
}

export enum InventoryLoadStatus {
  LOADING = "loading",
  READY = "ready",
  /** The hero has no inventory yet (404): shown as an empty bag, not an error. */
  EMPTY = "empty",
  ERROR = "error",
}

export enum InventoryAction {
  EQUIP = "equip",
  UNEQUIP = "unequip",
  REMOVE = "remove",
  /** During a run only. */
  DRINK = "drink",
}

export enum FeedbackTone {
  SUCCESS = "success",
  WARNING = "warning",
  DANGER = "danger",
}

export interface InventoryFeedback {
  tone: FeedbackTone;
  message: string;
}

/** Makes the hero of the run drink a potion. Never rejects: the answer says what is known. */
export type DrinkPotion = (item: InventoryItem) => Promise<InventoryFeedback>;

export interface ActiveMarketplaceListing {
  id: string;
  itemInstanceId: string;
  itemName: string;
  category: string;
  rarity: string;
  quantity: number;
  price: number;
  sellerId: string;
}
