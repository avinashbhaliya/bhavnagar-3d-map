/**
 * Procedural Web Audio API Helicopter Rotor + Turbine Sound.
 * Zero external audio files needed — starts on user click and fades smoothly.
 */
class HeliAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.nodes = [];
    this.playing = false;
    this.muted = false;
  }

  start() {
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
    master.gain.exponentialRampToValueAtTime(this.muted ? 0.0001 : 0.28, now + 0.6);
    master.connect(ctx.destination);
    this.master = master;

    // 1. White/pink-ish noise buffer for air-chop rotor blades
    const bufSize = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = lastOut * 2.5;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    const rotorFilter = ctx.createBiquadFilter();
    rotorFilter.type = 'lowpass';
    rotorFilter.frequency.setValueAtTime(220, now);
    rotorFilter.Q.setValueAtTime(2.4, now);

    const rotorGain = ctx.createGain();
    rotorGain.gain.setValueAtTime(0.45, now);

    // 13.5 Hz LFO for signature "wop-wop-wop" helicopter blade chop
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(13.5, now);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.38, now);
    lfo.connect(lfoGain);
    lfoGain.connect(rotorGain.gain);

    const lfoFilterGain = ctx.createGain();
    lfoFilterGain.gain.setValueAtTime(140, now);
    lfo.connect(lfoFilterGain);
    lfoFilterGain.connect(rotorFilter.frequency);

    noise.connect(rotorFilter);
    rotorFilter.connect(rotorGain);
    rotorGain.connect(master);

    // 2. Subtle deep turbine hum
    const turbine = ctx.createOscillator();
    turbine.type = 'triangle';
    turbine.frequency.setValueAtTime(62, now);
    const turbineGain = ctx.createGain();
    turbineGain.gain.setValueAtTime(0.14, now);
    turbine.connect(turbineGain);
    turbineGain.connect(master);

    noise.start(now);
    lfo.start(now);
    turbine.start(now);

    this.nodes = [noise, lfo, turbine];
    this.playing = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0.0001 : 0.28, now, 0.08);
    }
  }

  stop() {
    if (!this.playing || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const master = this.master;
    const oldNodes = this.nodes;

    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.0001, now, 0.08);

    setTimeout(() => {
      oldNodes.forEach((n) => {
        try {
          n.stop();
          n.disconnect();
        } catch {
          // ignore already stopped
        }
      });
      try {
        master.disconnect();
      } catch {
        // ignore
      }
    }, 350);

    this.nodes = [];
    this.master = null;
    this.playing = false;
  }
}

export const heliAudio = new HeliAudioEngine();
