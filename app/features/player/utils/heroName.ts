import type { TextValidationRule } from "../components/PlayerValidatedInput.vue";

/** Player's own name rules, shared by hero creation and renaming. */
export const HERO_NAME_RULES: readonly TextValidationRule[] = [
  {
    message: "Enter a hero name.",
    isValid: (value) => value.trim().length > 0,
  },
  {
    message:
      "Hero name must contain 3 to 24 letters and may include spaces, hyphens, or apostrophes.",
    isValid: (value) => {
      const name = value.trim();
      return name.length >= 3 && name.length <= 24 && /^\p{L}[\p{L} '-]*$/u.test(name);
    },
  },
];
