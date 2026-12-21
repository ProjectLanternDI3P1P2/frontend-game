/**
 * ADR-FE-016 — The building blocks of the synthesised sounds (`AudioEngine.synth`): an
 * enveloped tone and a filtered burst of noise. Chiptune by design, like the art: square
 * and triangle waves, white noise, nothing sampled.
 */

export interface ToneOptions {
  type?: OscillatorType;
  /** Hz at the start, and at the end when it glides. */
  from: number;
  to?: number;
  /** Seconds after the voice's start. */
  at?: number;
  duration: number;
  gain?: number;
}

/** A note with a sharp attack and an exponential fade. */
export function tone(
  context: BaseAudioContext,
  output: AudioNode,
  start: number,
  { type = "square", from, to, at = 0, duration, gain = 0.3 }: ToneOptions,
): void {
  const begin = start + at;
  const end = begin + duration;
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, begin);
  if (to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(to, end);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, begin);
  envelope.gain.exponentialRampToValueAtTime(gain, begin + 0.005);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(envelope);
  envelope.connect(output);
  oscillator.start(begin);
  oscillator.stop(end + 0.02);
}

export interface NoiseOptions {
  at?: number;
  duration: number;
  gain?: number;
  filter?: BiquadFilterType;
  /** Filter frequency, in Hz, at the start and at the end. */
  from?: number;
  to?: number;
  q?: number;
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise per context, shared by every burst. */
function noiseBuffer(context: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noiseBuffers.set(context, buffer);
  }
  return buffer;
}

/** A burst of filtered noise: swishes, impacts, rattles, explosions. */
export function noise(
  context: BaseAudioContext,
  output: AudioNode,
  start: number,
  {
    at = 0,
    duration,
    gain = 0.3,
    filter = "lowpass",
    from = 2000,
    to,
    q = 1,
  }: NoiseOptions,
): void {
  const begin = start + at;
  const end = begin + duration;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const shaping = context.createBiquadFilter();
  shaping.type = filter;
  shaping.Q.value = q;
  shaping.frequency.setValueAtTime(from, begin);
  if (to !== undefined) shaping.frequency.exponentialRampToValueAtTime(to, end);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, begin);
  envelope.gain.exponentialRampToValueAtTime(gain, begin + 0.004);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(shaping);
  shaping.connect(envelope);
  envelope.connect(output);
  source.start(begin, Math.random() * 0.5);
  source.stop(end + 0.02);
}

/** Frequency of a note, in semitones from A4 (440 Hz). */
export const note = (semitones: number) => 440 * 2 ** (semitones / 12);
