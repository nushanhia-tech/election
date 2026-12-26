"use client";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Pre-warms the Web Audio API context on early user interaction so EVM beeps
 * fire with zero delay when clicking Next or Submit Vote.
 */
export function warmUpAudio(): void {
  getAudioContext();
}

/**
 * Plays a loud, crisp EVM-style "Beep" tone when moving to the next ballot step.
 */
export function playNextBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const oscHarmonic = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "square";
  osc.frequency.setValueAtTime(1480, now);

  oscHarmonic.type = "sine";
  oscHarmonic.frequency.setValueAtTime(1480, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.75, now + 0.012);
  gain.gain.setValueAtTime(0.75, now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

  osc.connect(gain);
  oscHarmonic.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  oscHarmonic.start(now);
  osc.stop(now + 0.23);
  oscHarmonic.stop(now + 0.23);
}

/**
 * Plays a distinct, loud EVM confirmation double-beep when submitting the final vote.
 */
export function playSubmitBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const scheduleTone = (
    startOffset: number,
    duration: number,
    freq: number
  ) => {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(freq, now + startOffset);

    sub.type = "sine";
    sub.frequency.setValueAtTime(freq * 1.25, now + startOffset);

    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.85, now + startOffset + 0.012);
    gain.gain.setValueAtTime(0.85, now + startOffset + duration - 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + startOffset);
    sub.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.01);
    sub.stop(now + startOffset + duration + 0.01);
  };

  scheduleTone(0, 0.15, 1760);
  scheduleTone(0.2, 0.38, 2093);
}
