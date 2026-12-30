// Web Audio API procedural sound effects (zero external asset weight!)
// Can be muted/unmuted via Settings toggle, persisted in localStorage.

const MUTE_KEY = "chd_sound_muted";

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem(MUTE_KEY) === "1";
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(freq, endFreq, duration, type = "sine", gainPeak = 0.14) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  coin() {
    this.tone(880, 1320, 0.09, "triangle", 0.11);
  }

  gem() {
    this.tone(988, 1760, 0.16, "sine", 0.14);
    setTimeout(() => this.tone(1318, 1976, 0.14, "triangle", 0.1), 50);
  }

  powerup() {
    this.tone(440, 880, 0.22, "sawtooth", 0.09);
    setTimeout(() => this.tone(660, 1320, 0.2, "triangle", 0.1), 80);
  }

  jump() {
    this.tone(240, 520, 0.12, "sine", 0.1);
  }

  slide() {
    this.tone(220, 120, 0.1, "triangle", 0.09);
  }

  ability() {
    this.tone(330, 990, 0.25, "square", 0.07);
  }

  shieldBreak() {
    this.tone(520, 140, 0.2, "sawtooth", 0.13);
  }

  hit() {
    this.tone(180, 55, 0.26, "sawtooth", 0.18);
  }

  bossHit() {
    this.tone(160, 420, 0.12, "square", 0.14);
    setTimeout(() => this.tone(520, 180, 0.18, "sawtooth", 0.12), 60);
  }

  stuntOk() {
    this.tone(587, 1175, 0.14, "triangle", 0.12);
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, n * 1.02, 0.18, "triangle", 0.12), i * 90));
  }
}
