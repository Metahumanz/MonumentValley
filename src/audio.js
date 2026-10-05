// Monument Valley Ethereal Zen Audio Synthesizer
// Hand-crafted Web Audio synthesis: ambient generative chimes, Tibetan singing bowl harmonics,
// wooden marimba footsteps, and lush stereo delay/reverb soundscape.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.reverbNode = null;
    this.ambientNodes = [];
    this.chimeTimer = null;

    // Harmonious pentatonic scale collections (Hz)
    this.pentatonicScales = {
      default: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], // C Major
      mystic:  [220.00, 261.63, 293.66, 349.23, 392.00, 440.00, 523.25, 587.33], // A Minor
      dawn:    [277.18, 311.13, 369.99, 415.30, 466.16, 554.37, 622.25, 739.99], // Db Pentatonic
      desert:  [246.94, 293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25]  // B Minor
    };
    this.stepIndex = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.setupAudioGraph();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  // Build diffuse delay network for lush cathedral reverb
  setupAudioGraph() {
    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, ctx.currentTime);
    this.masterGain.connect(ctx.destination);

    // Stereo Ping-Pong / Diffuse Reverb Delay Network
    this.delay1 = ctx.createDelay();
    this.delay1.delayTime.setValueAtTime(0.32, ctx.currentTime);

    this.delay2 = ctx.createDelay();
    this.delay2.delayTime.setValueAtTime(0.48, ctx.currentTime);

    this.feedbackGain1 = ctx.createGain();
    this.feedbackGain1.gain.setValueAtTime(0.38, ctx.currentTime);

    this.feedbackGain2 = ctx.createGain();
    this.feedbackGain2.gain.setValueAtTime(0.32, ctx.currentTime);

    // Warm high-cut dampening filter for reverb tail
    this.reverbFilter = ctx.createBiquadFilter();
    this.reverbFilter.type = 'lowpass';
    this.reverbFilter.frequency.setValueAtTime(1400, ctx.currentTime);

    // Cross-feedback loop
    this.delay1.connect(this.feedbackGain1);
    this.feedbackGain1.connect(this.delay2);
    this.delay2.connect(this.feedbackGain2);
    this.feedbackGain2.connect(this.reverbFilter);
    this.reverbFilter.connect(this.delay1);

    // Reverb wet output to master
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.45, ctx.currentTime);
    this.delay1.connect(wetGain);
    this.delay2.connect(wetGain);
    wetGain.connect(this.masterGain);

    this.reverbInput = ctx.createGain();
    this.reverbInput.gain.setValueAtTime(0.5, ctx.currentTime);
    this.reverbInput.connect(this.delay1);
    this.reverbInput.connect(this.delay2);
  }

  setupUnlockListeners() {
    const unlock = () => {
      this.init();
      ['click', 'touchstart', 'keydown', 'pointerdown'].forEach(evt => {
        window.removeEventListener(evt, unlock);
      });
    };
    ['click', 'touchstart', 'keydown', 'pointerdown'].forEach(evt => {
      window.addEventListener(evt, unlock, { once: true, passive: true });
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  // Soft wooden marimba footstep with warm resonant overtone
  playStep(scaleName = 'default') {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const scale = this.pentatonicScales[scaleName] || this.pentatonicScales.default;
    const baseFreq = scale[this.stepIndex % scale.length];
    this.stepIndex = (this.stepIndex + 1) % scale.length;

    const now = this.ctx.currentTime;

    // Fundamental wooden click (sine wave with fast pitch drop)
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq * 0.75, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, now + 0.08);

    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc1.connect(gain1);
    gain1.connect(this.masterGain);
    osc1.start(now);
    osc1.stop(now + 0.1);

    // Subtle wooden harmonic resonance (gentle triangle)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now);

    gain2.gain.setValueAtTime(0.04, now);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc2.connect(gain2);
    gain2.connect(this.reverbInput);
    osc2.start(now);
    osc2.stop(now + 0.14);
  }

  // Warm acoustic ratchet click for mechanism turning
  playRotate() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.045);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.Q.setValueAtTime(2.0, now);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  // Tibetan singing bowl / crystal snap chime when mechanism aligns
  playRotateSnap() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Harmonic series: Root, 5th, Octave + 3rd
    const notes = [523.25, 783.99, 1318.51]; // C5, G5, E6
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.02);

      gain.gain.setValueAtTime(0.07, now + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.00005, now + 1.6);

      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);

      osc.start(now + i * 0.02);
      osc.stop(now + 1.8);
    });
  }

  // Deep resonant temple gong & chime when stepping on button
  playSwitch() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // Warm deep gong fundamental
    const gong = this.ctx.createOscillator();
    const gongGain = this.ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(110, now); // A2
    gong.frequency.exponentialRampToValueAtTime(55, now + 0.6);

    gongGain.gain.setValueAtTime(0.2, now);
    gongGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);

    gong.connect(gongGain);
    gongGain.connect(this.masterGain);
    gong.start(now);
    gong.stop(now + 0.85);

    // Shimmering brass overtone
    const bell = this.ctx.createOscillator();
    const bellGain = this.ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(659.25, now + 0.03); // E5
    bellGain.gain.setValueAtTime(0.12, now + 0.03);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

    bell.connect(bellGain);
    bellGain.connect(this.masterGain);
    bellGain.connect(this.reverbInput);
    bell.start(now + 0.03);
    bell.stop(now + 1.9);
  }

  // Friendly soft chirp for Crow
  playCrowSquawk() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.22);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.24);
  }

  // Totem cheerful wooden jump tone
  playTotemMove() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbInput);

    osc.start(now);
    osc.stop(now + 0.22);
  }

  // Ethereal pentatonic harp victory cascade
  playWin() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const arpeggio = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51];
    arpeggio.forEach((freq, idx) => {
      const startTime = now + idx * 0.12;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.09, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.2);

      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);

      osc.start(startTime);
      osc.stop(startTime + 2.4);
    });
  }

  // Autonomous Zen Wind Chime generator: gently sounds in the background
  // Soft muted thud when a destination is unreachable
  playDenied() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(96, now + 0.16);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  startAmbient(baseFreq = 130.81) {
    if (!this.ctx) return;
    this.stopAmbient();

    const now = this.ctx.currentTime;

    // 1. Warm low binaural pad drone
    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(this.muted ? 0 : 0.05, now);
    droneGain.connect(this.masterGain);

    const padFreqs = [baseFreq, baseFreq * 1.5, baseFreq * 2.0];
    padFreqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + (idx - 1) * 0.35, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);

      // Slow breathing LFO filter modulation
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(0.15 + idx * 0.05, now);
      lfoGain.gain.setValueAtTime(60, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);

      osc.connect(filter);
      filter.connect(droneGain);
      osc.start(now);

      this.ambientNodes.push(osc, lfo);
    });

    this.ambientNodes.push(droneGain);

    // 2. Periodic serene wind chimes
    const playRandomChime = () => {
      if (this.muted || !this.ctx) return;
      const notes = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];
      const freq = notes[Math.floor(Math.random() * notes.length)];
      const cNow = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, cNow);

      gain.gain.setValueAtTime(0.035, cNow);
      gain.gain.exponentialRampToValueAtTime(0.00005, cNow + 3.0);

      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);

      osc.start(cNow);
      osc.stop(cNow + 3.2);
    };

    this.chimeTimer = setInterval(playRandomChime, 4500 + Math.random() * 3000);
  }

  stopAmbient() {
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    this.ambientNodes.forEach(node => {
      try { node.stop(); } catch (e) {}
    });
    this.ambientNodes = [];
  }
}

export const sound = new SoundEngine();
