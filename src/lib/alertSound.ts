// High-visibility synthesized order alert bell via Web Audio API (no external MP3 files required)
let sharedAudioCtx: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let alertLoopTimer: number | null = null;
const activeOscillators: Set<OscillatorNode> = new Set();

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

function getOutputNode(ctx: AudioContext): AudioNode {
  if (!sharedCompressor || sharedCompressor.context !== ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-10, ctx.currentTime);
    comp.knee.setValueAtTime(12, ctx.currentTime);
    comp.ratio.setValueAtTime(6, ctx.currentTime);
    comp.attack.setValueAtTime(0.003, ctx.currentTime);
    comp.release.setValueAtTime(0.12, ctx.currentTime);
    comp.connect(ctx.destination);
    sharedCompressor = comp;
  }
  return sharedCompressor;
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

  const out = getOutputNode(ctx);
  const now = ctx.currentTime;

  // Bright high-frequency double-ping kitchen/counter bell so orders cut clearly through shop noise
  const notes: Array<{
    freq: number;
    start: number;
    dur: number;
    gain: number;
    type: OscillatorType;
    overtoneFreq?: number;
    overtoneGain?: number;
  }> = [
    { freq: 1318.5, start: 0.0, dur: 0.16, gain: 0.58, type: 'triangle', overtoneFreq: 2637.0, overtoneGain: 0.22 },  // E6 + E7
    { freq: 1760.0, start: 0.12, dur: 0.2, gain: 0.62, type: 'triangle', overtoneFreq: 3520.0, overtoneGain: 0.2 },   // A6 + A7
    { freq: 2093.0, start: 0.25, dur: 0.28, gain: 0.65, type: 'triangle', overtoneFreq: 4186.0, overtoneGain: 0.18 }, // C7 + C8
    { freq: 1760.0, start: 0.58, dur: 0.16, gain: 0.56, type: 'triangle', overtoneFreq: 3520.0, overtoneGain: 0.18 }, // A6 second ping
    { freq: 2637.0, start: 0.72, dur: 0.36, gain: 0.64, type: 'triangle', overtoneFreq: 5274.0, overtoneGain: 0.15 }, // E7 bright finish
  ];

  notes.forEach(({ freq, start, dur, gain, type, overtoneFreq, overtoneGain }) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);

    env.gain.setValueAtTime(0.0001, now + start);
    env.gain.exponentialRampToValueAtTime(gain, now + start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

    osc.connect(env);
    env.connect(out);

    activeOscillators.add(osc);
    osc.onended = () => {
      activeOscillators.delete(osc);
    };

    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);

    if (overtoneFreq && overtoneGain) {
      const overtone = ctx.createOscillator();
      const overEnv = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(overtoneFreq, now + start);

      overEnv.gain.setValueAtTime(0.0001, now + start);
      overEnv.gain.exponentialRampToValueAtTime(overtoneGain, now + start + 0.008);
      overEnv.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.72);

      overtone.connect(overEnv);
      overEnv.connect(out);

      activeOscillators.add(overtone);
      overtone.onended = () => {
        activeOscillators.delete(overtone);
      };

      overtone.start(now + start);
      overtone.stop(now + start + dur + 0.02);
    }
  });

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([220, 90, 220]);
    } catch {
      // Ignore vibration blocks
    }
  }

  return true;
}

/**
 * Repeatedly plays the order alert chime until stopOrderAlertLoop() is called.
 * Safe to invoke multiple times without stacking duplicate intervals.
 */
export function startOrderAlertLoop(intervalMs = 1500): void {
  if (typeof window === 'undefined') return;
  if (alertLoopTimer !== null) return;

  void playOrderAlertChime();
  alertLoopTimer = window.setInterval(() => {
    void playOrderAlertChime();
  }, intervalMs);
}

/**
 * Immediately stops the repeating chime, clears vibration, and cuts off any currently sounding tone.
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
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}
