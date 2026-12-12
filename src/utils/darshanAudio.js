/**
 * Deep, resonant layered Om Naad (136.1 Hz fundamental + harmonic overtones) for Nishkalank Darshan.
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

  playOmChime() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.connect(ctx.destination);

    const layers = [
      { freq: 136.1, type: 'sine', gain: 0.22, dur: 4.4 },
      { freq: 136.1, type: 'triangle', gain: 0.08, dur: 4.2 },
      { freq: 204.15, type: 'sine', gain: 0.06, dur: 3.8 },
      { freq: 272.2, type: 'sine', gain: 0.05, dur: 3.5 },
    ];

    layers.forEach(({ freq, type, gain, dur }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.65);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });
  }
}

export const darshanAudio = new DarshanAudioEngine();
