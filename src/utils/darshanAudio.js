/**
 * Synthesized Temple Bell (Ghant) + Peaceful Shankh/Om resonance for Nishkalank Darshan.
 */
class DarshanAudioEngine {
  constructor() {
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  ringBell() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const partials = [
      { freq: 528, gain: 0.22, dur: 2.8 },
      { freq: 1056, gain: 0.14, dur: 2.1 },
      { freq: 1588, gain: 0.09, dur: 1.6 },
      { freq: 2115, gain: 0.05, dur: 1.1 },
    ];

    partials.forEach(({ freq, gain, dur }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });
  }

  playOmChime() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.ringBell();

    const now = ctx.currentTime;
    const drone = ctx.createOscillator();
    const g = ctx.createGain();
    drone.type = 'triangle';
    drone.frequency.setValueAtTime(136.1, now); // Classic Om C# frequency
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 3.2);
    drone.connect(g);
    g.connect(ctx.destination);
    drone.start(now);
    drone.stop(now + 3.3);
  }
}

export const darshanAudio = new DarshanAudioEngine();
