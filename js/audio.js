window.Meteor = window.Meteor || {};
(() => {
  class Soundscape {
    constructor() {
      this.ctx = null; this.music = .35; this.fx = .65; this.muted = false;
      this.playing = false; this.next = 0; this.beat = 0;
      try {
        const s = JSON.parse(localStorage.getItem('meteor-audio') || '{}');
        if (Number.isFinite(s.music)) this.music = Math.max(0, Math.min(1, s.music));
        if (Number.isFinite(s.fx)) this.fx = Math.max(0, Math.min(1, s.fx));
        this.muted = s.muted === true;
      } catch (_) {}
    }
    save() {
      try { localStorage.setItem('meteor-audio', JSON.stringify({ music: this.music, fx: this.fx, muted: this.muted })); } catch (_) {}
      if (this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.music * .20, this.ctx.currentTime, .04);
        this.fxGain.gain.setTargetAtTime(this.muted ? 0 : this.fx * .32, this.ctx.currentTime, .02);
      }
    }
    unlock() {
      try {
        if (!this.ctx) {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) return;
          this.ctx = new Audio();
          this.musicGain = this.ctx.createGain(); this.fxGain = this.ctx.createGain();
          this.musicGain.connect(this.ctx.destination); this.fxGain.connect(this.ctx.destination); this.save();
          // A looping, low-pass filtered noise bed supplies the ship's distant hum.
          const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          let seed = 177;
          for (let i=0;i<data.length;i++) {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            data[i] = (seed / 4294967296) * 2 - 1;
          }
          const noise = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), bed = this.ctx.createGain();
          noise.buffer = buffer; noise.loop = true; filter.type = 'lowpass'; filter.frequency.value = 110;
          bed.gain.value = .055; noise.connect(filter); filter.connect(bed); bed.connect(this.musicGain); noise.start();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      } catch (_) {}
    }
    tone(freq, start, duration, volume, type, destination, endFreq) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, start);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
      g.gain.setValueAtTime(.0001, start);
      g.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), start + Math.min(.06, duration * .2));
      g.gain.exponentialRampToValueAtTime(.0001, start + duration);
      o.connect(g); g.connect(destination); o.start(start); o.stop(start + duration + .02);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }
    effect(name) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + .01, out = this.fxGain;
      const patterns = {
        jump: [[330, 0, .15, 'triangle', 660]],
        land: [[105, 0, .09, 'triangle', 60]],
        death: [[240, 0, .35, 'sawtooth', 55]],
        checkpoint: [[440, 0, .15, 'sine'], [660, .10, .22, 'sine']],
        victory: [[392, 0, .25, 'triangle'], [523, .14, .25, 'triangle'], [659, .28, .55, 'sine']],
        click: [[480, 0, .06, 'sine', 600]]
      };
      for (const [f, delay, dur, type, end] of patterns[name] || []) this.tone(f, t + delay, dur, .48, type, out, end);
    }
    update() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (this.next < now) this.next = now + .05;
      // Original slowly evolving minor-mode arpeggios and sustained bass.
      const chords = [[50, 57, 60, 64], [46, 53, 57, 60], [53, 60, 64, 69], [48, 55, 58, 62]];
      const hz = n => 440 * Math.pow(2, (n - 69) / 12);
      while (this.next < now + .15) {
        const chord = chords[Math.floor(this.beat / 8) % 4];
        if (this.beat % 8 === 0) {
          this.tone(hz(chord[0]), this.next, 3.1, .30, 'sine', this.musicGain);
          this.tone(hz(chord[1]), this.next + .05, 2.8, .11, 'triangle', this.musicGain);
        }
        const note = chord[[1, 2, 3, 2, 1, 3, 2, 1][this.beat % 8]] + 12;
        this.tone(hz(note), this.next, .55, .085, 'sine', this.musicGain);
        this.next += .40; this.beat++;
      }
    }
    suspendMusic() {
      if (this.ctx) { this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, .06); }
    }
    resumeMusic() { this.save(); }
  }
  Meteor.Soundscape = Soundscape;
})();
