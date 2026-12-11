// Self-contained Web Audio API 4-stem generative ambient-synth engine
// Produces real, warm analog music + mechanical UI click feedback with zero external audio dependencies.

class StudioSynthEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filterNode = null;
    this.analyser = null;
    this.isPlaying = false;
    this.timerId = null;
    this.step = 0;
    this.bpm = 112;
    this.cutoff = 0.78; // 0..1 normalized
    this.volume = 0.75; // 0..1
    this.stems = {
      synth: true,
      bass: true,
      pulse: true,
      texture: true,
    };
    this.stemGains = {};
    this.textureSource = null;
    this.uiSoundEnabled = true;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.Q.value = 1.6;
      this.applyCutoff();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      ['synth', 'bass', 'pulse', 'texture'].forEach((id) => {
        const g = this.ctx.createGain();
        g.gain.value = this.stems[id] ? 1 : 0;
        g.connect(this.filterNode);
        this.stemGains[id] = g;
      });
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  applyCutoff() {
    if (!this.filterNode || !this.ctx) return;
    // Map 0..1 exponentially to 240Hz .. 14000Hz
    const freq = 240 * Math.pow(14000 / 240, this.cutoff);
    this.filterNode.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.04);
  }

  setCutoff(normValue) {
    this.cutoff = Math.max(0.05, Math.min(1, normValue));
    this.applyCutoff();
  }

  setVolume(normValue) {
    this.volume = Math.max(0, Math.min(1, normValue));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  setStemMuted(id, active) {
    this.stems[id] = active;
    if (this.stemGains[id] && this.ctx) {
      this.stemGains[id].gain.setTargetAtTime(active ? 1 : 0, this.ctx.currentTime, 0.03);
    }
  }

  playMechanicalClick(pitch = 1100) {
    if (!this.uiSoundEnabled) return;
    try {
      this.ensureContext();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.022);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.028);
    } catch {
      // Ignore audio errors if context is blocked before user gesture
    }
  }

  startTextureLayer() {
    if (this.textureSource || !this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Warm pink/brown tape hiss curve
      data[i] = (lastOut + 0.035 * white) / 1.035;
      lastOut = data[i];
      data[i] *= 0.28;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1400;
    bandpass.Q.value = 0.7;

    const texGain = this.ctx.createGain();
    texGain.gain.value = 0.16;

    noise.connect(bandpass);
    bandpass.connect(texGain);
    texGain.connect(this.stemGains.texture);
    noise.start();
    this.textureSource = noise;
  }

  stopTextureLayer() {
    if (this.textureSource) {
      try {
        this.textureSource.stop();
        this.textureSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.textureSource = null;
    }
  }

  triggerStep(stepIndex) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // F# minor cinematic progression: F#m7 -> Dmaj7 -> Bm7 -> C#m7
    const chords = [
      [185.0, 220.0, 277.18, 329.63], // F#3, A3, C#4, E4
      [146.83, 220.0, 277.18, 369.99], // D3, A3, C#4, F#4
      [123.47, 185.0, 220.0, 293.66], // B2, F#3, A3, D4
      [138.59, 207.65, 246.94, 329.63], // C#3, G#3, B3, E4
    ];
    const bassRoots = [92.5, 73.42, 61.74, 69.3]; // F#2, D2, B1, C#2
    const chordIdx = Math.floor(stepIndex / 16) % chords.length;
    const currentChord = chords[chordIdx];
    const barStep = stepIndex % 16;

    // 1. SYNTH PAD + ARPEGGIO
    if (barStep === 0) {
      currentChord.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((i - 1.5) * 6, now);

        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.linearRampToValueAtTime(0.055, now + 0.35);
        padGain.gain.exponentialRampToValueAtTime(0.0008, now + 2.05);

        osc.connect(padGain);
        padGain.connect(this.stemGains.synth);
        osc.start(now);
        osc.stop(now + 2.1);
      });
    }

    // Subtle melodic arp ping on eighth notes
    if (barStep % 2 === 0) {
      const arpNote = currentChord[(barStep / 2) % currentChord.length] * 2;
      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arpOsc.type = 'sine';
      arpOsc.frequency.setValueAtTime(arpNote, now);

      arpGain.gain.setValueAtTime(0.0001, now);
      arpGain.gain.linearRampToValueAtTime(barStep % 4 === 0 ? 0.06 : 0.03, now + 0.015);
      arpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      arpOsc.connect(arpGain);
      arpGain.connect(this.stemGains.synth);
      arpOsc.start(now);
      arpOsc.stop(now + 0.36);
    }

    // 2. SUB-BASS PULSE
    if (barStep === 0 || barStep === 6 || barStep === 10) {
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassRoots[chordIdx], now);

      const bassFilter = this.ctx.createBiquadFilter();
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(340, now);
      bassFilter.frequency.exponentialRampToValueAtTime(110, now + 0.38);

      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.linearRampToValueAtTime(0.22, now + 0.02);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.stemGains.bass);
      bassOsc.start(now);
      bassOsc.stop(now + 0.48);
    }

    // 3. CLOCK / MECHANICAL PERCUSSION
    // Kick on 0, 4, 8, 12
    if (barStep % 4 === 0) {
      const kickOsc = this.ctx.createOscillator();
      const kickGain = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(125, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

      kickGain.gain.setValueAtTime(0.32, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      kickOsc.connect(kickGain);
      kickGain.connect(this.stemGains.pulse);
      kickOsc.start(now);
      kickOsc.stop(now + 0.25);
    }

    // Crisp rim/clock tick on off-beats
    if (barStep % 2 === 1) {
      const tickOsc = this.ctx.createOscillator();
      const tickGain = this.ctx.createGain();
      tickOsc.type = 'square';
      tickOsc.frequency.setValueAtTime(barStep === 7 || barStep === 15 ? 2400 : 1650, now);
      tickGain.gain.setValueAtTime(0.018, now);
      tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      tickOsc.connect(tickGain);
      tickGain.connect(this.stemGains.pulse);
      tickOsc.start(now);
      tickOsc.stop(now + 0.03);
    }
  }

  start(startTimeSec = 0) {
    this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    const stepDurationMs = (60 / this.bpm / 4) * 1000; // 16th note
    this.step = Math.floor(startTimeSec / (stepDurationMs / 1000));
    this.startTextureLayer();
    this.triggerStep(this.step);
    this.step += 1;

    this.timerId = setInterval(() => {
      if (!this.isPlaying) return;
      this.triggerStep(this.step);
      this.step += 1;
    }, stepDurationMs);
  }

  pause() {
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.stopTextureLayer();
  }

  seekTo(timeSec) {
    const stepDurationSec = 60 / this.bpm / 4;
    this.step = Math.floor(timeSec / stepDurationSec);
  }

  getFrequencyData(targetArray) {
    if (!this.analyser || !this.isPlaying) {
      targetArray.fill(0);
      return false;
    }
    this.analyser.getByteFrequencyData(targetArray);
    return true;
  }

  getWaveformData(targetArray) {
    if (!this.analyser || !this.isPlaying) {
      targetArray.fill(128);
      return false;
    }
    this.analyser.getByteTimeDomainData(targetArray);
    return true;
  }
}

export const synthEngine = new StudioSynthEngine();
