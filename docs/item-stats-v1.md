# Équipement et progression V1

Le catalogue fixe conserve 95 équipements ordinaires, 11 récompenses de boss et
7 consommables. Les bonus sont attachés au code du catalogue. Deux exemplaires
d’un même modèle donnent les mêmes bonus.

## Répartition au camp

Dans la fiche du héros, ouvrir **Attributes → Attribute points**. **Reset** rend
les points disponibles dans le formulaire et **Apply** enregistre les quatre
valeurs ensemble. Le héros garde ses attributs de départ. Le budget vaut
`2 × (niveau − 1)`, y compris pour les anciens héros. On peut conserver des
points disponibles. La répartition est bloquée dès la préparation du donjon
après le salon, y compris pendant une pause.

Les PV, le mana, la vitesse et l’attaque de base gardent la croissance historique
de 10 % de la valeur initiale par niveau gagné. Pour les armes, chaque attribut
de départ gagne 5 % de sa valeur initiale par niveau gagné. Les points répartis
et les bonus d’équipement s’ajoutent après cette croissance.

| Attribut     | Effet                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------- |
| Force        | Armes lourdes, 1 point de pénétration par tranche de 10                                           |
| Agilité      | Armes rapides et arcs, 1 point de vitesse par point investi                                       |
| Intelligence | Baguettes et sorts, 3 points de mana par point investi, 1 % de puissance de soin par tranche de 2 |
| Endurance    | 6 PV par point investi, 1 point de réduction au blocage par tranche de 3 si le blocage est actif  |

## Armes

La base d’une attaque équipée est la somme pondérée des attributs de combat,
arrondie à l’entier le plus proche, avec les demis vers le haut. S vaut 1,20,
A vaut 1, B vaut 0,75, C vaut 0,50 et D vaut 0,25. La base de l’arme et les
bonus fixes s’ajoutent une seule fois avant la somme des pourcentages.

| Profil        | Force | Agilité | Intelligence | Mains |
| ------------- | ----- | ------- | ------------ | ----- |
| Épée de garde | A     | D       | —            | 1     |
| Lame fourchue | C     | A       | —            | 1     |
| Hache         | S     | —       | —            | 1     |
| Masse         | A     | —       | —            | 1     |
| Baguette      | —     | —       | A            | 1     |
| Arc court     | —     | A       | —            | 1     |
| Arc long      | C     | A       | —            | 2     |
| Arc recourbé  | D     | S       | —            | 2     |
| Lance         | B     | B       | —            | 2     |
| Pique         | A     | C       | —            | 2     |
| Hallebarde    | S     | D       | —            | 2     |

Les armes de boss suivent leur famille. L’arc court et Stormbranch acceptent
un bouclier. Le carquois visible en son absence est décoratif. Les armes sans
profil et les héros sans arme gardent le calcul historique d’attaque de classe.

Les sorts offensifs du mage et du chaman utilisent l’intelligence et la
puissance magique. Seules les baguettes apportent leurs dégâts de base aux
sorts. Le coup normal d’une baguette utilise aussi la puissance magique.
Les coups physiques soustraient la pénétration à la défense, avec un minimum
de zéro. Les coups magiques ajoutent la résistance magique à la défense.

## Limites de combat

| Mécanique                         | Règle                                                                                                                                                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Critique                          | 10 % de chance et 150 % de dégâts de départ, plafonds de 75 % et 250 %                                                                                                                                                  |
| Blocage                           | Jusqu’à 65 % de chance et 75 % de réduction par blocage. La garde réduit ensuite les dégâts restants                                                                                                                    |
| Esquive et précision              | Jusqu’à 35 % d’esquive et 30 points de précision. La probabilité finale de manquer reste entre 3 et 35 % hors garde                                                                                                     |
| Initiative                        | Jusqu’à 50 points ajoutés à la vitesse pour l’ordre des tours                                                                                                                                                           |
| Exécution                         | Jusqu’à 50 % de puissance supplémentaire sous ou à 30 % des PV de la cible                                                                                                                                              |
| Pénétration et résistance magique | Plafonds respectifs de 35 et 100 points                                                                                                                                                                                 |
| Vol de vie et épines              | Jusqu’à 20 % et 30 % des PV effectivement perdus. Les dégâts renvoyés ne déclenchent aucun autre coup                                                                                                                   |
| Régénération                      | Au plus 10 PV et 3 mana par tour joué pendant les six premières manches, hors attente, expiration et fin de combat                                                                                                      |
| Coût en mana                      | Réduction maximale de 40 %. Une compétence payante coûte au moins 1                                                                                                                                                     |
| Soins                             | Jusqu’à 75 % de puissance sur les compétences de soin et 50 % de soins reçus. Ces derniers s’appliquent aussi aux potions                                                                                               |
| Durée                             | Jusqu’à 100 % de durée supplémentaire pour les effets positifs temporaires                                                                                                                                              |
| Résistance aux altérations        | Jusqu’à 60 % de chance de résister à la faiblesse. Un critique magique du Crypt Sovereign ou de l’Abyssal Tyrant hors blocage et garde réduit la puissance de 10 % pendant deux tours. L’effet se renouvelle sans cumul |

La première entrée en combat initialise les jauges pleines avec les bonus.
Les combats suivants conservent les valeurs courantes, limitées aux nouveaux
maximums. Augmenter le maximum ne soigne pas un héros blessé. Dungeon utilise
les mêmes maximums pour les potions entre deux combats. Chaque instance
d’équipement est comptée une seule fois, même si elle occupe les deux mains.

## Mise à niveau

1. Sauvegarder Player, Reward, Combat et Dungeon. Prévoir le déploiement entre les parties pour éviter des règles différentes pendant un même donjon.
2. Préparer Player.Contracts 9.1.0 et Reward.Contracts 15.2.1 pour les services consommateurs.
3. Appliquer les migrations de Player et Combat. Les quatre allocations sont initialisées à zéro. Les combats déjà enregistrés conservent leurs statistiques.
4. Démarrer Reward avec son initialiseur de catalogue, puis les services consommateurs et les deux clients. Les identifiants, quantités, propriétaires et annonces sont conservés. Seule la main gauche qui référence exactement le même arc court que la droite est libérée.
5. Contrôler les inventaires, les emplacements et les annonces après deux passages. Tester aussi le retour d’un ancien combat et le changement de maximum avec un héros blessé.

Les sprites de bijoux sont déterminés par leur pierre. Le cadre et le texte
gardent la couleur de rareté. Voir [le catalogue visuel](item-sprites-and-catalogue.md).

## Mesures en solo

La validation V1 a utilisé le moteur de combat sur 92 400 duels. Chaque scénario
comprend 100 duels contre chacun des trois boss Magma Behemoth, Crypt Sovereign
et Abyssal Tyrant. Les héros testés sont aux niveaux 1, 2, 4, 6, 8 et 9,
à l’étage `2 × niveau − 1`, sans NG+. Chaque héros commence à pleine vie, avec
une tunique et, si la main gauche est libre, un bouclier de garde de même
rareté que l’arme. Il utilise sa première compétence tant que son mana le permet,
puis attaque normalement. Il ne boit aucune potion et ne porte aucun bijou.

Extrait au niveau 9, étage 17, armes légendaires ordinaires. La moyenne inclut
les défaites. Les PV restants sont exprimés en pourcentage du maximum.

| Profil et points dépensés | Arme       | Victoires sur 300 | Manches moyennes | PV restants |
| ------------------------- | ---------- | ----------------: | ---------------: | ----------: |
| Mage, 16 Intelligence     | Baguette   |               300 |             3,77 |        61 % |
| Mage, 16 Intelligence     | Épée       |               291 |             5,19 |        38 % |
| Chaman, 16 Intelligence   | Baguette   |               300 |             4,79 |        56 % |
| Chaman, 16 Intelligence   | Épée       |               296 |             6,74 |        31 % |
| Guerrier, 16 Force        | Hallebarde |               300 |             3,08 |        70 % |
| Guerrier, 16 Force        | Masse      |               300 |             4,15 |        72 % |
| Guerrier, 16 Force        | Arc long   |               300 |             4,06 |        57 % |
| Guerrier, 16 Agilité      | Arc long   |               300 |             3,62 |        67 % |
| Guerrier, 16 Agilité      | Arc court  |               300 |             5,04 |        63 % |

Ces combats favorisent les dégâts immédiats. La forte proportion de victoires
avec des héros à pleine vie limite les conclusions sur la difficulté. Les
enchaînements sans repos, les combinaisons de bijoux, le multijoueur et le NG+
restent à mesurer en conditions de jeu.
