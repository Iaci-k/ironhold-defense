export function createAmbientAudio() {
  let context = null;
  let master = null;
  let windGain = null;
  let nightGain = null;
  let noiseSource = null;
  let started = false;

  function ensureContext() {
    if (context) return context;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = 0.34;
    master.connect(context.destination);

    const length = Math.floor(context.sampleRate * 2);
    const noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.085;
      data[i] = last;
    }
    noiseSource = context.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    windGain = context.createGain();
    windGain.gain.value = 0;
    noiseSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    noiseSource.start();

    const insect = context.createOscillator();
    insect.type = 'sine';
    insect.frequency.value = 3200;
    const lfo = context.createOscillator();
    lfo.frequency.value = 4.1;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.012;
    nightGain = context.createGain();
    nightGain.gain.value = 0;
    insect.connect(nightGain);
    lfo.connect(lfoGain);
    lfoGain.connect(nightGain.gain);
    nightGain.connect(master);
    insect.start();
    lfo.start();
    return context;
  }

  function start() {
    const ctx = ensureContext();
    if (!ctx) return false;
    ctx.resume().catch(() => {});
    started = true;
    windGain.gain.setTargetAtTime(0.022, ctx.currentTime, 1.2);
    return true;
  }

  function update(night, weather) {
    if (!started || !context) return;
    const rain = weather === 'RAIN';
    const acid = weather === 'ACID MIST';
    windGain.gain.setTargetAtTime(rain ? 0.038 : acid ? 0.029 : 0.019, context.currentTime, 1.1);
    nightGain.gain.setTargetAtTime(night ? 0.022 : 0, context.currentTime, 1.5);
  }

  function tone(frequency, duration, type = 'sine', volume = 0.08, slide = 0) {
    if (!started || !context || context.state !== 'running') return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(40, frequency), now);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency + slide), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  function noise(duration = 0.12, volume = 0.07, frequency = 850) {
    if (!started || !context || context.state !== 'running') return;
    const now = context.currentTime;
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * (1 - i / channel.length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function play(name) {
    switch (name) {
      case 'attack': tone(180, 0.13, 'sawtooth', 0.075, -95); noise(0.07, 0.035, 1500); break;
      case 'hit': tone(95, 0.18, 'triangle', 0.12, -48); noise(0.1, 0.08, 700); break;
      case 'gather': tone(640, 0.11, 'triangle', 0.045, 280); break;
      case 'craft': tone(420, 0.12, 'sine', 0.055, 300); setTimeout(() => tone(760, 0.16, 'sine', 0.045, 100), 75); break;
      case 'build': noise(0.19, 0.09, 520); tone(120, 0.2, 'triangle', 0.04, -40); break;
      case 'hurt': tone(130, 0.25, 'sawtooth', 0.09, -72); break;
      case 'ui': tone(520, 0.055, 'sine', 0.025, 120); break;
      case 'drink': tone(480, 0.16, 'sine', 0.035, 180); break;
      case 'eat': tone(330, 0.08, 'triangle', 0.035, -60); break;
    }
  }

  return {
    start,
    update,
    play,
    dispose() {
      if (noiseSource) try { noiseSource.stop(); } catch {}
      if (context) context.close().catch(() => {});
      context = null;
      started = false;
    }
  };
}
