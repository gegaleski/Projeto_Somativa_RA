// Áudio do toca-discos.
// Se existir assets/audio/<id>.mp3 ele é tocado; caso contrário um loop
// instrumental original é sintetizado com Web Audio. Em ambos os casos
// há chiado/estalos de vinil por cima.
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Player {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.nodes = [];
    this.media = null;
  }

  // Deve ser chamado dentro de um gesto do usuário (clique/toque).
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  async play(album) {
    this.stop(true);
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(0, now);
    this.master.gain.linearRampToValueAtTime(0.8, now + 0.6);
    this._crackle();

    const el = new Audio(`assets/audio/${album.id}.mp3`);
    el.loop = true;
    this.media = el;
    try {
      await el.play();
    } catch {
      if (this.media === el) {
        this.media = null;
        this._synth(album.music);
      }
    }
  }

  stop(immediate = false) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.media) {
      this.media.pause();
      this.media = null;
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + (immediate ? 0.02 : 0.5));
    const old = this.nodes;
    this.nodes = [];
    setTimeout(() => old.forEach((n) => { try { n.stop(); } catch {} try { n.disconnect(); } catch {} }), immediate ? 40 : 600);
  }

  _crackle() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * 0.012; // chiado
      if (Math.random() < 0.0007) d[i] += (Math.random() * 2 - 1) * 0.6; // estalos
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(hp).connect(g).connect(this.master);
    src.start();
    this.nodes.push(src);
  }

  _synth(m) {
    const ctx = this.ctx;
    const beat = 60 / m.bpm;
    const bar = beat * 4;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = m.cutoff;
    filter.Q.value = 0.8;
    filter.connect(this.master);
    this.nodes.push(filter);

    const tone = (type, freq, t, dur, vol, dest = filter, detune = 0) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.3));
      g.gain.setValueAtTime(vol, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + dur + 0.05);
    };
    const kick = (t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.26);
    };
    const hat = (t) => {
      const b = ctx.createBuffer(1, 1200, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = ctx.createBufferSource();
      s.buffer = b;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7000;
      const g = ctx.createGain();
      g.gain.value = 0.09;
      s.connect(hp).connect(g).connect(this.master);
      s.start(t);
    };

    let barIndex = 0;
    let next = ctx.currentTime + 0.15;
    const scheduleBar = (t0, chord) => {
      for (const n of chord) {
        tone(m.wave, midi(n), t0, bar * 0.98, 0.07, filter, -6);
        tone(m.wave, midi(n), t0, bar * 0.98, 0.07, filter, 6);
      }
      for (let b = 0; b < 4; b++) {
        const t = t0 + b * beat;
        kick(t);
        hat(t + beat / 2);
        tone('triangle', midi(chord[0] - 12), t, beat * 0.8, 0.22, this.master);
        if (m.arp) {
          for (let k = 0; k < 2; k++) {
            const note = chord[(b * 2 + k) % chord.length] + 12;
            tone('square', midi(note), t + (k * beat) / 2, beat * 0.4, 0.035);
          }
        }
      }
    };
    const pump = () => {
      while (next < ctx.currentTime + 0.6) {
        scheduleBar(next, m.chords[barIndex % m.chords.length]);
        next += bar;
        barIndex++;
      }
    };
    pump();
    this.timer = setInterval(pump, 150);
  }
}
