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
  muted: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

const SFX_MP3_MAP: Partial<Record<SfxName, string>> = {
  doorbell: '/assets/audio/sfx_doorbell.mp3',
  cash: '/assets/audio/sfx_cash.mp3',
  work: '/assets/audio/sfx_cash.mp3',
  graduate: '/assets/audio/sfx_diploma.mp3',
  lottery: '/assets/audio/sfx_hired.mp3',
  weekend: '/assets/audio/sfx_weekend.mp3',
  willy: '/assets/audio/sfx_willy.mp3',
  reject: '/assets/audio/sfx_oops.mp3',
  barrel: '/assets/audio/sfx_oops.mp3',
  crash: '/assets/audio/sfx_oops.mp3',
  victory: '/assets/audio/sfx_victory.mp3',
};

/**
 * Pure music + studio SFX engine.
 * ZERO text-to-speech (no speechSynthesis, no synthetic TTS voices) — authentic
 * 1991 instrumental soundtrack + crisp retro-modern sound effects only!
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private sfxCache = new Map<string, HTMLAudioElement>();
  private currentTrackUrl = '';
  private edition: EditionId = 'classic';
  private unlocked = false;
  private stepParity = 0;
  private listeners = new Set<() => void>();

  private settings: AudioSettings = {
    muted: false,
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.36,
    sfxVolume: 0.72,
  };

  private emitChange() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private isMusicActive(): boolean {
    return !this.settings.muted && this.settings.musicEnabled;
  }

  private isSfxActive(): boolean {
    return !this.settings.muted && this.settings.sfxEnabled;
  }

  private syncMusicVolume() {
    if (this.musicAudio) {
      this.musicAudio.volume = Math.max(0, Math.min(1, this.settings.musicVolume));
    }
  }

  /**
   * Call synchronously inside click/touchend to unlock iOS Safari & PWA audio.
   */
  public unlock() {
    this.unlocked = true;
    this.ensureContext();
    if (this.isMusicActive()) {
      this.startMusic(this.edition);
    }
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public toggleMute(): boolean {
    this.unlock();
    const nextMuted = !this.settings.muted;
    this.updateSettings({ muted: nextMuted });
    return nextMuted;
  }

  public updateSettings(partial: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...partial };
    if (!this.isMusicActive()) {
      this.stopMusic();
    } else if (this.unlocked) {
      this.startMusic(this.edition);
      this.syncMusicVolume();
    }
    this.emitChange();
  }

  public startMusic(edition: EditionId) {
    this.edition = edition;
    if (typeof window === 'undefined' || !this.isMusicActive()) return;

    const trackUrl =
      edition === 'classic'
        ? '/assets/audio/music_classic.mp3'
        : '/assets/audio/music_modern.mp3';

    if (!this.musicAudio) {
      this.musicAudio = new Audio(trackUrl);
      this.musicAudio.loop = true;
      this.musicAudio.preload = 'auto';
      this.currentTrackUrl = trackUrl;
    } else if (this.currentTrackUrl !== trackUrl) {
      this.musicAudio.pause();
      this.musicAudio.src = trackUrl;
      this.musicAudio.currentTime = 0;
      this.currentTrackUrl = trackUrl;
    }

    this.syncMusicVolume();
    if (this.musicAudio.paused) {
      this.musicAudio.play().catch(() => {
        // Autoplay waits for first user gesture unlock()
      });
    }
  }

  public stopMusic() {
    if (this.musicAudio && !this.musicAudio.paused) {
      this.musicAudio.pause();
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
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, volume), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playNoiseTap(volume: number, highpassHz = 1200, dur = 0.04) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(highpassHz, now);
    filter.Q.setValueAtTime(1.4, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  private playAudioClip(url: string, volume: number) {
    if (typeof window === 'undefined') return;
    try {
      let base = this.sfxCache.get(url);
      if (!base) {
        base = new Audio(url);
        base.preload = 'auto';
        this.sfxCache.set(url, base);
      }
      const clip = base.cloneNode(true) as HTMLAudioElement;
      clip.volume = Math.max(0, Math.min(1, volume));
      clip.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  public playSfx(name: SfxName) {
    if (!this.isSfxActive()) return;

    const mp3 = SFX_MP3_MAP[name];
    if (mp3) {
      this.playAudioClip(mp3, this.settings.sfxVolume * 0.8);
      return;
    }

    const v = this.settings.sfxVolume * 0.28;
    switch (name) {
      case 'click':
        this.playTone(620, 0.05, 'triangle', v * 0.42, 0, 1900);
        break;
      case 'footstep': {
        // Playful alternating wooden marble-hop step (authentic classic game feel!)
        this.stepParity = 1 - this.stepParity;
        const baseFreq = this.stepParity === 0 ? 290 : 350;
        this.playTone(baseFreq, 0.048, 'triangle', v * 0.34, 0, 1100);
        this.playNoiseTap(v * 0.22, this.stepParity === 0 ? 1200 : 1550, 0.028);
        break;
      }
      case 'study':
        this.playTone(587.3, 0.11, 'triangle', v * 0.45, 0, 2600);
        this.playTone(739.9, 0.11, 'triangle', v * 0.45, 0.08, 2600);
        this.playTone(880.0, 0.22, 'sine', v * 0.52, 0.16, 2800);
        break;
      case 'relax':
        [349.2, 440, 523.3, 659.3].forEach((f, i) => {
          this.playTone(f, 0.48, 'sine', v * 0.42, i * 0.085, 1700);
        });
        break;
      case 'newspaper':
        this.playNoiseTap(v * 0.42, 2200, 0.055);
        this.playTone(587.3, 0.1, 'triangle', v * 0.4, 0.05);
        this.playTone(784.0, 0.15, 'triangle', v * 0.45, 0.13);
        break;
    }
  }

  /**
   * Intentionally silent — ZERO text-to-speech robots!
   * Clerk dialogue is displayed purely in authentic comic speech bubbles.
   */
  public speak(_text: string, _voiceId: ClerkVoiceId = 'narrator') {
    // No TTS!
  }

  public stopVoice() {
    // No-op (no TTS)
  }

  public setSpeakingListener(_cb: ((speaking: boolean) => void) | null) {
    // No-op (no TTS)
  }
}

export const soundEngine = new SoundEngine();
