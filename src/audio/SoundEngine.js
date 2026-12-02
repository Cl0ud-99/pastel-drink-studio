export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this._ready = false;

    this._pourNodes = null;
    this._stirNodes = null;
    this._lastImpactMs = 0;
    this._lastPopMs = 0;
    this._lastClinkMs = 0;
    this._lastShakeMs = 0;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  unlock() {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0.0 : 0.42;
        this.masterGain.connect(this.ctx.destination);
        this._initContinuousLoops();
        this._ready = true;
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  _createNoiseBuffer(seconds = 2) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    // Soft pink-ish filtered noise for smooth water ASMR
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 1.1;
    }
    return buf;
  }

  _initContinuousLoops() {
    if (!this.ctx || !this.masterGain) return;
    const buf = this._createNoiseBuffer(2.0);

    // 1. Liquid pour stream loop
    const pourSrc = this.ctx.createBufferSource();
    pourSrc.buffer = buf;
    pourSrc.loop = true;

    const pourFilter = this.ctx.createBiquadFilter();
    pourFilter.type = 'bandpass';
    pourFilter.frequency.value = 520;
    pourFilter.Q.value = 2.4;

    const pourGain = this.ctx.createGain();
    pourGain.gain.value = 0.0;

    pourSrc.connect(pourFilter);
    pourFilter.connect(pourGain);
    pourGain.connect(this.masterGain);
    pourSrc.start();
    this._pourNodes = { filter: pourFilter, gain: pourGain };

    // 2. Gentle stir water swirl loop
    const stirSrc = this.ctx.createBufferSource();
    stirSrc.buffer = buf;
    stirSrc.loop = true;

    const stirFilter = this.ctx.createBiquadFilter();
    stirFilter.type = 'bandpass';
    stirFilter.frequency.value = 340;
    stirFilter.Q.value = 1.6;

    const stirGain = this.ctx.createGain();
    stirGain.gain.value = 0.0;

    stirSrc.connect(stirFilter);
    stirFilter.connect(stirGain);
    stirGain.connect(this.masterGain);
    stirSrc.start();
    this._stirNodes = { filter: stirFilter, gain: stirGain };
  }

  updatePour(isPouring, fillFrac = 0, creaminess = 0.2) {
    if (!this._ready || !this._pourNodes || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const { filter, gain } = this._pourNodes;
    if (isPouring && !this.muted) {
      const pitchShift = creaminess > 0.6 ? 0.86 : 1.04;
      const targetFreq = (420 + fillFrac * 420) * pitchShift;
      filter.frequency.setTargetAtTime(targetFreq, now, 0.06);
      gain.gain.setTargetAtTime(0.24, now, 0.05);
    } else {
      gain.gain.setTargetAtTime(0.0, now, 0.07);
    }
  }

  updateStir(stirSpeed = 0, hasLiquid = true) {
    if (!this._ready || !this._stirNodes || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const { filter, gain } = this._stirNodes;
    const speedMag = Math.min(8.0, Math.abs(stirSpeed));
    if (speedMag > 0.35 && hasLiquid && !this.muted) {
      const norm = Math.min(1.0, (speedMag - 0.35) / 5.5);
      filter.frequency.setTargetAtTime(280 + norm * 320, now, 0.06);
      gain.gain.setTargetAtTime(norm * 0.14, now, 0.06);
      const ms = performance.now();
      if (norm > 0.52 && ms - this._lastClinkMs > 340) {
        this._lastClinkMs = ms;
        this._playGlassPing(1850 + Math.random() * 280, 0.032);
      }
    } else {
      gain.gain.setTargetAtTime(0.0, now, 0.08);
    }
  }

  _playGlassPing(freq, volume = 0.06) {
    if (!this._ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playToppingSplash(type, hasLiquid = true) {
    if (!this._ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const ms = performance.now();
    if (ms - this._lastImpactMs < 45) return;
    this._lastImpactMs = ms;

    const now = this.ctx.currentTime;
    if (!hasLiquid || type === 'ice') {
      // Crystal glass/ice tap
      this._playGlassPing(type === 'ice' ? 2180 + Math.random() * 340 : 1240 + Math.random() * 240, 0.065);
    }

    if (hasLiquid) {
      // Soft water bloop
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const isSoftQ = ['pudding', 'jelly', 'boba', 'shiratama', 'cream_puff'].includes(type);
      const startF = isSoftQ ? 260 + Math.random() * 70 : 340 + Math.random() * 90;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(startF * 1.95, now + 0.075);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  }

  playPopCrackle() {
    if (!this._ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const ms = performance.now();
    if (ms - this._lastPopMs < 75) return;
    this._lastPopMs = ms;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 3600 + Math.random() * 2400;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.014);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.042, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.022);
  }

  playShake() {
    if (!this._ready || !this.ctx || this.ctx.state !== 'running' || this.muted || !this._stirNodes) return;
    const ms = performance.now();
    if (ms - this._lastShakeMs < 180) return;
    this._lastShakeMs = ms;

    const now = this.ctx.currentTime;
    this._stirNodes.filter.frequency.setValueAtTime(420, now);
    this._stirNodes.gain.gain.setTargetAtTime(0.16, now, 0.03);
    this._stirNodes.gain.gain.setTargetAtTime(0.0, now + 0.14, 0.12);
  }

  playCupBonk() {
    if (!this._ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this._playGlassPing(660, 0.085);
    this._playGlassPing(1120, 0.045);
  }

  playChime(variant = 'save') {
    if (!this._ready || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const notes = variant === 'fusion' ? [783.99, 1046.5] : [1046.5, 1318.5];
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.095;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.065, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this._pourNodes = null;
    this._stirNodes = null;
    this._ready = false;
  }
}
