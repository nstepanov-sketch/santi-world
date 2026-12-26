import type { EditionId } from '../game/types';

export type SfxName =
  | 'click'
  | 'footstep'
  | 'doorbell'
  | 'cash'
  | 'work'
  | 'study'
  | 'graduate'
  | 'relax'
  | 'reject'
  | 'willy'
  | 'crash'
  | 'lottery'
  | 'weekend'
  | 'victory'
  | 'barrel'
  | 'newspaper';

export type ClerkVoiceId =
  | 'burgers'
  | 'bank'
  | 'professor'
  | 'clothing'
  | 'rent'
  | 'employment'
  | 'pawn'
  | 'market'
  | 'socket'
  | 'zmart'
  | 'willy'
  | 'narrator';

export interface AudioSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

const VOICE_PROFILES: Record<ClerkVoiceId, { pitch: number; rate: number; preferFemale?: boolean }> = {
  burgers: { pitch: 1.22, rate: 1.12 },
  bank: { pitch: 0.9, rate: 0.96 },
  professor: { pitch: 1.05, rate: 1.03 },
  clothing: { pitch: 1.18, rate: 1.06, preferFemale: true },
  rent: { pitch: 0.78, rate: 0.94 },
  employment: { pitch: 1.02, rate: 0.98, preferFemale: true },
  pawn: { pitch: 0.84, rate: 0.96 },
  market: { pitch: 1.08, rate: 1.02 },
  socket: { pitch: 1.14, rate: 1.12 },
  zmart: { pitch: 0.95, rate: 1.0 },
  willy: { pitch: 0.76, rate: 1.08 },
  narrator: { pitch: 1.0, rate: 1.02 },
};

// Warm musical note frequencies (Hz)
const NOTE: Record<string, number> = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, Bb5: 932.33, B5: 987.77,
  C6: 1046.5,
};

// Classic 1991 jaunty swing-jazz progression (8-bar sunlit Sierra sitcom feel)
const CLASSIC_CHORDS: string[][] = [
  ['C4', 'E4', 'G4', 'B4'],
  ['A3', 'C4', 'E4', 'G4'],
  ['D4', 'F4', 'A4', 'C5'],
  ['G3', 'B3', 'D4', 'F4'],
  ['E4', 'G4', 'B4', 'D5'],
  ['A3', 'C4', 'E4', 'G4'],
  ['D4', 'F4', 'A4', 'C5'],
  ['G3', 'B3', 'D4', 'F4'],
];

const CLASSIC_BASS: string[] = [
  'C3', 'E3', 'G3', 'A3',
  'A2', 'C3', 'E3', 'G3',
  'D3', 'F3', 'A3', 'C3',
  'G2', 'B2', 'D3', 'F3',
  'E3', 'G3', 'B3', 'D3',
  'A2', 'C3', 'E3', 'A3',
  'D3', 'F3', 'A3', 'F3',
  'G2', 'B2', 'D3', 'G3',
];

const CLASSIC_MELODY: (string | null)[] = [
  'E5', null, 'G5', 'A5', 'G5', null, 'E5', 'D5',
  'C5', null, 'E5', 'G5', 'E5', null, null, null,
  'F5', null, 'A5', 'G5', 'F5', 'E5', 'D5', 'C5',
  'D5', null, 'B4', 'G4', 'B4', null, 'D5', null,
  'G5', null, 'B5', 'A5', 'G5', null, 'E5', 'D5',
  'C5', 'E5', 'G5', 'A5', 'G5', null, null, null,
  'A5', null, 'F5', 'D5', 'E5', null, 'C5', 'D5',
  'B4', null, 'D5', 'G5', 'E5', null, null, null,
];

// Modern sunlit neo-soul / lo-fi groove
const MODERN_CHORDS: string[][] = [
  ['F3', 'A3', 'C4', 'E4'],
  ['E3', 'G3', 'B3', 'D4'],
  ['D3', 'F3', 'A3', 'C4'],
  ['C3', 'E3', 'G3', 'B3'],
  ['Bb3', 'D4', 'F4', 'A4'],
  ['A3', 'C4', 'E4', 'G4'],
  ['G3', 'Bb3', 'D4', 'F4'],
  ['C4', 'E4', 'G4', 'Bb4'],
];

const MODERN_BASS: string[] = [
  'F2', 'F2', 'C3', 'A2',
  'E2', 'E2', 'B2', 'G2',
  'D2', 'D2', 'A2', 'F2',
  'C2', 'C2', 'G2', 'E2',
  'Bb2', 'Bb2', 'F3', 'D3',
  'A2', 'A2', 'E3', 'C3',
  'G2', 'G2', 'D3', 'Bb2',
  'C2', 'G2', 'Bb2', 'C3',
];

const MODERN_MELODY: (string | null)[] = [
  'A4', null, 'C5', null, 'E5', null, 'D5', 'C5',
  'B4', null, 'D5', null, 'G4', null, null, null,
  'A4', null, 'C5', 'D5', 'F5', null, 'E5', 'D5',
  'E5', null, 'C5', null, 'G4', null, null, null,
  'D5', null, 'F5', null, 'A5', null, 'G5', 'F5',
  'E5', null, 'C5', null, 'A4', null, null, null,
  'Bb4', null, 'D5', 'F5', 'G5', null, 'F5', 'D5',
  'E5', null, 'G5', null, 'C5', null, null, null,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private edition: EditionId = 'classic';
  private speakingListener: ((speaking: boolean) => void) | null = null;
  private settings: AudioSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    voiceEnabled: true,
    musicVolume: 0.34,
    sfxVolume: 0.65,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    if (this.settings.musicEnabled && this.musicTimer === null) {
      this.startMusic(this.edition);
    }
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...partial };
    if (!this.settings.musicEnabled) {
      this.stopMusic();
    } else if (this.ctx && this.musicTimer === null) {
      this.startMusic(this.edition);
    }
    if (!this.settings.voiceEnabled) {
      this.stopVoice();
    }
  }

  public setSpeakingListener(cb: ((speaking: boolean) => void) | null) {
    this.speakingListener = cb;
  }

  public startMusic(edition: EditionId) {
    this.edition = edition;
    if (!this.settings.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
    }
    const stepMs = edition === 'classic' ? 235 : 265;
    this.musicTimer = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.playMusicStep();
    }, stepMs);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    filterHz = 2400
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, volume), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playBrush(volume: number, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4200, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  private playMusicStep() {
    const vol = this.settings.musicVolume;
    const chords = this.edition === 'classic' ? CLASSIC_CHORDS : MODERN_CHORDS;
    const bass = this.edition === 'classic' ? CLASSIC_BASS : MODERN_BASS;
    const melody = this.edition === 'classic' ? CLASSIC_MELODY : MODERN_MELODY;

    const idx64 = this.step % 64;
    const bar = Math.floor(idx64 / 8) % chords.length;
    const beatInBar = idx64 % 8;

    // Warm Rhodes chord on beat 0 and syncopated beat 5
    if (beatInBar === 0 || beatInBar === 5) {
      const chord = chords[bar];
      const dur = beatInBar === 0 ? 0.72 : 0.42;
      chord.forEach((n, i) => {
        const f = NOTE[n];
        if (f) this.playTone(f, dur, 'triangle', vol * 0.095, i * 0.012, 1600);
      });
    }

    // Walking / groove bass every 2 steps
    if (idx64 % 2 === 0) {
      const bNote = bass[Math.floor(idx64 / 2) % bass.length];
      const f = NOTE[bNote];
      if (f) this.playTone(f, 0.34, 'sine', vol * 0.22, 0, 520);
    }

    // Marimba / vibraphone lead melody
    const mNote = melody[idx64];
    if (mNote && NOTE[mNote]) {
      this.playTone(
        NOTE[mNote],
        0.34,
        this.edition === 'classic' ? 'sine' : 'triangle',
        vol * 0.13,
        0,
        2400
      );
    }

    // Gentle brushed hi-hat swing
    if (beatInBar === 2 || beatInBar === 6) {
      this.playBrush(vol * 0.045);
    } else if (beatInBar === 0) {
      this.playTone(62, 0.09, 'sine', vol * 0.16, 0, 180);
    }

    this.step = (this.step + 1) % 64;
  }

  public playSfx(name: SfxName) {
    if (!this.settings.sfxEnabled) return;
    const v = this.settings.sfxVolume * 0.32;
    switch (name) {
      case 'click':
        this.playTone(540, 0.06, 'triangle', v * 0.45, 0, 1800);
        break;
      case 'footstep':
        this.playTone(210 + Math.random() * 40, 0.055, 'triangle', v * 0.4, 0, 700);
        break;
      case 'doorbell':
        this.playTone(NOTE.E5, 0.24, 'sine', v * 0.75, 0, 3200);
        this.playTone(NOTE.C5, 0.34, 'sine', v * 0.65, 0.14, 3200);
        break;
      case 'cash':
        this.playTone(NOTE.B5, 0.08, 'triangle', v * 0.65, 0, 4200);
        this.playTone(NOTE.E5 * 2, 0.28, 'sine', v * 0.75, 0.07, 4500);
        this.playBrush(v * 0.25, 0.02);
        break;
      case 'work':
        this.playTone(NOTE.C5, 0.09, 'triangle', v * 0.55, 0);
        this.playTone(NOTE.E5, 0.09, 'triangle', v * 0.55, 0.08);
        this.playTone(NOTE.G5, 0.18, 'sine', v * 0.65, 0.16);
        break;
      case 'study':
        this.playTone(NOTE.D5, 0.11, 'sine', v * 0.55, 0);
        this.playTone(NOTE.Fs4 * 2, 0.11, 'sine', v * 0.55, 0.09);
        this.playTone(NOTE.A5, 0.2, 'sine', v * 0.6, 0.18);
        break;
      case 'graduate':
        ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => {
          this.playTone(NOTE[n], i === 3 ? 0.65 : 0.18, 'triangle', v * 0.75, i * 0.12, 3400);
        });
        break;
      case 'relax':
        ['F4', 'A4', 'C5', 'E5'].forEach((n, i) => {
          this.playTone(NOTE[n], 0.55, 'sine', v * 0.5, i * 0.09, 1800);
        });
        break;
      case 'reject':
        this.playTone(NOTE.Eb4, 0.2, 'sawtooth', v * 0.35, 0, 900);
        this.playTone(NOTE.D4, 0.36, 'sawtooth', v * 0.35, 0.2, 800);
        break;
      case 'willy':
        ['E3', 'G3', 'Bb3', 'A3', 'Eb3'].forEach((n, i) => {
          this.playTone(NOTE[n], 0.18, 'sawtooth', v * 0.45, i * 0.13, 1000);
        });
        break;
      case 'crash':
        ['G4', 'Fs4', 'E4', 'Eb4', 'C4'].forEach((n, i) => {
          this.playTone(NOTE[n], 0.24, 'sawtooth', v * 0.4, i * 0.1, 1100);
        });
        break;
      case 'lottery':
        ['C5', 'E5', 'G5', 'B5', 'C6', 'G5', 'C6'].forEach((n, i) => {
          this.playTone(NOTE[n], 0.2, 'sine', v * 0.75, i * 0.08, 4200);
        });
        break;
      case 'weekend':
        ['G4', 'C5', 'E5', 'G5', 'E5', 'G5'].forEach((n, i) => {
          this.playTone(NOTE[n], i === 5 ? 0.4 : 0.11, 'triangle', v * 0.55, i * 0.085, 2800);
        });
        break;
      case 'barrel':
        this.playTone(NOTE.G4, 0.14, 'triangle', v * 0.5, 0);
        this.playTone(NOTE.Eb4, 0.16, 'triangle', v * 0.5, 0.13);
        this.playTone(NOTE.C4, 0.34, 'triangle', v * 0.55, 0.27);
        break;
      case 'newspaper':
        this.playBrush(v * 0.45, 0);
        this.playTone(NOTE.D5, 0.1, 'triangle', v * 0.5, 0.05);
        this.playTone(NOTE.G5, 0.16, 'triangle', v * 0.5, 0.14);
        break;
      case 'victory':
        ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((n, i) => {
          this.playTone(NOTE[n], i === 5 ? 0.9 : 0.18, 'triangle', v * 0.85, i * 0.13, 3800);
        });
        break;
    }
  }

  public speak(text: string, voiceId: ClerkVoiceId = 'narrator') {
    if (!this.settings.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const profile = VOICE_PROFILES[voiceId] || VOICE_PROFILES.narrator;
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.volume = Math.min(1, this.settings.sfxVolume + 0.15);

      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
        if (enVoices.length > 0) {
          const femaleHint = enVoices.find((v) => /samantha|karen|victoria|moira|zira|google us english/i.test(v.name));
          const maleHint = enVoices.find((v) => /daniel|alex|fred|david|aaron|google uk english male/i.test(v.name));
          if (profile.preferFemale && femaleHint) {
            utter.voice = femaleHint;
          } else if (!profile.preferFemale && maleHint) {
            utter.voice = maleHint;
          } else {
            utter.voice = enVoices[0];
          }
        }
      }

      utter.onstart = () => this.speakingListener?.(true);
      utter.onend = () => this.speakingListener?.(false);
      utter.onerror = () => this.speakingListener?.(false);
      window.speechSynthesis.speak(utter);
    } catch {
      this.speakingListener?.(false);
    }
  }

  public stopVoice() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.speakingListener?.(false);
  }
}

export const soundEngine = new SoundEngine();
