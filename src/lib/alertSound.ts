// Synthesized warm double-bell chime via Web Audio API (no external MP3 files required)
let sharedAudioCtx: AudioContext | null = null;
let alertLoopTimer: number | null = null;
let activeOscillators: Set<OscillatorNode> = new Set();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export async function unlockAlertAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Browser may block until a direct user gesture
      return false;
    }
  }
  return ctx.state === 'running';
}

export async function resumeAlertAudioIfSuspended(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'suspended') return;
  try {
    await ctx.resume();
    if (alertLoopTimer !== null) {
      void playOrderAlertChime();
    }
  } catch {
    // Browser may block until next direct user gesture
  }
}

export async function playOrderAlertChime(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  if (ctx.state !== 'running') return false;

  const now = ctx.currentTime;
  const notes = [
    { freq: 659.25, start: 0, dur: 0.24, gain: 0.22 },    // E5
    { freq: 880.0, start: 0.16, dur: 0.34, gain: 0.24 },  // A5
    { freq: 1046.5, start: 0.34, dur: 0.45, gain: 0.18 }, // C6
  ];

  notes.forEach(({ freq, start, dur, gain }) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + start);

    env.gain.setValueAtTime(0.0001, now + start);
    env.gain.exponentialRampToValueAtTime(gain, now + start + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

    osc.connect(env);
    env.connect(ctx.destination);

    activeOscillators.add(osc);
    osc.onended = () => {
      activeOscillators.delete(osc);
    };

    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  });

  return true;
}

/**
 * Repeatedly plays the order alert chime until stopOrderAlertLoop() is called.
 * Safe to invoke multiple times without stacking duplicate intervals.
 */
export function startOrderAlertLoop(intervalMs = 1800): void {
  if (typeof window === 'undefined') return;
  if (alertLoopTimer !== null) return;

  void playOrderAlertChime();
  alertLoopTimer = window.setInterval(() => {
    void playOrderAlertChime();
  }, intervalMs);
}

/**
 * Immediately stops the repeating chime and cuts off any currently sounding tone.
 */
export function stopOrderAlertLoop(): void {
  if (alertLoopTimer !== null) {
    window.clearInterval(alertLoopTimer);
    alertLoopTimer = null;
  }
  activeOscillators.forEach((osc) => {
    try {
      osc.stop();
    } catch {
      // Oscillator may already have ended
    }
  });
  activeOscillators.clear();
}
