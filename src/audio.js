// Original recorded loops and foley. Keep the Web Audio instruments for
// responsive cold starts, unavailable media and pitch-linked puzzle cues.
const SCORES = [
  ['garden',0], ['garden',0], ['garden',18], ['dusk',3], ['garden',32],
  ['dusk',15], ['dusk',0], ['garden',9], ['dusk',27], ['stars',18], ['stars',0]
];

// Shared by the victory harp and the ten speaking pipes in the last court.
export const WIN_NOTES = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
export const WIN_BEAT_MS = 110;

const MODES = {
  // Semitone offsets from the chapter root
  lydian:     [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 19, 24],
  major:      [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
  dorian:     [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 19, 24],
  mystic:     [0, 2, 3, 7, 8, 10, 12, 14, 15, 19, 22, 24],
  suspended:  [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24],
  celestial:  [0, 2, 4, 7, 11, 12, 14, 16, 19, 23, 24]
};

const MODE_PROGRESSIONS = {
  lydian: [
    { bass: 0,  degrees: [2, 4, 6, 8] },   // Imaj9
    { bass: 2,  degrees: [4, 6, 7, 9] },   // II6/9
    { bass: 9,  degrees: [0, 4, 6, 8] },   // vi9
    { bass: 5,  degrees: [0, 2, 5, 7] }    // IVmaj7
  ],
  major: [
    { bass: 0,  degrees: [2, 4, 6, 8] },   // Imaj9
    { bass: 9,  degrees: [1, 4, 5, 8] },   // vi11
    { bass: 5,  degrees: [2, 4, 7, 9] },   // IVmaj9
    { bass: 7,  degrees: [1, 4, 6, 8] }    // V6/9
  ],
  dorian: [
    { bass: 0,  degrees: [2, 4, 6, 8] },   // i9
    { bass: 5,  degrees: [2, 5, 7, 9] },   // IV9
    { bass: 7,  degrees: [1, 4, 6, 8] },   // v7
    { bass: 10, degrees: [2, 4, 7, 9] }    // bVII6/9
  ],
  mystic: [
    { bass: 0,  degrees: [2, 4, 6, 8] },   // i9
    { bass: 8,  degrees: [0, 3, 5, 7] },   // bVImaj7
    { bass: 7,  degrees: [1, 4, 6, 9] },   // v11
    { bass: 3,  degrees: [0, 2, 5, 8] }    // bIIImaj9
  ],
  suspended: [
    { bass: 0,  degrees: [1, 3, 5, 8] },   // Isus4/9
    { bass: 7,  degrees: [1, 4, 6, 9] },   // Vsus4
    { bass: 5,  degrees: [2, 4, 7, 9] },   // IVmaj9
    { bass: 2,  degrees: [1, 3, 5, 7] }    // ii7sus4
  ],
  celestial: [
    { bass: 0,  degrees: [2, 4, 6, 8] },   // Imaj9
    { bass: 4,  degrees: [1, 3, 6, 9] },   // iii7
    { bass: 5,  degrees: [2, 4, 7, 9] },   // IVmaj9
    { bass: 7,  degrees: [2, 5, 6, 8] }    // Vmaj7add13
  ]
};

const MELODIC_CONTOURS = [
  [0, 1, 2, 4],
  [4, 2, 1, 0],
  [0, 2, 1, 3, 2],
  [3, 4, 2, 1],
  [1, 2, 5, 4]
];

function semiToHz(rootHz, semitones) {
  return rootHz * Math.pow(2, semitones / 12);
}

// Yield between blocks so title-screen idle time can cover the expensive
// decay curve. A first gesture can finish the same generator synchronously.
function* makeImpulse(rate, makeBuffer) {
  const irSec = 3.2;
  const irLen = Math.floor(rate * irSec);
  const irBuf = makeBuffer(2, irLen, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = irBuf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < irLen; i++) {
      const t = i / rate;
      const env = Math.pow(Math.max(0, 1 - t / irSec), 2.8) * Math.min(1, t / 0.025);
      const raw = (Math.random() * 2 - 1) * env;
      lp += 0.24 * (raw - lp); // silky dark stone damping
      data[i] = lp * 0.42;
      if ((i & 8191) === 8191) yield;
    }
    // Subtle early reflection taps
    [0.022, 0.041, 0.068, 0.095].forEach((tapSec, ti) => {
      const idx = Math.floor((tapSec + ch * 0.009) * rate);
      if (idx < irLen) data[idx] += (0.12 - ti * 0.02) * (ch === 0 ? 1 : -1);
    });
  }
  return irBuf;
}

class SoundEngine {
  constructor() {
    this.chapter = 1;
    this.samples = new Map();
    this.loading = new Map();
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.reverbInput = null;

    this.rootHz = 146.83; // D3 default
    this.modeName = 'lydian';
    this.scale = MODES.lydian;
    this.pendingAmbient = { freq: 146.83, mode: 'lydian' };

    this.ambientStarted = false;
    this.ambientBus = null;
    this.ambientNodes = new Set();
    this.ambientTimers = new Set();
    this._ambientGen = 0;
    this.chordTimer = null;
    this.chimeTimer = null;
    this.chordIndex = 0;

    // Melodic footstep contour (arch up and down the pentatonic degrees)
    this.stepPattern = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
    this.stepCursor = 0;
    this.rotateCursor = 0;
  }

  // The offline edition embeds the same MP3s as data URLs.
  async prepareSamples(ctx, chapter = this.chapter) {
    if (!ctx?.decodeAudioData) return;
    const score = SCORES[chapter][0];
    await Promise.all(['steps', 'gear', 'bell', 'passage-' + chapter, score].map(name => {
      if (!this.loading.has(name)) {
        const load = async () => {
          const url = globalThis.mvAudio?.[name] ?? new URL('./sound/' + name + '.mp3', import.meta.url);
          const response = await fetch(url);
          if (!response.ok) throw Error(response.status);
          const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
          this.samples.set(name, buffer);
          if (name === SCORES[this.chapter][0] && this.ambientStarted && !this.scoreSource) {
            this._launchAmbient(this.rootHz, this.modeName);
          }
        };
        this.loading.set(name, load().catch(() => this.loading.delete(name)));
      }
      return this.loading.get(name);
    }));
  }

  _sample(name, volume, rate = 1, offset = 0, length = Infinity) {
    const buffer = this.samples.get(name);
    if (!buffer) return false;
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const duration = Math.min(length, (buffer.duration - offset) / rate);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + .002);
    gain.gain.setValueAtTime(volume, now + duration * .72);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    src.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbInput);
    src.start(now, offset);
    src.stop(now + duration);
    return true;
  }

  // A suspended realtime context never reaches scheduled stop times.
  // Offline rendering intentionally schedules all notes before its clock starts.
  _canSchedule() {
    const ctx = this.ctx;
    return !!ctx && (!ctx.state || ctx.state === 'running' || !!ctx.startRendering);
  }

  _syncAmbient() {
    if (!this._canSchedule()) {
      if (this.ambientStarted) this.stopAmbient();
    } else if (!this.ambientStarted && this.pendingAmbient) {
      this._launchAmbient(this.pendingAmbient.freq, this.pendingAmbient.mode);
    }
  }

  // resume() may resolve a full frame before statechange. Schedule a fresh
  // input immediately, before preparing the noise bed and ambient voices.
  _flushTap() {
    if (!this.pendingTap || !this._canSchedule()) return;
    const {distance, time} = this.pendingTap;
    this.pendingTap = null;
    if (!this.muted && performance.now() - time < 150) this._tapAttack(distance);
  }

  init() {
    try {
      const first = !this.ctx;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = this.preparedContext ?? new AudioCtx();
          this.preparedContext = null;
          this.ctx.addEventListener?.('statechange', () => {
            this._flushTap();
            this._syncAmbient();
          });
        }
      }
      if (this.ctx?.state === 'suspended' && !this.ctx.startRendering &&
          !this.resuming && window.navigator?.userActivation?.hasBeenActive !== false) {
        // Ask the device to wake up before finishing any remaining impulse
        // blocks. Both the resume promise and statechange run after this task.
        this.resuming = true;
        this.ctx.resume().then(() => this._flushTap(), () => {
          this.pendingTap = null;
        }).finally(() => { this.resuming = false; });
      }
      if (first && this.ctx) {
        if (this.readyContext !== this.ctx) this.setupAudioGraph();
        this.readyContext = null;
        this.prepareSamples(this.ctx);
      }
      this._syncAmbient();
    } catch (_) {
      this.ctx = null;
    }
  }

  setupAudioGraph(ctx = this.ctx) {

    // Dynamics compressor to keep chords + chimes silky and prevent clipping
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    this.compressor.knee.setValueAtTime(18, ctx.currentTime);
    this.compressor.ratio.setValueAtTime(3, ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.01, ctx.currentTime);
    this.compressor.release.setValueAtTime(0.25, ctx.currentTime);
    this.compressor.connect(ctx.destination);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.88, ctx.currentTime);
    this.masterGain.connect(this.compressor);

    // Lush Stereo Cathedral Impulse Reverb + Soft Ping-Pong Diffusion
    this.reverbInput = ctx.createGain();
    this.reverbInput.gain.setValueAtTime(0.52, ctx.currentTime);

    if (ctx.createConvolver && ctx.createBuffer) {
      let irBuf = this.impulse;
      if (!irBuf || irBuf.sampleRate !== ctx.sampleRate) {
        const blocks = this.impulseBlocks ?? makeImpulse(ctx.sampleRate, ctx.createBuffer.bind(ctx));
        let result;
        do { result = blocks.next(); } while (!result.done);
        irBuf = result.value;
      }
      this.impulseBlocks = this.impulse = null;
      this.convolver = ctx.createConvolver();
      this.convolver.buffer = irBuf;
      const revOut = ctx.createGain();
      revOut.gain.setValueAtTime(0.56, ctx.currentTime);
      this.reverbInput.connect(this.convolver);
      this.convolver.connect(revOut);
      revOut.connect(this.masterGain);
    }

    this.delayL = ctx.createDelay(2.0);
    this.delayR = ctx.createDelay(2.0);
    this.delayL.delayTime.setValueAtTime(0.36, ctx.currentTime);
    this.delayR.delayTime.setValueAtTime(0.54, ctx.currentTime);

    this.fbL = ctx.createGain();
    this.fbR = ctx.createGain();
    this.fbL.gain.setValueAtTime(0.28, ctx.currentTime);
    this.fbR.gain.setValueAtTime(0.26, ctx.currentTime);

    this.reverbLPF = ctx.createBiquadFilter();
    this.reverbLPF.type = 'lowpass';
    this.reverbLPF.frequency.setValueAtTime(1650, ctx.currentTime);

    this.reverbHPF = ctx.createBiquadFilter();
    this.reverbHPF.type = 'highpass';
    this.reverbHPF.frequency.setValueAtTime(180, ctx.currentTime);

    // Cross feedback loop
    this.delayL.connect(this.fbL);
    this.fbL.connect(this.delayR);
    this.delayR.connect(this.fbR);
    this.fbR.connect(this.reverbLPF);
    this.reverbLPF.connect(this.reverbHPF);
    this.reverbHPF.connect(this.delayL);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.28, ctx.currentTime);

    if (ctx.createStereoPanner) {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.setValueAtTime(-0.55, ctx.currentTime);
      panR.pan.setValueAtTime(0.55, ctx.currentTime);
      this.delayL.connect(panL);
      this.delayR.connect(panR);
      panL.connect(wetGain);
      panR.connect(wetGain);
    } else {
      this.delayL.connect(wetGain);
      this.delayR.connect(wetGain);
    }

    wetGain.connect(this.masterGain);
    this.reverbInput.connect(this.delayL);
    this.reverbInput.connect(this.delayR);
  }

  setupUnlockListeners() {
    // Audio device setup can block for several frames on a cold start.
    // Build the silent graph during idle time. Only a user gesture can
    // resume the context and start sources, with synchronous fallback.
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (window.requestIdleCallback && AudioCtx) {
      const warm = deadline => {
        if (this.ctx) return;
        try {
          if (!this.preparedContext) {
            const ctx = this.preparedContext = new AudioCtx();
            this.prepareSamples(ctx);
            this.impulseBlocks = makeImpulse(ctx.sampleRate, ctx.createBuffer.bind(ctx));
          }
          // A busy renderer may never have an idle frame. On timeout,
          // make a bounded amount of progress towards the same full IR.
          const end = performance.now()+2;
          while (deadline.timeRemaining() > 2 || (deadline.didTimeout && performance.now()<end)) {
            const result = this.impulseBlocks.next();
            if (result.done) {
              this.impulse = result.value;
              this.impulseBlocks = null;
              this.setupAudioGraph(this.preparedContext);
              this.readyContext = this.preparedContext;
              this._airBed(this.preparedContext);
              return;
            }
          }
          window.requestIdleCallback(warm,{timeout:120});
        } catch {
          this.impulseBlocks = null;
        }
      };
      window.requestIdleCallback(warm,{timeout:120});
    }
    const unlock = () => {
      this.init();
      if (this.ctx && this.ctx.state === 'running') {
        ['click', 'touchstart', 'keydown', 'pointerdown'].forEach(evt => {
          window.removeEventListener(evt, unlock);
        });
      }
    };
    ['click', 'touchstart', 'keydown', 'pointerdown'].forEach(evt => {
      window.addEventListener(evt, unlock, { passive: true });
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.pendingTap = null;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.06);
    }
    return this.muted;
  }

  noteHz(degree, octaveShift = 0) {
    const sc = this.scale || MODES.lydian;
    const idx = ((degree % sc.length) + sc.length) % sc.length;
    const oct = Math.floor(degree / sc.length) + octaveShift;
    return semiToHz(this.rootHz, sc[idx] + oct * 12);
  }

  // Short, dry attacks keep input cues distinct from the sustained puzzle chords.
  _strike(hz, endHz, volume, duration, delay = 0, type = 'sine') {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + duration * 0.55);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  playPathTap(distance) {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) {
      // The first pointer-up can arrive before the audio device starts.
      // Keep only the latest tap, never a queue of suspended sound nodes.
      if (this.resuming) this.pendingTap = {distance, time:performance.now()};
      return;
    }
    this.pendingTap = null;
    this._tapAttack(distance);
  }

  _tapAttack(distance) {
    const now = this.ctx.currentTime;
    if (now - this._lastTap < 0.065) return;
    this._lastTap = now;
    if (this._sample('bell', .09, 1.45 + Math.min(8, distance || 0)*.035, 0, .16)) return;
    const pitch = this.noteHz(Math.min(3, Math.floor(distance / 2)), 2);
    this._strike(pitch * 1.03, pitch, 0.085, 0.24);
    this._strike(pitch * 2, pitch * 2, 0.021, 0.105, 0.012);
  }

  playDetent(changed) {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('gear', changed ? .22 : .13, 1.7, .875, .12)) return;
    this._strike(1450, 460, 0.055, 0.044, 0, 'triangle');
    this._strike(265, 104, changed ? 0.13 : 0.065, 0.115, 0.029);
  }

  // Melodic wooden marimba / kalimba footstep tuned to the chapter's scale
  playStep(surface = 'stone') {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;

    const now = this.ctx.currentTime;
    if (now - (this._lastFootfall ?? -1) < .085) return;
    this._lastFootfall = now;
    const weight = (this.stepCursor % 2 ? .86 : 1) * (surface === 'stair' ? .8 : 1);
    const deg = this.stepPattern[this.stepCursor % this.stepPattern.length];
    this.stepCursor++;
    const rate = surface === 'wall' ? 1.19 : surface === 'stair' ? 1.1 : 1;
    if (this._sample('steps', .22 * weight, rate + .018*(this.stepCursor%3), this.stepCursor%2 ? 0 : 1, .18)) return;
    const freq = this.noteHz(deg, 1) * (surface === 'wall' ? 1.5 : 1);

    // 1. Warm wooden body transient
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(freq, now);
    body.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 0.16);

    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(.085 * weight, now + .008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    body.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    bodyGain.connect(this.reverbInput);
    body.start(now);
    body.stop(now + 0.24);

    // 2. Crisp kalimba tine overtone (2nd/3rd harmonic)
    const tine = this.ctx.createOscillator();
    const tineGain = this.ctx.createGain();
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(freq * 2.0, now);

    tineGain.gain.setValueAtTime(0.001, now);
    tineGain.gain.linearRampToValueAtTime((surface === 'wall' ? .029 : .018)*weight, now + .004);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    tine.connect(tineGain);
    tineGain.connect(this.reverbInput);
    tine.start(now);
    tine.stop(now + 0.13);
  }

  // Pitched stone & brass mechanism ratchet click
  playRotate() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this.samples.has('gear')) {
      const now = this.ctx.currentTime;
      if (now - (this.lastSlide ?? -1) >= .18) {
        this.lastSlide = now;
        this._sample('gear', .20, 1.05, .035, .24);
      }
      return;
    }

    const now = this.ctx.currentTime;
    const deg = this.rotateCursor % 5;
    this.rotateCursor++;
    const freq = this.noteHz(deg, 0);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.25, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.055);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.6, now);
    filter.Q.setValueAtTime(2.4, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbInput);

    osc.start(now);
    osc.stop(now + 0.07);
  }

  // Singing bowl / harmonic crystal chord when a mechanism aligns
  playRotateSnap() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('gear', .26, 1.03, .875, .4)) return;

    const now = this.ctx.currentTime;
    const degrees = [0, 2, 4, 7]; // Root, 3rd/4th, 5th, Octave+
    degrees.forEach((deg, i) => {
      const freq = this.noteHz(deg, 1);
      const t0 = now + i * 0.028;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.058, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.00008, t0 + 1.75);

      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);

      osc.start(t0);
      osc.stop(t0 + 1.85);
    });
  }

  // Temple bronze gong & harmonic bell when stepping on a pressure plate
  playBell() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('bell', .42)) return;
    const hz = this.noteHz(0, 2);
    this._strike(hz, hz, .15, 1.4);
    this._strike(hz*2.01, hz*2, .068, .8);
    this._strike(hz*2.74, hz*2.74, .032, .38);
  }

  playSwitch() {
    // The garden changes scene by raising the two terraces in place.
    if (this.chapter === 1) return this.playActTransition();
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('bell', .32, .82)) {
      this._sample('gear', .28, .89, .875, .4);
      return;
    }

    const now = this.ctx.currentTime;
    const root = this.rootHz;

    // Deep resonant sub-gong
    const gong = this.ctx.createOscillator();
    const gongGain = this.ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(root, now);
    gong.frequency.exponentialRampToValueAtTime(root * 0.5, now + 0.75);

    gongGain.gain.setValueAtTime(0.001, now);
    gongGain.gain.linearRampToValueAtTime(0.125, now + 0.015);
    gongGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    gong.connect(gongGain);
    gongGain.connect(this.masterGain);
    gong.start(now);
    gong.stop(now + 1.0);

    // Shimmering fifth + octave bell
    [2, 4, 6].forEach((deg, idx) => {
      const bell = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();
      const t0 = now + 0.03 + idx * 0.04;
      bell.type = 'sine';
      bell.frequency.setValueAtTime(this.noteHz(deg, 1), t0);

      bellGain.gain.setValueAtTime(0.0001, t0);
      bellGain.gain.linearRampToValueAtTime(0.065, t0 + 0.02);
      bellGain.gain.exponentialRampToValueAtTime(0.00008, t0 + 2.0);

      bell.connect(bellGain);
      bellGain.connect(this.masterGain);
      bellGain.connect(this.reverbInput);
      bell.start(t0);
      bell.stop(t0 + 2.1);
    });
  }

  // The three cues share the chapter's timbre. Separate slices keep a
  // short door traversal or a route change from playing the full arrival.
  _passageCue(offset, duration, volume) {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('passage-' + this.chapter, volume, 1, offset, duration)) return;

    // Cold start or unavailable asset: a soft rising fifth without a bass sweep.
    const pitch = this.noteHz(0, 2);
    this._strike(pitch, pitch, .062, .34);
    this._strike(pitch * 1.5, pitch * 1.5, .045, .42, Math.min(.18, duration / 4));
  }

  playPortal() {
    this._passageCue(0, .78, .25);
  }

  // Soft musical woodwind call for Crow
  playCrowSquawk() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;

    const now = this.ctx.currentTime;
    if (now - (this._lastCall ?? -1) < .48) return;
    this._lastCall = now;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    const base = this.noteHz(3, 1);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(base * 0.84, now + 0.22);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(base * 1.5, now);
    filter.Q.setValueAtTime(2.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.reverbInput);

    osc.start(now);
    osc.stop(now + 0.26);
  }

  // Warm resonant stone-and-wood chord for Totem / Ferry movement
  playTotemMove() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this.samples.has('gear')) {
      // One scrape per stroke. The stop already has its own latch sound.
      const now = this.ctx.currentTime;
      if (now - (this.lastGlide ?? -1) > .4) {
        this.lastGlide = now;
        this._sample('gear', .18, .86, .045, .55);
      }
      return;
    }

    const now = this.ctx.currentTime;
    const f0 = this.noteHz(0, 0);
    const f1 = f0 * .74;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbInput);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  playActTransition() {
    this._passageCue(1, 3, .32);
  }

  // Deep tidal ebb / flood resonance
  playTide() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.rootHz * 0.75, now);
    osc.frequency.exponentialRampToValueAtTime(this.rootHz * 0.5, now + 0.95);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbInput);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  // Two-note crystal chime for clutch / toggle switches
  playToggle(on = true) {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('bell', .16, on ? 1.75 : 1.25, 0, .3)) return;

    const now = this.ctx.currentTime;
    const pair = on ? [2, 5] : [5, 2];
    pair.forEach((deg, idx) => {
      const t0 = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.noteHz(deg, 2), t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.06, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.00008, t0 + 1.0);
      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);
      osc.start(t0);
      osc.stop(t0 + 1.05);
    });
  }

  playPrismShift() {
    this._passageCue(4.1, .44, .19);
  }

  // Sacred Geometry victory cascade: choir pad swell + modal harp arpeggio
  playWin() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    this._sample('bell', .32, .68);

    const now = this.ctx.currentTime;

    // 1. Warm sacred choir pad chord
    [0, 2, 4, 6, 7].forEach((deg) => {
      const freq = this.noteHz(deg, 0);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);

      osc.start(now);
      osc.stop(now + 3.8);
    });

    // 2. Ascending celestial harp cascade
    WIN_NOTES.forEach((deg, idx) => {
      const startTime = now + idx * WIN_BEAT_MS / 1000;
      const freq = this.noteHz(deg, 1);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.075, startTime + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.00008, startTime + 2.4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbInput);

      osc.start(startTime);
      osc.stop(startTime + 2.5);
    });
  }

  // Soft muted wooden tap when a destination cannot be reached
  playDenied() {
    if (this.muted) return;
    this.init();
    if (!this._canSchedule()) return;
    if (this._sample('gear', .27, .7, .875, .22)) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.rootHz * 1.1, now);
    osc.frequency.exponentialRampToValueAtTime(this.rootHz * 0.65, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /**
   * Configure and start the chapter's generative ambient music.
   * If AudioContext is not yet created (before first user gesture), queues it
   * so music begins immediately upon the first click/tap/keypress.
   */
  startAmbient(baseFreq = 146.83, mode = 'lydian', chapter = this.chapter) {
    this.chapter = chapter;
    this.prepareSamples(this.ctx ?? this.preparedContext);
    this.rootHz = baseFreq;
    this.modeName = MODES[mode] ? mode : 'lydian';
    this.scale = MODES[this.modeName];
    this.pendingTap = null;
    this.pendingAmbient = { freq: baseFreq, mode: this.modeName };
    this.stepCursor = 0;

    if (this._canSchedule()) this._launchAmbient(baseFreq, this.modeName);
    else this._syncAmbient();
  }

  _airBed(ctx) {
    // Reuse the four-second noise bed across scene and chapter changes.
    if (this.airBuffer?.sampleRate !== ctx.sampleRate) {
      const noiseLen = ctx.sampleRate * 4;
      const noiseBuf = this.airBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < noiseLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099;
        b1 = 0.96300 * b1 + w * 0.296;
        b2 = 0.57000 * b2 + w * 1.052;
        ch[i] = (b0 + b1 + b2) * 0.06;
      }
    }
    return this.airBuffer;
  }

  _launchAmbient(baseFreq, modeName) {
    // A change of sky within one chapter must not restart the music.
    if (this.scoreSource && this.scoreChapter === this.chapter && this._canSchedule()) return;
    this.stopAmbient();
    if (!this._canSchedule()) return;

    this.ambientStarted = true;
    const gen = ++this._ambientGen;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const progList = MODE_PROGRESSIONS[modeName] || MODE_PROGRESSIONS.lydian;
    this.chordIndex = 0;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(1.0, now + 1.8);
    bus.connect(this.masterGain);
    this.ambientBus = bus;

    const [scoreName, offset] = SCORES[this.chapter];
    const buffer = this.samples.get(scoreName);
    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(bus);
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(0, now);
      bus.gain.linearRampToValueAtTime(.68, now + .95);
      src.start(now, offset);
      this.scoreSource = src;
      this.scoreChapter = this.chapter;
      this.ambientNodes.add(src);
      return;
    }

    // Subtle hall air texture (filtered noise floor for acoustic stillness)
    if (ctx.createBuffer) {
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = this._airBed(ctx);
      airSrc.loop = true;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(260, now);
      airFilter.Q.setValueAtTime(0.9, now);
      const airLfo = ctx.createOscillator();
      const airLfoG = ctx.createGain();
      airLfo.frequency.setValueAtTime(0.055, now);
      airLfoG.gain.setValueAtTime(70, now);
      airLfo.connect(airLfoG);
      airLfoG.connect(airFilter.frequency);
      airLfo.start(now);
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0055, now);
      airSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(bus);
      airSrc.start(now, Math.random() * this.airBuffer.duration);
      this.ambientNodes.add(airSrc).add(airLfo);
    }

    // 1. Gliding warm sub-cello bass voice tracking chord roots smoothly
    const initBassHz = semiToHz(baseFreq * 0.5, progList[0].bass);
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(initBassHz, now);
    const celloOsc = ctx.createOscillator();
    celloOsc.type = 'triangle';
    celloOsc.frequency.setValueAtTime(initBassHz * 2, now);
    const celloFilter = ctx.createBiquadFilter();
    celloFilter.type = 'lowpass';
    celloFilter.frequency.setValueAtTime(230, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.044, now);
    const celloGain = ctx.createGain();
    celloGain.gain.setValueAtTime(0.018, now);

    subOsc.connect(subGain);
    subGain.connect(bus);
    celloOsc.connect(celloFilter);
    celloFilter.connect(celloGain);
    celloGain.connect(bus);
    subOsc.start(now);
    celloOsc.start(now);
    this.ambientNodes.add(subOsc).add(celloOsc);

    // Retire one-shot voices too. A disconnected bus alone leaves up to
    // eleven seconds of inaudible oscillators running for each old chapter.
    const voices = this.ambientNodes;
    const track = node => {
      voices.add(node);
      node.onended = () => voices.delete(node);
    };

    let activeChord = progList[0];

    // 2. Evolving detuned warm choir/string pad swells
    const scheduleNextChord = () => {
      if (this._ambientGen !== gen || !this.ctx || this.ambientBus !== bus) return;
      if (!this.muted) {
        const cNow = this.ctx.currentTime;
        const chord = progList[this.chordIndex % progList.length];
        activeChord = chord;
        this.chordIndex++;

        const bassHz = semiToHz(baseFreq * 0.5, chord.bass);
        subOsc.frequency.setTargetAtTime(bassHz, cNow, 0.65);
        celloOsc.frequency.setTargetAtTime(bassHz * 2, cNow, 0.65);

        const padFilter = this.ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(320, cNow);
        padFilter.frequency.linearRampToValueAtTime(760, cNow + 3.6);
        padFilter.frequency.linearRampToValueAtTime(340, cNow + 10.5);

        const wetSend = this.ctx.createGain();
        wetSend.gain.setValueAtTime(0.32, cNow);
        padFilter.connect(bus);
        padFilter.connect(wetSend);
        wetSend.connect(this.reverbInput);

        chord.degrees.forEach((deg, idx) => {
          const baseNoteHz = this.noteHz(deg, 0);
          const attack = 2.8 + idx * 0.25;
          const hold = 3.2;
          const release = 4.0;
          const peak = idx === 0 ? 0.019 : 0.014;

          [-4.2, 4.2].forEach((cents, pairIdx) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = (idx + pairIdx) % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(baseNoteHz, cNow);
            if (osc.detune) osc.detune.setValueAtTime(cents, cNow);

            g.gain.setValueAtTime(0.0001, cNow);
            g.gain.linearRampToValueAtTime(peak, cNow + attack);
            g.gain.setValueAtTime(peak, cNow + attack + hold);
            g.gain.exponentialRampToValueAtTime(0.00006, cNow + attack + hold + release);

            if (this.ctx.createStereoPanner) {
              const pan = this.ctx.createStereoPanner();
              pan.pan.setValueAtTime((idx - 1.5) * 0.24 + (pairIdx === 0 ? -0.14 : 0.14), cNow);
              osc.connect(g);
              g.connect(pan);
              pan.connect(padFilter);
            } else {
              osc.connect(g);
              g.connect(padFilter);
            }
            track(osc);
            osc.start(cNow);
            osc.stop(cNow + attack + hold + release + 0.12);
          });
        });
      }
      const nextMs = 7800 + Math.round(Math.random() * 1600);
      this._scheduleAmbient(scheduleNextChord, nextMs);
    };

    // 3. Lyrical felt-piano / plucked-harp phrases tuned to the active chord
    const schedulePhrase = () => {
      if (this._ambientGen !== gen || !this.ctx || this.ambientBus !== bus) return;
      if (!this.muted && activeChord) {
        const cNow = this.ctx.currentTime;
        const contour = MELODIC_CONTOURS[Math.floor(Math.random() * MELODIC_CONTOURS.length)];
        const pool = [...activeChord.degrees, activeChord.degrees[0] + 7];
        const baseStep = 0.56 + Math.random() * 0.22;

        contour.forEach((shapeIdx, stepIdx) => {
          const deg = pool[shapeIdx % pool.length];
          const freq = this.noteHz(deg, 1);
          const t0 = cNow + stepIdx * baseStep + (Math.random() * 0.04);
          const vel = stepIdx === 0 ? 0.030 : (0.022 + Math.random() * 0.008);

          const body = this.ctx.createOscillator();
          const overtone = this.ctx.createOscillator();
          const lpf = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          const send = this.ctx.createGain();

          body.type = 'sine';
          body.frequency.setValueAtTime(freq, t0);
          overtone.type = 'triangle';
          overtone.frequency.setValueAtTime(freq * 2, t0);

          lpf.type = 'lowpass';
          lpf.frequency.setValueAtTime(1450, t0);
          lpf.frequency.exponentialRampToValueAtTime(520, t0 + 1.8);

          const oGain = this.ctx.createGain();
          oGain.gain.setValueAtTime(0.22, t0);

          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(vel, t0 + 0.024);
          g.gain.exponentialRampToValueAtTime(0.00006, t0 + 3.1);

          send.gain.setValueAtTime(0.65, t0);

          body.connect(g);
          overtone.connect(oGain);
          oGain.connect(lpf);
          lpf.connect(g);

          if (this.ctx.createStereoPanner) {
            const pan = this.ctx.createStereoPanner();
            pan.pan.setValueAtTime((stepIdx - contour.length / 2) * 0.18, t0);
            g.connect(pan);
            pan.connect(bus);
            pan.connect(send);
          } else {
            g.connect(bus);
            g.connect(send);
          }
          send.connect(this.reverbInput);

          track(body);
          track(overtone);
          body.start(t0);
          overtone.start(t0);
          body.stop(t0 + 3.25);
          overtone.stop(t0 + 3.25);
        });
      }
      const nextPhraseMs = 5400 + Math.round(Math.random() * 3000);
      this._scheduleAmbient(schedulePhrase, nextPhraseMs);
    };

    scheduleNextChord();
    this._scheduleAmbient(schedulePhrase, 1800);
  }

  _scheduleAmbient(callback, delay) {
    const timer = setTimeout(() => {
      this.ambientTimers.delete(timer);
      callback();
    }, delay);
    this.ambientTimers.add(timer);
  }

  stopAmbient() {
    this.scoreSource = null;
    this.ambientStarted = false;
    this._ambientGen++;
    if (this.chordTimer) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    this.ambientTimers.forEach(t => clearTimeout(t));
    this.ambientTimers.clear();
    const oldBus = this.ambientBus;
    const oldNodes = this.ambientNodes;
    this.ambientBus = null;
    this.ambientNodes = new Set();

    if (oldBus && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setTargetAtTime(0.0001, now, 0.18);
      } catch (e) {}
      const retire = () => {
        oldNodes.forEach(node => {
          try { node.stop(); } catch (e) {}
          node.disconnect?.();
        });
        oldNodes.clear();
        try { oldBus.disconnect(); } catch (e) {}
      };
      if (this._canSchedule()) setTimeout(retire, 650);
      else retire();
    } else {
      oldNodes.forEach(node => {
        try { node.stop(); } catch (e) {}
      });
    }
  }
}

export const sound = new SoundEngine();
