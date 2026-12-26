// =============================================================================
// МИР САНТИ — NATIVE RUSSIAN VOICEOVER & TACTILE ARCADE SFX ENGINE
// Plays pre-generated Russian neural MP3 clips cleanly offline on iPhone Safari,
// with Web Audio sparkles, turbo swooshes, pops, and fanfares!
// =============================================================================

(function (global) {
  const SW = (global.SW = global.SW || {});

  class SantiVoiceEngine {
    constructor() {
      this.ctx = null;
      this.audioBase = "./shared/audio/";
      this.currentEl = null;
      this.queue = [];
      this.playing = false;
    }

    setBase(path) {
      this.audioBase = path.endsWith("/") ? path : path + "/";
    }

    _enabled() {
      return !SW.store || SW.store.get().soundOn !== false;
    }

    _ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this._ensureCtx();
    }

    stopVoice() {
      this.queue = [];
      this.playing = false;
      if (this.currentEl) {
        try { this.currentEl.pause(); this.currentEl.currentTime = 0; } catch {}
      }
    }

    play(clipId, interrupt = true) {
      if (!this._enabled() || !clipId) return;
      if (interrupt) this.stopVoice();
      this.queue.push(clipId);
      if (!this.playing) this._next();
    }

    playSequence(ids, interrupt = true) {
      if (!this._enabled() || !ids || !ids.length) return;
      if (interrupt) this.stopVoice();
      this.queue.push(...ids);
      if (!this.playing) this._next();
    }

    _next() {
      if (!this.queue.length) {
        this.playing = false;
        return;
      }
      this.playing = true;
      const id = this.queue.shift();
      const src = `${this.audioBase}${id}.mp3`;
      if (!this.currentEl) {
        this.currentEl = new Audio();
      }
      const el = this.currentEl;
      el.onended = () => this._next();
      el.onerror = () => this._next();
      el.src = src;
      el.volume = 0.95;
      el.play().catch(() => {
        this.playing = false;
      });
    }

    // Tactile Web Audio SFX
    _tone(f, dur, type = "triangle", vol = 0.14, slideTo = null, delay = 0) {
      if (!this._enabled()) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    }

    tap() { this._tone(680, 0.055, "sine", 0.09, 920); }
    pop() { this._tone(360, 0.09, "sine", 0.14, 960); }
    split() { this._tone(780, 0.08, "triangle", 0.12, 420); this._tone(580, 0.08, "sine", 0.1, 320, 0.04); }
    boing() { this._tone(240, 0.18, "sine", 0.14, 150); this._tone(180, 0.14, "triangle", 0.1, 240, 0.06); }
    coin() { this._tone(987.77, 0.09, "sine", 0.12); this._tone(1318.5, 0.18, "triangle", 0.13, null, 0.065); }

    turbo() {
      this._tone(240, 0.36, "sawtooth", 0.07, 1180, 0);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, 0.24, "triangle", 0.13, f * 1.02, i * 0.05);
      });
    }

    fanfare() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._tone(f, 0.34, "triangle", 0.15, null, i * 0.07);
        this._tone(f * 0.5, 0.38, "sine", 0.09, null, i * 0.07);
      });
    }

    sparkle(pitchIdx = 0) {
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
      const f = notes[pitchIdx % notes.length];
      this._tone(f, 0.16, "sine", 0.09, f * 1.05);
    }
  }

  SW.voice = new SantiVoiceEngine();
})(window);
