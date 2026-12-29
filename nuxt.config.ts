import { fileURLToPath } from "node:url";

// ADR-FE-010: SCSS breakpoint helpers are injected so every component can use
// `bp.from(...)` without a fragile relative import path.
//
// The directory is given to sass as a LOAD PATH; it is never pasted into the
// injected SCSS source. A Windows absolute path inside an `@use "..."` string
// is a parsing hazard on both sides, and building it needed a backslash regex
// that broke the parser reading this very file.
const stylesDir = fileURLToPath(new URL("./app/assets/styles", import.meta.url));
const gatewayUrl = process.env.LANTERN_DEV_GATEWAY_URL ?? "";
let gatewayEnd = gatewayUrl.length;
while (gatewayUrl[gatewayEnd - 1] === "/") gatewayEnd--;
const devGateway = gatewayUrl.slice(0, gatewayEnd);

// The game's entry, the only page of this application that search engines may list.
const entryUrl = "https://groupe7.diiage.org/game/";
const entryTitle = "Play the turn-based dungeon crawler";
const entryDescription =
  "Play Project Lantern in your browser: sign in, choose a warrior, a shaman or a mage and explore the dungeon alone or in online co-op for up to four players.";
const socialCard = "https://groupe7.diiage.org/media/social-card.jpg";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },

  // The Node runtime stays enabled: deployed configuration is supplied by the
  // environment when the container starts, never while its image is built.
  ssr: true,

  // ADR-FE-003: every non-default route declares its rendering mode here and is
  // justified in docs/rendering-modes.md.
  routeRules: {
    // The game requires a sign-in and has no SEO value: ask every crawler to stay
    // out, whatever the route. Only the entry below is indexable.
    "/**": { headers: { "x-robots-tag": "noindex, nofollow" } },

    // Authentication is restored from sessionStorage by Keycloak in the browser.
    // The SPA loading template supplies the indexable shell before hydration.
    "/": { ssr: false, headers: { "x-robots-tag": "index, follow" } },
    "/auth": { ssr: false },
    "/home": { ssr: false },
    "/players": { ssr: false },
    "/players/**": { ssr: false },
    // Component demonstrations load the same client plugins as the game. Do
    // not prerender them, otherwise their public runtime configuration would
    // be frozen in the image.
    "/demo": { ssr: false },
    "/demo/**": { ssr: false },

    // The dungeon explorer is authenticated, interactive game state with no
    // SEO value: client-rendered, as the game client is (ADR-FE-004).
    // Justified in docs/rendering-modes.md.
    "/dungeon/**": { ssr: false },

    // A fight is per-player, turn-by-turn game state with no SEO value:
    // client-rendered like the dungeon (ADR-FE-004).
    "/combat": { ssr: false },
    "/combat/**": { ssr: false },
  },

  nitro: {
    // Let local worktrees share the same Gateway without adding browser CORS origins.
    devProxy: devGateway
      ? {
          "/api": { target: `${devGateway}/api`, changeOrigin: true },
          "/hubs": { target: `${devGateway}/hubs`, changeOrigin: true, ws: true },
        }
      : {},
    // Serve compressed client bundles from the Node image, including without a reverse proxy.
    compressPublicAssets: { gzip: true, brotli: false },
    debug: false,
    timing: false,
    errorHandler: "./server/error-handler",
    // Do not turn linked CSR routes into static HTML implicitly. A future
    // static route must opt in with `prerender: true` and use only portable
    // (relative) public URLs.
    prerender: { crawlLinks: false, failOnError: false },
  },

  // ADR-FE-015: automated accessibility linting.
  modules: ["@nuxt/eslint"],

  // ADR-FE-009: only `shared/ui` is globally auto-imported.
  components: [{ path: "~/shared/ui", pathPrefix: false }],
  imports: { dirs: ["shared/composables", "shared/utils"] },

  css: ["~/assets/styles/main.scss"],

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "breakpoints" as bp;\n',
          loadPaths: [stylesDir],
        },
      },
    },
  },

  app: {
    // The production ingress exposes this application under
    // https://groupe7.diiage.org/game.
    baseURL: process.env.NUXT_APP_BASE_URL || "/game/",
    head: {
      htmlAttrs: { lang: "en" },
      // Client-rendered routes only get these tags in their HTML; a page overrides the title.
      title: entryTitle,
      titleTemplate: "%s — Project Lantern",
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "theme-color", content: "#18141d" },
        { name: "description", content: entryDescription },
        { property: "og:site_name", content: "Project Lantern" },
        { property: "og:type", content: "website" },
        { property: "og:locale", content: "en_US" },
        { property: "og:url", content: entryUrl },
        { property: "og:title", content: entryTitle },
        { property: "og:description", content: entryDescription },
        { property: "og:image", content: socialCard },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        {
          property: "og:image:alt",
          content: "A hero facing a boss in the dungeon of Project Lantern.",
        },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      link: [
        { rel: "canonical", href: entryUrl },
        {
          rel: "icon",
          type: "image/png",
          href: `${process.env.NUXT_APP_BASE_URL || "/game/"}favicon.png`,
        },
      ],
    },
  },

  // ADR-FE-011: the small number of public API calls goes through the Gateway.
  runtimeConfig: {
    public: {
      // Nuxt maps NUXT_PUBLIC_* variables to these declared keys at server
      // startup. Never read process.env here: that would capture a build-time
      // value in generated output.
      //
      // The fallbacks are safe for a statically generated browser page behind
      // the production ingress. Local development supplies explicit values in
      // .env instead.
      apiGatewayUrl: "/",
      apiVersion: "v1",
      appName: "game-client",
      appVersion: "dev",
      commitSha: "local",
      builtAt: "local",
      keycloakUrl: "/auth",
      keycloakRealm: "lantern",
      keycloakClientId: "lantern-public",
      siteUrl: "",
      publicSiteUrl: "/",
    },
  },

  typescript: { typeCheck: false, strict: true },
});
