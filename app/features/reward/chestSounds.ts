/**
 * ADR-FE-016 — The sounds of a chest opening, synthesised: the chest rattles, bursts open,
 * each reel ticks faster and higher as it slows, then lands with a cue as rich as the item
 * is rare. Silent until the player's first gesture, and while muted (`AudioEngine.synth`).
 */
import type { SynthVoice } from "~/shared/audio/audioEngine";
import { noise, note, tone } from "~/shared/audio/synth";
import { useAudio } from "~/shared/audio/useAudio";
import { ItemRarity } from "~/shared/ui/ui.types";

const rattle: SynthVoice = (context, out, start) => {
  for (let i = 0; i < 3; i++) {
    noise(context, out, start, {
      at: i * 0.07,
      duration: 0.05,
      gain: 0.18,
      filter: "bandpass",
      from: 900 + i * 300,
      q: 3,
    });
  }
  tone(context, out, start, { type: "square", from: 120, duration: 0.08, gain: 0.08 });
};

const burst: SynthVoice = (context, out, start) => {
  noise(context, out, start, { duration: 0.6, gain: 0.35, from: 4000, to: 200 });
  tone(context, out, start, {
    type: "sine",
    from: 160,
    to: 40,
    duration: 0.45,
    gain: 0.5,
  });
  tone(context, out, start, {
    type: "triangle",
    from: note(3),
    to: note(15),
    duration: 0.35,
    gain: 0.12,
  });
};

/** One icon passing the reel's window; `step` rises as the reel slows. */
const tick =
  (step: number): SynthVoice =>
  (context, out, start) =>
    tone(context, out, start, {
      type: "square",
      from: note(Math.min(step, 24) - 2),
      duration: 0.03,
      gain: 0.07,
    });

/** Major arpeggios, longer and higher with the rarity. */
const ARPEGGIOS: Record<ItemRarity, number[]> = {
  [ItemRarity.COMMON]: [0],
  [ItemRarity.UNCOMMON]: [3, 10],
  [ItemRarity.RARE]: [3, 7, 10, 15],
  [ItemRarity.EPIC]: [3, 7, 10, 15, 19, 22],
  [ItemRarity.LEGENDARY]: [3, 7, 10, 15, 19, 22, 27, 31],
};

const land =
  (rarity: ItemRarity): SynthVoice =>
  (context, out, start) => {
    const notes = ARPEGGIOS[rarity];
    tone(context, out, start, {
      type: "sine",
      from: 110,
      to: 55,
      duration: 0.2,
      gain: 0.4,
    });
    notes.forEach((semitones, i) =>
      tone(context, out, start, {
        type: i % 2 ? "triangle" : "square",
        from: note(semitones),
        at: i * 0.06,
        duration: 0.22 + (i === notes.length - 1 ? 0.5 : 0),
        gain: 0.12,
      }),
    );
    if (notes.length >= 4) {
      // The shimmer of a rare find, rising over the arpeggio.
      noise(context, out, start, {
        at: 0.05,
        duration: 0.8,
        gain: 0.08,
        filter: "highpass",
        from: 5000,
        to: 9000,
      });
    }
  };

const take: SynthVoice = (context, out, start) => {
  [27, 31, 34].forEach((semitones, i) =>
    tone(context, out, start, {
      type: "square",
      from: note(semitones),
      at: i * 0.05,
      duration: 0.12,
      gain: 0.08,
    }),
  );
};

export function useChestSounds() {
  const audio = useAudio();
  return {
    rattle: () => audio.synth(rattle),
    burst: () => audio.synth(burst),
    tick: (step: number) => audio.synth(tick(step)),
    land: (rarity: ItemRarity) => audio.synth(land(rarity)),
    take: () => audio.synth(take),
  };
}
