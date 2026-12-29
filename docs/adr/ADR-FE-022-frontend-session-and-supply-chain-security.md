# ADR-FE-022 — Frontend, Session and Dependency Security

**Status:** Proposed

## Context

The browser is not a trusted environment: everything shipped to it can be read,
and anything hidden in the interface is not protected. The client has to
authenticate against Keycloak, call the Gateway with a bearer token, and be
built from a large tree of npm dependencies. No ADR recorded what is protected
by what, or what the client deliberately does not claim to protect.

## Decision

### Authentication and session

- Sign-in uses Keycloak with the authorization code flow and **PKCE (S256)**
  through `keycloak-js` (`app/plugins/keycloak.client.ts`). The client holds no
  client secret.
- The access, refresh and ID tokens are kept in **`sessionStorage`**
  (`lantern.keycloak.tokens`) so that a reload restores the session. They are
  removed on logout, on a failed refresh and on an invalid stored value.
  `sessionStorage` is limited to one tab and cleared when it closes, but
  it is readable by any script running in the page: this is a known trade-off
  (see Consequences), not a claim of safety.
- The OAuth fragment is removed from the address bar after sign-in.
- The Gateway client sends the token as `Authorization: Bearer`. A 401 triggers
  one token refresh and one replay; a second failure clears the session and
  redirects to `/auth`. The validated relative destination is stored in the
  current tab and consumed after sign-in. It must start with `/` and not `//`.
- A 403 is shown as "you cannot do this", never as a reason to retry.

### What the client does not protect

- The route middleware `auth.global.ts` and hidden buttons are **usability**,
  not access control. Every authorization decision (who owns a hero, who is in
  a session, whether a command is allowed) is made by the backend services.
- No secret may be placed in the bundle or in `runtimeConfig.public`. Public
  configuration holds only addresses and identifiers (Gateway URL, Keycloak
  URL, realm, client id).

### Injection

- Vue escapes interpolated text. `v-html` is not used in the application, and
  any future use needs a review and a sanitiser.
- Telemetry removes tokens, e-mail addresses and secrets before logging
  (`server/utils/application-log.ts`).

### Dependencies and supply chain

- `package-lock.json` is committed and CI installs with `npm ci`, so the tree
  built is the tree reviewed.
- Install scripts are disabled in CI (`--ignore-scripts`) and the few packages
  that need one are listed explicitly in `package.json` (`allowScripts`).
- Dependabot opens weekly grouped pull requests for npm and monthly for GitHub
  Actions; major updates stay separate.
- The `Security Scan` workflow runs Trivy on the repository: HIGH findings are
  reported, **CRITICAL findings fail the build**.
- GitHub Actions are pinned by commit SHA and audited with `zizmor`.

### Known gaps, decided here as follow-up work

- **No Content-Security-Policy and no security headers** are set by the Nuxt
  application in this repository. A CSP is the main mitigation that would limit
  what a stolen-script attack can do with the tokens in `sessionStorage`; it
  belongs in the ingress or in Nitro route rules and needs a report-only phase
  first. It is not enabled by this ADR.
- **CORS** is configured on the Gateway and Keycloak, not here; the client uses
  the same origin through a proxy locally. This ADR does not change it.
- Dependency vulnerabilities of HIGH severity are reported, not blocking.

## Consequences

- The security model is explicit: the server decides, the browser only presents.
- Tokens in `sessionStorage` are exposed to XSS. The mitigations are the
  absence of `v-html`, a small dependency surface (no UI framework, no game
  engine), and, later, a CSP. Keeping tokens in memory only would remove the
  exposure but log the player out on every reload.
- Blocking only CRITICAL findings keeps the pipeline usable but lets a HIGH
  finding merge; the report is the safety net.
- The CSP gap should be tracked and scheduled: until it is, the stolen-token
  risk is accepted.

## Alternatives Considered

- Tokens in `localStorage`: rejected, they would persist across tabs and
  after the browser closes, widening exposure.
- Tokens in memory only: rejected for usability (every reload signs out),
  revisited if a CSP cannot be deployed.
- A backend-for-frontend holding tokens in `httpOnly` cookies: the strongest
  option against token theft, but it changes the architecture (ADR-FE-004,
  ADR-FE-011) and needs a server-side session store; not chosen now.
- Blocking HIGH vulnerabilities in CI: rejected for now, transitive findings
  with no available fix would stall every pull request.
- Obfuscating or hiding client logic: rejected, it protects nothing.
