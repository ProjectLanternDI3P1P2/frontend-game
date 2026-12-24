import type { HeroAchievement } from "./api/leaderboardApi";
import { normalizeSearch } from "./journal";
import type { RankingLocale } from "./messages";

// English titles for the immutable v1 definitions. The service supplies the
// French titles, thresholds and grants. Conditions are keyed by the measured
// statistic, which can be shared by multiple achievement versions.
const definitions = new Map<string, [string, string, string]>([
  ["dungeons_started", ["First steps", "Dungeons started", "Donjons commencés"]],
  ["dungeons_completed", ["Victorious return", "Dungeons won", "Donjons remportés"]],
  ["games_completed", ["Veteran", "Games completed", "Parties terminées"]],
  ["total-xp", ["Experience earned", "Total XP", "XP totale"]],
  ["level", ["On the rise", "Level", "Niveau du héros"]],
  [
    "max_levels_per_award",
    [
      "Double level-up",
      "Levels gained from one XP award",
      "Niveaux gagnés en un seul gain d’XP",
    ],
  ],
  ["best_run_xp", ["XP harvest", "XP earned in one run", "XP gagnée en une partie"]],
  [
    "best_win_streak",
    ["On a roll", "Consecutive dungeon wins", "Donjons remportés d’affilée"],
  ],
  [
    "recovery_wins",
    [
      "Comeback",
      "Wins immediately after a defeat",
      "Victoires juste après une défaite",
    ],
  ],
  ["solo_wins", ["Lone explorer", "Solo dungeon wins", "Donjons remportés en solo"]],
  ["party_wins", ["Together", "Group dungeon wins", "Donjons remportés en groupe"]],
  [
    "full_party_wins",
    [
      "Everyone comes home",
      "Group wins with everyone standing",
      "Victoires en groupe avec tous les héros debout",
    ],
  ],
  [
    "last_survivor_wins",
    [
      "Last one standing",
      "Wins as the last survivor",
      "Victoires en tant que dernier survivant",
    ],
  ],
  [
    "winning_teammates",
    [
      "Fellow travellers",
      "Different teammates you have won with",
      "Coéquipiers différents avec qui vous avez gagné",
    ],
  ],
  [
    "wins_with_same_teammate",
    [
      "Loyal allies",
      "Wins with the same teammate",
      "Victoires avec un même coéquipier",
    ],
  ],
  [
    "hosted_wins",
    [
      "Expedition leader",
      "Wins as the party host",
      "Victoires en tant que chef de groupe",
    ],
  ],
  [
    "highest_difficulty_won",
    ["High stakes", "Highest dungeon difficulty won", "Difficulté maximale remportée"],
  ],
  [
    "above_level_wins",
    [
      "Beyond your limits",
      "Wins above your starting level",
      "Victoires au-dessus de votre niveau de départ",
    ],
  ],
  ["bosses_killed", ["Boss hunter", "Bosses killed", "Boss vaincus"]],
  [
    "secondary_bosses_killed",
    ["Mini-boss hunter", "Mini-bosses killed", "Mini-boss vaincus"],
  ],
  [
    "monster_types_defeated",
    [
      "Living bestiary",
      "Different monster types defeated",
      "Types de monstres différents vaincus",
    ],
  ],
  [
    "one_hp_wins",
    [
      "By a breath",
      "Combat wins with one HP left",
      "Combats remportés avec un seul PV restant",
    ],
  ],
  [
    "podium_finishes",
    [
      "At the top",
      "Global top-three finishes at season end",
      "Podiums au classement général en fin de saison",
    ],
  ],
  [
    "flawless_combat_wins",
    [
      "Untouchable",
      "Combat wins without taking damage",
      "Combats remportés sans subir de dégâts",
    ],
  ],
  [
    "no_damage_wins",
    [
      "Without a scratch",
      "Dungeon wins without taking damage",
      "Donjons remportés sans subir de dégâts",
    ],
  ],
  [
    "no_consumable_wins",
    [
      "Empty pockets",
      "Dungeon wins without using consumables",
      "Donjons remportés sans utiliser de consommable",
    ],
  ],
  [
    "max_kills_one_action",
    [
      "Area master",
      "Enemies defeated in a single action",
      "Ennemis vaincus en une action",
    ],
  ],
  [
    "critical_hits",
    [
      "Eagle eye",
      "Critical hits that dealt damage",
      "Coups critiques ayant infligé des dégâts",
    ],
  ],
  [
    "best_dodge_streak",
    [
      "Elusive",
      "Consecutive dodges in one combat",
      "Esquives consécutives au cours d’un même combat",
    ],
  ],
  [
    "emergency_heals",
    [
      "First aid",
      "Heals on allies at 20% HP or less",
      "Soins à des alliés à 20 % de PV ou moins",
    ],
  ],
  ["ally_healing", ["Healer", "HP restored to allies", "PV rendus aux alliés"]],
  [
    "secret_rooms",
    ["Curiosity rewarded", "Secret rooms discovered", "Salles secrètes découvertes"],
  ],
  [
    "full_floors",
    [
      "Cartographer",
      "Floors with every ordinary room explored",
      "Étages dont toutes les salles ordinaires ont été visitées",
    ],
  ],
  ["chests_opened", ["Treasure hunter", "Chests opened", "Coffres ouverts"]],
  [
    "legendary_items",
    ["Legendary find", "Legendary items received", "Objets légendaires obtenus"],
  ],
  [
    "distinct_items",
    ["Collector", "Different item types received", "Types d’objets différents obtenus"],
  ],
]);

export function achievementLabels(item: HeroAchievement, locale: RankingLocale) {
  const title =
    locale === "en-GB" && item.version === 1
      ? definitions.get(item.achievementId)?.[0]
      : undefined;
  const condition = definitions.get(item.statKey)?.[locale === "fr-FR" ? 2 : 1];
  return { title: title ?? item.label, condition: condition ?? item.label };
}

export function achievementList(
  items: HeroAchievement[],
  locale: RankingLocale,
  status: string,
  search: string,
) {
  const query = normalizeSearch(search);
  return items
    .filter((item) => {
      if (status === "all") return true;
      if (status === "retired") return item.retired;
      return !item.retired && Boolean(item.grantedAt) === (status === "unlocked");
    })
    .map((item) => ({ ...item, ...achievementLabels(item, locale) }))
    .filter(({ title, condition }) =>
      normalizeSearch(`${title} ${condition}`).includes(query),
    );
}
