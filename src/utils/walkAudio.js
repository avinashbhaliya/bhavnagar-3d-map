/**
 * Soft, subtle Web Audio footstep synthesizer for Walk mode (synced to stride).
 */
class WalkAudioEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.stepToggle = 0;
    this.trafficNodes = null;
    this.prevTrafficDist = null;
    this.alangNodes = null;
    this.nextAlangClangMs = 0;
    this.lastCrashMs = 0;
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
    if (this.muted) {
      this.stopTraffic();
      this.stopAlang();
    }
  }

  _ensureTrafficNodes() {
    if (this.trafficNodes) return this.trafficNodes;
    const ctx = this._ensureCtx();
    if (!ctx) return null;

    const now = ctx.currentTime;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.4);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    // Gentle pink-ish noise for tire/air whoosh
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.4;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    const whooshFilter = ctx.createBiquadFilter();
    whooshFilter.type = 'bandpass';
    whooshFilter.frequency.setValueAtTime(420, now);
    whooshFilter.Q.setValueAtTime(0.85, now);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.0001, now);

    noiseSrc.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(ctx.destination);
    noiseSrc.start(now);

    const humOsc = ctx.createOscillator();
    humOsc.type = 'triangle';
    humOsc.frequency.setValueAtTime(78, now);

    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(240, now);
    humFilter.Q.setValueAtTime(1.2, now);

    const humGain = ctx.createGain();
    humGain.gain.setValueAtTime(0.0001, now);

    humOsc.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(ctx.destination);
    humOsc.start(now);

    this.trafficNodes = {
      noiseSrc,
      whooshFilter,
      whooshGain,
      humOsc,
      humFilter,
      humGain,
    };
    return this.trafficNodes;
  }

  updateTraffic(nearestDist, isPerson = true) {
    const MAX_DIST = 16;
    if (this.muted || !Number.isFinite(nearestDist) || nearestDist >= MAX_DIST) {
      if (this.trafficNodes && this.ctx) {
        const now = this.ctx.currentTime;
        this.trafficNodes.whooshGain.gain.setTargetAtTime(0.0001, now, 0.12);
        this.trafficNodes.humGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
      this.prevTrafficDist = Number.isFinite(nearestDist) ? nearestDist : null;
      return;
    }

    const nodes = this._ensureTrafficNodes();
    if (!nodes || !this.ctx) return;

    const now = this.ctx.currentTime;
    const proximity = Math.max(0, Math.min(1, 1 - nearestDist / MAX_DIST));
    const falloff = proximity * proximity;
    const deltaDist = this.prevTrafficDist !== null ? this.prevTrafficDist - nearestDist : 0;
    const doppler = Math.max(-0.18, Math.min(0.18, deltaDist * 0.45));
    const modeScale = isPerson ? 1.0 : 0.55;

    const whooshVol = Math.max(0.0001, falloff * 0.052 * modeScale);
    const humVol = Math.max(0.0001, falloff * 0.028 * modeScale);

    nodes.whooshFilter.frequency.setTargetAtTime(340 + proximity * 420 + doppler * 220, now, 0.08);
    nodes.whooshGain.gain.setTargetAtTime(whooshVol, now, 0.08);

    nodes.humOsc.frequency.setTargetAtTime(72 + proximity * 28 + doppler * 18, now, 0.08);
    nodes.humFilter.frequency.setTargetAtTime(210 + proximity * 160, now, 0.08);
    nodes.humGain.gain.setTargetAtTime(humVol, now, 0.08);

    this.prevTrafficDist = nearestDist;
  }

  stopTraffic() {
    this.prevTrafficDist = null;
    if (this.trafficNodes && this.ctx) {
      const now = this.ctx.currentTime;
      this.trafficNodes.whooshGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this.trafficNodes.humGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  _playAlangEvent(falloff) {
    const ctx = this._ensureCtx();
    if (!ctx || this.muted || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const vol = Math.max(0.01, 0.11 * falloff);
    const kind = Math.floor(Math.random() * 4);

    if (kind === 0) {
      // 1. Metallic Hammering (2-3 sharp steel hits: tang-tang!)
      const hits = 2 + Math.floor(Math.random() * 2);
      const base = 520 + Math.random() * 260;
      for (let h = 0; h < hits; h++) {
        const t = now + h * (0.14 + Math.random() * 0.05);
        for (const [ratio, amp] of [
          [1, 0.7],
          [1.68, 0.4],
          [2.45, 0.22],
        ]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(base * ratio, t);
          osc.frequency.exponentialRampToValueAtTime(base * ratio * 0.95, t + 0.22);
          g.gain.setValueAtTime(0.0005, t);
          g.gain.linearRampToValueAtTime(vol * amp, t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0003, t + 0.24);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.25);
        }
      }
    } else if (kind === 1) {
      // 2. Short Gas-Torch / Grinder Cutting Burst (not continuous!)
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900 + Math.random() * 900, now);
      filter.frequency.exponentialRampToValueAtTime(1100, now + 0.32);
      filter.Q.setValueAtTime(2.2, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(vol * 0.55, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0003, now + 0.34);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    } else if (kind === 2) {
      // 3. Heavy Steel Hull Creak / Snap
      const groan = ctx.createOscillator();
      const gf = ctx.createBiquadFilter();
      const gg = ctx.createGain();
      groan.type = 'sawtooth';
      groan.frequency.setValueAtTime(115 + Math.random() * 25, now);
      groan.frequency.exponentialRampToValueAtTime(58, now + 0.42);
      gf.type = 'lowpass';
      gf.frequency.setValueAtTime(290, now);
      gg.gain.setValueAtTime(0.0005, now);
      gg.gain.linearRampToValueAtTime(vol * 0.65, now + 0.06);
      gg.gain.exponentialRampToValueAtTime(0.0003, now + 0.44);
      groan.connect(gf);
      gf.connect(gg);
      gg.connect(ctx.destination);
      groan.start(now);
      groan.stop(now + 0.46);
    } else {
      // 4. Crane Winch Whirr + Heavy Scrap Drop Thud
      const winch = ctx.createOscillator();
      const wg = ctx.createGain();
      winch.type = 'sine';
      winch.frequency.setValueAtTime(240, now);
      winch.frequency.linearRampToValueAtTime(320, now + 0.18);
      wg.gain.setValueAtTime(0.0005, now);
      wg.gain.linearRampToValueAtTime(vol * 0.35, now + 0.04);
      wg.gain.exponentialRampToValueAtTime(0.0003, now + 0.22);
      winch.connect(wg);
      wg.connect(ctx.destination);
      winch.start(now);
      winch.stop(now + 0.24);

      const thud = ctx.createOscillator();
      const tg = ctx.createGain();
      const t0 = now + 0.24;
      thud.type = 'sine';
      thud.frequency.setValueAtTime(110, t0);
      thud.frequency.exponentialRampToValueAtTime(36, t0 + 0.16);
      tg.gain.setValueAtTime(0.0005, t0);
      tg.gain.linearRampToValueAtTime(vol * 0.85, t0 + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.0003, t0 + 0.18);
      thud.connect(tg);
      tg.connect(ctx.destination);
      thud.start(t0);
      thud.stop(t0 + 0.2);
    }
  }

  updateAlang(dist) {
    const MAX_DIST = 30;
    if (this.muted || !Number.isFinite(dist) || dist >= MAX_DIST) {
      return;
    }

    const proximity = Math.max(0, Math.min(1, 1 - dist / MAX_DIST));
    const falloff = proximity * proximity;
    const nowMs = performance.now();
    if (nowMs >= this.nextAlangClangMs) {
      this._playAlangEvent(falloff);
      this.nextAlangClangMs = nowMs + 650 + Math.random() * 1100;
    }
  }

  stopAlang() {
    this.nextAlangClangMs = 0;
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

  playCrash(intensity = 1) {
    if (this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCrashMs < 350) return;
    this.lastCrashMs = nowMs;

    const ctx = this._ensureCtx();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const scale = Math.max(0.35, Math.min(1.2, intensity));

    // Heavy impact thump ("athdavano")
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.22 * scale, now + 0.01);
    tGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
    thump.connect(tGain);
    tGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.23);

    // Metallic crunch / scrape burst
    const crunch = ctx.createBufferSource();
    crunch.buffer = this.noiseBuffer;
    const cFilter = ctx.createBiquadFilter();
    cFilter.type = 'bandpass';
    cFilter.frequency.setValueAtTime(980, now);
    cFilter.frequency.exponentialRampToValueAtTime(280, now + 0.15);
    cFilter.Q.setValueAtTime(1.1, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.18 * scale, now);
    cGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
    crunch.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(ctx.destination);
    crunch.start(now);
  }

  playOuch() {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + 0.045;

    // Expressive "ouuuch!" vocal formant glide
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(335, now);
    osc.frequency.linearRampToValueAtTime(375, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(155, now + 0.34);

    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(760, now);
    formant1.frequency.exponentialRampToValueAtTime(390, now + 0.32);
    formant1.Q.setValueAtTime(3.2, now);

    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'lowpass';
    formant2.frequency.setValueAtTime(1450, now);

    const vGain = ctx.createGain();
    vGain.gain.setValueAtTime(0.0005, now);
    vGain.gain.linearRampToValueAtTime(0.15, now + 0.025);
    vGain.gain.setValueAtTime(0.13, now + 0.14);
    vGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.36);

    osc.connect(formant1);
    formant1.connect(formant2);
    formant2.connect(vGain);
    vGain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.37);
  }
}

export const walkAudio = new WalkAudioEngine();
