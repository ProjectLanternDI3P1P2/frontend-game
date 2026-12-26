/**
 * The catalogue of the hero's sheets (Mana Seed Character Base), and the only file that
 * imports them: every view asks it for a sheet by its codes (slot, style, colour), never by a
 * path, and squads exchange those codes, never a URL or an image.
 *
 * The sheets live in `app/assets/heroes/mana-seed/<slot>/`, under the art's own names:
 * `char_a_{page}_{layer}_{style}_v{NN}.webp`. To add one, drop it in the folder of its slot
 * and list it in `HERO_CATALOGUE`.
 */
import {
  heroSheetPath,
  heroLayerPieces,
  type HeroAppearance,
  type HeroClassCode,
  type HeroPage,
  type HeroPiece,
  type HeroSlot,
} from "./heroLook";

export * from "./heroLook";

const ROOT = "../../assets/heroes/mana-seed/";

// Bundled by Vite with a hash; a layer's sheet is chosen at run time, so every sheet is listed.
const URLS = import.meta.glob<string>("../../assets/heroes/mana-seed/**/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The URL of the sheet of a piece. */
export function heroSheetUrl(page: HeroPage, slot: HeroSlot, piece: HeroPiece): string {
  const path = heroSheetPath(page, slot, piece);
  const url = URLS[ROOT + path];
  if (!url) throw new Error(`Missing hero sheet: ${path}`);
  return url;
}

/** Sheet URLs of a hero, back to front (page `p1`). */
export function heroLayerUrls(
  classCode: HeroClassCode | null | undefined,
  appearance: Partial<HeroAppearance> | null | undefined,
): string[] {
  return heroLayerPieces(classCode, appearance).map(({ slot, piece }) =>
    heroSheetUrl("p1", slot, piece),
  );
}
