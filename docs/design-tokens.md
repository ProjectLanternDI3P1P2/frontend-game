# Design tokens

ADR-FE-010: every repeated visual decision is a token. A literal value in a
component means either a token is missing, or you did not look for it.

Tokens live in `app/assets/styles/_tokens.scss` as CSS custom properties.
Breakpoints additionally exist as SCSS variables in `_breakpoints.scss`,
because `@media` cannot read `var()` — that partial is injected into every
component by `nuxt.config.ts`, so you can write `@include bp.from('md')`
anywhere without an import.

## Two layers, and why

- `--palette-*` — raw colours. **Never consume these in a component.**
- `--color-*` — semantic roles (`--color-surface-raised`, `--color-danger`,
  `--color-rarity-legendary`). These are what components use.

Rewriting the palette then becomes one file, not a repository-wide search. It
also keeps the vocabulary honest: a component says _what it means_, not what
colour it happens to be today.

## Where the palette comes from

The raw colours are sampled from the dungeon tileset (night, stone, bone, flame, moss,
blood), then lightened or darkened where text needs contrast. The menus are lit by the
same torches as the game: take a new colour from the sheets before inventing one.

## The groups

| Group                | Prefix                                                                   | Notes                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Surfaces and borders | `--color-surface-*`, `--color-border-*`                                  | Three surface depths.                                                                                                       |
| Text                 | `--color-text-*`                                                         | `primary`, `muted`, `inverse`.                                                                                              |
| Intent               | `--color-accent`, `--color-danger`, `--color-success`, `--color-arcane`  | `-strong` and `-shade` for edges and fills.                                                                                 |
| Parchment            | `--color-parchment*`                                                     | What the game writes on: fight commands, end of a run.                                                                      |
| Focus                | `--color-focus-ring`                                                     | A token of its own: ADR-FE-015 forbids removing the focus indicator.                                                        |
| Rarity               | `--color-rarity-*`                                                       | Shared game vocabulary. **Never the only cue** — always pair with text.                                                     |
| Spacing              | `--space-0` … `--space-8`                                                | 4px base scale.                                                                                                             |
| Typography           | `--font-family-*`, `--font-size-*`, `--font-weight-*`, `--line-height-*` | Self-hosted. `display` is a pixel face for titles and controls, `body` for anything to read, `brand` for the wordmark only. |
| Frames, elevation    | `--frame-*`, `--shadow-*`, `--pixel`                                     | A frame is a `box-shadow` with notched corners, used instead of a border. Radii are 0: pixel art has no round corner.       |
| Motion               | `--duration-*`, `--easing-standard`                                      | ADR-FE-006 keeps animation modest.                                                                                          |
| Layout               | `--layout-max-width`, `--layout-gutter`, `--z-*`                         |                                                                                                                             |
| Breakpoints          | `--breakpoint-*` (mirror) + `$sm/$md/$lg/$xl`                            |                                                                                                                             |

## BEM

```scss
.inventory-item-card {
} // block
.inventory-item-card__name {
} // element
.inventory-item-card--legendary {
} // modifier
```

Component-scoped variables are named after their block
(`--inventory-item-card-accent`), so a modifier changes one variable instead of
repeating a colour in five rules. `UiButton.vue` and the template feature's
`ExampleList.vue` are the reference implementations.

## Adding a token

1. Check nothing already expresses the decision. Two names for one value is how
   a token system rots.
2. Add it to `_tokens.scss`, in its group.
3. Add it to the table above.
4. If it is a colour, give it a semantic name, not a descriptive one:
   `--color-danger`, never `--color-red`.

## Duplication between the two repositories

Both repositories carry their own copy of these tokens. That is deliberate:
ADR-FE-007 accepts duplication in exchange for independent releases, and
ADR-FE-010 says sharing them requires an explicit future decision. If you change
a token here, decide whether the public site needs the same change — nothing
will tell you automatically.

## The dungeon and the fights keep the former look

The `game` layout puts `game-screens` on `<body>`, and `styles/_game-screens.scss` gives
that scope the former tokens, headings, buttons and dialogs: those screens belong to
another squad. A change to `UiButton`, `UiModal` or a token does not reach them. Delete the
file, its import and the class once they take the new look.
