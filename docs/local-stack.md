# Stack locale Docker Compose

Voir aussi le [contrat de configuration des communications](communications-configuration.md).

Le fichier `compose.yaml` de `frontend-game` lance les deux fronts Nuxt, Player,
Combat, Dungeon, Reward, Leaderboard, Traefik, Keycloak, PostgreSQL, MongoDB et
RabbitMQ. Il assemble les dépôts indépendants sans déplacer leurs sources.

## Démarrage

Docker Desktop doit utiliser les conteneurs Linux. Docker Compose v2.33 ou
supérieur convient. Cloner les dépôts côte à côte :

```text
P1-2/
  frontend-game/       # compose.yaml et deploy/
  frontend-public/
  player-backend/
  combat-backend/
  dungeon-backend/
  reward-backend/
  leaderboard-backend/
  platform-gitops/     # définition RabbitMQ partagée avec k3s
```

Depuis `frontend-game` :

```sh
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 240
docker compose ps
```

| Accès       | URL par défaut        |
| ----------- | --------------------- |
| Jeu         | http://localhost:3000 |
| Site public | http://localhost:3001 |
| Keycloak    | http://localhost:8081 |

Ces deux ports appartiennent à Traefik et sont publiés uniquement sur
`127.0.0.1`. Les microservices, PostgreSQL, RabbitMQ et gRPC ne publient aucun
port sur l'hôte. Le réseau `backend` est interne ; les fronts utilisent un
réseau `web` distinct et Traefik rejoint les deux.

### Authentification locale

Keycloak est un service de la stack locale. Il démarre en mode développement,
importe automatiquement `keycloak/realm/lantern-realm.json` et monte le thème
`keycloak/themes/lantern`. Aucune importation manuelle de realm ni copie de
thème dans un conteneur n'est nécessaire.

Les deux fronts utilisent le client public `lantern-public`. Les origines
`http://localhost:3000` et `http://localhost:3001` sont autorisées à la
connexion et à la déconnexion. Les conteneurs Nuxt reçoivent
`NUXT_PUBLIC_KEYCLOAK_URL=http://localhost:8081` au démarrage et attendent
que Keycloak soit disponible.

Le profil public se consulte sur `http://localhost:3001/profiles/{ref}` avec le
pseudo public ou l’UUID du joueur. Depuis le classement, un clic sur le nom
ouvre les héros et l’historique sans connexion. Leaderboard contacte Player
sur le réseau interne. Les routes personnelles comme `players/me/profile`
restent protégées par Keycloak.

Le classement sur `http://localhost:3001/leaderboard` est accessible sans
compte. Le bouton de connexion donne accès aux détails authentifiés et aux
statistiques du joueur.

Pour une présentation avec la stack de développement, activer les héros de
démonstration depuis `frontend-game`. Les parties continuent à alimenter le
classement réel en arrière-plan.

```sh
LEADERBOARD_DEMO=true docker compose -f compose.backend.dev.yaml up -d --no-deps --build --wait leaderboard
```

Relancer la même commande avec `LEADERBOARD_DEMO=false` pour retrouver les scores
réels. Par défaut, le classement, les fiches et les statistiques des héros
affichent les données de démonstration jusqu’à la première consolidation.
Ensuite, les résultats publiés font foi, même si le classement est vide.

Pour un realm local existant ou des ports front personnalisés, vérifier les
paramètres du client dans la console Keycloak. Ajouter les origines manquantes
à **Web origins**, leurs URLs suivies de `/*` à **Valid redirect URIs** et
utiliser `+` dans **Valid post logout redirect URIs** pour reprendre ces
redirections. L'import au démarrage ne remplace pas un realm existant.

| Usage                   | Identifiant | Mot de passe |
| ----------------------- | ----------- | ------------ |
| Joueur de démonstration | `demo`      | `demo`       |
| Administration Keycloak | `admin`     | `admin`      |

Les variables `KEYCLOAK_PORT`, `KEYCLOAK_ADMIN` et
`KEYCLOAK_ADMIN_PASSWORD` figurent dans `.env.compose.example`. Les valeurs
par défaut sont exclusivement locales ; les modifier avant toute exposition de
la stack. La documentation détaillée est dans
[`app/features/auth/readme.md`](../app/features/auth/readme.md).

Traefik valide cryptographiquement les access tokens via son plugin JWT. Il
vérifie la signature RS256 depuis le JWKS Keycloak, l'émetteur et le client
`lantern-public`, puis transmet les headers d'identité de confiance
`X-User-Id` et `X-Username` aux APIs. Les headers correspondants fournis par
un client sont supprimés avant la validation. Le plugin est téléchargé au
démarrage de Traefik : le premier lancement nécessite donc un accès réseau.

Il n'y a pas de port API supplémentaire dans le Compose complet : les appels
`http://localhost:3000/api/v1/...` arrivent déjà sur Traefik, qui les envoie au
microservice concerné. Les autres chemins vont au front.

### Variante sans les fronts

La superposition de `compose.backend.yaml` et `compose.backend.dev.yaml`
démarre les cinq backends, PostgreSQL, RabbitMQ, MongoDB, Keycloak et Traefik.
Elle ne construit et ne lance aucun front :

```sh
docker compose --env-file .env.compose -f compose.backend.yaml -f compose.backend.dev.yaml up -d --build --wait --wait-timeout 240
```

Dans cette variante, Traefik est publié sur `http://localhost:8088`
(`API_PORT`) et Keycloak sur `http://localhost:8081` (`KEYCLOAK_PORT`). Les
ports `3000` et `3001` restent libres pour les serveurs Nuxt
lancés sur l'hôte. Dans le `.env` de chaque front local, utiliser :

```dotenv
NUXT_PUBLIC_API_GATEWAY_URL=http://localhost:8088
NUXT_PUBLIC_KEYCLOAK_URL=http://localhost:8081
NUXT_PUBLIC_KEYCLOAK_REALM=lantern
NUXT_PUBLIC_KEYCLOAK_CLIENT_ID=lantern-public
```

Lancer ensuite les fronts avec `npm run dev`, sur `3000` pour le jeu et `3001`
pour le site public (`npm run dev -- --port 3001`). Traefik autorise ces deux
origines via CORS, notamment les requêtes de négociation SignalR. Adapter
`GAME_PORT` et `PUBLIC_PORT` si les serveurs locaux utilisent d'autres ports.

### Prévisualiser plusieurs worktrees

Lancer un serveur Nuxt par worktree, avec un port distinct. Le proxy de
développement relaie `/api` et `/hubs` vers le même Traefik, connexions WebSocket
comprises. Avec le Compose complet déjà en service sur les ports par défaut,
lancer depuis le worktree « Jouer et Héros » après avoir installé ses dépendances.

```bash
LANTERN_DEV_GATEWAY_URL=http://localhost:3000 \
NUXT_PUBLIC_API_GATEWAY_URL=/ \
NUXT_PUBLIC_KEYCLOAK_URL=http://localhost:8081 \
NUXT_PUBLIC_PUBLIC_SITE_URL=http://localhost:3001 \
npm run dev -- --host 127.0.0.1 --port 3011
```

Ouvrir `http://localhost:3011/game/`. Avec le Compose sans fronts, remplacer
la cible du proxy par `http://localhost:8088`. Pour d'autres worktrees utilisant
ce même proxy, choisir par exemple `3012` et `3013`. Autoriser leurs origines et
redirections dans le client Keycloak local `lantern-public` comme indiqué plus
haut. Ce changement est pris en compte par le Keycloak en service. Les sessions
et les héros d'un même compte sont partagés entre les variantes.

### Sélectionner la variante Compose

Le Compose complet réutilise les définitions de `compose.backend.yaml` via
`extends`. La variante locale de développement porte le nom de projet
`lantern-local-dev` ; le Compose complet porte le nom `lantern-local`. Leurs
volumes sont donc distincts. Arrêter un mode avec sa propre commande `down`
avant de lancer l'autre, car ils publient les mêmes ports. Exemple depuis le
mode complet :

```sh
docker compose down
docker compose --env-file .env.compose -f compose.backend.yaml -f compose.backend.dev.yaml up -d --build --wait
```

Pour changer les ports ou les identifiants locaux, copier `.env.compose.example`
en `.env.compose`, puis ajouter `--env-file .env.compose` à **toutes** les commandes
Compose. Ce fichier est ignoré par Git. Les valeurs par défaut permettent un
démarrage immédiat et sont exclusivement destinées au développement local.
Les mots de passe de base inclus dans les chaînes Npgsql doivent éviter `;`
et les guillemets ; utiliser une valeur alphanumérique pour cette stack.

## Routage HTTP et SignalR

Les fronts reçoivent `NUXT_PUBLIC_API_GATEWAY_URL=/` à l'exécution. Le
navigateur appelle ainsi les routes API et `/hubs/player` sur l'origine du
front, via Traefik. Le rendu serveur du classement utilise
`NUXT_API_GATEWAY_SERVER_URL=http://traefik:3001` pour joindre la même
passerelle depuis le conteneur du site public.

La configuration commune des API se trouve dans `deploy/traefik/backend/routes.yaml`.
Le mode complet charge aussi `deploy/traefik/frontends.yaml`. Elle utilise le
[provider fichier Traefik](https://doc.traefik.io/traefik/v3.6/reference/routing-configuration/other-providers/file/)
et les noms DNS Compose, sans monter le socket Docker.

Après modification des fichiers de routage, utiliser
`docker compose -f compose.backend.yaml restart traefik` (ou `docker compose
restart traefik` en mode complet). Docker Desktop peut ne pas transmettre les
notifications de changement des fichiers montés depuis Windows.

| Route native, via les ports Traefik du mode choisi                    | Service                               |
| --------------------------------------------------------------------- | ------------------------------------- |
| `/api/player/v1/hero-classes[/...]`, `/api/player/v1/me/heroes[/...]` | Player                                |
| `/hubs/player[/...]` (négociation et WebSocket)                       | Player                                |
| `/api/v1/monster-types[/...]`, `/api/v1/heroes/{id}/combat-data`      | Combat                                |
| `/hubs/combats[/...]`                                                 | Combat                                |
| `/hubs/dungeons[/...]`                                                | Dungeon                               |
| `/api/player/v1/...`                                                  | Player, route native sans réécriture  |
| `/api/rewards/v1/...`                                                 | Rewards, route native sans réécriture |
| `/api/leaderboard/v1/public`                                          | Classement anonyme                    |
| `/api/leaderboard/v1/public/players/{ref}`                            | Profil et historique anonymes         |
| Autres routes `/api/leaderboard/v1/...`                               | Leaderboard, jeton Keycloak requis    |
| `/services/{service}/...`                                             | Service nommé, préfixe retiré         |

`service` vaut `player`, `combat`, `dungeon` ou `reward`.
Par exemple, `/services/dungeon/health/ready` devient `/health/ready` dans
Dungeon. Ces préfixes locaux donnent accès à quatre services sans collision :
Dungeon expose encore des contrôleurs de template
`/api/v1/players`. Les routes de diagnostic préfixées ne constituent pas un
nouveau contrat d'API de production. Les URLs natives du front restent intactes.

### Que signifie `http://reward:8080` ?

`reward` est le nom du service dans Compose. Le DNS interne de Docker traduit
ce nom en adresse IP du conteneur Reward, et `8080` est le port HTTP où écoute
l'application .NET **dans ce conteneur**. Traefik et Reward partagent le réseau
`backend`, donc Traefik peut utiliser cette URL sans publier le port de Reward.
Le navigateur de l'hôte utilise une URL de Traefik, pas le nom interne `reward`.
Plusieurs conteneurs peuvent écouter sur `8080`, chacun ayant sa propre adresse.

Keycloak est également accessible depuis les deux origines des fronts sous
`/auth`. Traefik retire ce préfixe avant de transmettre la requête au Keycloak
local, qui est monté à sa racine. Les pages pré-rendues peuvent donc utiliser
la valeur portable `NUXT_PUBLIC_KEYCLOAK_URL=/auth` en Compose comme en
production.

### Configuration Nuxt au démarrage

L'image du jeu ne reçoit aucune URL publique pendant sa construction. Les
variables `NUXT_PUBLIC_*` sont fournies à l'exécution par Compose ou Kubernetes
et Nuxt les injecte dans les réponses SSR/CSR. La même image est donc portable
entre les environnements.

Le crawl de pré-rendu est désactivé pour ne pas transformer les routes
interactives en HTML statique contenant une configuration obsolète. Une future
route statique doit explicitement déclarer `prerender: true` et utiliser les
valeurs portables par défaut : Gateway `/` et Keycloak `/auth`.

### Communications gRPC

Les services utilisent le port interne 8081. La [matrice gRPC](communications-configuration.md#matrice-grpc-cible)
détaille les appels entre services. Pour calculer les rangs personnels,
Leaderboard appelle `PlayerIdentityService.ResolvePlayerId` sur
`Grpc__Player__Address=http://player:8081`. Player traduit le sujet Keycloak en
identifiant interne du joueur. Les profils des héros restent accessibles en
HTTP via `PlayerApi__BaseAddress=http://player:8080`.

### XP de combat et progression du donjon

À chaque démarrage, RabbitMQ importe la [définition partagée avec k3s](../../platform-gitops/platform/rabbitmq/leaderboard-definitions.json)
puis la topologie locale de `deploy/rabbitmq/definitions.json`. Docker signale
le broker prêt après vérification des files, des liaisons et de la configuration
du compte Leaderboard. Le fichier partagé est monté en lecture seule.
Si `platform-gitops` est ailleurs, renseigner `LEADERBOARD_RABBITMQ_DEFINITIONS`
dans `.env.compose` avec le chemin d'une version qui contient les routes de
progression, d'acceptation et de confirmation des combats.

Pour actualiser une stack existante avec cette topologie ou pour changer
`LEADERBOARD_RABBITMQ_PASSWORD`, recréer le conteneur RabbitMQ avec
`up -d --force-recreate rabbitmq` en conservant les mêmes options Compose.
Le démarrage réimporte les définitions sur le volume existant. Le compte
`lantern-leaderboard` peut lire `leaderboard.raw-events`,
`leaderboard.combat-xp` et `leaderboard.dungeon-acceptance`, et publier sur
`progression.events`. Relancer ensuite la stack avec `up -d --build --wait`.

Pour vérifier le parcours, gagner un combat dans une session lancée par Player
puis consulter le classement public `All time` après actualisation de la
projection, avant de terminer le donjon. La vérification automatique des
nouveaux événements a lieu toutes les minutes par défaut. Les gains sont
conservés en cas de défaite ultérieure. Le quatrième boss donne son gain de
combat et clôt le donjon. Seuls les héros encore présents et debout reçoivent
la progression personnelle du donjon.

## Données et disponibilité

Un seul PostgreSQL 17 possède cinq bases applicatives : `player`, `combat`,
`dungeon`, `reward` et `leaderboard`. Chaque base appartient à un rôle du même
nom, non superutilisateur. Les droits de connexion publics sont retirés pour
éviter qu'un rôle applicatif accède à la base d'un autre service. PostgreSQL
conserve également ses bases système habituelles.

`deploy/postgres/01-create-databases.sh` initialise les rôles et les bases au
premier démarrage. L'image PostgreSQL ne crée qu'une base applicative via
`POSTGRES_DB` ; la boucle du script crée les cinq bases demandées, leurs cinq
utilisateurs, puis retire les droits de connexion publics. Les migrations .NET
créent ensuite les tables à l'intérieur de chaque base. Il ne s'agit pas d'une
commande `make` : PostgreSQL exécute automatiquement le script monté dans
`/docker-entrypoint-initdb.d`. Comme le précise l'[image officielle PostgreSQL](https://hub.docker.com/_/postgres),
les scripts d'initialisation ne sont exécutés que sur un volume vide.
Changer les variables de mot de passe ne modifie donc pas les rôles existants.
Le même principe s'applique au compte initial `lantern` de RabbitMQ. MongoDB 8
fonctionne en replica set local `rs0` pour le magasin d'événements bruts de
Leaderboard, avec un volume `mongo-data` dédié.

Les backends attendent PostgreSQL et RabbitMQ en bonne santé ; Leaderboard
attend aussi MongoDB. Ils appliquent ensuite
leurs migrations et données de développement via leur démarrage existant
(`ASPNETCORE_ENVIRONMENT=Development`). Chaque API et front possède un contrôle
HTTP ; Traefik vérifie aussi les destinations. `/health/ready` reste le contrôle
existant des backends, qui ne teste pas toutes leurs dépendances métier.
L'image minimale de Leaderboard ne contient pas de shell : son contrôle Compose
appelle `Leaderboard.Presentation.dll --healthcheck`, qui interroge
`/health/ready`. Traefik vérifie aussi cette route.

Les volumes `postgres-data`, `rabbitmq-data` et `mongo-data` persistent après un arrêt :

```sh
docker compose --env-file .env.compose -f compose.backend.yaml -f compose.backend.dev.yaml logs --tail=100 player traefik
docker compose --env-file .env.compose -f compose.backend.yaml -f compose.backend.dev.yaml down
```

Pour une remise à zéro **avec suppression de toutes les données de cette stack**,
utiliser `docker compose down --volumes`, puis relancer la stack. Cette commande
ne doit pas être utilisée pour un simple redémarrage.

## Vérification

```sh
curl http://localhost:3000/healthz
curl http://localhost:3001/healthz
curl http://localhost:3000/api/player/v1/hero-classes
curl http://localhost:3000/services/player/health/ready
curl http://localhost:3000/services/combat/health/ready
curl http://localhost:3000/services/dungeon/health/ready
curl http://localhost:3000/services/reward/health/ready
curl -X POST "http://localhost:3000/hubs/player/negotiate?negotiateVersion=1"
```

Sous Windows PowerShell, utiliser `curl.exe` pour ces commandes.
En mode sans fronts, utiliser `http://localhost:8088` pour les vérifications
API/SignalR ; les deux endpoints frontend `/healthz` ne sont pas disponibles.

## Tests end-to-end

La suite Cypress tourne contre la variante sans les fronts : Traefik, Keycloak,
PostgreSQL, RabbitMQ, Player, Combat, Dungeon et Reward. Leaderboard n'est ni
construit ni démarré. Le jeu est servi depuis son build Nuxt sur le port 3000.
Les décisions sont dans [e2e/README.md](e2e/README.md).

Depuis `frontend-game`, avec Python 3.12 (`py` sous Windows) :

```sh
docker compose -f compose.backend.dev.yaml build player combat dungeon reward
npm run build
python3 scripts/e2e/e2e_parallel.py backends
python3 scripts/e2e/e2e_parallel.py tests --spec cypress/e2e/play-solo-run.cy.ts
```

Pour voir les tests tourner dans le navigateur, `open` remplace `tests` : il prépare
la même stack puis ouvre l'application Cypress, où l'on choisit la spec à lancer.
Il marque une pause d'1 s après chaque action (visit, click, type…) pour suivre le
test à l'écran : `--slow-mo 500` la change, `--slow-mo 0` la retire. `tests` accepte
la même option, sans pause par défaut.

```sh
python3 scripts/e2e/e2e_parallel.py backends
python3 scripts/e2e/e2e_parallel.py open
```

- `backends` lance la stack en arrière-plan et rend la main tout de suite ;
  `tests` attend que les huit services soient sains, active le password grant
  sur le client `lantern-public` (stack E2E uniquement), démarre le front puis
  Cypress.
- Ports : front 3000 (jeu sous `/game/`), Traefik 8088, Keycloak 8081.
- Chaque test crée son propre utilisateur Keycloak : aucune base n'est vidée.
  Pour repartir de zéro : `docker compose -f compose.backend.dev.yaml down -v`.
- Logs : `cypress/results/workers/worker-0/` (`backend.log`, `frontend.log`,
  `cypress.log`) et captures dans `cypress/results/screenshots/`.
- `tests` et `open` arrêtent le front en sortant. Si le port 3000 est déjà pris,
  ils s'arrêtent tout de suite au lieu de tester un autre serveur.
- Sans `--spec`, `tests` lance toutes les specs dans un même run.

## Portée et écarts actuels

- ADR-GLOB-002, 003, 005 et 010 : RabbitMQ, entrée unique, bases possédées par
  service et transports HTTP/SignalR/gRPC sont représentés dans cette stack.
  ADR-FE-007 : les deux fronts restent des dépôts et images indépendants.
- ADR-GLOB-004 est appliqué à la stack locale : Traefik valide les access
  tokens Keycloak par son plugin JWT et injecte les headers d'identité de
  confiance. Les microservices ne valident pas le JWT externe.
  HTTPS et une gestion de secrets adaptée restent nécessaires avant tout
  déploiement partagé ou de production.
- Les adresses, abonnements et paramètres de résilience décrivent la cible des
  ADR. Les adaptateurs gRPC, consommateurs, outbox et instrumentation encore
  absents ne sont pas implémentés par ce travail. Le démarrage de la stack
  n'est pas un test de bout en bout des parcours métier.
- Chaque backend utilise son propre Dockerfile. Le build de
  `frontend-public` reste dans
  `deploy/frontend-public.Dockerfile`.

## Packages de contrats : local et GitHub

Pour essayer les contrats avant leur publication, utiliser les branches
correspondantes des dépôts voisins et les `Dockerfile.dev`. Compose fournit à
Player, Combat et Reward le contexte `dungeon-contracts`. Leaderboard utilise
`reward-contracts` et `player-contracts`. Le dépôt voisin `../player-backend`
doit fournir `Player.Contracts` 9.0.0 avec `ResolvePlayerId`.
Ces builds ne nécessitent pas
`GITHUB_PACKAGES_CREDENTIALS`. Relancer la construction après un changement
de code ou de contrat.

```sh
# Stack complète avec les contrats locaux
docker compose -f compose.dev.yaml up -d --build --wait --wait-timeout 240

# Variante sans les fronts
docker compose -f compose.backend.dev.yaml up -d --build --wait --wait-timeout 240
```

Le build standard utilise les contrats publiés sur GitHub Packages via
un secret BuildKit.

Définir `GITHUB_PACKAGES_CREDENTIALS` dans
le shell au format `Username=<login>;Password=<token>;ValidAuthenticationTypes=Basic`,
avec un jeton ayant accès aux packages, puis lancer :

```sh
docker compose -f compose.backend.yaml up -d --build --wait
```

Pour la stack complète, utiliser `docker compose up -d --build --wait` avec la
même variable d'environnement pour les services qui en ont besoin.

## Suppression de compte

Avant le premier import du realm Keycloak, générer un secret et renseigner
`KEYCLOAK_ACCOUNT_DELETION_SECRET` dans l’environnement Compose. Pour un realm
existant, créer ou mettre à jour le client confidentiel
`lantern-account-deletion` avec le même secret. Activer son compte de service et
lui attribuer le rôle `manage-users` de `realm-management`. Réserver ce rôle au
compte de service. Ajouter `kc-admin-api` aux scopes par défaut du client pour
l’accès à l’API d’administration de Keycloak 26.8.2 et versions ultérieures.

Compose transmet le secret à Player via `KeycloakAccountDeletion__ClientSecret`.
En production, injecter cette valeur depuis le gestionnaire de secrets et
configurer `KeycloakAccountDeletion__BaseAddress` ainsi que le realm.

Player utilise `Leaderboard.Contracts` 3.0.0. La stack de développement
construit ce paquet depuis `../leaderboard-backend`. Le build standard le
récupère sur GitHub Packages.

En local, `deploy/rabbitmq/definitions.json` relie `player.account-deleted.v1`
sur `player.events` à la file `reward.account-deleted` et crée sa file de rejet
`reward.account-deleted.dead`. Hors Compose, provisionner cette route et ces
deux files, accorder au compte RabbitMQ de Rewards la lecture de la file
principale et appliquer la migration Rewards avant d’activer
`RabbitMq__ConsumeAccountDeletions`.

### Collecte statistique du lot E

Utiliser les cinq branches du lot E ensemble. La variante de développement compile les paquets officiels depuis les dépôts voisins aux versions attendues par les consommateurs. Les fichiers Compose utilisent les liaisons RabbitMQ de GitOps pour les ouvertures et fermetures de partie, les confirmations de combat, les inventaires, les catalogues et les écritures de portefeuille. Importer les définitions de la même révision avant de produire les premiers messages. Le consommateur Leaderboard doit reconnaître les champs Protobuf 40 et 41 avant la mise en service des producteurs.

Pour la variante qui restaure depuis GitHub Packages, publier d’abord les préversions référencées par les projets. Une restauration échouée doit être corrigée à la source. Les contrats compilés dans les conteneurs de développement et les paquets publiés proviennent des mêmes projets.
