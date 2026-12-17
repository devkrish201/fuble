interface ToneOptions {
  f: number;
  to?: number;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  type?: OscillatorType;
  low?: number;
}

interface PuffOptions {
  f: number;
  to?: number;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  q?: number;
}

class SoundEngine {
  enabled = false;
  ctx: AudioContext | null = null;
  private out!: GainNode;
  private bus!: GainNode;
  private noise!: AudioBuffer;
  private hum: { osc: OscillatorNode; amp: GainNode } | null = null;
  private rub: {
    osc: OscillatorNode;
    amp: GainNode;
    band: BiquadFilterNode;
  } | null = null;
  private recent: number[] = [];
  private note = 2;

  wake(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      this.ctx = null;
    }
  }

  set(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) this.wake();
    if (this.ctx) {
      this.out.gain.setTargetAtTime(enabled ? 1 : 0, this.ctx.currentTime, 0.03);
    }
  }

  private build(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = (this.ctx = new AudioCtx({ latencyHint: 'interactive' }));

    this.bus = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.value = this.enabled ? 1 : 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 6500;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.15;

    this.bus.gain.value = 0.7;
    this.bus.connect(comp);
    comp.connect(filter);
    filter.connect(this.out);
    this.out.connect(ctx.destination);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const makeVoice = (type: OscillatorType, freq: number) => {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.value = 0;
      osc.start();
      return { osc, amp };
    };

    const hum = makeVoice('sine', 78);
    hum.osc.connect(hum.amp);
    hum.amp.connect(this.bus);
    this.hum = hum;

    const rub = makeVoice('sawtooth', 60);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 7;
    band.frequency.value = 600;
    rub.osc.connect(band);
    band.connect(rub.amp);
    rub.amp.connect(this.bus);
    this.rub = { ...rub, band };
  }

  private slot(dur: number): number | null {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return null;
    const now = ctx.currentTime + 0.004;
    this.recent = this.recent.filter((end) => end > now);
    if (this.recent.length > 9) return null;
    this.recent.push(now + dur);
    return now;
  }

  private shape(
    param: AudioParam,
    t: number,
    peak: number,
    attack: number,
    dur: number
  ): void {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(peak * 0.004, t + attack + dur);
    param.linearRampToValueAtTime(0, t + attack + dur + 0.01);
  }

  private tone(t: number, opts: ToneOptions): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const start = t + (opts.at ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.f, start);
    if (opts.to) {
      osc.frequency.exponentialRampToValueAtTime(opts.to, start + opts.dur * 0.7);
    }

    this.shape(amp.gain, start, opts.peak, opts.attack ?? 0.006, opts.dur);

    if (opts.low) {
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = opts.low;
      osc.connect(low);
      low.connect(amp);
    } else {
      osc.connect(amp);
    }

    amp.connect(this.bus);
    osc.start(start);
    osc.stop(start + opts.dur + 0.05);
  }

  private puff(t: number, opts: PuffOptions): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const start = t + (opts.at ?? 0);
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    src.buffer = this.noise;
    src.loop = true;

    filter.type = 'bandpass';
    filter.Q.value = opts.q ?? 1.4;
    filter.frequency.setValueAtTime(opts.f, start);
    if (opts.to) {
      filter.frequency.exponentialRampToValueAtTime(opts.to, start + opts.dur);
    }

    this.shape(amp.gain, start, opts.peak, opts.attack ?? 0.005, opts.dur);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.bus);

    src.start(start, Math.random() * 0.5);
    src.stop(start + opts.dur + 0.05);
  }

  private pitch(scale = 1): number {
    return Math.max(scale, 0.2) ** -0.55 * (0.95 + Math.random() * 0.1);
  }

  poke(scale = 1): void {
    const t = this.slot(0.25);
    if (t === null) return;
    const p = this.pitch(scale);
    this.tone(t, { f: 190 * p, to: 78 * p, dur: 0.15, peak: 0.34 });
    this.tone(t, {
      f: 110 * p,
      to: 92 * p,
      at: 0.05,
      dur: 0.12,
      peak: 0.1,
      attack: 0.02,
    });
    this.puff(t, { f: 1600, dur: 0.03, peak: 0.1 });
  }

  boing(strength = 0.5, scale = 1): void {
    const t = this.slot(0.7);
    if (t === null || !this.ctx) return;
    const ctx = this.ctx;
    const p = this.pitch(scale);
    const freq = (94 + 34 * strength) * p;
    const dur = 0.32 + 0.4 * strength;

    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const low = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.8, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.08);

    lfo.frequency.setValueAtTime(12, t);
    lfo.frequency.exponentialRampToValueAtTime(6, t + dur);

    lfoGain.gain.setValueAtTime(freq * 0.34 * (0.3 + strength), t);
    lfoGain.gain.exponentialRampToValueAtTime(1, t + dur);

    low.type = 'lowpass';
    low.frequency.value = 480 + 420 * strength;

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(low);
    low.connect(amp);
    amp.connect(this.bus);

    this.shape(amp.gain, t, 0.14 + 0.2 * strength, 0.007, dur);

    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  pop(scale = 1): void {
    const t = this.slot(0.2);
    if (t === null) return;
    const p = this.pitch(scale);
    this.tone(t, {
      f: 260 * p,
      to: 720 * p,
      dur: 0.075,
      peak: 0.34,
      attack: 0.004,
    });
    this.puff(t, { f: 1300, to: 2600, dur: 0.045, peak: 0.16 });
  }

  snap(): void {
    const t = this.slot(0.1);
    if (t === null) return;
    this.tone(t, { f: 900, to: 420, dur: 0.035, peak: 0.1, attack: 0.004 });
    this.puff(t, { f: 2600, dur: 0.02, peak: 0.07 });
  }

  morph(scale = 1): void {
    const t = this.slot(0.5);
    if (t === null) return;
    const p = this.pitch(scale);
    this.puff(t, {
      f: 320 * p,
      to: 1500 * p,
      dur: 0.22,
      peak: 0.34,
      q: 4,
      attack: 0.1,
    });
    this.tone(t, {
      f: 130 * p,
      to: 330 * p,
      at: 0.1,
      dur: 0.2,
      peak: 0.2,
      attack: 0.03,
    });
    this.tone(t, { f: 330 * p, to: 250 * p, at: 0.28, dur: 0.16, peak: 0.12 });
  }

  gulp(scale = 1): void {
    const t = this.slot(0.35);
    if (t === null) return;
    const p = this.pitch(scale);
    this.tone(t, { f: 420 * p, to: 120 * p, dur: 0.14, peak: 0.32 });
    this.tone(t, {
      f: 110 * p,
      to: 210 * p,
      at: 0.12,
      dur: 0.13,
      peak: 0.24,
      attack: 0.02,
    });
    this.puff(t, { f: 900, to: 400, dur: 0.1, peak: 0.14 });
  }

  land(strength = 0.5, scale = 1): void {
    const t = this.slot(0.5);
    if (t === null) return;
    const p = this.pitch(scale);
    this.tone(t, {
      f: 150 * p,
      to: 54 * p,
      dur: 0.24,
      peak: 0.3 + 0.45 * strength,
    });
    this.puff(t, {
      f: 1500,
      to: 480,
      dur: 0.07,
      peak: 0.3 * strength,
      q: 0.8,
    });
    for (let i = 1; i < 3; i++) {
      this.tone(t, {
        f: (92 - 8 * i) * p,
        to: 62 * p,
        at: 0.14 * i,
        dur: 0.14,
        peak: (0.2 * strength) / i,
        attack: 0.028,
      });
    }
  }

  rumble(dur = 0.3): void {
    const t = this.slot(dur);
    if (t === null) return;
    for (let i = 0; i < 6; i++) {
      this.tone(t, {
        f: 84 + i * 13,
        to: 120 + i * 18,
        at: (i * dur) / 6,
        dur: dur / 5,
        peak: 0.1 + i * 0.03,
        attack: 0.02,
      });
    }
  }

  done(): void {
    const t = this.slot(0.6);
    if (t === null) return;
    [392, 587, 784].forEach((f, i) => {
      this.tone(t, {
        f: f * 0.98,
        to: f * 1.02,
        at: i * 0.085,
        dur: 0.22,
        peak: 0.12,
        attack: 0.01,
      });
    });
  }

  type(): void {
    const t = this.slot(0.12);
    if (t === null) return;
    const scale = [0, 2, 4, 7, 9, 12, 14];
    this.note = Math.min(
      6,
      Math.max(
        0,
        this.note + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.7 ? 1 : 2)
      )
    );
    const freq = 310 * 2 ** (scale[this.note] / 12);
    this.tone(t, { f: freq, to: freq * 1.4, dur: 0.075, peak: 0.1 });
    this.puff(t, { f: 2300, dur: 0.02, peak: 0.03 });
  }

  stretch(pull: number): void {
    const rub = this.rub;
    const ctx = this.ctx;
    if (!rub || !ctx || !this.enabled) return;
    const now = ctx.currentTime;
    rub.osc.frequency.setTargetAtTime(
      (30 + 130 * pull) * (0.8 + Math.random() * 0.4),
      now,
      0.02
    );
    rub.band.frequency.setTargetAtTime(440 + 800 * pull, now, 0.04);
    rub.amp.gain.cancelScheduledValues(now);
    rub.amp.gain.setTargetAtTime(0.1 * pull * Math.random(), now, 0.02);
    rub.amp.gain.setTargetAtTime(0, now + 0.08, 0.05);
  }

  wobble(vel: number): void {
    const hum = this.hum;
    const ctx = this.ctx;
    if (!hum || !ctx || !this.enabled) return;
    const now = ctx.currentTime;
    hum.amp.gain.setTargetAtTime(0.045 * vel ** 1.4, now, 0.05);
    hum.osc.frequency.setTargetAtTime(72 + 10 * vel, now, 0.1);
  }
}

export const soundEngine = new SoundEngine();
