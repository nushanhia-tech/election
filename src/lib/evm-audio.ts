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
  gain.gain.exponentialRampToValueAtTime(0.75, now + 0.015);
  gain.gain.setValueAtTime(0.75, now + 0.2);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  osc.connect(gain);
  oscHarmonic.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  oscHarmonic.start(now);
  osc.stop(now + 0.25);
  oscHarmonic.stop(now + 0.25);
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
    gain.gain.exponentialRampToValueAtTime(0.85, now + startOffset + 0.015);
    gain.gain.setValueAtTime(0.85, now + startOffset + duration - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + startOffset);
    sub.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.01);
    sub.stop(now + startOffset + duration + 0.01);
  };

  // Distinct two-pulse confirmation tone: short high beep + long authoritative EVM beep
  scheduleTone(0, 0.16, 1760);
  scheduleTone(0.22, 0.42, 2093);
}
