# Changelog

## [0.22.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.21.0...v0.22.0) (2026-12-26)


### Added

* **ui:** add a signed-in account menu to the header ([3b3ac5d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3b3ac5d4cdbec301c7a08476ff7f181ad46c1268))
* **ui:** align the game shell with the public site ([048f776](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/048f776198fd5d6d54692628492a24b2307e8746))


### Fixed

* **auth:** align sign-in screens and redirect protected tabs on logout ([96ecc85](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/96ecc8520982f68e4dedc62ca6a68b318bcff5b8))
* **auth:** preserve protected routes through sign-in ([2143d5d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2143d5db3b2cd0a0aa517beae171754ba65c1fcc))
* **auth:** restore new Keycloak sessions in open tabs ([43b1c83](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/43b1c83d4e40e31063d89377454f0c50d0ca9244))
* **auth:** restore the shared Keycloak session on navigation ([57174e3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/57174e36cdaca60565c21b5b5f2d47661094425a))
* **auth:** return to the public home after signing out ([0964db1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0964db1343fd1333d2590c37b836f29541b43b27))
* **auth:** sign out open tabs when the Keycloak session ends ([36e15e0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/36e15e0db6e1bf9dcb4d6800ea88513efcaa9eea))
* **compose:** restore RabbitMQ combat topology on startup ([62f9c2e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/62f9c2ea6e3d4ca2389dca163f406a21ae8b0b29))
* **leaderboard:** link to account achievements ([51ab72e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/51ab72e8b99c0d954b4194e1362928d13593a92f))
* **leaderboard:** use English achievement definitions in game ([5dac538](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5dac5380e1d0a60f4445cba7a137fb7af9f26a39))


### Changed

* **game:** remove the in-game leaderboard and journal ([aa9e4bb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aa9e4bb1f75a4fa1fe0c4c37abade87bcf2db2c4))

## [0.21.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.20.0...v0.21.0) (2026-12-25)


### Added

* **leaderboard:** add account and class objectives to the hero journal ([8a990dd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8a990dd610b8beb1ed7b554050e75ba070a9b81e))
* **leaderboard:** add statistics and achievements to the in-game HUD ([bb2e42e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bb2e42e8d7747f2032992f349f6b871294edbe46))
* **leaderboard:** browse, search and refresh ranked heroes in game ([b12821b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b12821b761dfc94adf8c60287928f8878533e9c9))
* **leaderboard:** explore 312 statistics and hero and account achievements in game ([6953754](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/69537545d9d5409fad9df84a2810b1a8f3def3c6))
* **leaderboard:** livrer le journal des héros et du compte en jeu ([2671dff](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2671dff562bb4e77753b8d930f500345ef67d330))
* **player:** show the NG+ rank and rename a hero ([519704a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/519704a27dfa0b0a04d22d2c717ba5f97cfad994))


### Fixed

* **leaderboard:** align game rankings and local event collection ([657f3ca](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/657f3ca9ae646a094f70e27a9f70475c41d65df6))
* **leaderboard:** default public links to the current site ([f6fa672](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f6fa672eba1be7b71be48dfe2596e7e2754a8ea7))
* **leaderboard:** improve keyboard navigation and preserve achievement links ([817a42a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/817a42aa0e7f42a0cf9a2ab4917d003e16e7bf8c))
* **leaderboard:** keep journal labels and publication dates readable ([a8e8c26](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a8e8c26f5ba7c3e117dc8ed13f423d284b3cf957))
* **player:** use a neutral placeholder for the hero name ([d63982e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d63982e3de3df25fbdd727a6c0ada0aa834efd32))
* **stack:** enable statistics consumers and build official contracts locally ([ee4bfdb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ee4bfdb2e11527378befdcde97482294d9f2fa6b))


### Changed

* **leaderboard:** share translations and simplify accessible ranking updates ([01142a4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/01142a48df02e81d686681fd533fe21c0d8b3250))

## [0.20.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.19.0...v0.20.0) (2026-12-24)


### Added

* **leaderboard:** afficher le classement publié et le rang personnel en jeu ([5531362](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/55313625a3ff328292572d870c0f085c55b8685b))
* **leaderboard:** show published rankings and personal positions in game ([1506d99](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1506d99e81163192d1a7346992a91504be9e836b))


### Fixed

* clear the open SonarCloud issues ([b85a127](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b85a127a084ffc52357e08698f10339363aad4a0))
* **dungeon:** only accept a class code that is a string ([ee1c74c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ee1c74c94af506f9f42e2cdbe82f5b34fd65d622))


### Performance

* **dungeon:** look the certain refusals up in a set ([f9d2902](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f9d29023160c90bedd9bd80ba8cf08edac80cef3))


### Changed

* **audio:** compare the run ids with an optional chain ([2bc3949](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2bc3949189809fae8e7abbf97658c68c05e7c3d4))
* **chest:** drop the redundant list role of the loot ([b5b73c1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b5b73c11d0b12e8ca5e36f2fd292a0dd585bc063))
* **combat:** read the odds out as hidden text instead of an img role ([a2724b8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a2724b8ede283d0b9558cdb86095fd5edf2ecba3))
* **combat:** read the party gauges out with native meters ([a1541db](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a1541dbff58e94ec65cd250893cf18776a72e56b))
* **dungeon:** declare the class code of a received look apart ([eb49213](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/eb4921356b014fd022d360729200f8860428f5e1))
* **dungeon:** drop the redundant list role of the party ([49f5e58](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/49f5e587fe66913f8f55c246073e9644db69a108))
* **dungeon:** name the facing of a teammate instead of nesting ternaries ([ffdcc22](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ffdcc2210f1a5b163bdeb02c1e0bd676de387413))
* **dungeon:** read the hero sheet in a mount hook ([bd7d6fe](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bd7d6fe94153430058bef0c64ec4760eedd380d2))
* **gateway:** extract the error of an attempt without response ([18d2a07](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/18d2a07e0ee590dddbbe19f548b759a02363f116))
* **gateway:** name the options of the shortcut methods ([213c045](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/213c045e94a4760c8c5d3b413c972bbcac471cc1))
* **inventory:** announce the loading bag with a live region ([85d875a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/85d875a7cbf0c423dcef9447f9e682605b24daba))
* **inventory:** name the turn unit of an effect label ([7a6672c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7a6672c7014854db9fa247f4325056b315e631a7))
* **marketplace:** announce the listing states with live regions ([e60c6fa](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e60c6fac2a3c8845bb6083623e88717b44c92fee))
* **player:** separate the assignment of the progress request from its return ([c2d6922](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c2d69225cbc965cb57afa4a2808f491007293be2))
* **player:** separate the creation of the hub from its return ([e643eeb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e643eeb0aae8cabf0ce9ef6a51b9b2aa6ac7f6a3))

## [0.19.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.18.1...v0.19.0) (2026-12-21)


### Added

* **reward:** draw the flasks as flasks and keep an empty one in the bag ([ff437a8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ff437a8526e9be2d5c5bf57c937c8a954aa639ac))
* **reward:** show the charges left of a flask out of its full count ([fae04ab](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fae04abb12e5f428dbc0b4a1a20b35648c5c79a7))
* **reward:** show the flasks in the bag with their charges left ([503832c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/503832c3dee66d84397fd248a2198da5a7cdea48))


### Fixed

* **dungeon:** block full-gauge potions and show the vials with the potions ([c0f4887](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c0f4887a6d269e47f7cb2d5ec011619b0204138e))
* **dungeon:** block in the bag a potion whose gauge is already full ([8c268f5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8c268f5d95399e6d6b77111fa4ec0ca22783d0f2))
* **reward:** show the vials with the potions in the bag ([1a44a53](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1a44a532269469b419e8ee0ea60fa4ac2bfe95d3))

## [0.18.1](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.18.0...v0.18.1) (2026-12-21)


### Fixed

* **combat:** replay the first round for a player who arrives late ([252c1a2](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/252c1a2d346dcbacec236f304ec03cf1e29b6e8a))
* **combat:** stage every blow, and the first round for late players ([c5e449b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c5e449b3581039102e86c2e966088c156376eb65))
* **combat:** stage the blows of teammates and monsters pushed by the server ([5d20d79](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5d20d7911093ef10cf8161c4facf3f756968288e))

## [0.18.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.17.0...v0.18.0) (2026-12-21)


### Added

* **combat:** let a player whose hero is knocked out spectate ([aff6e3d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aff6e3d14dbf214f6c355a4689d660993d933c85))
* **dungeon:** show the ghost to its player and hide what it should not know ([0f4089b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f4089b6fe9ca4532469c9bdba012baa5e993c94))
* **game:** redraw the dungeon and fight HUD in the site look ([743035a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/743035a46d03ac68c66976b7380136975055b9a8))


### Fixed

* **dungeon:** never lose a step while earlier ones await the server ([3b28ebd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3b28ebdb40dbec0581885b3fa17a50f912f1bddf))

## [0.17.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.16.0...v0.17.0) (2026-12-20)


### Added

* **dungeon:** follow the hero of the connected player and draw its teammates ([7b550d3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7b550d33a055c6c69ca1b663b35c8acfb4df5a5f))
* **dungeon:** read the place of each hero and the pushed run states ([0b4d54c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0b4d54c8244687640964f342cbba8da316112dd4))
* **lobby:** join a lobby by code and explore the dungeon as a group ([38e4594](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/38e45945911630e31deb183dca4cb69ef0184401))
* **player:** join a lobby and set the ready state from the hub client ([8c07ac4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8c07ac4f687807f8474fac882a212d20ecb372b8))
* **player:** join a lobby with its code ([e3a035f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e3a035fdb5e8b9d0f0e0126e663ce8e674c097a4))
* **player:** show the owner and ready members, follow the run from the lobby ([6b2b6bc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/6b2b6bc75de3ab4c33f86aea5b46005d79341069))


### Fixed

* **dungeon:** let a member leave and tell the party when the run is abandoned ([473f0a0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/473f0a0ea3ed56a24c846da8416baa0fa6e6adcf))
* **dungeon:** preserve chest retries and presence alongside potion commands ([c080bd2](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c080bd28a1da086226f6532fd5e571a325f1281c))
* **dungeon:** reveal for every hero the tiles the party has visited ([4226d94](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/4226d94ab84d8a7031fc1d2b0f7a4a5dd6e69e48))
* **dungeon:** turn and walk teammates the way they step ([87cbfe8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/87cbfe817f5e7ccaee0f2e1425e9dc2d3297c0b4))
* **game:** retain concurrent party updates and serve compressed assets ([73974c8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/73974c869ece37dd7e816331a4d0aebadf6cd465))
* **lobby:** let members switch heroes and preserve solo creator labels ([570bf35](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/570bf354640c53ddb34067bbbd47a1701efffc92))
* **multiplayer:** follow the local hero on reconnect and restrict combat controls to its owner ([f10f93f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f10f93fcedf06543fe83ac2cfb732ccbd2048b68))
* **signalr:** wait for handshake and retain party updates during pending moves ([01da0ce](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/01da0ce34c07116e7c30b3e8563c9ce27a31425b))


### Performance

* **game:** serve gzip bundles within the existing Lighthouse budget ([400e91c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/400e91cd0d0fb169a2ac90870cc5b79607417cb8))

## [0.16.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.15.0...v0.16.0) (2026-12-18)


### Added

* **dungeon:** open the bag and drink potions during a run ([6d4e99b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/6d4e99b3db271251a81c9adfe05e3dc3f48ea038))

## [0.15.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.14.0...v0.15.0) (2026-12-18)


### Added

* maj compose et env ([8d63178](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8d63178b91e61e4793b407ddec580be4df6d04a8))
* maj compose et env ([40f05d4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/40f05d43589c94c8cc1b94790814899fae727553))


### Fixed

* **compose:** provision the account deletion route before starting E2E services ([e6b7851](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e6b7851b82f4c44213e519ac240af5a8efd2adb0))

## [0.14.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.13.0...v0.14.0) (2026-12-18)


### Added

* **game:** show hero stats and item sheets ([06715cf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/06715cfa27abea9e88bcbb85e7512db9f07e15e1))

## [0.13.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.12.0...v0.13.0) (2026-12-18)


### Added

* **combat:** show the critical and dodge chances over the fighters ([dff0ad2](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/dff0ad2650246f6cbb794d3d80097ff6a4b9b96f))
* **combat:** show the odds of the fighters and the XP of the heroes ([a749178](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a749178b4c31f9c6664aa594d8abafc3065cf459))
* **player:** show the XP of the heroes everywhere ([2a41bb1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2a41bb1cf2bfada53b03c60ceda3a885313cd752))
* **seo:** keep the game client out of search engines ([577717d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/577717de63132f6ed1226efd7a194c1451fbe741))
* **seo:** keep the game client out of search engines ([2830682](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/283068238bda10fab3286bd6fb50a77766f5dcc7))

## [0.12.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.11.0...v0.12.0) (2026-12-17)


### Added

* **combat:** make the state of a fight readable at a glance ([fb29ce9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fb29ce9539c877df9b44ab3da71c04d45d7a6198))


### Fixed

* **combat:** stage the opening blows of faster monsters ([5c28198](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5c281987f7f115259743e29b4aea09ca7692092b))

## [0.11.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.10.0...v0.11.0) (2026-12-17)


### Added

* **auth:** give the Keycloak theme the look of the game menus ([7925f05](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7925f0552d20900a07ed4c86f9139a268c4c631e))
* **dev:** expose the leaderboard demo switch in Docker Compose ([c2fab37](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c2fab37d878a1b41ecf9f3f8c8af2a73b300095b))
* **dev:** expose the leaderboard demo switch in Docker Compose ([00950c6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/00950c63b3bee9e73a4bec79e1056a408628e5ce))
* **gateway:** route public leaderboard profiles without a session ([962cf46](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/962cf466983d025c96d6f3a1fee204284d6ca693))
* **gateway:** route public leaderboard profiles without a session ([a834640](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a834640ad54962e4058f7487a0355a642935d6d6))
* **inventory:** show the bag in squares and the equipment on the hero ([9cf9d37](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9cf9d3718e2d5aa8bb75abe712bf10324ae2fbbd))
* **player:** choose the gender of a hero at creation ([b67663e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b67663e97cc85557bfd618e8a26d8a060592892d))
* **player:** enter the dungeon in one click from the home ([da3c61a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/da3c61a2e8cfe688183d1513519b34bd44d0d1cd))
* **reward:** browse active marketplace listings from the dungeon ([9de3b1b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9de3b1b354a7659d3900d3b7b1d412cb4efa1c30))
* **reward:** browse active marketplace listings from the dungeon ([d9e63d7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d9e63d703fb0f361a9675c9621fe371ad8670bf8))
* **ui:** redraw the game menus from the dungeon's own art ([ddb06c3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ddb06c391a5bfea3824f3a1ab8d9a1f0bf3d910f))
* **ui:** redraw the menus from the dungeon's own art ([a12d33b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a12d33b8255b6514d186a4fd677ce85918c8d1a1))


### Fixed

* **inventory:** drop a slot selector that the quality gate rejects ([41ff13d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/41ff13dd07610c6032f6a514ab72e65e4c500137))
* **signalr:** keep idle WebSocket connections alive ([2d58879](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2d588799ecf83e6a77917e35de12b63ad37a95d3))
* **signalr:** keep idle WebSocket connections alive ([243080e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/243080e46ff528aac42c53345b424f3d7735bb46))

## [0.10.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.9.0...v0.10.0) (2026-12-16)


### Added

* **dungeon:** draw the hero exactly as the fights do ([5c04a63](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5c04a63668b2b397dc5df72a55eb40b2a7096485))
* **dungeon:** draw the hero exactly as the fights do ([ea0eec5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ea0eec5c6aee360371370e27ff746d55696e5070))
* **player:** abandon a run ([91365a0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/91365a069dc7c1c7dd3b8fdad367df65efa2586c))
* **player:** show victory, defeat and failure endings on the lobby page ([e42060b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e42060b9be7cdf5222a6dcc989e1d4ab2a840eda))
* **player:** type the full session lifecycle and its dates ([79e65fc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/79e65fcc186c37a61555e8f37baaa65fcb9d091d))
* **player:** type the full session lifecycle and show session endings ([57df801](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/57df801c5332b2103a6676379fd36478f0e6f9b0))


### Fixed

* **a11y:** bind tabindex on the dungeon board application region ([549ae8e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/549ae8e66c461850d8eeeef3265c372356c623c9))
* **a11y:** label lobby asides ([a083b04](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a083b04a779b024ac7a12016bd0b57396ab2935a))
* **a11y:** label output status elements ([de20f7c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/de20f7cc5300f55c0eae24610bce0c514e2b2270))
* **a11y:** replace status role on dungeon encounter message ([a10fad5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a10fad5b1573782398ce56646f9f5257aa0dbd55))
* **a11y:** replace status role on hero creation limit notice ([bfb3ba7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bfb3ba7254420ff1202d25cbf3869ec0f64f601c))
* **a11y:** replace status role on hero roster limit notice ([bc740b9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bc740b99d7977af7c9e0c8592081371e9f9ecb69))
* **a11y:** replace status role on hero session notice ([2e21452](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2e21452efa1c06f550785e59ceee4196fabf62ed))
* **a11y:** use dialog element for combat outcome ([3429c55](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3429c554ca08b5a8d99e4dd2a1bd9a8314e55a0e))
* **a11y:** use native radio input in hero class card ([5e2d270](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5e2d270ea10c63b2d30cfff4b53877705895aa79))
* **a11y:** use output element for chest loot status ([4547d7f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/4547d7f2f1a8232af7581dd8be99544d91234552))
* **a11y:** use output element for rewards loading status ([f995b8e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f995b8e9fc16486635dcf20bb3ac05bbe4029b29))
* **audio:** trim base url slashes without backtracking regex ([30ff299](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/30ff2995653c160a5b9bfe583531a62992d26481))
* **combat:** rename hash parameters to avoid swapped-argument ambiguity ([ab58b3f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ab58b3f66cf5ba90f6e8457e22902998daf58f64))
* **combat:** respect prefers-reduced-motion in atmosphere ([9258602](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/925860242c82a3d715213d0c3963283902a7e447))
* **combat:** sort a copy of the hero sprite layers ([7a9aa75](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7a9aa75aa94f1d06e9c8354daefb1f7a584b5d85))
* **compose:** provide Player gRPC and contracts to Leaderboard ([c9fe610](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c9fe6104e717ee321965d8f20fb43710a160e33b))
* **compose:** provide Player gRPC and contracts to Leaderboard ([786922d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/786922db06a261e7e98b46e9d1eaece14736a346))
* correct dodge transforms, enable keyboard tile selection and use an HTTPS URL base ([65dda60](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/65dda60f6d1d8e8e054c67a4399c0ecd08c274b2))
* **dungeon:** merge duplicate mage selector ([481035f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/481035fa33399662f8030633681d4ab57e5093ff))
* **dungeon:** stop chest opening from freezing the game, add hero inventory ([7b78240](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7b782408bf378f976a3b58d2849f6c25f87a488d))
* **gateway:** trim slashes without backtracking regex ([d64c961](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d64c961cc7790a5960bdb348c8aa6a13a2034785))
* **inventory:** let the opener reclaim loot and show current hero equipment ([22a2d4a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/22a2d4a751a79765d0340a531b40561c7881e125))
* **keycloak:** simplify required-marker regex ([29f1961](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/29f1961609264aec61558482912380dae09c1038))
* **player:** keep lobby errors visible when starting a game fails ([b265008](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b2650089fa38e2966399ec0f5ff009078f6d1c48))
* **player:** keep lobby errors visible when starting a game fails ([2aaffc0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2aaffc0ddb0f7880bdd0334ad2a203b940f5f860))
* **player:** keep pending and paused sessions engaged for hero deletion ([2c7714a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2c7714a020f7f255b0486f6b3ffc83c78f8400b5))
* resolve SonarCloud findings in combat, dungeon and gateway code ([bc7ca00](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bc7ca00db9ae05dd0cb606cd2b6eade08788fa3d))
* resolve SonarCloud new-code issues ([ebbaea3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ebbaea3be54d9532bc9091474868983d97a5c182))
* **reward:** use the shared idempotency key for consumables ([5b43dc9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5b43dc9b6e048ce8fd87ed8ac819e21e24c5a4c2))
* **server:** split log redaction regex into simpler patterns ([c5c568e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c5c568ed4005a15658d27c7954ddc7608d3b1034))


### Changed

* **api:** avoid nested template literal in signalRHubUrl ([5782520](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/57825205f3659f8dfa9c5e905f418ec0c2764195))
* **api:** drop async from disconnect without await ([6a516e2](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/6a516e2ff838cc1578c1278d10509cc1b1f7b9a7))
* **api:** extract hub message dispatch to reduce complexity ([0502aad](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0502aad42fbb9605a64935f90413590632cb0649))
* **audio:** use nullish assignment for supported extension ([3aaea53](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3aaea537762d4a0ddf0eb40e05faf98f10a2231c))
* **combat:** extract damage pop kind from nested ternary ([e6d24ce](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e6d24ce04f50dfd117fea59d802927416d60b61c))
* **combat:** extract damage reaction to reduce complexity ([4e1069c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/4e1069c91c72207d3dd6cc42c78eb9bd142b7ad3))
* **combat:** flatten nested ternary for hero pose ([b029c6c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b029c6c2006794209f00fdc9338470083cc5fe0b))
* **combat:** flatten nested ternary in useCombat back ([39542a5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/39542a5044a1a2508542a9234b07db3ad132d5cb))
* **combat:** move toRequest to module scope ([26a3498](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/26a3498497c7ee81c8d6ba12690f7ae141e52d31))
* **combat:** replace single-case switch with a conditional ([a3fab23](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a3fab237fffdc8546cea1af561f492c0a82d0443))
* **dungeon:** build element class names without nested templates ([be04aaa](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be04aaa45d77f41d94c055d98d96fe9e6edacaeb))
* **dungeon:** extract ground and pillar sprite choice from floorLayers ([2e17b47](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2e17b477b5f4bb18a4d99a22cf1a1ba8d292b210))
* **dungeon:** extract refused step handling from move ([b232b78](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b232b78b698392bc3de8d2d679e8e43e6b563ff2))
* **dungeon:** flatten nested ternary for tomb sprite ([78ff4bf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/78ff4bff38a3a59bdfaa7978a0061b42f7036a4b))
* **dungeon:** merge identical decoration cases ([e4accf0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e4accf04a35f565c28ff284ec5a39f785cdb859f))
* **dungeon:** remove nested template in encounter message ([0949882](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0949882c7d362cbaeebb340ac5f1eb2db43f5a62))
* **dungeon:** remove nested template literal in encounter message ([7693942](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7693942436e9d7a1b5131016d81b03af230a4993))
* **dungeon:** replace nested ternary with lookup in formatSeed ([038ff9c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/038ff9c2194b6ed3ba38c34fecb9f54b121e21cc))
* **dungeon:** split planDecorations to reduce complexity ([2040506](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2040506a6a630ed404e2aaaffbb99f868bd784dd))
* **dungeon:** use codePointAt in fog-of-war bitmap ([65f5b24](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/65f5b24b5fb4cf0bd51ea24e17d137e2a27d9bf7))
* **dungeon:** use codePointAt in sprite hash ([3ef3f49](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3ef3f49dd03d0e76113ee2f09448537bb6b88d4f))
* **dungeon:** use codePointAt in stableAnimationDelay ([63212ea](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/63212ea4bf60a25b1e6c6dacc15f9d85c08728ef))
* **dungeon:** use optional chain in diffRunCues ([495a0ac](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/495a0ac05b941ae5a968127d33c12182d79986ee))
* **dungeon:** use optional chain in retryChestLoot ([5ab817c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5ab817c7b34d4356c62f0873e33b5e80a78a1d39))
* **gateway:** detect an explicit token with the in operator ([d9890b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d9890b697d8816dbebbfc1a42f86f0130aeadebd))
* **gateway:** extract error body mapping to reduce complexity ([0aa852d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0aa852d43b4af45a5509e1bb767b5e6d029393eb))
* **gateway:** name the query value union type ([3804eef](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3804eef396f6815c647c690839a8d3b6149e841e))
* **gateway:** use conditional for explicit token without nullish assignment ([2a41b92](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2a41b9261aac7f7cbdef7573c69282acec67e637))
* **player:** simplify navigate return type in hero deletion ([65c44ff](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/65c44ff95306d2bcbc254d5a0c0db7df08e20ac5))
* **player:** simplify navigate return type in session resume ([a5cb7e3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a5cb7e34a94efc94310fc99c7edb5fb58fa3906b))
* **rewards:** flatten nested ternary in recipient owner ([5c95645](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5c956453f485e829a9b2b0c4a3bbe3b216a11c47))

## [0.9.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.8.0...v0.9.0) (2026-12-15)


### Added

* **dev:** wire combat XP and dungeon progression in local Compose ([9051890](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/90518904980f3c68c9805e7578697211688340c8))

## [0.8.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.7.0...v0.8.0) (2026-12-15)


### Added

* **combat:** display run inventory and use potions on the active hero (US1.2) ([c499c69](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c499c6908dcebc912c59cec3e9eda097eb40b805))
* **combat:** show the active buffs and debuffs of the heroes ([6130946](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/61309467b1b75ab6a839991d0934ee39dce52722))
* **combat:** show the active buffs and debuffs of the heroes (US3.3) ([5c30b43](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5c30b4335d86d7b7c18d095a34d43d808829df58))


### Fixed

* **combat:** remove the way to flee a fight ([5ef1954](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5ef1954c2f9a531752f7e7d57758bc3eeae741f4))
* **combat:** remove the way to flee a fight (AB[#732](https://github.com/ProjectLanternDI3P1P2/frontend-game/issues/732)) ([0dc0eb5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0dc0eb528efa1c289d87bc53bef9c53781a8e1b4))

## [0.7.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.6.2...v0.7.0) (2026-12-15)


### Added

* **dungeon:** remove the temporary launcher page ([65ee594](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/65ee594b92054aaef659ddc5046c6104b755b713))
* **dungeon:** remove the temporary launcher page ([024328f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/024328fecf1b01955de13e812fee6dbc0e111b92))


### Fixed

* **dungeon:** share a link that opens the lobby ([aa3c8b1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aa3c8b13b0d7d00015bc8c70c9940d8d411ac00c))

## [0.6.2](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.6.1...v0.6.2) (2026-12-14)


### Fixed

* **dungeon:** start the solo dungeon from the lobby ([43cd917](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/43cd917f250d9482514691fc3cc0adeb309ade35))
* **dungeon:** start the solo dungeon from the lobby ([7dab264](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7dab264d8ad109ea349d1694513eda6836e8a647))

## [0.6.1](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.6.0...v0.6.1) (2026-12-14)


### Fixed

* **combat:** draw every hero from its Player look ([c024e38](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c024e38a08b732afaacaef91f8b11c5f22fda1af))
* **combat:** show the monsters and the next round in the turn order ([b5e540c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b5e540c5340cc7202d4cad0eb3197186acdafc71))

## [0.6.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.5.1...v0.6.0) (2026-12-10)


### Added

* enable public leaderboard in the local stack ([f2e000f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f2e000f0a57aad6db1a2faa0d704dc61f2757850))


### Fixed

* **ci:** sign the Keycloak theme before Harbor verification ([ef4afbc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ef4afbce4419b33f93da240b9effa71307826351))
* **ci:** sign the Keycloak theme before Harbor verification ([04643d1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/04643d1ac3d7ecb84d512ad3a0f1f1befa97a138))
* **compose:** include MongoDB in standalone backend dev ([3cde9c7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3cde9c73633b8e364a9807bafd8900bc07fc1274))
* **deps:** update cross-spawn in the game lockfile ([6d1e3f5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/6d1e3f5d05c67fa01e592931d295a1aed5155c80))
* **keycloak:** update the theme base image to 26.8.2-4 ([7dd69bb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7dd69bbe809c26420c0d61c3c5d56547100ca359))
* **keycloak:** update the theme base image to 26.8.2-4 ([77c9156](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/77c9156d4d7e239c3711bc869bc7c5bf26d2c11b))


### Changed

* **game:** move leaderboard and hero statistics out of the game ([343aeb6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/343aeb6d841a7d47f59741e7770bfe2f617f1e19))
* retirer le classement du client de jeu ([baf4643](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/baf4643285ffbe6ab2b5b6fc54db529897c6f93f))

## [0.5.1](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.5.0...v0.5.1) (2026-11-27)


### Fixed

* **cd:** publish signed images with the reordered shared workflow ([092c3c0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/092c3c0a0cffeac4c059360c7741d27451c365c8))
* **cd:** publish signed images with the reordered shared workflow ([7c9343f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7c9343f8e77c783b7ec576cc07791f4d6dd80f07))

## [0.5.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.4.0...v0.5.0) (2026-11-27)


### Added

* add dungeon assets page and sprite swatch component ([04d7242](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/04d7242844856d2ac138c8ee9a214416eb479161))
* add dungeon assets page and sprite swatch component ([fab4b47](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fab4b47925fbb4d28660dc84783cb10d4d22c316))
* add local Docker Compose stack ([87ccd69](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/87ccd693866afd80e547c3c9e61134c08eb100be))
* add local Docker Compose stack ([e69685b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e69685bd22533d7167f8521bb83c6a398f70870d))
* add solo lobby screens ([f72c581](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f72c5814804a01f92fa89e41d6163f8a1b3af4f2))
* **appearance:** add hero appearance catalogue and related tests ([36884c4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/36884c4baf61329d8cdaf691a0d9e44db95a3d50))
* **appearance:** enhance hero catalogue typing and improve wardrobe definition ([0fdc9f7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0fdc9f7973a507b0c8277b24dec0fd253bbdf000))
* **audio:** add client-side sound system for the dungeon ([121721b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/121721bf8939889ecca4d511f7ee460ad669f1da))
* **audio:** add the dungeon's v1 sounds ([5caacad](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5caacad973017a9d10fb360cc6335c23404a19f8))
* **audio:** implement dynamic audio base URL handling and add audio client plugin ([2b5560b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2b5560bca78eef91610620afeaad1f4c12930653))
* **auth:** add animated dungeon Keycloak theme ([1764f5d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1764f5dd97d9a1f2b2ab12ad5368bc9fe191a4fe))
* **auth:** add animated full-screen sign-in page ([d14fa02](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d14fa02d3e8d0978aaba073ac6af7af3ba3c02fb))
* **auth:** align Keycloak theme with game tokens ([877e6db](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/877e6db1f1ef72d7dd50a9837f4d97dfce2c1d21))
* **auth:** protect game routes with Keycloak ([f7675bd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f7675bda3ffc0a8ce79de0e8cbab489f6bb70eb8))
* **auth:** recover gracefully from expired Keycloak sessions ([ed2970c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ed2970c4df1ade673879c7fdba7233113e7f16db))
* **auth:** run Keycloak in local Compose stacks ([310aeeb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/310aeebf8ab9ad29d0883ea1fecac9ac8bb5dbbc))
* configure frontend runtime endpoints ([83dcc52](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/83dcc5250685f86f44a173a9b29247005d5a4808))
* create game sessions over SignalR ([601c8eb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/601c8eb3d17f9942f7c928a23f79274b23f2e01d))
* define local leaderboard operator role ([5844b16](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5844b16db48670b97ed9807ee6645c0409c1918c))
* **dungeon:** add a debug sandbox button in development ([c3edb42](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c3edb4260921aeb6cabb0e09d45225572f95e6c4))
* **dungeon:** add easter-egg room decorations and update related logic ([ff3f0db](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ff3f0dbec22accd0a89a362683a78eeaa25fc8d4))
* **dungeon:** add new dungeon maps and related fixtures ([2872f31](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2872f313434aeb14b259bf8d36753452e944788d))
* **dungeon:** add SpawnMob to the Dungeon Hub client ([bf8f5e7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bf8f5e79912d6111d7ec7e1f98b062570b48c39b))
* **dungeon:** add the Dungeon Hub SignalR adapter ([25b0b3b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/25b0b3b81d22186de46f6dd6ce3ab5e1cade1183))
* **dungeon:** debug sandbox to spawn mobs by click ([be5f1a3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be5f1a3f34e08ae0d4c00af57907c5dfba8f2ecd))
* **dungeon:** draw the easter-egg rooms ([7821e3f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7821e3ff5134c4399a01ab35f84ba65bea4d21bd))
* **dungeon:** draw the easter-egg rooms ([30769ee](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/30769ee1503ee85bb75e1f3dba214e32150c8dd6))
* **dungeon:** draw the mobs of the run and their moves ([7343a21](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7343a21926be612210d353747d9e9def6204878c))
* **dungeon:** draw the mobs of the run and their moves ([8de6e50](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8de6e503c3cf62e1a5fc2dc7bd824ab126c0e9c9))
* **dungeon:** draw the mobs of the run and their moves ([96e2843](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/96e2843c801f6f8cf967fa8f5d1977d47888dd5b))
* **dungeon:** emit the clicked tile from the viewport ([235817c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/235817cd476cf98e6368796b52c2b0a7373d1b7d))
* **dungeon:** enhance dungeon components with accessibility improvements and code optimizations ([cfcc6c1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cfcc6c14d7eff733ac621590be4a68ac62f77502))
* **dungeon:** full-screen exploration view with overlay HUD and minimap ([3012ada](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3012adae7c3e8b199af3c8504840ed7680900983))
* **dungeon:** implement dungeon exploration feature with autotiling and sprite rendering ([af8effe](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/af8effeff48e893b516b21c498079a9f888b41a8))
* **dungeon:** implement dungeon exploration feature with autotiling and sprite rendering ([f016c6c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f016c6c16745baf0bc5bcaf1d726c0ee8f38eace))
* **dungeon:** implement fog of war persistence and update dungeon API interactions ([a59852d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a59852d82de494a5cb69a042af5b67e311bd9ae8))
* **dungeon:** implement fog of war persistence and update dungeon API interactions ([da2dda4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/da2dda4be3f6132a4660f7d82a47709da9dd9590))
* **dungeon:** implement others weapons assets and outfit for the cha… ([ccf78a9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ccf78a9c455abd86258c161b7d2aa21eb41194d5))
* **dungeon:** implement others weapons assets and outfit for the character ([9c27122](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9c2712276fc2e7697139bb9ed316fe034b1a5abc))
* **dungeon:** integrate chest loot interaction ([56db08c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/56db08c7106e06f8515510a9dede2b7f59f7a9b7))
* **dungeon:** light the hero's corridor and the start room on the minimap ([88ee8d1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/88ee8d1dff517a56cc3feede75d3a4e6a647af5f))
* **dungeon:** light the hero's corridor and the start room on the minimap ([a8b17fc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a8b17fcb9843b37bae783b9f825f8809d663b29c))
* **dungeon:** make mobs glow once in aggro ([f9766c9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f9766c9de31032d72ba32e5dc698f5ec340bcf2f))
* **dungeon:** make the mage's target glow stand out ([11bfe6c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/11bfe6cc49ca5055bfddf3f799580261b54e907b))
* **dungeon:** queue mob spawns in the explorer ([f53cb4d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f53cb4d01b9762b133e1d9ab3844fcd1f1c19264))
* **dungeon:** read the mob kind of enemy elements ([f639f4c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f639f4c36064a8021ae36e1c16356f1f34ae8c93))
* **dungeon:** send hero moves through the Dungeon Hub ([1072bda](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1072bda454e50e82ef95ab33730d04a83d00b8ef))
* **dungeon:** show a killed mob slide to where it fell, then fade out ([cb4ddd7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cb4ddd7baeb08d8e3009b49ad90c5d6eeb2dbb36))
* **dungeon:** slide every move and keep one move per slide ([be47814](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be47814802d7a2a06b53044122cb7724496b23d9))
* **dungeon:** spawn the chosen mob on click in the sandbox run ([0f12c8d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f12c8df463567a355785a9a94e91ba12eb60c2e))
* **dungeon:** support UUID chest element ids ([95ebcca](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/95ebccaed5902ff287fd736f0ead96039c77b651))
* **dungeon:** swap the mage's target ring for gathering motes ([f3b688a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f3b688a344fcb2db6eb1070c8617153ce9e604ae))
* **dungeon:** tint enemy silhouettes by mob kind ([2624da2](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2624da2d85e8b5a56393afba1ea7551d6cca3164))
* **dungeon:** tint enemy silhouettes by mob kind ([997c891](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/997c8916847bcbe90aa5a36fd5878761459c6d0c))
* **frontend:** add generic navigation and home entry ([fbc9b12](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fbc9b12cdb5536fa02f080b19d00c79192ac9a7a))
* **frontend:** add generic navigation and home entry ([be76351](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be76351f1051426b8580f7673465def66b2ac913))
* **gateway:** validate Keycloak tokens in Traefik ([7c2d76d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7c2d76d8e138f652ab60e293ee03d415db861c06))
* **hero:** implement hero appearance and layering system ([f69c473](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f69c473f3735beab91ed4892a7e3c3dad0c9853b))
* **hero:** implement hero appearance and layering system ([8f00226](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8f002264ddbc23212868cc8c49e775023d9301bf))
* integrate hero leaderboard with backend and Player roster ([feb671b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/feb671bf474c8aaf435d4adc1111501bbc42ae84))
* label backend seeded hero statistics ([cd267c4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cd267c422b6a9efff9bfc839aeb79050564373ad))
* **leaderboard:** F00 hero ranking contract, clients, mocks and rules ([71a09c1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/71a09c1a48de52e5c8e2d9debd1026b1ce083f61))
* **leaderboard:** F01 hero statistics and leaderboard on simulated data ([75e84be](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/75e84bedb9ff52b2b0e7d1877abbf5aa6b8e18b1))
* **leaderboard:** F02 ranking page step 1 (table, filters, URL, pagination, jump) ([27ad101](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/27ad101455de8906b0e751dea3ddbb9351a05fed))
* **leaderboard:** F02 ranking states, statuses and accessibility (step 2) ([cd89728](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cd8972822ee4559ff7b1efd97bb172558da335e4))
* **leaderboard:** F03 hero row detail and facts drawer ([402f09c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/402f09cd5be4f4f99d03401ea17274dfb8ad35a0))
* **leaderboard:** F04 public SSR rankings page ([b5aedde](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b5aedde7cad306109cc0a25d917b28a0da848f48))
* **lobby:** launch seeded dungeon runs ([458ae68](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/458ae685db6d36496713df8556cad44dac5bc8d5))
* **lobby:** launch seeded dungeon runs ([65ed7ea](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/65ed7ea18bc08d8e88584759d4d6347d1d19f164))
* **player:** add active session resume composable ([bd5d8bd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bd5d8bdb297cfc39b9de647425aa9875613a7b78))
* **player:** add hero creation flow ([8cfc392](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8cfc392d8b088b694e9ee62adb9dcf1418af02c5))
* **player:** add hero detail selection controls ([b07a2ba](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b07a2ba1de5c26f6bc0b83d3c35e96e9eb528f2f))
* **player:** add hero list and selection ([7488c25](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7488c2547d426e74e04e971e76998cedac6f7b12))
* **player:** add hero sheet view ([9cec374](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9cec37430db2feb92a13cb4f5f8f691c6c828a10))
* **player:** add solo run start flow ([e7f07cd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e7f07cdf5c842dfa52120de713993f5181aa8ae4))
* **player:** confirm newly created heroes ([5d40343](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5d40343c7245ed7861493cdf561bd1854a480679))
* **player:** customize the hero skin and hair at creation ([c4b34db](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c4b34db7d7444387fcca952f47e520578100be2c))
* **player:** customize the hero skin and hair at creation ([546ee19](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/546ee19ee299889824551e0df987efdfeac104b8))
* **player:** delete a hero from its sheet (US-PLAYER-10) ([b09d549](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b09d549bba09d1ba3a6daca4802f5d4bcc5f12fe))
* **player:** delete a hero from its sheet (US-PLAYER-10) ([09c78dc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/09c78dcbd0c8c3915e0e585f678ab85ce435fde7))
* **player:** expose rejection code and active session from the hub ([d3cb1b5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d3cb1b57900b246f2c5ff3f1ae1718db936ec989))
* **player:** offer to resume the session when a hero is already engaged ([f828847](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f8288476d675bf2c27f98bc921a0a1d5d5d132c0))
* **player:** offer to resume the session when a hero is already engaged ([e203f44](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e203f44cd626e0fac686412c5b153c1236eadfad))
* **player:** redesign game creation view ([23c1f0b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/23c1f0b99e725e2c4ed8628392d7cd5311bb54c3))
* **player:** redesign hero creation flow ([c029e68](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c029e6866f23457a06408c2143013f8f3d9b1672))
* **player:** redesign hero roster ([a83446a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a83446a75094e5b9d76dcc5554f8e614da4c6502))
* **player:** route player API through its service prefix ([7764bd4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7764bd401ac0d8eb00341b460b38c602702cfae6))
* **player:** route player API through its service prefix ([a40814c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a40814cb04130475be20f1e59748020c3d7b05a2))
* **player:** scope gameplay to the signed-in player ([930581a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/930581ad48562705675f6b1c56934243748a3378))
* read hero rankings from leaderboard backend ([ff578b7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ff578b7a6f357a8f558accb01b0b5f12fb19f1d9))
* **rewards:** show how group rewards were distributed (US 611) ([f41b834](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f41b834ce29fa9ecfdc175dcf5f82036ab8d5ad0))
* **rewards:** show how group rewards were distributed on the run screen ([0335c9b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0335c9bcfcdcbbde50448ae6b879f023e07d59f2))
* **rewards:** show the group reward distribution of a run (US 611) ([c04067f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c04067f9474223fe0f8d84c72fc8502b8803b9ce))
* route leaderboard through service-scoped API ([bf375b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bf375b643ae29d1a060cf48564720855edc27bbb))
* select heroes from a modal ([7499838](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7499838ea816c2e79b8e3d693096af97fbc488ef))
* separate package and local Docker builds ([f2a8baf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f2a8baf2eb771a9420e5673493d0856fb59eeb3e))
* separate package and local Docker builds ([0f9bf8f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f9bf8feae37771850254e6515965a8fa2752e1c))
* **telemetry:** relay browser events to container logs ([caa0a0d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/caa0a0d358c214ebe8dadda127f4bc1e16c854a8))
* **telemetry:** relay browser events to JSON container logs ([7f63ceb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7f63ceb8360b3c3ac233d3c42b95abdd98bd39fc))
* **ui:** add medieval fantasy component library ([fc02d58](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fc02d58755ed4a3d595b3b22f473c5e7994b2026))
* **ui:** add reusable toast notifications ([4528662](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/45286622baf38e274dcb25b3fde16c38ac25513b))
* update DungeonSpriteSwatch component to use img tag and improve accessibility ([8e070ff](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8e070ff0c2cbf607ef884218f755afbe72b126a3))


### Fixed

* align leaderboard gateway and local stack ([5de2ded](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5de2deda5aa4094fb08550b9b636ba5f2b1e6bac))
* align solo lobby with game layout ([a1d3dc9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a1d3dc9b6e046d2f311244b8f95d3c8164ff6b7d))
* **auth:** address Keycloak review feedback ([5654010](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/56540103c0b36c5d9015586c7d4d305113523410))
* **auth:** clean Keycloak callback after hydration ([5d8b6ff](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5d8b6ff816e1b6ed80466410baceb1438723bb31))
* **auth:** hold protected root until Keycloak is ready ([5e3b510](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5e3b510857ef14421d2ff290daabda29c8f02ade))
* **auth:** prevent unstyled Keycloak theme flash ([c5e9d4a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c5e9d4a35b8a6014ce69c4f2f26b2abe57e71b44))
* **auth:** refresh expired tokens before sign-out ([4286ca1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/4286ca1193f4fcedf353002b22f3b94c3de00e77))
* **auth:** render session-dependent routes on the client ([a79a558](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a79a5582a57e7150ee69144cff6d1621cbeb1ae1))
* **cd:** change deployment branch from dev to main ([dd7d713](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/dd7d713a0ec12ad00bf5d4ceb1980b3007d7eb71))
* **cd:** change deployment branch from dev to main ([9a8da75](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9a8da754007dd2205b923b4f1d859032bf1af9e4))
* **cd:** publish images through groupe7 Harbor domain ([0e0ae67](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0e0ae67d3699676bb58b6ff14d83c71e310f1b54))
* **cd:** publish through private Harbor 10.4.111.200:18443 ([2a7d2e6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2a7d2e6a55d5e16cfecf2a4c5fe6c4d64341d691))
* **cd:** publish through private Harbor endpoint ([e54b4a0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e54b4a09a05570c3b5bededa51acf722e31f60fa))
* **cd:** use shared workflow with new Harbor endpoint ([2fa6292](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2fa62922fb150da0193bff2ed17d86b3c15a77a1))
* ci ([8a77f1a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8a77f1a7e8f10e1877851c01ae4d447af6886482))
* **ci:** bake production gateway URL into Nuxt build ([7b7ffdf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7b7ffdf55e9a917fd39ab49a44e785352266b6f6))
* **ci:** bake production gateway URL into Nuxt build ([5c73ee5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5c73ee55263e99a861d1c161a08eb32909405feb))
* **ci:** pin corrected Harbor verification workflow ([43e6d06](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/43e6d060377a21027c241e56327cbb31bcbbef1f))
* **ci:** pin corrected Harbor workflow ([3a910ae](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3a910aec20416b5ae1bb94d4745a612149d4a184))
* **ci:** pin reusable workflow revision ([75e22b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/75e22b6f5c26e4705d12e77665a336773376dccb))
* **ci:** publish prebuilt frontend image to Harbor ([5348756](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/53487564065c0b2033d21a4d0d0a7e3999da6d16))
* **ci:** publish prebuilt image to Harbor ([aee61d5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aee61d5ad33d7d24c755af2c558eda233cd47baa))
* clamp long hero names ([db564d8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/db564d820dc26f8efb9a5af4f310c7c8e5bbd959))
* **compose:** build leaderboard with development Dockerfile ([f1c8c39](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f1c8c39da1f02f45a53fba0f407644323c6f8280))
* **compose:** use current leaderboard Dockerfile locally ([7e2d3b0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7e2d3b0163be8f8bdb0c489e2b8c7784002be8c2))
* **dev:** proxy local API requests through Nuxt ([fd6ae73](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fd6ae73a9f176db5c07145226896c6df590c84ac))
* display circular appearance swatches ([d50a003](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d50a003a1d36af0b4daa9909c2fccbe75bea312b))
* display circular appearance swatches ([0f752a9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f752a9ead570b86640abf1c542a27a3af4099c7))
* drop obsolete progression consumer topology ([800be08](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/800be0854f723af4877b4e70c336e9a3a8d792bc))
* **dungeon:** brighten the placeholder before tinting mobs ([a261b83](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a261b836ab675c3f599596c2bb2324729e5ace16))
* **dungeon:** format the replayed seed and show the real validation error ([32817f8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/32817f849183916f58a1fd72a0cd4c8e02e98f81))
* **dungeon:** format the replayed seed as it is typed ([2b365a3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2b365a30ea7ac8c16720b7bda822087c63f9e889))
* **dungeon:** hide the teleport glow of unseen mages ([0881586](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/08815862c392976c1b1808d2ce17f434f5887f05))
* **dungeon:** improve code readability by formatting template syntax in DungeonViewport and [runId] components ([33dbe28](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/33dbe28cd13e6ad6bad3304a5a35666bf8b70f6b))
* **dungeon:** update button components to use ButtonType and ButtonVariant enums for consistency ([9fda7f7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9fda7f7e33edc9683bba48d0525a884088c8e7ab))
* Fix CSS style ([eed3a0e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/eed3a0e1a5268fdc0499382a9b45b9b8c65f126f))
* forward Keycloak realm roles to leaderboard ([cbeed3a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cbeed3a5603c148959c6c2c800cecc3d17721ad6))
* **frontend:** address navigation review feedback ([318ae15](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/318ae159449e5948eaafaa2f2d1c0d7ee85a4986))
* **frontend:** render the home shell at the root route ([685da70](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/685da707c6c9dad9e6a1d0849398b16d758ad50c))
* **gateway:** show the first field error of a validation problem ([0b5ef8e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0b5ef8ea718257daeea150e0e662052090d4650d))
* keep hero picker header fixed ([6e5a86b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/6e5a86b8e11c0ecda3898c1bd5f9decfbbc04d3e))
* keep player home imports at module top ([c9df901](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c9df9019debcc777ec238b566a55c49b87def799))
* **leaderboard:** F01 harden load error, live region and consolidation date ([03078cc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/03078cc700b63b50a18fc3805ba94c31751edc12))
* **leaderboard:** F02 empty-season action, separator per sort, review fixes ([44de25b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/44de25b82943968e33c0935aa4658ac670bd8f1f))
* **leaderboard:** F03 clear stale facts on reopen and review fixes ([2423557](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/242355757c682a13733db5556a01924b67965f2f))
* load public configuration at runtime ([18483c4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/18483c4134348fb33cbcdab1b23b7ae92483c39e))
* open selected Player hero from progression tab ([e326712](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e326712678a323b8505982002b9401edf6e0769e))
* **player:** avoid selecting first hero by default ([74e45af](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/74e45af9ff52aeb834e28ce961165939df86b6f0))
* **player:** cancel lobby redirect when reopened ([a28c5f1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a28c5f105aa876200316b7ac31d9b9493c0667ca))
* **player:** contain long hero names ([e66c3be](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e66c3bede76551eacdf8918d6952447eeaf57df8))
* **player:** explain a closed lobby and go back to Join a game ([aec5559](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aec55592de8d0bf67cf14883b50f19e003d37ded))
* **player:** handle full hero rosters ([0bccc2e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0bccc2e82b0e8c2d63561d66937023fe42651960))
* **player:** keep home hero cards roster-sized ([3280d2a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3280d2a8ec93631dea6d58d05aa3174770044466))
* **player:** limit hero names to 24 characters ([62dbe7e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/62dbe7e04712711fb0e1ccd7520177e4ce7a9ff0))
* **player:** merge hero deletion and appearance changes ([5ac6733](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5ac67331a406932e97401290d6ef59a96840b738))
* **player:** narrow selected hero before lobby creation ([e8eb2b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e8eb2b6390744c448c85309c9b3e20aa56b212a5))
* **player:** remove duplicate session warning ([11d905c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/11d905ce5c2a8b9a4dd7a4760012c1c7b0f140d5))
* **player:** restore the dungeon hero catalogue in appearance.ts ([2616b5a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2616b5aa424057ab4ad1c7e8df49f8c46e09d077))
* **player:** return to browser history on hero cancel ([1fcdfed](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1fcdfed4c06f88b2578afe4b43bff294f2d68f85))
* **player:** route hero creation confirmation ([90bd260](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/90bd2602b5c30bdcec6181185fc7022cc9bffbe7))
* **player:** show projected hero roster count ([9480008](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9480008cbaf49c2750aef11f959d7fa28cec06c3))
* **player:** stabilize hero card metadata ([5301e03](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5301e031345190b9a0a2574685da1ef757f63c31))
* **player:** tolerate missing hero creation dates ([0a388a5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0a388a542f2a52201f35595a0eebb4be67d6f2b1))
* preserve planned progression event settings ([3de7ea9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3de7ea9ca4bb36f49da0ed1a28555fae2d26e746))
* remove legacy leaderboard gateway routes ([c61529a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c61529a68a25573b423f1438338230b393a2e9c9))
* render nested lobby routes ([0928570](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0928570c84cef75dfb356e9617858a58267980e5))
* restore reserved progression event topology ([dbfa5e0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/dbfa5e083f1d5bc2f63a65ca36f737d453043d12))
* **rewards:** flag the viewer's rewards with viewerPlayerId (US 611) ([ac43a45](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ac43a45acfcd53585031a1e338c1cdf0a0534df5))
* **rewards:** identify recipients by the player's heroes (US 611) ([5e680bd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5e680bde6ae10f598e4a188c4ac5f2700f5f6d7f))
* **rewards:** route /api/rewards/v1 to Reward in the local gateway ([7a57644](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7a57644d5df5eff5865e2c98899d3689e342edb6))
* **reward:** translate chest retry button ([f172adc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f172adc633ff41f8ef60cb8a7ce11b00deac40be))
* scan season suffix without regex backtracking ([e85225e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e85225e49fbe7f86ee03f9d20a888dee37f5f840))
* **security:** harden client randomness and redaction ([a1c746b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a1c746b833b626331ed85c06e20c010cdef4578c))
* **security:** patch frontend image and dependencies ([bd41c90](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bd41c902e8b42ee8a934fe4154899fe24bbb4a19))
* **security:** patch frontend image and dependencies ([69cf475](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/69cf47529d26bb95e179dd4a3f8c6f561270e9c4))
* serve game under production path ([8429ae9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8429ae93dd10bf53a28dad347ce142588a02a756))
* servir le jeu sous /game ([10b6346](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/10b634658642ade5fa1e68ee9d33569f89d475fd))
* show the authenticated player name in leaderboard ([3938931](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3938931dedab9efe73b1079de4461d1340dfb109))
* start leaderboard with its Mongo event store ([c223977](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c223977b9b5c6cd1e2472d7115916c4610568920))
* test ([4562e9e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/4562e9eb178a9f8a02307629a6844b9563b9adb5))
* test ([e0c0175](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e0c01757e56542a676b851935ed18102416ce1d0))
* **traefik:** route Rewards API under versioned prefix ([288923d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/288923d24c21df052fd730f2e32b3112d181fa42))
* **ui:** address accessibility findings ([003cb24](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/003cb2407f8a42bf309c7adb9ec3f67053a23146))
* **ui:** order component imports for lint ([ca93dbf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ca93dbff55237a1a2a2723e4376f9f91fac6f108))


### Changed

* **player:** drive hero deletion from activeSession ([859d65f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/859d65f2c55698431e8bb15d4b878ce5450f4ce2))
* **rewards:** keep US 611 changes inside the rewards feature ([a6149bb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a6149bb3e333a8196354af686b08bfa38a109407))
* share SignalR hub transport ([01b2b57](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/01b2b5734405fad290bfd9670d3394ddc5c1316c))


### Reverted

* **ci:** restore workflow commands ([07abe89](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/07abe894f6549414b57185912de67b6ebf4e5012))

## [0.4.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.3.0...v0.4.0) (2026-11-27)


### Added

* **audio:** add client-side sound system for the dungeon ([121721b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/121721bf8939889ecca4d511f7ee460ad669f1da))
* **audio:** add the dungeon's v1 sounds ([5caacad](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5caacad973017a9d10fb360cc6335c23404a19f8))
* **audio:** implement dynamic audio base URL handling and add audio client plugin ([2b5560b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2b5560bca78eef91610620afeaad1f4c12930653))
* define local leaderboard operator role ([5844b16](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5844b16db48670b97ed9807ee6645c0409c1918c))
* **dungeon:** add easter-egg room decorations and update related logic ([ff3f0db](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ff3f0dbec22accd0a89a362683a78eeaa25fc8d4))
* **dungeon:** draw the easter-egg rooms ([7821e3f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7821e3ff5134c4399a01ab35f84ba65bea4d21bd))
* **dungeon:** draw the easter-egg rooms ([30769ee](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/30769ee1503ee85bb75e1f3dba214e32150c8dd6))
* integrate hero leaderboard with backend and Player roster ([feb671b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/feb671bf474c8aaf435d4adc1111501bbc42ae84))
* label backend seeded hero statistics ([cd267c4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cd267c422b6a9efff9bfc839aeb79050564373ad))
* **player:** add active session resume composable ([bd5d8bd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bd5d8bdb297cfc39b9de647425aa9875613a7b78))
* **player:** expose rejection code and active session from the hub ([d3cb1b5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d3cb1b57900b246f2c5ff3f1ae1718db936ec989))
* **player:** offer to resume the session when a hero is already engaged ([f828847](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f8288476d675bf2c27f98bc921a0a1d5d5d132c0))
* **player:** offer to resume the session when a hero is already engaged ([e203f44](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e203f44cd626e0fac686412c5b153c1236eadfad))
* read hero rankings from leaderboard backend ([ff578b7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ff578b7a6f357a8f558accb01b0b5f12fb19f1d9))
* **rewards:** show how group rewards were distributed (US 611) ([f41b834](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f41b834ce29fa9ecfdc175dcf5f82036ab8d5ad0))
* **rewards:** show the group reward distribution of a run (US 611) ([c04067f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c04067f9474223fe0f8d84c72fc8502b8803b9ce))
* route leaderboard through service-scoped API ([bf375b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bf375b643ae29d1a060cf48564720855edc27bbb))
* **telemetry:** relay browser events to container logs ([caa0a0d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/caa0a0d358c214ebe8dadda127f4bc1e16c854a8))
* **telemetry:** relay browser events to JSON container logs ([7f63ceb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7f63ceb8360b3c3ac233d3c42b95abdd98bd39fc))


### Fixed

* align leaderboard gateway and local stack ([5de2ded](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5de2deda5aa4094fb08550b9b636ba5f2b1e6bac))
* **compose:** build leaderboard with development Dockerfile ([f1c8c39](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f1c8c39da1f02f45a53fba0f407644323c6f8280))
* **compose:** use current leaderboard Dockerfile locally ([7e2d3b0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7e2d3b0163be8f8bdb0c489e2b8c7784002be8c2))
* drop obsolete progression consumer topology ([800be08](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/800be0854f723af4877b4e70c336e9a3a8d792bc))
* forward Keycloak realm roles to leaderboard ([cbeed3a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cbeed3a5603c148959c6c2c800cecc3d17721ad6))
* open selected Player hero from progression tab ([e326712](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e326712678a323b8505982002b9401edf6e0769e))
* preserve planned progression event settings ([3de7ea9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3de7ea9ca4bb36f49da0ed1a28555fae2d26e746))
* remove legacy leaderboard gateway routes ([c61529a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c61529a68a25573b423f1438338230b393a2e9c9))
* restore reserved progression event topology ([dbfa5e0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/dbfa5e083f1d5bc2f63a65ca36f737d453043d12))
* **rewards:** flag the viewer's rewards with viewerPlayerId (US 611) ([ac43a45](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ac43a45acfcd53585031a1e338c1cdf0a0534df5))
* **rewards:** identify recipients by the player's heroes (US 611) ([5e680bd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5e680bde6ae10f598e4a188c4ac5f2700f5f6d7f))
* **rewards:** route /api/rewards/v1 to Reward in the local gateway ([7a57644](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7a57644d5df5eff5865e2c98899d3689e342edb6))
* scan season suffix without regex backtracking ([e85225e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e85225e49fbe7f86ee03f9d20a888dee37f5f840))
* **security:** patch frontend image and dependencies ([bd41c90](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bd41c902e8b42ee8a934fe4154899fe24bbb4a19))
* **security:** patch frontend image and dependencies ([69cf475](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/69cf47529d26bb95e179dd4a3f8c6f561270e9c4))
* show the authenticated player name in leaderboard ([3938931](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3938931dedab9efe73b1079de4461d1340dfb109))
* start leaderboard with its Mongo event store ([c223977](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c223977b9b5c6cd1e2472d7115916c4610568920))
* **traefik:** route Rewards API under versioned prefix ([288923d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/288923d24c21df052fd730f2e32b3112d181fa42))


### Changed

* **rewards:** keep US 611 changes inside the rewards feature ([a6149bb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a6149bb3e333a8196354af686b08bfa38a109407))

## [0.3.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.2.3...v0.3.0) (2026-10-23)


### Added

* **dungeon:** add a debug sandbox button in development ([c3edb42](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c3edb4260921aeb6cabb0e09d45225572f95e6c4))
* **dungeon:** add SpawnMob to the Dungeon Hub client ([bf8f5e7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/bf8f5e79912d6111d7ec7e1f98b062570b48c39b))
* **dungeon:** debug sandbox to spawn mobs by click ([be5f1a3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be5f1a3f34e08ae0d4c00af57907c5dfba8f2ecd))
* **dungeon:** emit the clicked tile from the viewport ([235817c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/235817cd476cf98e6368796b52c2b0a7373d1b7d))
* **dungeon:** queue mob spawns in the explorer ([f53cb4d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f53cb4d01b9762b133e1d9ab3844fcd1f1c19264))
* **dungeon:** spawn the chosen mob on click in the sandbox run ([0f12c8d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f12c8df463567a355785a9a94e91ba12eb60c2e))
* **dungeon:** support UUID chest element ids ([95ebcca](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/95ebccaed5902ff287fd736f0ead96039c77b651))


### Fixed

* **auth:** address Keycloak review feedback ([5654010](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/56540103c0b36c5d9015586c7d4d305113523410))
* **ci:** bake production gateway URL into Nuxt build ([7b7ffdf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7b7ffdf55e9a917fd39ab49a44e785352266b6f6))
* **ci:** bake production gateway URL into Nuxt build ([5c73ee5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5c73ee55263e99a861d1c161a08eb32909405feb))
* keep player home imports at module top ([c9df901](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c9df9019debcc777ec238b566a55c49b87def799))
* load public configuration at runtime ([18483c4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/18483c4134348fb33cbcdab1b23b7ae92483c39e))

## [0.2.3](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.2.2...v0.2.3) (2026-10-22)


### Fixed

* serve game under production path ([8429ae9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8429ae93dd10bf53a28dad347ce142588a02a756))
* servir le jeu sous /game ([10b6346](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/10b634658642ade5fa1e68ee9d33569f89d475fd))

## [0.2.2](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.2.1...v0.2.2) (2026-10-21)


### Fixed

* ci ([8a77f1a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8a77f1a7e8f10e1877851c01ae4d447af6886482))

## [0.2.1](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.2.0...v0.2.1) (2026-10-21)


### Fixed

* **cd:** publish images through groupe7 Harbor domain ([0e0ae67](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0e0ae67d3699676bb58b6ff14d83c71e310f1b54))
* **cd:** publish through private Harbor 10.4.111.200:18443 ([2a7d2e6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2a7d2e6a55d5e16cfecf2a4c5fe6c4d64341d691))
* **cd:** publish through private Harbor endpoint ([e54b4a0](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e54b4a09a05570c3b5bededa51acf722e31f60fa))
* **cd:** use shared workflow with new Harbor endpoint ([2fa6292](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2fa62922fb150da0193bff2ed17d86b3c15a77a1))

## [0.2.0](https://github.com/ProjectLanternDI3P1P2/frontend-game/compare/v0.1.0...v0.2.0) (2026-10-21)


### Added

* add dungeon assets page and sprite swatch component ([04d7242](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/04d7242844856d2ac138c8ee9a214416eb479161))
* add dungeon assets page and sprite swatch component ([fab4b47](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fab4b47925fbb4d28660dc84783cb10d4d22c316))
* add local Docker Compose stack ([87ccd69](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/87ccd693866afd80e547c3c9e61134c08eb100be))
* add local Docker Compose stack ([e69685b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e69685bd22533d7167f8521bb83c6a398f70870d))
* add solo lobby screens ([f72c581](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f72c5814804a01f92fa89e41d6163f8a1b3af4f2))
* **appearance:** add hero appearance catalogue and related tests ([36884c4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/36884c4baf61329d8cdaf691a0d9e44db95a3d50))
* **appearance:** enhance hero catalogue typing and improve wardrobe definition ([0fdc9f7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0fdc9f7973a507b0c8277b24dec0fd253bbdf000))
* configure frontend runtime endpoints ([83dcc52](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/83dcc5250685f86f44a173a9b29247005d5a4808))
* create game sessions over SignalR ([601c8eb](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/601c8eb3d17f9942f7c928a23f79274b23f2e01d))
* **dungeon:** add new dungeon maps and related fixtures ([2872f31](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2872f313434aeb14b259bf8d36753452e944788d))
* **dungeon:** add the Dungeon Hub SignalR adapter ([25b0b3b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/25b0b3b81d22186de46f6dd6ce3ab5e1cade1183))
* **dungeon:** draw the mobs of the run and their moves ([7343a21](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7343a21926be612210d353747d9e9def6204878c))
* **dungeon:** draw the mobs of the run and their moves ([8de6e50](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8de6e503c3cf62e1a5fc2dc7bd824ab126c0e9c9))
* **dungeon:** draw the mobs of the run and their moves ([96e2843](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/96e2843c801f6f8cf967fa8f5d1977d47888dd5b))
* **dungeon:** enhance dungeon components with accessibility improvements and code optimizations ([cfcc6c1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cfcc6c14d7eff733ac621590be4a68ac62f77502))
* **dungeon:** full-screen exploration view with overlay HUD and minimap ([3012ada](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3012adae7c3e8b199af3c8504840ed7680900983))
* **dungeon:** implement dungeon exploration feature with autotiling and sprite rendering ([af8effe](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/af8effeff48e893b516b21c498079a9f888b41a8))
* **dungeon:** implement dungeon exploration feature with autotiling and sprite rendering ([f016c6c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f016c6c16745baf0bc5bcaf1d726c0ee8f38eace))
* **dungeon:** implement fog of war persistence and update dungeon API interactions ([a59852d](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a59852d82de494a5cb69a042af5b67e311bd9ae8))
* **dungeon:** implement fog of war persistence and update dungeon API interactions ([da2dda4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/da2dda4be3f6132a4660f7d82a47709da9dd9590))
* **dungeon:** light the hero's corridor and the start room on the minimap ([88ee8d1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/88ee8d1dff517a56cc3feede75d3a4e6a647af5f))
* **dungeon:** light the hero's corridor and the start room on the minimap ([a8b17fc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a8b17fcb9843b37bae783b9f825f8809d663b29c))
* **dungeon:** make mobs glow once in aggro ([f9766c9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f9766c9de31032d72ba32e5dc698f5ec340bcf2f))
* **dungeon:** make the mage's target glow stand out ([11bfe6c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/11bfe6cc49ca5055bfddf3f799580261b54e907b))
* **dungeon:** read the mob kind of enemy elements ([f639f4c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f639f4c36064a8021ae36e1c16356f1f34ae8c93))
* **dungeon:** send hero moves through the Dungeon Hub ([1072bda](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1072bda454e50e82ef95ab33730d04a83d00b8ef))
* **dungeon:** show a killed mob slide to where it fell, then fade out ([cb4ddd7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/cb4ddd7baeb08d8e3009b49ad90c5d6eeb2dbb36))
* **dungeon:** slide every move and keep one move per slide ([be47814](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be47814802d7a2a06b53044122cb7724496b23d9))
* **dungeon:** swap the mage's target ring for gathering motes ([f3b688a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f3b688a344fcb2db6eb1070c8617153ce9e604ae))
* **dungeon:** tint enemy silhouettes by mob kind ([2624da2](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2624da2d85e8b5a56393afba1ea7551d6cca3164))
* **dungeon:** tint enemy silhouettes by mob kind ([997c891](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/997c8916847bcbe90aa5a36fd5878761459c6d0c))
* **frontend:** add generic navigation and home entry ([fbc9b12](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fbc9b12cdb5536fa02f080b19d00c79192ac9a7a))
* **frontend:** add generic navigation and home entry ([be76351](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/be76351f1051426b8580f7673465def66b2ac913))
* **hero:** implement hero appearance and layering system ([f69c473](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f69c473f3735beab91ed4892a7e3c3dad0c9853b))
* **hero:** implement hero appearance and layering system ([8f00226](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8f002264ddbc23212868cc8c49e775023d9301bf))
* **lobby:** launch seeded dungeon runs ([458ae68](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/458ae685db6d36496713df8556cad44dac5bc8d5))
* **lobby:** launch seeded dungeon runs ([65ed7ea](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/65ed7ea18bc08d8e88584759d4d6347d1d19f164))
* **player:** add hero creation flow ([8cfc392](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8cfc392d8b088b694e9ee62adb9dcf1418af02c5))
* **player:** add hero detail selection controls ([b07a2ba](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b07a2ba1de5c26f6bc0b83d3c35e96e9eb528f2f))
* **player:** add hero list and selection ([7488c25](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7488c2547d426e74e04e971e76998cedac6f7b12))
* **player:** add hero sheet view ([9cec374](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9cec37430db2feb92a13cb4f5f8f691c6c828a10))
* **player:** add solo run start flow ([e7f07cd](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e7f07cdf5c842dfa52120de713993f5181aa8ae4))
* **player:** confirm newly created heroes ([5d40343](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5d40343c7245ed7861493cdf561bd1854a480679))
* **player:** customize the hero skin and hair at creation ([c4b34db](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c4b34db7d7444387fcca952f47e520578100be2c))
* **player:** customize the hero skin and hair at creation ([546ee19](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/546ee19ee299889824551e0df987efdfeac104b8))
* **player:** delete a hero from its sheet (US-PLAYER-10) ([b09d549](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/b09d549bba09d1ba3a6daca4802f5d4bcc5f12fe))
* **player:** delete a hero from its sheet (US-PLAYER-10) ([09c78dc](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/09c78dcbd0c8c3915e0e585f678ab85ce435fde7))
* **player:** redesign game creation view ([23c1f0b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/23c1f0b99e725e2c4ed8628392d7cd5311bb54c3))
* **player:** redesign hero creation flow ([c029e68](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/c029e6866f23457a06408c2143013f8f3d9b1672))
* **player:** redesign hero roster ([a83446a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a83446a75094e5b9d76dcc5554f8e614da4c6502))
* **player:** route player API through its service prefix ([7764bd4](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7764bd401ac0d8eb00341b460b38c602702cfae6))
* **player:** route player API through its service prefix ([a40814c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a40814cb04130475be20f1e59748020c3d7b05a2))
* select heroes from a modal ([7499838](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/7499838ea816c2e79b8e3d693096af97fbc488ef))
* separate package and local Docker builds ([f2a8baf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/f2a8baf2eb771a9420e5673493d0856fb59eeb3e))
* separate package and local Docker builds ([0f9bf8f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f9bf8feae37771850254e6515965a8fa2752e1c))
* **ui:** add medieval fantasy component library ([fc02d58](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fc02d58755ed4a3d595b3b22f473c5e7994b2026))
* **ui:** add reusable toast notifications ([4528662](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/45286622baf38e274dcb25b3fde16c38ac25513b))
* update DungeonSpriteSwatch component to use img tag and improve accessibility ([8e070ff](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/8e070ff0c2cbf607ef884218f755afbe72b126a3))


### Fixed

* align solo lobby with game layout ([a1d3dc9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a1d3dc9b6e046d2f311244b8f95d3c8164ff6b7d))
* **cd:** change deployment branch from dev to main ([dd7d713](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/dd7d713a0ec12ad00bf5d4ceb1980b3007d7eb71))
* **cd:** change deployment branch from dev to main ([9a8da75](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9a8da754007dd2205b923b4f1d859032bf1af9e4))
* **ci:** pin corrected Harbor verification workflow ([43e6d06](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/43e6d060377a21027c241e56327cbb31bcbbef1f))
* **ci:** pin corrected Harbor workflow ([3a910ae](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/3a910aec20416b5ae1bb94d4745a612149d4a184))
* **ci:** pin reusable workflow revision ([75e22b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/75e22b6f5c26e4705d12e77665a336773376dccb))
* **ci:** publish prebuilt frontend image to Harbor ([5348756](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/53487564065c0b2033d21a4d0d0a7e3999da6d16))
* **ci:** publish prebuilt image to Harbor ([aee61d5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aee61d5ad33d7d24c755af2c558eda233cd47baa))
* clamp long hero names ([db564d8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/db564d820dc26f8efb9a5af4f310c7c8e5bbd959))
* **dev:** proxy local API requests through Nuxt ([fd6ae73](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/fd6ae73a9f176db5c07145226896c6df590c84ac))
* display circular appearance swatches ([d50a003](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/d50a003a1d36af0b4daa9909c2fccbe75bea312b))
* display circular appearance swatches ([0f752a9](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0f752a9ead570b86640abf1c542a27a3af4099c7))
* **dungeon:** brighten the placeholder before tinting mobs ([a261b83](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a261b836ab675c3f599596c2bb2324729e5ace16))
* **dungeon:** format the replayed seed and show the real validation error ([32817f8](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/32817f849183916f58a1fd72a0cd4c8e02e98f81))
* **dungeon:** format the replayed seed as it is typed ([2b365a3](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2b365a30ea7ac8c16720b7bda822087c63f9e889))
* **dungeon:** hide the teleport glow of unseen mages ([0881586](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/08815862c392976c1b1808d2ce17f434f5887f05))
* **dungeon:** improve code readability by formatting template syntax in DungeonViewport and [runId] components ([33dbe28](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/33dbe28cd13e6ad6bad3304a5a35666bf8b70f6b))
* **dungeon:** update button components to use ButtonType and ButtonVariant enums for consistency ([9fda7f7](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9fda7f7e33edc9683bba48d0525a884088c8e7ab))
* **frontend:** address navigation review feedback ([318ae15](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/318ae159449e5948eaafaa2f2d1c0d7ee85a4986))
* **frontend:** render the home shell at the root route ([685da70](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/685da707c6c9dad9e6a1d0849398b16d758ad50c))
* **gateway:** show the first field error of a validation problem ([0b5ef8e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0b5ef8ea718257daeea150e0e662052090d4650d))
* keep hero picker header fixed ([6e5a86b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/6e5a86b8e11c0ecda3898c1bd5f9decfbbc04d3e))
* **player:** avoid selecting first hero by default ([74e45af](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/74e45af9ff52aeb834e28ce961165939df86b6f0))
* **player:** cancel lobby redirect when reopened ([a28c5f1](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a28c5f105aa876200316b7ac31d9b9493c0667ca))
* **player:** contain long hero names ([e66c3be](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e66c3bede76551eacdf8918d6952447eeaf57df8))
* **player:** explain a closed lobby and go back to Join a game ([aec5559](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/aec55592de8d0bf67cf14883b50f19e003d37ded))
* **player:** handle full hero rosters ([0bccc2e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0bccc2e82b0e8c2d63561d66937023fe42651960))
* **player:** limit hero names to 24 characters ([62dbe7e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/62dbe7e04712711fb0e1ccd7520177e4ce7a9ff0))
* **player:** merge hero deletion and appearance changes ([5ac6733](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5ac67331a406932e97401290d6ef59a96840b738))
* **player:** narrow selected hero before lobby creation ([e8eb2b6](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e8eb2b6390744c448c85309c9b3e20aa56b212a5))
* **player:** remove duplicate session warning ([11d905c](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/11d905ce5c2a8b9a4dd7a4760012c1c7b0f140d5))
* **player:** restore the dungeon hero catalogue in appearance.ts ([2616b5a](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/2616b5aa424057ab4ad1c7e8df49f8c46e09d077))
* **player:** return to browser history on hero cancel ([1fcdfed](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/1fcdfed4c06f88b2578afe4b43bff294f2d68f85))
* **player:** route hero creation confirmation ([90bd260](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/90bd2602b5c30bdcec6181185fc7022cc9bffbe7))
* **player:** show projected hero roster count ([9480008](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/9480008cbaf49c2750aef11f959d7fa28cec06c3))
* **player:** stabilize hero card metadata ([5301e03](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/5301e031345190b9a0a2574685da1ef757f63c31))
* **player:** tolerate missing hero creation dates ([0a388a5](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0a388a542f2a52201f35595a0eebb4be67d6f2b1))
* render nested lobby routes ([0928570](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/0928570c84cef75dfb356e9617858a58267980e5))
* **security:** harden client randomness and redaction ([a1c746b](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/a1c746b833b626331ed85c06e20c010cdef4578c))
* test ([4562e9e](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/4562e9eb178a9f8a02307629a6844b9563b9adb5))
* test ([e0c0175](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/e0c01757e56542a676b851935ed18102416ce1d0))
* **ui:** address accessibility findings ([003cb24](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/003cb2407f8a42bf309c7adb9ec3f67053a23146))
* **ui:** order component imports for lint ([ca93dbf](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/ca93dbff55237a1a2a2723e4376f9f91fac6f108))


### Changed

* **player:** drive hero deletion from activeSession ([859d65f](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/859d65f2c55698431e8bb15d4b878ce5450f4ce2))
* share SignalR hub transport ([01b2b57](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/01b2b5734405fad290bfd9670d3394ddc5c1316c))


### Reverted

* **ci:** restore workflow commands ([07abe89](https://github.com/ProjectLanternDI3P1P2/frontend-game/commit/07abe894f6549414b57185912de67b6ebf4e5012))
