# Contrat de configuration des communications

Ce document applique la matrice de
[`player-backend/docs/architecture/ARCHITECTURE_DES_COMMUNICATIONS_MICROSERVICES.fr.md`](../../player-backend/docs/architecture/ARCHITECTURE_DES_COMMUNICATIONS_MICROSERVICES.fr.md)
et les ADR-GLOB-002, 003, 004, 006, 007, 008, 009 et 011.
Le complément métier Combat sur les PV/mana ne modifie pas les dépendances réseau.

Les noms Compose restent `player`, `dungeon`, `combat`, `reward`, `leaderboard`.
Rewards désigne `reward` ; Progression désigne `leaderboard`.
Cette configuration anticipe les implémentations. Elle ne crée aucun client
gRPC, Hub, consommateur RabbitMQ, outbox ni SDK de télémétrie.

## Matrice gRPC cible

| Appelant    | Configuration            | Destination           | Opérations                                    |
| ----------- | ------------------------ | --------------------- | --------------------------------------------- |
| Player      | `Grpc__Dungeon__Address` | `http://dungeon:8081` | CreateDungeonRun, AbandonDungeonRun           |
| Dungeon     | `Grpc__Combat__Address`  | `http://combat:8081`  | CreateCombat                                  |
| Dungeon     | `Grpc__Rewards__Address` | `http://reward:8081`  | GrantChestReward                              |
| Combat      | `Grpc__Player__Address`  | `http://player:8081`  | GetCombatantSnapshot                          |
| Combat      | `Grpc__Rewards__Address` | `http://reward:8081`  | GetCombatInventorySnapshot, GrantCombatReward |
| Combat      | `Grpc__Dungeon__Address` | `http://dungeon:8081` | ReportCombatResult                            |
| Leaderboard | `Grpc__Player__Address`  | `http://player:8081`  | ResolvePlayerId                               |

Leaderboard utilise `ResolvePlayerId` pour retrouver l'identifiant interne du
joueur à partir du sujet Keycloak avant de calculer ses rangs personnels.
Reward n'a pas d'appel gRPC sortant dans cette matrice.

Compose partage les adresses et les délais via l'ancre `grpc-environment`.
Chaque client lit les clés de sa dépendance. `GRPC_TIMEOUT_SECONDS` dans
`.env.compose.example` fixe les valeurs de `Grpc__<Service>__TimeoutSeconds`
à 5 secondes par défaut.

Pour ces appelants, les clés nouvelles
`Grpc__Resilience__Retry__MaxAttempts=1`,
`Grpc__Resilience__CircuitBreaker__FailureThreshold=5`,
`Grpc__Resilience__CircuitBreaker__BreakDurationSeconds=30` sont fournies.
Ce sont des conventions et valeurs locales, pas des seuils prescrits par les ADR.
Le futur code doit les appliquer ; leur présence seule n'active pas un circuit
breaker. Un retry requiert une opération rejouable, un `CommandId` conservé
et une erreur transitoire. Aucun retry métier n'est ajouté à Traefik.

Les flags existants `ExternalServices__Player__IsMockFallbackEnabled` et
`ExternalServices__Rewards__IsMockFallbackEnabled` sont à `false` pour Combat :
une dépendance obligatoire ne doit pas être remplacée par des données simulées.
Les adaptateurs toujours enregistrés comme mocks dans le code restent à remplacer
par les équipes ; ce travail ne modifie pas leur enregistrement.

## Entrées HTTP et SignalR

- Player : `/api/player/v1/...`.
- Rewards : `/api/rewards/v1/...`.
- Leaderboard : `/api/leaderboard/v1/...`.
- Hubs : `/hubs/player`, `/hubs/dungeons`, `/hubs/combats`.

Les routes Player, Rewards et Leaderboard correspondent directement aux
contrôleurs respectifs. Les routes natives actuelles restent routées,
dont `/api/v1/players/...` et les routes Dungeon.
`/services/<service>/...` reste un accès de diagnostic local pour Player,
Combat, Dungeon et Reward.
Le code du backend doit implémenter la route finale ; Traefik ne crée pas de Hub.

Le port HTTP interne est 8080 (`Http1`), gRPC est sur 8081 (`Http2`).
`Kestrel__Endpoints__Http__Url/Protocols` et
`Kestrel__Endpoints__Grpc__Url/Protocols` sont injectés explicitement.
Seul Traefik publie des ports sur l'hôte.
`Cors__AllowedOrigins__0` et `__1` sont fournis à tous les backends ;
Traefik applique aussi la liste d'origines locale.

## RabbitMQ et progression

Les backends utilisent `RabbitMq__Enabled=true`, `HostName=rabbitmq`,
`Port=5672` et `VirtualHost=/`. Le compte local `lantern` utilise
`RABBITMQ_PASSWORD`. Leaderboard a son propre compte `lantern-leaderboard`
avec `LEADERBOARD_RABBITMQ_PASSWORD`. Ce compte lit `leaderboard.raw-events`,
`leaderboard.combat-xp` et `leaderboard.dungeon-acceptance`. Son seul droit
d'écriture porte sur `progression.events`. Sa permission de configuration est vide.

| Exchange              | Clé de routage                                                   | File                             | Consommateur |
| --------------------- | ---------------------------------------------------------------- | -------------------------------- | ------------ |
| `dungeon.progression` | `dungeon.combat-resolved.v1`                                     | `reward.combat-resolved`         | Reward       |
| `dungeon.progression` | `dungeon.combat-resolved.v1`                                     | `combat.dungeon-acceptance`      | Combat       |
| `dungeon.progression` | `dungeon.combat-resolved.v1`                                     | `leaderboard.dungeon-acceptance` | Leaderboard  |
| `rewards.progression` | `rewards.combat-xp.v1`                                           | `leaderboard.combat-xp`          | Leaderboard  |
| `rewards.progression` | `rewards.combat-confirmed.v1`                                    | `combat.reward-confirmation`     | Combat       |
| `progression.events`  | `progression.level-up.v1`                                        | `player.level-up`                | Player       |
| `dungeon.events`      | `dungeon.dungeon-run-started.v1`, `dungeon.dungeon-run-ended.v1` | `reward.dungeon-run-ended`       | Reward       |
| `dungeon.events`      | `dungeon.dungeon-run-ended.v1`                                   | `player.events.v1`               | Player       |

La [définition partagée avec k3s](../../platform-gitops/platform/rabbitmq/leaderboard-definitions.json)
provisionne les files de progression et de confirmation des combats, ainsi que
leurs files de rejet. La définition locale provisionne `player.events.v1`. La collecte de
`leaderboard.raw-events` utilise la clé `#` sur `player.events`,
`dungeon.events`, `combat.events`, `rewards.events` et `progression.events`.
Elle archive les événements dans MongoDB, dont `progression.xp-awarded.v1`
et `progression.level-up.v1`. Les deux échanges dédiés aux combats transportent
des messages Protobuf distincts et restent hors de cette collecte.

`RabbitMq__ConsumeCombatXp=true` active les traitements de Reward et Leaderboard.
`RabbitMq__PublishXpAwards=true` active la publication des gains et niveaux.
Leaderboard utilise `PlayerApi__BaseAddress=http://player:8080` pour vérifier
les départs à l'heure de fin du combat et charger les profils du classement.
L'attribution d'XP est indépendante des objets et de la clôture du donjon.

À chaque démarrage du conteneur, le script importe la définition partagée puis
`deploy/rabbitmq/definitions.json` et réapplique les permissions. Le broker est
prêt une fois les files et liaisons vérifiées.
Les files quorum de progression et de collecte sont durables, sans expiration,
avec rejet vers `<file>.dead`. Les politiques locales de `player.events.v1`
et `rewards.events.v1` gardent leur limite de cinq livraisons, leur expiration
après sept jours et leurs rejets via `lantern.dead-letter`. La liaison
`combat.consumable-used.v1` garde sa file `rewards.events.v1`.

## Configuration, traces et identité

Chaque service reçoit sa propre chaîne `ConnectionStrings__DefaultConnection`.
`LOG_LEVEL` alimente `Serilog__MinimumLevel__Default`.

Les variables standard OpenTelemetry sont préparées :
`OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`, `OTEL_SDK_DISABLED`,
`OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`,
`OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`,
`OTEL_LOGS_EXPORTER`, `OTEL_TRACES_SAMPLER`.
Le SDK est désactivé par défaut ; `otel-collector:4317` est une adresse
réservée, pas un service lancé ici. Pour activer l'export, intégrer le SDK et
raccorder un collecteur au réseau interne ou fournir une destination joignable.
Le stockage/visualisation n'est pas choisi par ADR-GLOB-009.

Conformément à ADR-GLOB-004, pas de secrets OAuth ni de validation JWT dans
les microservices. Keycloak et la validation à la gateway restent une intégration
distincte : le routage local ne réalise pas l'authentification.
La propagation des claims, corrélations et traces reste à implémenter par les
composants concernés, sans ajouter de logique métier à Traefik.

## Documentation par backend

Chaque dépôt possède `docs/deployment-configuration.md`, ses paramètres cible
dans `appsettings.json`, son Dockerfile et son `NuGet.config`.
Les nouveaux paramètres gRPC, résilience, abonnements et OTEL constituent le
contrat de configuration attendu des futures implémentations. Les paramètres
déjà lus restent utilisés par les adaptateurs existants.

Voir [la stack locale](local-stack.md#packages-de-contrats-github) pour la
restauration des contrats publiés via secret BuildKit.
