import React, { useState } from 'react';
import { Volume2, VolumeX, Music, MessageSquare } from 'lucide-react';
import { soundEngine, type AudioSettings } from '../audio/soundEngine';

export const AudioMixerPopover: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<AudioSettings>(() => soundEngine.getSettings());

  const update = (patch: Partial<AudioSettings>) => {
    soundEngine.unlock();
    soundEngine.updateSettings(patch);
    setSettings(soundEngine.getSettings());
  };

  const anyOn = settings.musicEnabled || settings.sfxEnabled || settings.voiceEnabled;

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => {
          soundEngine.unlock();
          setOpen((v) => !v);
        }}
        title="Audio, Music & Voice Settings"
        aria-label="Audio settings"
      >
        {anyOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
        <span className="desktop-only">Audio</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: 260,
            zIndex: 80,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-strong)',
            borderRadius: 16,
            padding: 14,
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>Sound &amp; Voice Studio</span>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => setOpen(false)} aria-label="Close audio studio">
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Music size={15} /> Board Music
              </span>
              <input
                type="checkbox"
                checked={settings.musicEnabled}
                onChange={(e) => update({ musicEnabled: e.target.checked })}
              />
            </label>
            {settings.musicEnabled && (
              <input
                type="range"
                min={0.05}
                max={0.7}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update({ musicVolume: Number(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--teal)' }}
              />
            )}

            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Volume2 size={15} /> Sound Effects
              </span>
              <input
                type="checkbox"
                checked={settings.sfxEnabled}
                onChange={(e) => update({ sfxEnabled: e.target.checked })}
              />
            </label>

            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <MessageSquare size={15} /> Voiced Clerks
              </span>
              <input
                type="checkbox"
                checked={settings.voiceEnabled}
                onChange={(e) => update({ voiceEnabled: e.target.checked })}
              />
            </label>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playSfx('cash');
                soundEngine.speak(
                  'Welcome to Monolith Burgers! Our soup today is Cream of Taco.',
                  'burgers'
                );
              }}
            >
              Test Music, SFX &amp; Voice
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
