# Préparer la défense des ADR 017 à 022

Pour chaque ADR : l'idée en une phrase, les alternatives écartées et pourquoi, les cas limites,
et les questions probables avec une réponse honnête. Les réponses disent aussi ce qui n'est pas
fait : un jury pardonne une limite assumée, pas une limite découverte.

---

## ADR-FE-017 — Résilience et expérience dégradée

**En une phrase.** Une lecture qui échoue brièvement est rejouée sans que le joueur le voie ; une
commande n'est rejouée que si la rejouer est sans danger ; dans tous les cas l'écran dit ce qu'il
sait et ce qu'il ne sait pas.

**Alternatives écartées.**

- Pas de retry, un bouton « Réessayer » : la plupart des pannes durent moins d'une seconde.
- Retry de toutes les méthodes : une commande dont la première tentative a expiré a peut-être été
  appliquée ; la rejouer pourrait créer deux héros ou consommer deux fois un objet.
- Retry sur les 4xx : la réponse serait la même.
- Disjoncteur dans le navigateur : l'état est propre à chaque onglet, le gateway est le bon endroit.
- Retry dans chaque module d'API : dupliqué et incohérent.

**Cas limites.**

- Le joueur quitte l'écran pendant un retry : un `AbortSignal` annulé n'est jamais rejoué.
- Le premier essai d'une commande expire mais a réussi : les commandes rejouées portent une clé
  d'idempotence, le service ne les applique qu'une fois.
- Backend mort : trois essais de 10 s plus les délais, soit environ 31 s avant l'erreur.
- 401 pendant un retry : un seul rafraîchissement du jeton, puis redirection vers `/auth`.
- Commandes SignalR : pas couvertes par le retry, l'écran relit l'état.

**Questions probables.**

- _Pourquoi trois essais et 10 s ?_ Un compromis : assez pour absorber un redémarrage court, pas
  assez pour laisser attendre. Ce sont des valeurs de départ, mesurables avec `gateway.retry`.
- _Comment savez-vous que le retry ne cache pas un vrai problème ?_ Chaque retry est compté par
  cause (ADR-FE-019) et une alerte prévient s'ils triplent.
- _Qu'est-ce qui n'est pas fait ?_ Les commandes SignalR ne sont pas rejouées, et la durée
  maximale de 31 s mériterait un délai plus court sur les écrans interactifs.

---

## ADR-FE-018 — Fraîcheur des données

**En une phrase.** Pour chaque ressource, on sait si elle est en cache, combien de temps, ce qui
l'invalide et pourquoi ; le serveur reste l'autorité.

**Alternatives écartées.**

- Cache de requêtes global avec stale-while-revalidate : il faudrait une règle d'invalidation par
  commande et les ressources volatiles auraient une durée nulle.
- Interroger régulièrement session et donjon : les hubs poussent déjà les changements.
- Persister la liste de héros pour un affichage instantané : une copie navigateur paraîtrait faisant autorité.
- Un store unique : couple des écrans sans rapport.

**Cas limites.**

- Un rafraîchissement silencieux échoue : on garde l'ancienne donnée marquée périmée et on bloque
  les commandes qui en dépendent.
- Un étage du donjon est mis en cache pour la durée de la page : il est déterministe pour une graine.
- Une action concurrente d'un autre joueur (marché) : on relit à chaque ouverture, sans cache.

**Questions probables.**

- _Pourquoi pas de cache sur l'inventaire ?_ Montrer une quantité fausse provoque de mauvaises
  commandes ; la relecture est peu coûteuse.
- _Le cache des étages est-il borné ?_ Non, mais un donjon a quatre étages.
- _Qui possède la liste des héros ?_ Player. `useHeroes` en garde une seule copie par onglet, lue
  une fois par page. Avant, chaque écran avait la sienne : choisir un héros sur l'accueil laissait
  l'ancien dans l'en-tête.
- _Pourquoi pas Pinia ?_ Une seule ressource est partagée par beaucoup de vues et ses règles
  tiennent dans un composable. À revoir si plusieurs ressources ont besoin des mêmes règles.
- _Comment prouvez-vous la fraîcheur ?_ Les tests de `useHeroInventory` couvrent la relecture et
  l'état périmé ; ce n'est pas encore une métrique de production.

---

## ADR-FE-019 — KPI, SLO et observabilité en production

**En une phrase.** On mesure la santé réelle du front après la mise en production, y compris les
dégradations qui ne lèvent aucune erreur, avec un tableau de bord Grafana sur Loki et des alertes.

**Alternatives écartées.**

- Un service tiers (Sentry, Datadog RUM) : la plateforme collecte déjà dans Loki, et envoyer des
  données navigateur à un tiers est une décision de confidentialité déjà tranchée (ADR-FE-013).
- Alerter sur le nombre d'erreurs seulement : manque les dégradations silencieuses.
- Suivre chaque clic : collecte plus que nécessaire.

**Cas limites.**

- Les Web Vitals sont échantillonnés : on lit des ratios et des percentiles, jamais des volumes.
- Peu de trafic : un ratio sur une heure peut être trompeur ; l'alerte doit exiger un volume minimal.
- Un changement de nom de signal casse le tableau de bord : même pull request.

**Questions probables.**

- _Quelle différence entre SLI, SLO et KPI ?_ SLI : un ratio de bons événements ; SLO : sa cible ;
  KPI : un indicateur métier lu par le produit, sans seuil d'alerte.
- _Quelle décision déclenche chaque indicateur ?_ Chaque ligne du tableau de l'ADR le dit.
- _Avez-vous testé le tableau de bord ?_ **Non, pas sur un Grafana vivant** : il est écrit à partir
  du format de logs documenté, le JSON et le YAML sont valides. Il faut l'importer et vérifier les
  requêtes sur de vraies données avant d'activer les alertes.
- _Et Lighthouse ?_ Le job fonctionne en local ; au premier essai il échoue sur le budget de script
  (267 Ko pour 180 Ko). C'est une mesure de laboratoire, pas un contrôle obligatoire.

---

## ADR-FE-020 — Traçabilité entre critères d'acceptation et tests

**En une phrase.** Chaque test d'acceptation dit quelle story et quel critère il prouve, et un
tableau montre ce qui n'est pas couvert.

**Alternatives écartées.**

- Gherkin / Cucumber : un outil et une couche de traduction de plus.
- Étiquettes avec plugin : la convention de titre ne demande aucune dépendance.
- Le taux de couverture comme garde-fou : il dit quelles lignes ont tourné, pas quelle promesse est tenue.
- Le lien dans l'outil de backlog seul : il dériverait du code.
- SonarCloud : non retenu ici, aucune étape Sonar n'existe dans les workflows du dépôt.

**Cas limites.**

- Un test sert deux critères : on le nomme une fois et on le liste dans les deux lignes.
- Une story sans identifiant dans le dépôt : préfixe `NO-US`, visible dans le tableau.

**Questions probables.**

- _D'où viennent les numéros de CA ?_ Des plans d'implémentation du dépôt, faute des exports Azure
  DevOps : ils doivent être alignés avec le backlog. C'est dit dans le tableau.
- _Que prouvent vos tests Cypress ?_ Un parcours contre les vrais services ; pas toutes les règles.
- _Où sont les trous ?_ US-PLAYER-09 n'a aucun test E2E, plusieurs critères Player sont seulement en unitaire.

---

## ADR-FE-021 — Workflow de développement et garanties avant fusion

**En une phrase.** On sépare le feedback local, contournable, des garanties de CI et des règles de
branche, qui ne le sont pas ; le `pre-push` lance les tests unitaires avant chaque push.

**Alternatives écartées.**

- Tout Cypress au `pre-push` : il faut Docker et la pile de services, plusieurs minutes.
- Lint et typecheck au `pre-push` : doublon de la CI, typecheck lent.
- Pas de hooks : le retour arrive minutes plus tard et gaspille un runner.
- Rendre les hooks impossibles à contourner : impossible en local, seule la CI peut garantir.

**Cas limites.**

- `git push --no-verify` : accepté, la CI rejoue les tests.
- Le dépôt est cloné sans `npm install` : le hook n'est pas installé.
- Un push de travail en cours : le développeur peut sauter le hook en connaissance de cause.

**Questions probables.**

- _Qu'est-ce qui est vraiment non contournable ?_ Les jobs CI exigés par la règle de branche.
- _Les contrôles exigés sont-ils tous réellement exécutés ?_ **Pas tous** : `docs/GIT_RULES.md` liste
  des contrôles (oxlint, Commitlint, Lighthouse, SonarQube) que `ci.yml` de ce dépôt ne définit pas ;
  le document doit être réconcilié avec le workflow.
- _Le message de commit est-il vérifié en CI ?_ Non, seulement par le hook local.

---

## ADR-FE-022 — Sécurité du front, des sessions et des dépendances

**En une phrase.** Le navigateur n'est pas de confiance : le serveur décide de tout accès, le client
ne fait que présenter, et la chaîne de dépendances est verrouillée et scannée.

**Alternatives écartées.**

- Jetons dans `localStorage` : persistent entre onglets et après fermeture.
- Jetons en mémoire seulement : déconnexion à chaque rechargement.
- Un BFF avec cookies `httpOnly` : le plus solide contre le vol de jeton, mais change l'architecture.
- Bloquer les vulnérabilités HIGH en CI : des failles transitives sans correctif bloqueraient tout.
- Masquer ou obscurcir la logique cliente : ne protège rien.

**Cas limites.**

- Jeton volé par un script injecté : lisible dans `sessionStorage`. Atténué par l'absence de `v-html`
  et une petite surface de dépendances ; **pas de CSP aujourd'hui**.
- Redirection ouverte après connexion : la destination gardée dans l’onglet doit commencer par `/` et pas `//`.
- Session expirée en pleine action : un rafraîchissement, un rejeu, puis retour à `/auth`.

**Questions probables.**

- _Pourquoi `sessionStorage` ?_ Compromis entre confort (survit au rechargement) et exposition
  (un seul onglet), assumé et documenté.
- _Y a-t-il une CSP ?_ **Non, ni en-têtes de sécurité dans ce dépôt.** C'est le principal manque,
  à traiter avec une phase en mode rapport seulement.
- _Que fait Trivy ?_ Les CRITICAL bloquent le build, les HIGH sont rapportés.
- _Qu'est-ce qui ne peut jamais être fait côté client ?_ Toute décision d'autorisation.
