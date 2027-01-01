# Extension : arcs, lances et hallebardes

> Cette note décrit la première extension. Les [règles V1](../item-stats-v1.md)
> détaillent les bonus actuels et le passage de l’arc court à une main.

**36 équipements ajoutés**, soit **106 équipements** au total : 95 standards et
11 objets de boss. Avec les 7 consommables existants, le catalogue de jeu compte
113 objets. Les anciennes définitions et les objets déjà possédés sont conservés.

Cette étape utilise uniquement les sprites Mana Seed présents dans le projet.
La création de nouveaux sprites est reportée à la demande du joueur.

## Références de conception

| Référence                                                                                                                                                                | Principe observé                                                                                                | Application                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [Stolen Realm, présentation officielle](https://store.steampowered.com/app/1330000/Stolen_Realm/)                                                                        | Plus de 700 objets annoncés ; des équipements mythiques ouvrent des combinaisons et des mécaniques spécifiques. | Des objets de boss spécialisés, avec des compromis et des bonus adaptés à certains builds.                                                      |
| [Stolen Realm, annonce du crafting de 2022 reprise par GamesUnit](https://www.gamesunit.de/feed/craft-your-own-poweful-gear-with-stolen-realm-latest-update-166298.html) | Le crafting présenté s'appuie sur des modificateurs de préfixe et de suffixe.                                   | Séparer identité visuelle, nom écrit à la main et combinaison de bonus. Cette extension conserve des définitions fixes.                         |
| [Path of Exile, documentation officielle](https://www.pathofexile.com/item-data)                                                                                         | Des bases, des propriétés intrinsèques et des modificateurs ; jusqu'à six modificateurs sur un rare.            | Réutiliser une silhouette pour plusieurs profils mécaniques. Distinguer bonus fixes et pourcentages.                                            |
| [Last Epoch, blog de conception de février 2021](https://forum.lastepoch.com/t/affixes-defenses-and-minions/29539)                                                       | Chercher des objets adaptés à un build plutôt que des objets génériquement meilleurs.                           | Des choix entre dégâts, vitesse et défense au même palier. Le blog est une référence de conception, pas un relevé des valeurs actuelles du jeu. |

Ce sont des exemples parmi les looters, pas une mesure de fréquence sur l'ensemble
des jeux. Les noms et les visuels de ces jeux ne sont pas repris.

## Six nouvelles familles standards

Chaque famille possède cinq noms fixes : commun, peu commun, rare, épique,
légendaire, de niveaux 1, 2, 4, 6 et 8. `r` désigne le rang de rareté, de 1 à 5.
Toutes ces armes occupent les deux mains.

| Famille / sprite      | Noms par rareté                                                                                                                     | Dégâts de base | Bonus                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------- |
| Arc court / `bo01`    | Trail shortbow ; Scout's shortbow ; Windrunner's shortbow ; Duskstrider's shortbow ; Shortbow of the Uncaught Wind                  | `6 + 2r`       | Attaque `2r`, vitesse `2r`               |
| Arc long / `bo02`     | Watch longbow ; Sentry's longbow ; Highwarden's longbow ; Oathkeeper's longbow ; Longbow of the Last Watch                          | `10 + 3r`      | Attaque `4r`, vitesse `−1`               |
| Arc recourbé / `bo03` | Hunter's recurve bow ; Pathfinder's recurve bow ; Deepwood recurve bow ; Moonkeeper's recurve bow ; Recurve Bow of the Hidden Trail | `8 + 3r`       | Attaque `3r`, vitesse `r`                |
| Lance / `sp01`        | Hunter's spear ; Trailguard spear ; Pathwarden spear ; Deepwarden's spear ; Spear of the First Light                                | `8 + 3r`       | Attaque `2r`, défense `r`, vitesse `r`   |
| Pique / `sp02`        | Gate pike ; Sentinel's pike ; Citadel pike ; Sanctuary pike ; Pike of the Unbroken Vigil                                            | `10 + 3r`      | Attaque `2r`, défense `3r`, vitesse `−1` |
| Hallebarde / `hb01`   | Gate halberd ; Gatekeeper's halberd ; Riftcleaver halberd ; Dreadwarden's halberd ; Halberd of the Broken Gate                      | `11 + 3r`      | Attaque `5r`, vitesse `−3`               |

## Six nouveaux objets de boss

Ils complètent les cinq objets de boss existants et restent réservés à la table de
butin de boss existante. Cette extension n'ajoute pas de nouveaux combats de boss.

| Objet                            | Rareté     | Dégâts de base | Bonus                                        |
| -------------------------------- | ---------- | -------------- | -------------------------------------------- |
| Stormbranch shortbow             | Épique     | 16             | Attaque +8, vitesse +3 et +20 %              |
| Hollowwatch longbow              | Légendaire | 28             | Attaque +10 et +20 %, vitesse −2             |
| Recurve Bow of the Verdant Vigil | Rare       | 16             | Attaque +5, vitesse +2, défense +20 %        |
| Deepwarden's oath-spear          | Épique     | 22             | Attaque +10, défense +25 %                   |
| Pike of the Last Gate            | Légendaire | 25             | Attaque +5, défense +12 et +25 %, vitesse −2 |
| Riftlord's halberd               | Légendaire | 28             | Attaque +15 et +20 %, vitesse −4             |

Le combat calcule `(base + somme des bonus fixes) × (1 + somme des pourcentages / 100)`,
arrondit à l'entier le plus proche et borne le résultat à zéro. Les pourcentages
s'additionnent. Les dégâts de base de l'arme sont un bonus fixe d'attaque appliqué
une seule fois. +20 % de vitesse n'a donc pas la même valeur pour tous les builds.
La comparaison d'une arme à deux mains tient compte de l'arme et du bouclier remplacés.

## Périmètre et conservation

L'attaque, la défense et la vitesse sont déjà calculées et transmises en combat.
Les modificateurs `FLAT` et `PERCENT` sont persistés séparément, même sur la même
statistique d'un objet. PV, mana, critique, blocage et effets déclenchés demandent
une extension du moteur ; aucun bonus de ce type n'est affiché tant qu'il n'est pas
effectivement appliqué. Les affixes aléatoires par exemplaire restent une évolution
distincte : noms et statistiques restent fixes comme demandé précédemment.

Les nouvelles définitions ont les numéros permanents 1401–1905 et 9006–9011.
Aucun ancien UUID ni code n'est réattribué. Le démarrage insère les catégories,
définitions et entrées de butin manquantes de façon idempotente, sans migration
supplémentaire de schéma. Les inventaires, quantités, équipements et annonces du
marché préexistants sont conservés.

L'atlas reste sur des cellules de **24×24 pixels**, avec 6 colonnes et désormais
21 lignes ; les lignes des boucliers, tenues, bijoux et consommables sont conservées.
Les icônes d'armes ont leur poignée et leur corde complètes, indépendamment des
calques animés qui laissent la place aux mains du héros. Les six nouvelles lignes
utilisent les palettes existantes. Les poses `pBOW2` et `pPOL2` alignent le corps,
la tenue et l'arme dans toutes les vues. Le carquois de l'arc est purement visuel.

`equipment-concepts-v2.png` et `generation-prompt.txt` archivent seulement l'aperçu
exploratoire produit avec l'outil intégré imagegen avant le report de la création
de nouveaux sprites. Cette planche fait 1254×1254 pixels, pas 24×24 par cellule,
et n'est importée par aucun écran du jeu.
