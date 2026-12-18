import type { AmbienceMood } from './types';

// Self-contained Web Audio API synthesizer for foley and Persian-scale ambience.
const SCALES: Record<AmbienceMood, { notes: number[]; droneHz: number; delayMin: number; delaySpan: number }> = {
  cistern: { notes: [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 277.18], droneHz: 73.42, delayMin: 2600, delaySpan: 3400 },
  colonnade: { notes: [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 277.18, 293.66], droneHz: 73.42, delayMin: 2100, delaySpan: 3000 },
  gardens: { notes: [196.0, 220.0, 233.08, 277.18, 293.66, 311.13, 369.99], droneHz: 98.0, delayMin: 1800, delaySpan: 2400 }, // G Nawa Athar
  foundry: { notes: [130.81, 138.59, 155.56, 174.61, 196.0, 207.65, 233.08], droneHz: 65.41, delayMin: 2400, delaySpan: 2800 }, // C Phrygian
  observatory: { notes: [220.0, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3], droneHz: 110.0, delayMin: 2200, delaySpan: 3100 }, // A Hijaz Kar
  aqueduct: { notes: [164.81, 174.61, 207.65, 220.0, 246.94, 261.63, 311.13], droneHz: 82.41, delayMin: 1900, delaySpan: 2700 }, // E Hijaz
  obsidian: { notes: [110.0, 116.54, 138.59, 146.83, 164.81, 174.61, 207.65], droneHz: 55.0, delayMin: 2500, delaySpan: 3000 }, // Low A Hijaz
  sanctum: { notes: [146.83, 155.56, 185.0, 220.0, 233.08, 277.18, 293.66, 369.99], droneHz: 73.42, delayMin: 2000, delaySpan: 2800 },
  conquest: { notes: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66], droneHz: 73.42, delayMin: 2300, delaySpan: 3200 },
  battle: { notes: [146.83, 155.56, 185.0, 220.0, 293.66], droneHz: 73.42, delayMin: 1500, delaySpan: 1800 },
};

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceTimer: number | null = null;
  private drumTimer: number | null = null;
  private drumStep = 0;
  private mood: AmbienceMood = 'cistern';
  private muted = false;
  private ambienceActive = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.0;
      this.ambienceGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.startDesertWind();
      if (this.ambienceActive) {
        this.fadeAmbience(true);
      }
    } catch {
      this.ctx = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setAmbienceActive(active: boolean): void {
    this.ambienceActive = active;
    this.fadeAmbience(active);
  }

  public setMood(mood: AmbienceMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    if (this.droneOsc && this.ctx) {
      this.droneOsc.frequency.setTargetAtTime(SCALES[mood].droneHz, this.ctx.currentTime, 0.45);
    }
    if (this.ambienceActive) {
      this.syncBattleDrum();
    }
  }

  private fadeAmbience(active: boolean): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.ambienceGain.gain.setTargetAtTime(active ? 0.22 : 0.0, now, 0.35);

    if (active && this.ambienceTimer === null) {
      this.scheduleNextPluck();
    } else if (!active && this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    this.syncBattleDrum();
  }

  private syncBattleDrum(): void {
    const wantDrum = this.ambienceActive && this.mood === 'battle';
    if (wantDrum && this.drumTimer === null) {
      const tick = () => {
        if (!this.ambienceActive || this.mood !== 'battle') {
          this.drumTimer = null;
          return;
        }
        if (!this.muted && this.ctx && this.ctx.state === 'running' && this.ambienceGain) {
          // 6/8 Persian daf pulse: DUM - tak - tak - DUM - tak - rest
          const pattern = [1, 0, 2, 0, 1, 2];
          const hit = pattern[this.drumStep % pattern.length];
          this.drumStep += 1;
          if (hit === 1) {
            this.playTone('sine', 112, 54, 0.16, 0.11);
          } else if (hit === 2) {
            this.playNoiseBurst(0.055, 'bandpass', 1200, 720, 0.045, 2.2);
          }
        }
        this.drumTimer = window.setTimeout(tick, 220);
      };
      this.drumTimer = window.setTimeout(tick, 180);
    } else if (!wantDrum && this.drumTimer !== null) {
      window.clearTimeout(this.drumTimer);
      this.drumTimer = null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private startDesertWind(): void {
    if (!this.ctx || !this.ambienceGain || !this.noiseBuffer) return;

    // Soft filtered desert wind
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.6;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.16;
    wind.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.ambienceGain);
    wind.start();

    // Subtle low drone tuned to current stage mood
    const drone = this.ctx.createOscillator();
    drone.type = 'triangle';
    drone.frequency.value = SCALES[this.mood].droneHz;
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 160;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.14;
    drone.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambienceGain);
    drone.start();
    this.droneOsc = drone;
  }

  private scheduleNextPluck(): void {
    const cfg = SCALES[this.mood];
    const delay = cfg.delayMin + Math.random() * cfg.delaySpan;
    this.ambienceTimer = window.setTimeout(() => {
      if (!this.ambienceActive) {
        this.ambienceTimer = null;
        return;
      }
      if (!this.muted && this.ctx && this.ctx.state === 'running' && this.ambienceGain) {
        const cur = SCALES[this.mood];
        const freq = cur.notes[Math.floor(Math.random() * cur.notes.length)];
        this.playOudPluck(freq);
        if (this.mood === 'cistern' && Math.random() < 0.35) {
          this.playTone('sine', 920, 1480, 0.09, 0.025, 0.45);
        } else if (this.mood === 'foundry' && Math.random() < 0.3) {
          this.playTone('triangle', 320, 180, 0.32, 0.03, 0.6);
        } else if (this.mood === 'observatory' && Math.random() < 0.36) {
          this.playTone('sine', 1046.5, 1318.5, 0.28, 0.028, 0.4);
        } else if (this.mood === 'aqueduct' && Math.random() < 0.34) {
          this.playNoiseBurst(0.45, 'bandpass', 420, 860, 0.032, 2.2);
        } else if (this.mood === 'obsidian' && Math.random() < 0.32) {
          this.playTone('sawtooth', 98, 62, 0.42, 0.025, 0.5);
        } else if (this.mood === 'observatory' && Math.random() < 0.34) {
          this.playTone('sine', 1174.66, 1170, 0.55, 0.022, 0.3);
        } else if (this.mood === 'obsidian' && Math.random() < 0.32) {
          this.playTone('sawtooth', 92, 62, 0.44, 0.024, 0.5);
        }
      }
      this.scheduleNextPluck();
    }, delay);
  }

  private playOudPluck(freq: number): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.996, now + 1.4);

    const harmonic = this.ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 1.5);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.3;

    osc.connect(filter);
    harmonic.connect(hGain);
    hGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambienceGain);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 1.7);
    harmonic.stop(now + 1.7);
  }

  private playNoiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    q = 1,
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playTone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    delay = 0,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public step(soft = false): void {
    this.playNoiseBurst(soft ? 0.04 : 0.06, 'bandpass', soft ? 340 : 480, 190, soft ? 0.05 : 0.09, 1.2);
  }

  public jump(): void {
    this.playNoiseBurst(0.11, 'bandpass', 240, 620, 0.11, 1.4);
    this.playTone('sine', 160, 290, 0.1, 0.06);
  }

  public land(hard = false): void {
    this.playNoiseBurst(hard ? 0.22 : 0.09, 'lowpass', hard ? 520 : 380, 110, hard ? 0.26 : 0.14);
    this.playTone('triangle', hard ? 120 : 140, 52, hard ? 0.22 : 0.08, hard ? 0.22 : 0.1);
  }

  public ledgeGrab(): void {
    this.playNoiseBurst(0.07, 'bandpass', 540, 260, 0.13, 1.1);
    this.playTone('triangle', 210, 130, 0.07, 0.08);
  }

  public wallJump(): void {
    this.playTone('triangle', 195, 340, 0.09, 0.11);
    this.playNoiseBurst(0.11, 'bandpass', 620, 280, 0.16, 1.5);
  }

  public wallSlide(intensity: number): void {
    const level = Math.max(0.1, Math.min(1, intensity));
    this.playNoiseBurst(
      0.085,
      'bandpass',
      780 + level * 420,
      460 + level * 220,
      0.032 + level * 0.048,
      2.4,
    );
  }

  public slash(): void {
    this.playNoiseBurst(0.13, 'bandpass', 1800, 460, 0.22, 2.2);
    this.playTone('sine', 640, 220, 0.09, 0.06);
  }

  public telegraph(): void {
    // Crisp high steel glint rasp warning player to parry
    this.playTone('triangle', 1480, 2180, 0.11, 0.09);
    this.playNoiseBurst(0.08, 'highpass', 2400, 4200, 0.08, 2.5);
  }

  public parry(): void {
    // Bright double metallic clang
    this.playTone('square', 1120, 780, 0.18, 0.14);
    this.playTone('triangle', 2360, 1680, 0.26, 0.18);
    this.playTone('sine', 3420, 2400, 0.22, 0.09, 0.02);
    this.playNoiseBurst(0.07, 'highpass', 2800, 1200, 0.18);
  }

  public block(): void {
    this.playTone('square', 680, 420, 0.1, 0.09);
    this.playTone('triangle', 1420, 960, 0.12, 0.11);
  }

  public hit(heavy = false): void {
    this.playNoiseBurst(heavy ? 0.18 : 0.12, 'lowpass', 1100, 180, heavy ? 0.28 : 0.22);
    this.playTone('sawtooth', heavy ? 190 : 240, 72, heavy ? 0.16 : 0.11, heavy ? 0.18 : 0.13);
    if (heavy) {
      this.playTone('triangle', 520, 280, 0.14, 0.11);
    }
  }

  public playerHurt(): void {
    this.playNoiseBurst(0.2, 'lowpass', 720, 140, 0.28);
    this.playTone('sawtooth', 175, 68, 0.24, 0.2);
  }

  public playerDeath(): void {
    this.playTone('sawtooth', 180, 58, 0.45, 0.2);
    this.playTone('triangle', 220, 110, 0.55, 0.14, 0.12);
    this.playTone('triangle', 155, 73, 0.65, 0.14, 0.26);
  }

  public spikeThrust(): void {
    this.playNoiseBurst(0.11, 'highpass', 1600, 3800, 0.22, 1.8);
    this.playTone('square', 420, 160, 0.09, 0.1);
  }

  public chomperClick(): void {
    this.playTone('triangle', 980, 620, 0.04, 0.05);
  }

  public chomperSlam(): void {
    this.playNoiseBurst(0.14, 'bandpass', 920, 180, 0.24, 1.1);
    this.playTone('square', 240, 80, 0.12, 0.14);
    this.playTone('triangle', 840, 320, 0.14, 0.1);
  }

  public tileRattle(): void {
    this.playNoiseBurst(0.08, 'bandpass', 420, 220, 0.11, 2.0);
  }

  public tileShatter(): void {
    this.playNoiseBurst(0.24, 'lowpass', 760, 120, 0.24);
    this.playTone('triangle', 150, 55, 0.18, 0.16);
  }

  public plateClick(): void {
    this.playTone('triangle', 320, 190, 0.08, 0.15);
    this.playNoiseBurst(0.05, 'bandpass', 600, 300, 0.12);
  }

  public gateRumble(): void {
    this.playNoiseBurst(0.38, 'lowpass', 320, 110, 0.2);
    this.playTone('sawtooth', 92, 68, 0.36, 0.12);
  }

  public potion(isMax = false): void {
    const notes = isMax ? [293.66, 369.99, 440, 587.33] : [293.66, 392, 440];
    notes.forEach((n, i) => {
      this.playTone('sine', n, n * 1.02, 0.28, 0.13, i * 0.07);
      this.playTone('triangle', n * 2, n * 2, 0.18, 0.05, i * 0.07);
    });
  }

  public swordPickup(): void {
    this.playNoiseBurst(0.16, 'highpass', 1800, 4200, 0.16, 2);
    [293.66, 440, 587.33, 739.99].forEach((n, i) => {
      this.playTone('triangle', n, n, 0.36, 0.12, i * 0.075);
    });
  }

  public checkpoint(): void {
    this.playNoiseBurst(0.25, 'bandpass', 620, 1800, 0.14, 1.2);
    this.playTone('sine', 293.66, 440, 0.32, 0.1);
    this.playTone('triangle', 587.33, 587.33, 0.42, 0.08, 0.09);
  }

  public bossPhase(): void {
    this.playNoiseBurst(0.55, 'lowpass', 900, 140, 0.28);
    this.playTone('sawtooth', 146.83, 73.42, 0.6, 0.18);
    this.playTone('triangle', 277.18, 440, 0.45, 0.14, 0.1);
  }

  public emberWave(): void {
    this.playNoiseBurst(0.24, 'bandpass', 900, 320, 0.2, 1.4);
    this.playTone('sawtooth', 260, 110, 0.22, 0.11);
  }

  public dodgeRoll(): void {
    this.playNoiseBurst(0.16, 'bandpass', 420, 190, 0.14, 1.3);
    this.playTone('sine', 180, 110, 0.12, 0.06);
  }

  public plungeSlam(): void {
    this.playNoiseBurst(0.28, 'lowpass', 780, 95, 0.3);
    this.playTone('sawtooth', 165, 48, 0.24, 0.22);
    this.playTone('triangle', 620, 210, 0.16, 0.1);
  }

  public rewindTick(): void {
    this.playTone('sine', 340 + Math.random() * 140, 760 + Math.random() * 200, 0.08, 0.045);
    this.playNoiseBurst(0.06, 'bandpass', 1100, 2200, 0.03, 3.0);
  }

  public blockSlide(): void {
    this.playNoiseBurst(0.09, 'lowpass', 340, 140, 0.075, 1.0);
  }

  public pendulumWhoosh(): void {
    this.playNoiseBurst(0.16, 'bandpass', 360, 880, 0.07, 1.8);
  }

  public wallBreak(): void {
    this.playNoiseBurst(0.32, 'lowpass', 640, 110, 0.28);
    this.playTone('triangle', 150, 56, 0.24, 0.18);
  }

  public arrowShoot(): void {
    this.playNoiseBurst(0.08, 'highpass', 1600, 3200, 0.12, 2.0);
    this.playTone('triangle', 520, 240, 0.07, 0.07);
  }

  public arrowDeflect(): void {
    this.playTone('triangle', 1950, 2850, 0.12, 0.14);
    this.playNoiseBurst(0.06, 'highpass', 2600, 4400, 0.14);
  }

  public shieldBreak(): void {
    this.playTone('square', 420, 160, 0.2, 0.15);
    this.playNoiseBurst(0.2, 'bandpass', 1400, 420, 0.22, 1.4);
  }

  public relicFound(): void {
    [440, 554.37, 659.25, 880].forEach((n, i) => {
      this.playTone('triangle', n, n, 0.45, 0.11, i * 0.07);
      this.playTone('sine', n * 2, n * 2, 0.3, 0.04, i * 0.07);
    });
  }

  public hornRally(): void {
    this.playTone('sawtooth', 146.83, 220.0, 0.48, 0.12);
    this.playTone('triangle', 220.0, 293.66, 0.56, 0.12, 0.08);
  }

  public catapultLaunch(): void {
    this.playNoiseBurst(0.22, 'lowpass', 480, 180, 0.2);
    this.playTone('triangle', 110, 210, 0.18, 0.13);
  }

  public catapultHit(): void {
    this.playNoiseBurst(0.34, 'lowpass', 620, 80, 0.32);
    this.playTone('sawtooth', 120, 42, 0.28, 0.2);
  }

  public coinSpend(): void {
    this.playTone('sine', 1240, 1660, 0.09, 0.07);
    this.playTone('sine', 1660, 2080, 0.08, 0.05, 0.045);
  }

  public horseCharge(): void {
    this.playNoiseBurst(0.24, 'lowpass', 360, 120, 0.24);
    this.playTone('sawtooth', 98, 62, 0.2, 0.14);
    this.playTone('triangle', 293.66, 440, 0.22, 0.08, 0.03);
  }

  public arrowVolley(): void {
    for (let i = 0; i < 4; i++) {
      this.playNoiseBurst(0.14, 'bandpass', 1400 + i * 240, 2900, 0.09, 2.2);
    }
    this.playTone('triangle', 460, 190, 0.16, 0.07);
  }

  public shieldClang(): void {
    this.playTone('triangle', 680, 420, 0.11, 0.09);
    this.playNoiseBurst(0.06, 'bandpass', 1800, 900, 0.09, 3.0);
  }

  public moraleHorn(positive: boolean): void {
    if (positive) {
      this.playTone('triangle', 220, 329.63, 0.42, 0.1);
      this.playTone('sawtooth', 146.83, 220, 0.38, 0.07, 0.05);
    } else {
      this.playTone('sawtooth', 164.81, 110, 0.48, 0.1);
      this.playTone('triangle', 130.81, 92.5, 0.52, 0.09, 0.06);
    }
  }

  public diplomacySeal(): void {
    this.playTone('sine', 523.25, 523.25, 0.22, 0.07);
    this.playTone('triangle', 659.25, 783.99, 0.28, 0.08, 0.07);
  }

  public maulSlam(): void {
    this.playNoiseBurst(0.34, 'lowpass', 620, 75, 0.34);
    this.playTone('sawtooth', 135, 38, 0.32, 0.24);
    this.playTone('triangle', 260, 88, 0.2, 0.14);
  }

  public flaskShatter(): void {
    this.playNoiseBurst(0.18, 'highpass', 2400, 5200, 0.22, 2.2);
    this.playNoiseBurst(0.28, 'bandpass', 680, 260, 0.2, 1.3);
    this.playTone('triangle', 1620, 920, 0.12, 0.08);
  }

  public chainRattle(): void {
    this.playNoiseBurst(0.14, 'highpass', 2200, 4800, 0.16, 3.2);
    this.playTone('square', 980, 1480, 0.07, 0.06);
    this.playTone('square', 1320, 880, 0.07, 0.05, 0.05);
  }

  public galeHowl(): void {
    this.playNoiseBurst(0.55, 'bandpass', 320, 860, 0.14, 2.4);
  }

  public astrolabeChime(): void {
    this.playTone('sine', 880, 876, 0.45, 0.08);
    this.playTone('triangle', 1318.5, 1312, 0.5, 0.06, 0.06);
  }

  public dialogueSeal(): void {
    this.playTone('triangle', 293.66, 293.66, 0.3, 0.09);
    this.playTone('sine', 440, 587.33, 0.36, 0.08, 0.08);
  }

  public buildPlace(): void {
    this.playNoiseBurst(0.11, 'lowpass', 480, 120, 0.2);
    this.playTone('triangle', 196, 146.83, 0.12, 0.11);
    this.playTone('sine', 392, 523.25, 0.1, 0.06, 0.05);
  }

  public buildUpgrade(): void {
    this.playNoiseBurst(0.09, 'bandpass', 720, 320, 0.14);
    const notes = [392, 493.88, 587.33];
    notes.forEach((n, i) => {
      this.playTone('triangle', n, n * 1.01, 0.18, 0.09, i * 0.055);
    });
  }

  public buildDemolish(): void {
    this.playNoiseBurst(0.24, 'lowpass', 520, 85, 0.24);
    this.playTone('sawtooth', 120, 52, 0.18, 0.12);
  }

  public buildMove(): void {
    this.playTone('triangle', 329.63, 440, 0.11, 0.08);
    this.playNoiseBurst(0.06, 'lowpass', 380, 140, 0.1);
  }

  public questClaim(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone('triangle', n, n, 0.28, 0.09, i * 0.06);
      this.playTone('sine', n * 2, n * 2, 0.2, 0.03, i * 0.06);
    });
  }

  public citizenGreet(): void {
    this.playTone('sine', 587.33, 659.25, 0.09, 0.05);
    this.playTone('triangle', 783.99, 740, 0.1, 0.04, 0.05);
  }

  public victory(): void {
    const chord = [293.66, 369.99, 440.0, 554.37, 587.33];
    chord.forEach((n, i) => {
      this.playTone('triangle', n, n, 0.9, 0.12, i * 0.09);
      this.playTone('sine', n * 2, n * 2, 0.65, 0.04, i * 0.09);
    });
  }

  public dispose(): void {
    this.ambienceActive = false;
    if (this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (this.drumTimer !== null) {
      window.clearTimeout(this.drumTimer);
      this.drumTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
