/**
 * Procedural Web Audio API synthesizer with rate-limiting so intense waves sound crisp and punchy.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastPlayed = new Map();
    this.noiseBuffer = null;
    this.samples = Object.create(null);
    this.samplesLoading = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuffer = this._createNoiseBuffer();
      this._loadSamples();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _canPlay(key, minGapMs = 45) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) || 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  _createNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 1.2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _loadSamples() {
    if (this.samplesLoading || !this.ctx) return;
    this.samplesLoading = true;
    const base = 'https://cdn.jsdelivr.net/gh/GeorgeQLe/assets-sfx-combat@main/assets/kenney/sci-fi-sounds/Audio';
    const files = {
      bullet: 'laserSmall_000.ogg',
      cryo: 'laserRetro_001.ogg',
      arc: 'laserSmall_002.ogg',
      rail: 'laserLarge_001.ogg',
      explosion: 'explosionCrunch_000.ogg',
      heavyExplosion: 'lowFrequency_explosion_000.ogg',
      metalHit: 'impactMetal_000.ogg',
    };
    for (const [key, file] of Object.entries(files)) {
      fetch(`${base}/${file}`)
        .then((response) => {
          if (!response.ok) throw new Error('SFX unavailable');
          return response.arrayBuffer();
        })
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .then((buffer) => { this.samples[key] = buffer; })
        .catch(() => {
          // Procedural Web Audio sounds remain available when the optional CDN is offline.
        });
    }
  }

  _playSample(sample, throttleKey, minGapMs = 70, volume = 0.5) {
    const buffer = this.samples[sample];
    if (!buffer || !this._canPlay(throttleKey, minGapMs)) return false;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(this.ctx.destination);
    source.start();
    return true;
  }

  playShot(type) {
    if (type === 'bullet') {
      if (this._playSample('bullet', 'bullet', 55, 0.28)) return;
      if (!this._canPlay('bullet', 55)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const base = 240 + Math.random() * 60;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.055);
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.065);
    } else if (type === 'cryo') {
      if (this._playSample('cryo', 'cryo', 90, 0.3)) return;
      if (!this._canPlay('cryo', 90)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980 + Math.random() * 140, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.16);
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    } else if (type === 'shell') {
      if (!this._canPlay('shell', 130)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    } else if (type === 'arc') {
      if (this._playSample('arc', 'arc', 75, 0.34)) return;
      if (!this._canPlay('arc', 75)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      osc.frequency.setValueAtTime(320 + Math.random() * 180, t);
      osc.frequency.exponentialRampToValueAtTime(1100, t + 0.08);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(filter).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    } else if (type === 'rail') {
      if (this._playSample('rail', 'rail', 140, 0.42)) return;
      if (!this._canPlay('rail', 140)) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(760, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.22);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);

      this._playNoiseBurst(0.14, 2200, 0.07);
    }
  }

  _playNoiseBurst(duration, freq, volume) {
    if (!this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  playExplosion(size = 'small') {
    const gap = size === 'boss' ? 40 : size === 'large' ? 70 : 60;
    const sample = size === 'small' ? 'explosion' : 'heavyExplosion';
    if (this._playSample(sample, `exp_${size}`, gap, size === 'boss' ? 0.68 : 0.48)) return;
    if (!this._canPlay(`exp_${size}`, gap)) return;
    const t = this.ctx.currentTime;
    const vol = size === 'boss' ? 0.28 : size === 'large' ? 0.16 : 0.08;
    const dur = size === 'boss' ? 0.72 : size === 'large' ? 0.36 : 0.18;
    const freq = size === 'boss' ? 480 : size === 'large' ? 750 : 1100;

    this._playNoiseBurst(dur, freq, vol);

    if (size === 'large' || size === 'boss') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(size === 'boss' ? 92 : 115, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + dur * 0.85);
      g.gain.setValueAtTime(vol * 0.9, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  playBuild() {
    if (!this._canPlay('build', 50)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.setValueAtTime(240, t + 0.045);
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playUpgrade() {
    if (!this._canPlay('upgrade', 60)) return;
    const notes = [392, 523.25, 659.25];
    notes.forEach((n, idx) => {
      const t = this.ctx.currentTime + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playSell() {
    if (!this._canPlay('sell', 60)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(700, t);
    osc.frequency.setValueAtTime(980, t + 0.05);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playError() {
    if (!this._canPlay('error', 100)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.setValueAtTime(110, t + 0.07);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playWaveHorn(isBoss = false) {
    if (!this._canPlay('horn', 300)) return;
    const t = this.ctx.currentTime;
    const freqs = isBoss ? [110, 165, 104] : [146.8, 220];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t + idx * 0.04);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isBoss ? 520 : 720, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isBoss ? 0.09 : 0.065, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isBoss ? 1.15 : 0.72));
      osc.connect(filter).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + (isBoss ? 1.2 : 0.75));
    });
  }

  playEmp() {
    if (!this._canPlay('emp', 200)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.55);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.62);
  }

  playCoreHit() {
    if (!this._canPlay('corehit', 180)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.22);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }
}

export const sound = new SoundEngine();
