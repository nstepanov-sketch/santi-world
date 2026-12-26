import type { EditionId } from '../game/types';
import { VOICE_CLIPS, VOICE_EXACT_MAP } from './voiceManifest';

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

const SFX_MP3_MAP: Partial<Record<SfxName, string>> = {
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

const CLERK_FALLBACK_GREETINGS: Record<ClerkVoiceId, string[]> = {
  burgers: ['burgers_g1', 'burgers_g2', 'burgers_g3', 'burgers_g4'],
  bank: ['bank_g1', 'bank_g2', 'bank_g3', 'bank_g4'],
  professor: ['uni_g1', 'uni_g2', 'uni_g3', 'uni_g4'],
  clothing: ['clothing_g1', 'clothing_g2', 'clothing_g3', 'clothing_g4'],
  rent: ['rent_g1', 'rent_g2', 'rent_g3', 'rent_g4'],
  employment: ['emp_g1', 'emp_g2', 'emp_g3', 'emp_g4'],
  pawn: ['pawn_g1', 'pawn_g2', 'pawn_g3', 'pawn_g4'],
  market: ['market_g1', 'market_g2', 'market_g3', 'market_g4'],
  socket: ['socket_g1', 'socket_g2', 'socket_g3', 'socket_g4'],
  zmart: ['zmart_g1', 'zmart_g2', 'zmart_g3', 'zmart_g4'],
  willy: ['ev_willy'],
  narrator: ['ev_weekend'],
};

const CLERK_FALLBACK_BUY: Partial<Record<ClerkVoiceId, string[]>> = {
  burgers: ['burgers_b1', 'burgers_b2', 'burgers_b3', 'burgers_b4'],
  clothing: ['clothing_b1', 'clothing_b2', 'clothing_b3', 'clothing_b4'],
  socket: ['socket_b1', 'socket_b2', 'socket_b3', 'socket_b4'],
  zmart: ['zmart_b1', 'zmart_b2', 'zmart_b3', 'zmart_b4'],
  market: ['market_b1', 'market_b2', 'market_b3', 'market_b4'],
  pawn: ['pawn_deal'],
  bank: ['bank_trade'],
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private voiceAudio: HTMLAudioElement | null = null;
  private sfxCache = new Map<string, HTMLAudioElement>();
  private currentTrackUrl = '';
  private edition: EditionId = 'classic';
  private unlocked = false;
  private musicDucked = false;
  private stepParity = 0;
  private speakingListener: ((speaking: boolean) => void) | null = null;

  private settings: AudioSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    voiceEnabled: true,
    musicVolume: 0.34,
    sfxVolume: 0.72,
  };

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

  private getEffectiveMusicVolume(): number {
    const base = Math.max(0, Math.min(1, this.settings.musicVolume));
    return this.musicDucked ? base * 0.32 : base;
  }

  private syncMusicVolume() {
    if (this.musicAudio) {
      this.musicAudio.volume = this.getEffectiveMusicVolume();
    }
  }

  private setMusicDucked(duck: boolean) {
    this.musicDucked = duck;
    this.syncMusicVolume();
  }

  /**
   * Must be called synchronously inside a user click or touchend handler
   * to reliably unlock iOS Safari & standalone PWA audio.
   */
  public unlock() {
    this.unlocked = true;
    this.ensureContext();
    if (this.settings.musicEnabled) {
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
    } else if (this.unlocked) {
      this.startMusic(this.edition);
      this.syncMusicVolume();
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
    if (typeof window === 'undefined' || !this.settings.musicEnabled) return;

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

    this.musicAudio.volume = this.getEffectiveMusicVolume();
    if (this.musicAudio.paused) {
      this.musicAudio.play().catch(() => {
        // Autoplay may wait for first synchronous click/touchend unlock()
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
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, volume), now + 0.012);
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
    if (!this.settings.sfxEnabled) return;

    // Studio-rendered FluidSynth musical stingers!
    const mp3 = SFX_MP3_MAP[name];
    if (mp3) {
      this.playAudioClip(mp3, this.settings.sfxVolume * 0.8);
      return;
    }

    const v = this.settings.sfxVolume * 0.28;
    switch (name) {
      case 'click':
        this.playTone(580, 0.055, 'triangle', v * 0.4, 0, 1800);
        break;
      case 'footstep': {
        // Warm alternating cobblestone shoe-tap foley!
        this.stepParity = 1 - this.stepParity;
        const baseFreq = this.stepParity === 0 ? 185 : 225;
        this.playTone(baseFreq, 0.045, 'triangle', v * 0.34, 0, 620);
        this.playNoiseTap(v * 0.28, this.stepParity === 0 ? 1100 : 1450, 0.032);
        break;
      }
      case 'doorbell':
        // Classic brass storefront shop bell (bright two-chime!)
        this.playTone(1318.5, 0.22, 'sine', v * 0.55, 0, 3800);
        this.playTone(1046.5, 0.34, 'sine', v * 0.5, 0.11, 3800);
        break;
      case 'study':
        this.playTone(587.3, 0.11, 'triangle', v * 0.45, 0, 2600);
        this.playTone(739.9, 0.11, 'triangle', v * 0.45, 0.08, 2600);
        this.playTone(880.0, 0.22, 'sine', v * 0.52, 0.16, 2800);
        break;
      case 'relax':
        [349.2, 440, 523.3, 659.3].forEach((f, i) => {
          this.playTone(f, 0.52, 'sine', v * 0.42, i * 0.09, 1700);
        });
        break;
      case 'newspaper':
        this.playNoiseTap(v * 0.42, 2200, 0.06);
        this.playTone(587.3, 0.1, 'triangle', v * 0.4, 0.05);
        this.playTone(784.0, 0.16, 'triangle', v * 0.45, 0.13);
        break;
    }
  }

  private resolveVoiceUrl(text: string, voiceId: ClerkVoiceId): string | null {
    const normalized = text.trim().toLowerCase();
    if (VOICE_EXACT_MAP[normalized]) {
      return VOICE_EXACT_MAP[normalized];
    }

    // Smart semantic match so every event & modern-edition line uses a real studio voice actor MP3!
    if (/wild willy|mugg|robbed|burgled/i.test(text)) return VOICE_CLIPS.ev_willy;
    if (/barrel/i.test(text)) return VOICE_CLIPS.ev_barrel;
    if (/congrat|you won|beat jones|victory/i.test(text)) return VOICE_CLIPS.ev_victory;
    if (/weekend/i.test(text)) return VOICE_CLIPS.ev_weekend;
    if (/diploma|graduated|earned.*degree/i.test(text)) return VOICE_CLIPS.uni_diploma;
    if (/studied|lecture|lesson/i.test(text)) return VOICE_CLIPS.uni_study;
    if (/raise|promoted/i.test(text)) return VOICE_CLIPS.emp_raise;
    if (/hired|you got the job|welcome aboard/i.test(text)) return VOICE_CLIPS.emp_hired;
    if (/sorry|turned down|not qualified|no luck|try again/i.test(text)) return VOICE_CLIPS.emp_nope;
    if (/paid.*rent|rent.*paid/i.test(text)) return VOICE_CLIPS.rent_paid;
    if (/shift|earned \$|paycheck/i.test(text)) return VOICE_CLIPS.work_shift;
    if (/pawned|redeemed/i.test(text)) return VOICE_CLIPS.pawn_deal;
    if (/deposit|withdrew|shares|loan|t-bill/i.test(text)) return VOICE_CLIPS.bank_trade;
    if (/bought|enjoy|thank you|purchase/i.test(text)) {
      const buyPool = CLERK_FALLBACK_BUY[voiceId];
      if (buyPool && buyPool.length > 0) {
        const pick = buyPool[Math.floor(Math.random() * buyPool.length)];
        return VOICE_CLIPS[pick] || null;
      }
    }

    const pool = CLERK_FALLBACK_GREETINGS[voiceId] || CLERK_FALLBACK_GREETINGS.narrator;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return VOICE_CLIPS[pick] || null;
  }

  /**
   * Plays a pre-recorded studio neural voice actor MP3 and gently ducks the soundtrack.
   * Never uses robotic browser window.speechSynthesis!
   */
  public speak(text: string, voiceId: ClerkVoiceId = 'narrator') {
    if (!this.settings.voiceEnabled || typeof window === 'undefined') return;
    const url = this.resolveVoiceUrl(text, voiceId);
    if (!url) return;

    this.stopVoice();
    try {
      const audio = new Audio(url);
      audio.volume = Math.min(1, this.settings.sfxVolume + 0.18);
      this.voiceAudio = audio;

      audio.onplay = () => {
        this.setMusicDucked(true);
        this.speakingListener?.(true);
      };
      const finish = () => {
        if (this.voiceAudio === audio) {
          this.voiceAudio = null;
        }
        this.setMusicDucked(false);
        this.speakingListener?.(false);
      };
      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    } catch {
      this.setMusicDucked(false);
      this.speakingListener?.(false);
    }
  }

  public stopVoice() {
    if (this.voiceAudio) {
      try {
        this.voiceAudio.pause();
        this.voiceAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.voiceAudio = null;
    }
    this.setMusicDucked(false);
    this.speakingListener?.(false);
  }
}

export const soundEngine = new SoundEngine();
