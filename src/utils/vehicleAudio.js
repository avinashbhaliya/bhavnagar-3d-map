/**
 * Procedural Web Audio API Engine Sound for Lamborghini Car & Bike.
 * Dynamically adjusts RPM pitch and exhaust filter cutoff based on live speed (km/h).
 */
class VehicleAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.osc1 = null;
    this.osc2 = null;
    this.filter = null;
    this.playing = false;
    this.muted = false;
  }

  start(vehicle = 'car') {
    if (this.playing) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(this.muted ? 0.0001 : 0.16, now + 0.3);
    master.connect(ctx.destination);
    this.master = master;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.Q.setValueAtTime(3.2, now);
    filter.connect(master);
    this.filter = filter;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(vehicle === 'bike' ? 68 : 48, now);

    const osc2 = ctx.createOscillator();
    osc2.type = vehicle === 'bike' ? 'square' : 'triangle';
    osc2.frequency.setValueAtTime(vehicle === 'bike' ? 136 : 96, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.65, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.35, now);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);

    osc1.start(now);
    osc2.start(now);

    this.osc1 = osc1;
    this.osc2 = osc2;
    this.playing = true;
  }

  setSpeed(kmh, vehicle = 'car') {
    if (!this.playing || !this.ctx || !this.osc1 || !this.osc2 || !this.filter) return;
    const now = this.ctx.currentTime;
    const ratio = Math.min(1, Math.max(0, kmh / 110));

    // Lamborghini V10-style growl vs punchy bike rev
    const baseFreq = vehicle === 'bike' ? 66 + ratio * 155 : 46 + ratio * 135;
    const harmonic = vehicle === 'bike' ? baseFreq * 2.0 : baseFreq * 1.5;
    const cutoff = vehicle === 'bike' ? 260 + ratio * 950 : 200 + ratio * 850;

    this.osc1.type = 'sawtooth';
    this.osc2.type = vehicle === 'bike' ? 'square' : 'sawtooth';
    this.osc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.osc2.frequency.setTargetAtTime(harmonic, now, 0.06);
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.06);

    if (this.master && !this.muted) {
      this.master.gain.setTargetAtTime(0.11 + ratio * 0.14, now, 0.08);
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0.0001 : 0.14, now, 0.08);
    }
  }

  stop() {
    if (!this.playing || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const master = this.master;
    const o1 = this.osc1;
    const o2 = this.osc2;

    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.0001, now, 0.06);

    setTimeout(() => {
      [o1, o2, master].forEach((n) => {
        try {
          if (n?.stop) n.stop();
          if (n?.disconnect) n.disconnect();
        } catch {
          // ignore
        }
      });
    }, 250);

    this.osc1 = null;
    this.osc2 = null;
    this.filter = null;
    this.master = null;
    this.playing = false;
  }
}

export const vehicleAudio = new VehicleAudioEngine();
