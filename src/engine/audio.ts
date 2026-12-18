// Procedural retro synth sound effects via Web Audio API

class RetroAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak = 0.07, highpass = 600, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  step() {
    this.playTone(135 + Math.random() * 30, 75, 0.045, 'triangle', 0.045);
  }

  slash() {
    this.playNoise(0.09, 0.08, 1200);
    this.playTone(360, 120, 0.1, 'sawtooth', 0.06);
  }

  crit() {
    this.playNoise(0.12, 0.11, 1400);
    this.playTone(580, 180, 0.14, 'sawtooth', 0.09);
    this.playTone(880, 440, 0.12, 'square', 0.07, 0.04);
  }

  hit() {
    this.playTone(150, 55, 0.11, 'sawtooth', 0.08);
    this.playNoise(0.06, 0.07, 300);
  }

  magic() {
    this.playTone(320, 760, 0.18, 'sine', 0.07);
    this.playTone(480, 960, 0.2, 'triangle', 0.05, 0.05);
  }

  heal() {
    this.playTone(440, 554, 0.12, 'sine', 0.06, 0);
    this.playTone(554, 659, 0.12, 'sine', 0.06, 0.08);
    this.playTone(659, 880, 0.22, 'triangle', 0.065, 0.16);
  }

  potion() {
    this.playTone(260, 420, 0.08, 'sine', 0.05, 0);
    this.playTone(340, 560, 0.1, 'sine', 0.055, 0.07);
  }

  chestOpen() {
    this.playTone(220, 190, 0.08, 'triangle', 0.06, 0);
    this.playTone(523, 523, 0.1, 'square', 0.05, 0.09);
    this.playTone(659, 659, 0.1, 'square', 0.05, 0.17);
    this.playTone(784, 1046, 0.22, 'triangle', 0.07, 0.25);
  }

  lockFail() {
    this.playTone(240, 110, 0.14, 'sawtooth', 0.07);
    this.playNoise(0.08, 0.06, 1800, 0.04);
  }

  coin() {
    this.playTone(987, 1318, 0.08, 'square', 0.045, 0);
    this.playTone(1318, 1567, 0.14, 'triangle', 0.05, 0.06);
  }

  portal() {
    this.playTone(220, 660, 0.26, 'sine', 0.06);
    this.playTone(330, 880, 0.28, 'triangle', 0.05, 0.06);
  }

  levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, i === 3 ? 0.34 : 0.11, 'triangle', 0.08, i * 0.09);
      this.playTone(n * 0.5, n * 0.5, i === 3 ? 0.34 : 0.11, 'square', 0.035, i * 0.09);
    });
  }

  uiClick() {
    this.playTone(520, 640, 0.035, 'triangle', 0.035);
  }

  error() {
    this.playTone(180, 120, 0.12, 'sawtooth', 0.06);
  }

  campfire() {
    this.playNoise(0.18, 0.05, 900);
    this.playTone(330, 440, 0.18, 'sine', 0.05, 0.05);
  }
}

export const audio = new RetroAudio();
