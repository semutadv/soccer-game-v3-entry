// Floodlight Five's sound is all synthesised with WebAudio — no audio files.
// A SoundBox makes the crowd bed (looped filtered noise whose gain follows the
// excitement the match reports), the referee's whistle, boot-on-ball thumps,
// the clang of the post and the little goal sting. Everything is guarded: with
// no AudioContext (headless screenshot runs) every method is a silent no-op.

export class SoundBox {
  constructor() {
    this.ctx = null;
    this.crowdGain = null;
    this.crowdLevel = 0.25;
    this.unlocked = false;
  }

  /** Browsers only allow audio after a gesture; call from the first input. */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.#startCrowdBed();
    } catch {
      this.ctx = null;
    }
  }

  #startCrowdBed() {
    const ctx = this.ctx;
    const seconds = 2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brownish noise: a crowd is low, rolling and unhurried.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.crowdLevel * 0.14;
    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
  }

  /** level 0..1 — the match turns the crowd up when the ball nears a goal. */
  setCrowd(level) {
    this.crowdLevel = level;
    if (this.ctx && this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(0.05 + level * 0.22, this.ctx.currentTime, 0.4);
    }
  }

  #blip(freqFrom, freqTo, seconds, type, gain) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  kick(power = 0.5) {
    this.#blip(150 - power * 40, 45, 0.11, 'sine', 0.25 + power * 0.3);
  }

  bounce() {
    this.#blip(210, 90, 0.06, 'sine', 0.1);
  }

  post() {
    this.#blip(1180, 1120, 0.35, 'triangle', 0.22);
    this.#blip(1770, 1700, 0.22, 'triangle', 0.1);
  }

  whistle(times = 1) {
    if (!this.ctx) return;
    // A pea whistle is not one clean tone: schedule a few short bursts with
    // a fast wobble between two pitches, the way a real blast rattles.
    for (let i = 0; i < times; i++) {
      setTimeout(() => {
        this.#blip(2380, 2260, 0.07, 'square', 0.055);
        setTimeout(() => this.#blip(2290, 2400, 0.07, 'square', 0.055), 60);
        setTimeout(() => this.#blip(2360, 2240, 0.09, 'square', 0.05), 125);
      }, i * 260);
    }
  }

  goalSting() {
    if (!this.ctx) return;
    const notes = [392, 523, 659, 784];
    notes.forEach((freq, i) => {
      setTimeout(() => this.#blip(freq, freq, 0.34, 'triangle', 0.16), i * 95);
    });
  }

  uiClick() {
    this.#blip(660, 520, 0.05, 'triangle', 0.08);
  }
}
