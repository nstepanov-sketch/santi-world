import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Music, SlidersHorizontal } from 'lucide-react';
import { soundEngine, type AudioSettings } from '../audio/soundEngine';

interface AudioMixerPopoverProps {
  compact?: boolean;
}

export const AudioMixerPopover: React.FC<AudioMixerPopoverProps> = ({ compact = false }) => {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AudioSettings>(() => soundEngine.getSettings());

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setSettings(soundEngine.getSettings());
    });
  }, []);

  // Escape closes secondary audio settings dropdown (capture phase so it doesn't also close the interior behind it)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const update = (patch: Partial<AudioSettings>) => {
    soundEngine.unlock();
    soundEngine.updateSettings(patch);
  };

  const isMuted = settings.muted || (!settings.musicEnabled && !settings.sfxEnabled);

  return (
    <div className="audio-control-group" style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {/* Primary Single One-Click Mute / Unmute Button */}
      <button
        type="button"
        className={`btn btn-sm ${isMuted ? 'btn-danger-outline' : 'btn-outline'}`}
        onClick={() => {
          soundEngine.toggleMute();
        }}
        title={isMuted ? 'Unmute All Audio' : 'Mute All Audio'}
        aria-label={isMuted ? 'Unmute all audio' : 'Mute all audio'}
      >
        {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        {!compact && <span className="desktop-only">{isMuted ? 'Muted' : 'Mute'}</span>}
      </button>

      {/* Secondary Audio Mixer (Music / SFX sliders tucked cleanly behind secondary button) */}
      <button
        type="button"
        className="btn btn-outline btn-sm"
        style={{ padding: '6px 7px' }}
        onClick={() => {
          soundEngine.unlock();
          setOpen((v) => !v);
        }}
        title="Music & SFX Levels"
        aria-label="Audio mixer options"
      >
        <SlidersHorizontal size={14} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Audio Mixer"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: 245,
            zIndex: 120,
            background: 'var(--bg-card)',
            color: 'var(--ink)',
            border: '2px solid var(--border-strong)',
            borderRadius: 14,
            padding: 13,
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontWeight: 800, fontSize: '0.86rem' }}>Audio Mixer</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setOpen(false)}
              aria-label="Close audio mixer"
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Music size={15} /> Music
              </span>
              <input
                type="checkbox"
                checked={!settings.muted && settings.musicEnabled}
                onChange={(e) => update({ muted: false, musicEnabled: e.target.checked })}
              />
            </label>
            {!settings.muted && settings.musicEnabled && (
              <input
                type="range"
                min={0.05}
                max={0.75}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update({ musicVolume: Number(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--teal)' }}
                aria-label="Music volume"
              />
            )}

            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Volume2 size={15} /> Sound Effects
              </span>
              <input
                type="checkbox"
                checked={!settings.muted && settings.sfxEnabled}
                onChange={(e) => update({ muted: false, sfxEnabled: e.target.checked })}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
