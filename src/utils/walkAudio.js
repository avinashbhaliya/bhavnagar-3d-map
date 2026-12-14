/**
 * Soft, subtle Web Audio footstep synthesizer for Walk mode (synced to stride).
 */
class WalkAudioEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.stepToggle = 0;
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.12);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.025));
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  playStep(inWater = false, isRunning = false) {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    this.stepToggle = 1 - this.stepToggle;
    const pitchVar = this.stepToggle === 0 ? 1.0 : 0.92;
    const vol = isRunning ? 0.085 : 0.055;

    // Soft shoe/sole thud
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = (inWater ? 140 : 105) * pitchVar;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(vol, now + 0.008);
    oGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.065);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);

    // Subtle gravel / grass / water brush texture
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = inWater ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime((inWater ? 950 : 620) * pitchVar, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(inWater ? vol * 1.15 : vol * 0.65, now);
    nGain.gain.exponentialRampToValueAtTime(0.0005, now + (inWater ? 0.11 : 0.055));
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
  }
}

export const walkAudio = new WalkAudioEngine();
