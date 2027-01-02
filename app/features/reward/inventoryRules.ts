/**
 * Hero inventory — pure presentation rules (ADR-FE-012): no framework, no I/O.
 *
 * They only decide what the screen OFFERS. Whether an action is allowed is
 * always decided by the Reward service (ADR-FE-008); a refused action is shown
 * with the reason the service returned.
 */
import {
  FeedbackTone,
  InventoryAction,
  type CapacityUsage,
  type InventoryFeedback,
  type InventoryItem,
  type InventoryItemEffect,
  type InventoryItemStat,
  type InventorySlot,
} from "./types";
import { normalizeRarity } from "../rewards/rewardRules";
import { ItemRarity } from "~/shared/ui/ui.types";
import { GatewayError } from "~/shared/utils/gateway";

/** Machine-readable code returned by Reward when the bag is full. */
export const CAPACITY_ERROR_CODE = "INVENTORY_CAPACITY_INSUFFICIENT";

const RARITY_TONES: Record<string, ItemRarity> = {
  common: ItemRarity.COMMON,
  uncommon: ItemRarity.UNCOMMON,
  rare: ItemRarity.RARE,
  epic: ItemRarity.EPIC,
  legendary: ItemRarity.LEGENDARY,
};

/** Maps a catalogue rarity label to a design-system tone; unknown labels stay neutral. */
export function rarityTone(rarity: string): ItemRarity {
  return RARITY_TONES[normalizeRarity(rarity)] ?? ItemRarity.COMMON;
}

/** Turns `RIGHT_HAND` or `JEWELRY_1` into `Right hand` / `Jewelry 1`. */
export function slotLabel(slotName: string): string {
  const words = slotName.toLowerCase().split("_").filter(Boolean);
  if (words.length === 0) return slotName;
  const sentence = words.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/** Out of a fight only these effects apply: vials and regeneration need turns. */
export function worksOutOfFight(item: InventoryItem): boolean {
  return (item.effects ?? []).some(({ effect }) =>
    ["RESTORE_HP", "RESTORE_MANA"].includes(effect),
  );
}

/**
 * Charges a flask gets back at each entry, or null for any other item or an unknown class.
 * ponytail: copy of Reward's `Flasks.ChargesFor`; send it with the item if the two drift.
 */
export function flaskCharges(
  item: Pick<InventoryItem, "name">,
  classCode: string | null | undefined,
): number | null {
  if (!classCode) return null;
  const mage = classCode.toLowerCase() === "mage";
  if (item.name === "Life Flask") return mage ? 3 : 4;
  if (item.name === "Moonlight Flask") return mage ? 2 : null;
  return null;
}

/** The hero's gauges during a run, to tell a potion that would do nothing now. */
export interface HeroGaugeLevels {
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
}

/**
 * Why drinking this potion now would do nothing, or null. Dungeon refuses it then and the
 * potion stays in the bag: guidance from the gauges on screen, the service still decides.
 * An empty flask stays in the bag until the next entry; unknown gauges block nothing else.
 */
export function drinkBlockReason(
  item: InventoryItem,
  gauges: HeroGaugeLevels | null,
): string | null {
  if (item.quantity <= 0) return "Empty";
  if (!gauges) return null;
  const gives = (effect: string) =>
    (item.effects ?? []).some((e) => e.effect === effect);
  const hp = gives("RESTORE_HP");
  const mana = gives("RESTORE_MANA");
  if ((hp && gauges.hp < gauges.maxHp) || (mana && gauges.mana < gauges.maxMana))
    return null;
  if (hp && mana) return "HP and mana already full";
  if (hp) return "HP already full";
  return mana ? "Mana already full" : null;
}

/**
 * Actions the screen offers for one item. A reserved item offers none. A potion is drunk in
 * a run only: the HP are not kept outside. An item this hero cannot equip is not offered.
 */
export function availableActions(
  item: InventoryItem,
  isConsumable: boolean,
  inRun = false,
): InventoryAction[] {
  if (item.isReserved) return [];
  if (isConsumable)
    return inRun && worksOutOfFight(item)
      ? [InventoryAction.DRINK, InventoryAction.REMOVE]
      : [InventoryAction.REMOVE];
  if (item.isEquipped) return [InventoryAction.UNEQUIP];
  const actions: InventoryAction[] = [];
  if ((item.compatibleSlots ?? []).length > 0 && !item.equipBlockReason)
    actions.push(InventoryAction.EQUIP);
  actions.push(InventoryAction.REMOVE);
  return actions;
}

/**
 * The slot proposed first when equipping: a free compatible slot when there is
 * one (so equipping a second ring does not replace the first), else the first.
 */
export function defaultSlot(
  item: InventoryItem,
  allItems: readonly InventoryItem[],
): InventorySlot | null {
  const compatible = item.compatibleSlots ?? [];
  if (compatible.length === 0) return null;
  const occupied = new Set(
    allItems.flatMap((other) => (other.equippedSlots ?? []).map((slot) => slot.id)),
  );
  return compatible.find((slot) => !occupied.has(slot.id)) ?? compatible[0]!;
}

/** Equipment replaced by this choice, including both hands for a two-handed weapon. */
export function equipmentComparison(
  item: InventoryItem,
  slotId: string | undefined,
  allItems: readonly InventoryItem[],
) {
  const compatible = item.compatibleSlots ?? [];
  const selected = compatible.find((slot) => slot.id === slotId);
  if (!selected || allItems.some((other) => other.isEquipped && !other.equippedSlots))
    return;

  const twoHanded =
    item.twoHanded ??
    (item.visualKey !== "shortbow" &&
      ["TWO_HANDED_SWORD", "BOW", "SPEAR", "HALBERD"].includes(
        item.type.trim().toUpperCase(),
      ));
  const slots = twoHanded ? compatible : [selected];
  // Keep the cards in slot order even when the bag is sorted by item name.
  const replaced: InventoryItem[] = [];
  const emptySlots: InventorySlot[] = [];
  for (const slot of slots) {
    const worn = allItems.find(
      (other) =>
        other.id !== item.id &&
        other.isEquipped &&
        other.equippedSlots?.some(({ id }) => id === slot.id),
    );
    if (!worn) emptySlots.push(slot);
    else if (!replaced.includes(worn)) replaced.push(worn);
  }
  return {
    slots,
    replaced,
    emptySlots,
    differences: equipmentBonusDifferences(item, replaced),
  };
}

/** Flat bonuses and percentage bonuses are compared in separate units. */
function equipmentBonusDifferences(
  item: InventoryItem,
  replaced: readonly InventoryItem[],
) {
  if (!item.stats || replaced.some((other) => !other.stats)) return null;

  const differences = new Map<string, InventoryItemStat>();
  const changes = [
    ...item.stats,
    ...replaced.flatMap((other) =>
      (other.stats ?? []).map((stat) => ({ ...stat, value: -stat.value })),
    ),
  ];
  for (const change of changes) {
    const stat = change.stat.toUpperCase();
    const type = change.type.toUpperCase();
    if ((type !== "FLAT" && type !== "PERCENT") || !Number.isFinite(change.value))
      continue;
    const key = `${stat}:${type}`;
    differences.set(key, {
      stat,
      type,
      value: (differences.get(key)?.value ?? 0) + change.value,
    });
  }
  return [...differences.values()]
    .map((stat) => ({ ...stat, value: Number(stat.value.toFixed(2)) }))
    .filter(({ value }) => value !== 0);
}

export function isFull(usage: CapacityUsage): boolean {
  return usage.used >= usage.limit;
}

function problemCode(error: GatewayError): string | undefined {
  const details = error.details as { code?: unknown } | undefined;
  return typeof details?.code === "string" ? details.code : error.code;
}

/**
 * Explains a failed action. An uncertain outcome (network, timeout, 5xx) is
 * never presented as a failure: the inventory is re-read and the player is told
 * to check it (ADR-FE-008).
 */
export function describeActionError(error: unknown): InventoryFeedback {
  if (!(error instanceof GatewayError)) {
    return {
      tone: FeedbackTone.DANGER,
      message: "Something went wrong. Please try again.",
    };
  }
  if (error.isOutcomeUncertain) {
    return {
      tone: FeedbackTone.WARNING,
      message:
        "We could not confirm the result. Check the refreshed inventory before trying again.",
    };
  }
  if (problemCode(error) === CAPACITY_ERROR_CODE) {
    return {
      tone: FeedbackTone.DANGER,
      message: "Your inventory is full. Remove an item to make room, then try again.",
    };
  }
  if (error.status === 404) {
    return {
      tone: FeedbackTone.WARNING,
      message: "This item is no longer available. Check the inventory.",
    };
  }
  if (error.status === 403) {
    return {
      tone: FeedbackTone.DANGER,
      message: "You cannot manage this hero's inventory.",
    };
  }
  return { tone: FeedbackTone.DANGER, message: error.message };
}

/** Message for a failed initial load. */
export function describeLoadError(error: unknown): string {
  if (error instanceof GatewayError) {
    if (error.status === 404) return "This inventory is unavailable.";
    if (error.status === 401 || error.status === 403) {
      return "You are not allowed to see this inventory.";
    }
    if (error.isOutcomeUncertain) {
      return "The inventory service is not reachable right now. Try again in a moment.";
    }
    return error.message;
  }
  return "The inventory could not be loaded.";
}

/* ------------------------------------------------------------------ */
/* Item stats (Reward ItemStatRules: the stats Combat fights with)      */
/* ------------------------------------------------------------------ */

const STAT_LABELS: Record<string, string> = {
  ATTACK: "Attack",
  DEFENSE: "Defense",
  MAX_HP: "HP",
  MAX_MANA: "Mana",
  SPEED: "Speed",
  MAGIC_POWER: "Spell power",
  CRIT_CHANCE: "Critical chance",
  CRIT_DAMAGE: "Critical damage",
  HP_REGEN: "HP per turn",
  MANA_REGEN: "Mana per turn",
  EXECUTION: "Damage vs. ≤30% HP",
  BLOCK_CHANCE: "Block chance",
  BLOCK_POWER: "Damage blocked",
  DODGE: "Dodge",
  LIFE_STEAL: "Life steal",
  MANA_COST_REDUCTION: "Mana cost reduction",
  PENETRATION: "Armor penetration",
};

interface EquipmentStatBonus {
  source: string;
  value: number;
}

export interface EquipmentStatBreakdown {
  total: number;
  base: number;
  flat: EquipmentStatBonus[];
  percent: EquipmentStatBonus[];
}

type StatSource = Pick<InventoryItem, "name" | "equippedSlots" | "stats">;
function weaponDamageSource(equipped: readonly StatSource[]): string {
  const weapon = equipped.find((item) =>
    item.equippedSlots?.some(({ name }) => name === "RIGHT_HAND"),
  );
  return weapon ? `Weapon damage from ${weapon.name}` : "Weapon damage";
}

/** Same calculation as Combat's EffectiveStatsCalculator, before temporary effects. */
export function equipmentStatBreakdown(
  base: number,
  code: string,
  equipped: readonly StatSource[],
  weaponBaseDamage = 0,
): EquipmentStatBreakdown {
  const flat: EquipmentStatBonus[] = [];
  const percent: EquipmentStatBonus[] = [];
  let flatSum = 0;
  let percentSum = 0;
  if (weaponBaseDamage > 0) {
    flat.push({ source: weaponDamageSource(equipped), value: weaponBaseDamage });
  }
  for (const item of equipped) {
    let itemFlat = 0;
    let itemPercent = 0;
    for (const { stat, type, value } of item.stats ?? []) {
      if (stat.toUpperCase() !== code || !Number.isFinite(value)) continue;
      switch (type.toUpperCase()) {
        case "FLAT":
          flatSum += value;
          itemFlat += value;
          break;
        case "PERCENT":
          percentSum += value;
          itemPercent += value;
          break;
      }
    }
    if (itemFlat) flat.push({ source: item.name, value: itemFlat });
    if (itemPercent) percent.push({ source: item.name, value: itemPercent });
  }
  const value =
    (Math.max(0, base + weaponBaseDamage + flatSum) * Math.max(0, 100 + percentSum)) /
    100;
  return { total: Math.min(2_147_483_647, Math.round(value)), base, flat, percent };
}

const POINT_STATS = new Set([
  "CRIT_CHANCE",
  "CRIT_DAMAGE",
  "LIFE_STEAL",
  "ACCURACY",
  "EXECUTION",
  "BLOCK_CHANCE",
  "BLOCK_POWER",
  "DODGE",
  "THORNS",
  "MANA_COST_REDUCTION",
  "HEALING_POWER",
  "HEALING_RECEIVED",
  "STATUS_RESISTANCE",
  "EFFECT_DURATION",
]);

export function statName(code: string): string {
  const key = code.toUpperCase();
  return (
    STAT_LABELS[key] ?? key.charAt(0) + key.slice(1).toLowerCase().replaceAll("_", " ")
  );
}

export function statUnit(code: string, type = "FLAT"): string {
  return type.toUpperCase() === "PERCENT" || POINT_STATS.has(code.toUpperCase())
    ? "%"
    : "";
}

export function statAmount({ stat, value, type }: InventoryItemStat): string {
  return (value < 0 ? "−" : "+") + Math.abs(value) + statUnit(stat, type);
}

/** "Attack +6", "Speed −1", "Defense +10%". Unknown stats keep a readable code. */
export function statLabel(stat: InventoryItemStat): string {
  return `${statName(stat.stat)} ${statAmount(stat)}`;
}

const EFFECT_LABELS: Record<string, (amount: string) => string> = {
  RESTORE_HP: (amount) => `Restores ${amount} HP`,
  RESTORE_MANA: (amount) => `Restores ${amount} MP`,
  REGEN_HP: (amount) => `+${amount} HP per turn`,
  BUFF_ATTACK: (amount) => `+${amount} attack`,
  BUFF_DEFENSE: (amount) => `+${amount} defense`,
};

/** "Restores 25% HP", "+20% attack for 3 turns"; null for an effect the screen does not know. */
export function effectLabel(effect: InventoryItemEffect): string | null {
  const label = EFFECT_LABELS[effect.effect];
  if (!label) return null;
  const turns = effect.durationTurns;
  const unit = turns === 1 ? "turn" : "turns";
  const duration = turns > 0 ? ` for ${turns} ${unit}` : "";
  return (
    label(`${effect.value}${effect.valueType === "PERCENT" ? "%" : ""}`) + duration
  );
}

/** Explains why the loot of a chest could not be put in the hero's bag. */
export function describeClaimError(error: unknown): string {
  if (error instanceof GatewayError) {
    if (problemCode(error) === CAPACITY_ERROR_CODE)
      return "Your inventory is full: make room, then take the loot again.";
    if (error.status === 404) return "This chest is unavailable for this hero.";
    if (error.status === 401 || error.status === 403)
      return "This hero's bag cannot be filled from this account.";
    if (error.isOutcomeUncertain)
      return "We could not confirm the loot was taken. Check the inventory, or try again: it is never given twice.";
    return error.message;
  }
  return "The loot could not be taken.";
}
