import type { SimEvent } from '../sim/types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  public soundEnabled = true;
  public musicEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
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

  public unlock(): void {
    this.ensureContext();
    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    } else if (enabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0
  ): void {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public handleEvents(events: SimEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'cash_collect':
          this.playTone(880, 0.08, 'triangle', 0.08, 0);
          this.playTone(1174, 0.12, 'triangle', 0.08, 0.06);
          break;
        case 'pizza_pickup':
          this.playTone(520, 0.07, 'sine', 0.06, 0);
          break;
        case 'pizza_serve':
          this.playTone(660, 0.09, 'triangle', 0.07, 0);
          this.playTone(990, 0.11, 'sine', 0.06, 0.05);
          break;
        case 'unlock':
          this.playTone(523, 0.1, 'triangle', 0.09, 0);
          this.playTone(659, 0.1, 'triangle', 0.09, 0.08);
          this.playTone(784, 0.12, 'triangle', 0.09, 0.16);
          this.playTone(1046, 0.22, 'triangle', 0.1, 0.24);
          break;
        case 'upgrade':
        case 'hire':
          this.playTone(587, 0.08, 'triangle', 0.08, 0);
          this.playTone(880, 0.14, 'triangle', 0.08, 0.06);
          break;
        case 'oven_ready':
          this.playTone(1320, 0.06, 'sine', 0.03, 0);
          break;
      }
    }
  }

  private startMusicLoop(): void {
    if (typeof window === 'undefined') return;
    // Light, cheerful marimba-style chord arpeggio
    const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 349.23, 440.0, 523.25, 440.0, 349.23];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }, 340);
  }
}
