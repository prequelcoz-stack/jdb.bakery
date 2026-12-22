// Synthesized warm double-bell chime via Web Audio API (no external MP3 files required)
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export async function unlockAlertAudio(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Browser may block until a direct user gesture
    }
  }
}

export async function playOrderAlertChime(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }

  const now = ctx.currentTime;
  const notes = [
    { freq: 659.25, start: 0, dur: 0.24, gain: 0.2 },     // E5
    { freq: 880.0, start: 0.16, dur: 0.34, gain: 0.22 },  // A5
    { freq: 1046.5, start: 0.34, dur: 0.45, gain: 0.16 }, // C6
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
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  });
}
