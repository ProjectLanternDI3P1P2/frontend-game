/**
 * ADR-FE-016 — The sounds of a fight, synthesised in the chiptune voice of the art: one cue
 * per effect the stage plays, per number that pops, and for the moments of the turn. The
 * stage and the page say what happens; this only gives it a sound. Silent until the first
 * gesture and while muted (`AudioEngine.synth`).
 */
import type { SynthVoice } from "~/shared/audio/audioEngine";
import { noise, note, tone } from "~/shared/audio/synth";
import { useAudio } from "~/shared/audio/useAudio";
import type { EffectKind, FloatingText } from "./composables/useBattleStage";

export type CombatCue =
  EffectKind | FloatingText["kind"] | "yourTurn" | "tick" | "victory" | "defeat";

const swish =
  (from: number, to: number, gain = 0.25): SynthVoice =>
  (context, out, start) =>
    noise(context, out, start, {
      duration: 0.14,
      gain,
      filter: "bandpass",
      from,
      to,
      q: 2,
    });

const thud =
  (gain: number): SynthVoice =>
  (context, out, start) => {
    tone(context, out, start, {
      type: "sine",
      from: 150,
      to: 45,
      duration: 0.18,
      gain,
    });
    noise(context, out, start, {
      duration: 0.08,
      gain: gain * 0.6,
      from: 1200,
      to: 200,
    });
  };

const arpeggio =
  (notes: number[], type: OscillatorType, step = 0.07, gain = 0.12): SynthVoice =>
  (context, out, start) =>
    notes.forEach((semitones, i) =>
      tone(context, out, start, {
        type,
        from: note(semitones),
        at: i * step,
        duration: i === notes.length - 1 ? 0.45 : 0.14,
        gain,
      }),
    );

const VOICES: Partial<Record<CombatCue, SynthVoice>> = {
  slash: swish(3500, 700),
  claw: (context, out, start) => {
    swish(2500, 1200, 0.18)(context, out, start);
    swish(2200, 900, 0.18)(context, out, start + 0.06);
  },
  // The blow lands: weight grows from a plain hit to a critical one.
  damage: thud(0.35),
  heavy: (context, out, start) => {
    thud(0.55)(context, out, start);
    noise(context, out, start, { duration: 0.25, gain: 0.25, from: 600, to: 80 });
  },
  crit: (context, out, start) => {
    thud(0.6)(context, out, start);
    tone(context, out, start, {
      type: "square",
      from: note(15),
      to: note(27),
      duration: 0.12,
      gain: 0.12,
    });
    noise(context, out, start, {
      duration: 0.3,
      gain: 0.2,
      filter: "highpass",
      from: 3000,
    });
  },
  miss: swish(1200, 2600, 0.12),
  fireball: (context, out, start) =>
    noise(context, out, start, { duration: 0.42, gain: 0.25, from: 300, to: 2400 }),
  explosion: (context, out, start) => {
    noise(context, out, start, { duration: 0.6, gain: 0.45, from: 1800, to: 90 });
    tone(context, out, start, {
      type: "sine",
      from: 90,
      to: 30,
      duration: 0.5,
      gain: 0.5,
    });
  },
  frost: (context, out, start) => {
    arpeggio([27, 34, 31, 39], "triangle", 0.05, 0.08)(context, out, start);
    noise(context, out, start, {
      duration: 0.5,
      gain: 0.1,
      filter: "highpass",
      from: 6000,
    });
  },
  heal: arpeggio([3, 7, 10, 15], "triangle"),
  mana: arpeggio([15, 10, 15, 22], "sine", 0.06, 0.14),
  shield: (context, out, start) => {
    tone(context, out, start, {
      type: "square",
      from: 330,
      duration: 0.25,
      gain: 0.08,
    });
    tone(context, out, start, { type: "square", from: 494, duration: 0.3, gain: 0.06 });
    noise(context, out, start, {
      duration: 0.12,
      gain: 0.15,
      filter: "bandpass",
      from: 3000,
      q: 6,
    });
  },
  potion: (context, out, start) => {
    for (let i = 0; i < 4; i++) {
      tone(context, out, start, {
        type: "sine",
        from: 400 + i * 140,
        to: 800 + i * 160,
        at: i * 0.07,
        duration: 0.06,
        gain: 0.15,
      });
    }
  },
  aura: (context, out, start) =>
    tone(context, out, start, {
      type: "triangle",
      from: note(-12),
      to: note(0),
      duration: 0.4,
      gain: 0.12,
    }),
  smoke: (context, out, start) => {
    tone(context, out, start, {
      type: "square",
      from: 420,
      to: 70,
      duration: 0.55,
      gain: 0.1,
    });
    noise(context, out, start, {
      at: 0.1,
      duration: 0.5,
      gain: 0.2,
      from: 900,
      to: 150,
    });
  },
  yourTurn: arpeggio([7, 12], "square", 0.09, 0.1),
  tick: (context, out, start) =>
    tone(context, out, start, {
      type: "square",
      from: 1320,
      duration: 0.025,
      gain: 0.08,
    }),
  victory: arpeggio([3, 7, 10, 15, 10, 15, 19], "square", 0.11, 0.11),
  defeat: arpeggio([10, 6, 3, -2], "triangle", 0.2, 0.14),
};

export function useCombatSounds() {
  const audio = useAudio();
  return {
    play(cue: CombatCue): void {
      const voice = VOICES[cue];
      if (voice) audio.synth(voice);
    },
  };
}
