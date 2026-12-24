// The site supplies catalogue labels. Keep the known metrics and HUD controls
// in the same language, falling back to the catalogue for new sorts.
function labels(locale: RankingLocale) {
  const text = (english: string, french: string) =>
    locale === "fr-FR" ? french : english;
  return {
    title: text("Leaderboard", "Classement"),
    close: text("Close", "Fermer"),
    period: text("Period", "Période"),
    allTime: text("All time", "Depuis le début"),
    season: text("This season", "Cette saison"),
    week: text("This week", "Cette semaine"),
    heroClass: text("Class", "Classe"),
    allClasses: text("All classes", "Toutes les classes"),
    warrior: text("Warrior", "Guerrier"),
    shaman: text("Shaman", "Chaman"),
    mage: text("Mage", "Mage"),
    sort: text("Sort by", "Trier par"),
    searchLabel: text("Hero or player", "Héros ou joueur"),
    search: text("Search", "Rechercher"),
    clear: text("Clear", "Effacer"),
    refresh: text("Refresh", "Actualiser"),
    failed: text(
      "Could not load this ranking.",
      "Impossible de charger le classement.",
    ),
    stale: text(
      "Refresh failed. Showing the previous publication.",
      "Échec de l’actualisation. La publication précédente reste affichée.",
    ),
    retry: text("Retry", "Réessayer"),
    loading: text("Loading rankings…", "Chargement du classement…"),
    reset: text(
      "The previous sort is unavailable. Showing scores.",
      "Le tri précédent est indisponible. Classement par score.",
    ),
    published: text("Published", "Publication du"),
    xpNote: text(
      "Live XP may include newer fights.",
      "L’XP en jeu peut inclure des combats plus récents.",
    ),
    partial: text("Partial period coverage.", "La période est partiellement couverte."),
    missing: text(
      "Some score components are unavailable.",
      "Certains éléments du score sont indisponibles.",
    ),
    heroes: text("Ranked heroes", "Héros classés"),
    rank: text("Rank", "Rang"),
    names: text("Hero / player", "Héros / joueur"),
    level: text("Level", "Niveau"),
    careerLevel: text("Career level", "Niveau de carrière"),
    score: text("Score", "Score"),
    periodScore: text("Period score", "Score de la période"),
    xp: text("Total XP", "XP totale"),
    periodXp: text("Period XP", "XP de la période"),
    wins: text("Dungeons won", "Donjons remportés"),
    winRate: text("Win rate", "Taux de victoire"),
    activity: text("Last activity", "Dernière activité"),
    you: text("you", "vous"),
    anonymous: text("Anonymous", "Anonyme"),
    empty: text(
      "No heroes are ranked for these filters yet.",
      "Aucun héros classé avec ces filtres.",
    ),
    mine: text("My rank", "Mon classement"),
    page: text("Page", "Page"),
    previous: text("Previous", "Précédente"),
    next: text("Next", "Suivante"),
    full: text("Full leaderboard", "Classement complet"),
    achievements: text("My achievements", "Mes succès"),
    newTab: text("Opens in a new tab", "Ouvre un nouvel onglet"),
  };
}

export type RankingLocale = "en-GB" | "fr-FR";
export const messages = { "en-GB": labels("en-GB"), "fr-FR": labels("fr-FR") };
