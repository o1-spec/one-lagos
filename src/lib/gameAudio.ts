/**
 * Lightweight procedural Web Audio synthesizer for "One Street, Lagos".
 * Generates quiet street ambience, stride-synced footsteps, passing danfo rumble,
 * countdown ticks, token pickup chime, close-chase pulse, and round-end stingers.
 */
class StreetAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private danfoGain: GainNode | null = null;
  private muted = false;
  private started = false;
  private lastClosePulseAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx || this.started) return;
    this.started = true;
    this.setupAmbience(ctx);
  }

  private setupAmbience(ctx: AudioContext) {
    if (!this.masterGain) return;

    // 1. Soft filtered street air / distant city ambience
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    this.ambienceGain = ctx.createGain();
    this.ambienceGain.gain.value = 0;

    noise.connect(filter);
    filter.connect(this.ambienceGain);
    this.ambienceGain.connect(this.masterGain);
    noise.start();

    // 2. Subtle passing danfo engine hum (volume modulated by proximity)
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 54;

    const danfoFilter = ctx.createBiquadFilter();
    danfoFilter.type = "lowpass";
    danfoFilter.frequency.value = 140;

    this.danfoGain = ctx.createGain();
    this.danfoGain.gain.value = 0;

    osc.connect(danfoFilter);
    danfoFilter.connect(this.danfoGain);
    this.danfoGain.connect(this.masterGain);
    osc.start();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.7,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setAmbienceActive(active: boolean) {
    if (!this.ctx || !this.ambienceGain) return;
    this.ambienceGain.gain.setTargetAtTime(
      active ? 0.09 : 0,
      this.ctx.currentTime,
      0.18
    );
    if (!active && this.danfoGain) {
      this.danfoGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
  }

  public updateDanfoProximity(distance: number, active: boolean) {
    if (!this.ctx || !this.danfoGain) return;
    const proximity = active ? Math.max(0, 1 - distance / 18) : 0;
    const targetVol = proximity * proximity * 0.085;
    this.danfoGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.12);
  }

  public playFootstep(onRoad: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(onRoad ? 115 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playCountdown(finalGo: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const freqs = finalGo ? [523.25, 659.25] : [392.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      gain.gain.setValueAtTime(0.16, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.24);
    });
  }

  public playTokenPickup(count: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const base = count >= 3 ? 659.25 : 523.25 + (count - 1) * 65;
    const notes = count >= 3 ? [base, base * 1.25, base * 1.5] : [base, base * 1.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const t0 = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.2, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  public maybePlayCloseChasePulse(intensity: number) {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.muted || intensity <= 0) return;
    const now = ctx.currentTime;
    const interval = 0.55 - intensity * 0.22;
    if (now - this.lastClosePulseAt < interval) return;
    this.lastClosePulseAt = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(92 + intensity * 34, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
    gain.gain.setValueAtTime(0.09 + intensity * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playRoundEnd(result: "won" | "tagged" | "timeout") {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    if (result === "won") {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t0 = now + i * 0.08;
        osc.frequency.setValueAtTime(f, t0);
        gain.gain.setValueAtTime(0.18, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t0);
        osc.stop(t0 + 0.38);
      });
    } else if (result === "tagged") {
      [185, 130].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        const t0 = now + i * 0.11;
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(68, t0 + 0.22);
        gain.gain.setValueAtTime(0.16, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t0);
        osc.stop(t0 + 0.25);
      });
    } else {
      [392, 329.63, 261.63].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const t0 = now + i * 0.12;
        osc.frequency.setValueAtTime(f, t0);
        gain.gain.setValueAtTime(0.16, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      });
    }
  }
}

export const streetAudio = new StreetAudioEngine();
