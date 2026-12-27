import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  Crown,
  Globe,
  LogOut,
  Play,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { EDITIONS } from '../game/editions';
import { createNewGame, type NewPlayerInput } from '../game/engine';
import type { EditionId, GameState, PlayerGoals } from '../game/types';
import {
  addAllowedEmail,
  createOnlineRoom,
  deleteOnlineRoom,
  deleteSavedGame,
  joinOnlineRoom,
  removeAllowedEmail,
  startOnlineRoom,
  type AllowedMemberRecord,
  type HallOfFameRecord,
  type OnlineRoomPayload,
  type OnlineRoomRecord,
  type SavedGameRecord,
} from '../firebase/cloudService';
import { signOutUser } from '../firebase/client';
import { AudioMixerPopover } from './AudioMixerPopover';

interface MainMenuProps {
  user: User;
  isOwner: boolean;
  edition: EditionId;
  onChangeEdition: (ed: EditionId) => void;
  savedGames: SavedGameRecord[];
  onlineRooms: OnlineRoomRecord[];
  leaderboard: HallOfFameRecord[];
  allowedMembers: AllowedMemberRecord[];
  onStartLocalGame: (state: GameState) => void;
  onOpenOnlineRoom: (roomId: string) => void;
}

const GOAL_PRESETS: { label: string; value: number }[] = [
  { label: 'Quick (35)', value: 35 },
  { label: 'Classic (50)', value: 50 },
  { label: 'Mogul (75)', value: 75 },
  { label: '100% Legend', value: 100 },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  user,
  isOwner,
  edition,
  onChangeEdition,
  savedGames,
  onlineRooms,
  leaderboard,
  allowedMembers,
  onStartLocalGame,
  onOpenOnlineRoom,
}) => {
  const email = (user.email || '').toLowerCase();
  const defaultName =
    user.displayName?.split(' ')[0] ||
    (email === 'sirenka@gmail.com' ? 'Sister' : email.split('@')[0]);

  const [tab, setTab] = useState<'solo' | 'hotseat' | 'online' | 'saves' | 'fame'>('solo');
  const [playerName, setPlayerName] = useState(defaultName);
  const [avatarId, setAvatarId] = useState<'avatar_player1' | 'avatar_player2'>(
    email === 'sirenka@gmail.com' ? 'avatar_player1' : 'avatar_player2'
  );
  const [classicCharId, setClassicCharId] = useState<1 | 2 | 3 | 4>(
    email === 'sirenka@gmail.com' ? 2 : 1
  );
  const [aiDifficulty, setAiDifficulty] = useState<'easy' | 'fair' | 'hard'>('fair');
  const [goals, setGoals] = useState<PlayerGoals>({
    wealth: 50,
    happiness: 50,
    education: 50,
    career: 50,
  });
  const [fastLanePlus, setFastLanePlus] = useState(true);
  const [includeAI, setIncludeAI] = useState(true);

  // Hotseat players
  const [hotseatNames, setHotseatNames] = useState<[string, string]>(['Player 1', 'Player 2']);
  const [hotseatAI, setHotseatAI] = useState(true);

  // Online join code
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Owner Family Access modal
  const [accessOpen, setAccessOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newLabel, setNewLabel] = useState('');

  React.useEffect(() => {
    if (!accessOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccessOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [accessOpen]);

  const ed = EDITIONS[edition];

  const applyPreset = (val: number) => {
    setGoals({ wealth: val, happiness: val, education: val, career: val });
  };

  const launchSolo = () => {
    const players: NewPlayerInput[] = [
      {
        id: user.uid,
        name: playerName.trim() || defaultName,
        email,
        avatarId,
        classicCharacterId: classicCharId,
        accentColor: '#0f6b64',
        isAI: false,
        goals,
      },
    ];
    if (includeAI) {
      players.push({
        id: 'ai_rival',
        name: ed.rivalName,
        avatarId: 'jones_rival',
        accentColor: '#b4690e',
        isAI: true,
        aiDifficulty,
        goals,
      });
    }
    const state = createNewGame({
      edition,
      mode: 'solo',
      players,
      rules: { fastLanePlus, showTravelPreview: fastLanePlus },
    });
    onStartLocalGame(state);
  };

  const launchHotseat = () => {
    const players: NewPlayerInput[] = [
      {
        id: 'local_p1',
        name: hotseatNames[0].trim() || 'Player 1',
        avatarId: 'avatar_player2',
        classicCharacterId: 1,
        accentColor: '#0f6b64',
        isAI: false,
        goals,
      },
      {
        id: 'local_p2',
        name: hotseatNames[1].trim() || 'Player 2',
        avatarId: 'avatar_player1',
        classicCharacterId: 2,
        accentColor: '#be123c',
        isAI: false,
        goals,
      },
    ];
    if (hotseatAI) {
      players.push({
        id: 'ai_rival',
        name: ed.rivalName,
        avatarId: 'jones_rival',
        accentColor: '#b4690e',
        isAI: true,
        aiDifficulty,
        goals,
      });
    }
    const state = createNewGame({
      edition,
      mode: 'hotseat',
      players,
      rules: { fastLanePlus, showTravelPreview: fastLanePlus },
    });
    onStartLocalGame(state);
  };

  const handleCreateOnlineRoom = async () => {
    setBusyMsg('Creating private family room…');
    setErrorMsg(null);
    try {
      const roomId = await createOnlineRoom({
        hostName: playerName.trim() || defaultName,
        edition,
        goals,
        includeAI,
        fastLanePlus,
      });
      onOpenOnlineRoom(roomId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleJoinRoom = async (room: OnlineRoomRecord) => {
    setBusyMsg(`Joining ${room.roomCode}…`);
    setErrorMsg(null);
    try {
      if (!room.participantEmails.includes(email)) {
        await joinOnlineRoom(room.id, playerName.trim() || defaultName, goals);
      }
      onOpenOnlineRoom(room.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleJoinByCode = async () => {
    const code = joinCodeInput.trim().toUpperCase();
    const match = onlineRooms.find((r) => r.roomCode.toUpperCase() === code);
    if (!match) {
      setErrorMsg(`No active room found with code "${code}".`);
      return;
    }
    await handleJoinRoom(match);
  };

  const handleQuickStartOnline = async (room: OnlineRoomRecord) => {
    const payload = JSON.parse(room.stateJson || '{}') as OnlineRoomPayload;
    const seats = payload.lobby?.seats || [];
    const roomEd = EDITIONS[room.edition];
    const players: NewPlayerInput[] = seats.map((seat) => ({
      id: seat.uid,
      name: seat.name,
      email: seat.email,
      avatarId: seat.avatarId,
      accentColor: seat.accentColor,
      isAI: false,
      goals: seat.goals,
    }));
    if (payload.lobby?.includeAI) {
      players.push({
        id: 'ai_rival',
        name: roomEd.rivalName,
        avatarId: 'jones_rival',
        accentColor: '#b4690e',
        isAI: true,
        goals: seats[0]?.goals || goals,
      });
    }
    const state = createNewGame({
      id: room.id,
      edition: room.edition,
      mode: 'online',
      players,
      rules: {
        fastLanePlus: payload.lobby?.fastLanePlus ?? true,
        showTravelPreview: payload.lobby?.fastLanePlus ?? true,
      },
    });
    await startOnlineRoom(room.id, state);
    onOpenOnlineRoom(room.id);
  };

  const handleAddFamilyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await addAllowedEmail(user, newEmail, newLabel);
      setNewEmail('');
      setNewLabel('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add email.');
    }
  };

  return (
    <div className="menu-shell">
      <header className="menu-topbar">
        <div className="brand-lockup">
          <img className="brand-emblem" src="/assets/icon-192.png" alt="Fast Lane Deluxe" />
          <div>
            <h1>Fast Lane Deluxe</h1>
            <p>Signed in as {email}</p>
          </div>
        </div>

        <div className="topbar-actions">
          <AudioMixerPopover />
          {isOwner && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setAccessOpen(true)}>
              <Shield size={15} /> Family Access ({allowedMembers.length})
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => signOutUser()}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </header>

      {/* Compact Dual-Edition Switcher right in Main Menu */}
      <section aria-label="Choose game edition" className="edition-switcher">
        {(['classic', 'modern'] as EditionId[]).map((edId) => {
          const item = EDITIONS[edId];
          const selected = edition === edId;
          return (
            <button
              key={edId}
              type="button"
              className={`edition-pill-card ${selected ? 'selected' : ''}`}
              onClick={() => onChangeEdition(edId)}
            >
              <div>
                <h2>{item.title}</h2>
                <p>{item.subtitle}</p>
              </div>
              {selected ? (
                <span className="pill pill-sage">
                  <Check size={12} /> Active
                </span>
              ) : (
                <span className="pill">{item.badge}</span>
              )}
            </button>
          );
        })}
      </section>

      {/* Mode Navigation Tabs */}
      <nav className="tab-bar" aria-label="Game modes">
        <button type="button" className={`tab-btn ${tab === 'solo' ? 'active' : ''}`} onClick={() => setTab('solo')}>
          <Play size={16} /> Solo vs. {ed.rivalName}
        </button>
        <button type="button" className={`tab-btn ${tab === 'online' ? 'active' : ''}`} onClick={() => setTab('online')}>
          <Globe size={16} /> Online Family ({onlineRooms.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'hotseat' ? 'active' : ''}`} onClick={() => setTab('hotseat')}>
          <Users size={16} /> Pass &amp; Play
        </button>
        <button type="button" className={`tab-btn ${tab === 'saves' ? 'active' : ''}`} onClick={() => setTab('saves')}>
          <Cloud size={16} /> Cloud Saves ({savedGames.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'fame' ? 'active' : ''}`} onClick={() => setTab('fame')}>
          <Trophy size={16} /> Hall of Fame
        </button>
      </nav>

      {errorMsg && (
        <div className="alert-banner alert-error" role="alert" style={{ marginBottom: 14 }}>
          {errorMsg}
        </div>
      )}

      {/* SOLO MODE */}
      {tab === 'solo' && (
        <div className="panel-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <h2 className="display" style={{ margin: '0 0 4px', fontSize: '1.45rem' }}>
                Start a {ed.title} Match
              </h2>
              <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
                Race against {ed.rivalName} (or play chill solo) to reach all four life goals first. Auto-saves across your phone &amp; PC!
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {GOAL_PRESETS.map((p) => (
                <button key={p.value} type="button" className="btn btn-outline btn-sm" onClick={() => applyPreset(p.value)}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14, marginTop: 18 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                Your Name
              </label>
              <input
                className="input"
                value={playerName}
                maxLength={24}
                onChange={(e) => setPlayerName(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                {edition === 'classic' ? 'Select Your Classic Character' : 'Choose Avatar'}
              </label>
              {edition === 'classic' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {(
                    [
                      { id: 1, label: 'Cool Guy', bg: '#dbeafe', dot: '#22c55e' },
                      { id: 2, label: 'Pink Tee', bg: '#fef9c3', dot: '#ef4444' },
                      { id: 3, label: 'Classic Dad', bg: '#f3e8ff', dot: '#3b82f6' },
                      { id: 4, label: 'Sunny', bg: '#ccfbf1', dot: '#f59e0b' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setClassicCharId(c.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        padding: '6px 4px',
                        borderRadius: 10,
                        border: classicCharId === c.id ? '2.5px solid #0f6b64' : '1.5px solid var(--border-strong)',
                        background: c.bg,
                        boxShadow: classicCharId === c.id ? '0 0 0 2px rgba(15,107,100,0.22)' : 'none',
                      }}
                    >
                      <img
                        src={`/assets/classic/char_${c.id}.webp`}
                        alt={c.label}
                        style={{ height: 58, width: 'auto', objectFit: 'contain' }}
                      />
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.dot, display: 'inline-block' }} />
                        {c.label}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 10 }}>
                  {(['avatar_player1', 'avatar_player2'] as const).map((av) => (
                    <button
                      key={av}
                      type="button"
                      className={`btn btn-sm ${avatarId === av ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setAvatarId(av)}
                    >
                      <img
                        src={`/assets/portraits/${av}.webp`}
                        alt={av}
                        style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover' }}
                      />
                      {av === 'avatar_player1' ? 'Portrait A' : 'Portrait B'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="goal-sliders-grid">
            {(['wealth', 'happiness', 'education', 'career'] as const).map((k) => (
              <div key={k} className="slider-box">
                <label>
                  <span style={{ textTransform: 'capitalize' }}>{k} Goal</span>
                  <span className="mono">{goals[k]}</span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={goals[k]}
                  onChange={(e) => setGoals({ ...goals, [k]: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 700 }}>
              <input type="checkbox" checked={includeAI} onChange={(e) => setIncludeAI(e.target.checked)} />
              Challenge {ed.rivalName} (AI)
            </label>
            {includeAI && (
              <div style={{ display: 'inline-flex', gap: 4, background: 'var(--bg-warm)', padding: 3, borderRadius: 9 }}>
                {(
                  [
                    { id: 'easy', label: 'Take It Easy' },
                    { id: 'fair', label: 'Play Fair' },
                    { id: 'hard', label: 'Go For Broke' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`btn btn-xs ${aiDifficulty === d.id ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setAiDifficulty(d.id)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 700 }}>
              <input type="checkbox" checked={fastLanePlus} onChange={(e) => setFastLanePlus(e.target.checked)} />
              Fast Lane+ QoL (travel previews, smart alerts, bulk stock trade)
            </label>
          </div>

          <div style={{ marginTop: 20 }}>
            <button type="button" className="btn btn-primary btn-lg" onClick={launchSolo}>
              <Sparkles size={18} /> Launch {ed.badge} Match
            </button>
          </div>
        </div>
      )}

      {/* ONLINE FAMILY MULTIPLAYER */}
      {tab === 'online' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel-card">
            <h2 className="display" style={{ margin: '0 0 6px', fontSize: '1.4rem' }}>
              Online Family Match (Phone &amp; PC)
            </h2>
            <p style={{ margin: '0 0 14px', color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
              Start a live private room for you and your sister — take turns in real time across your own devices, or pause and pick up anytime!
            </p>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={Boolean(busyMsg)}
                onClick={handleCreateOnlineRoom}
              >
                <Plus size={17} /> {busyMsg || `Create ${ed.badge} Room`}
              </button>

              <div style={{ display: 'flex', gap: 6, flex: '1 1 220px', maxWidth: 320 }}>
                <input
                  className="input mono"
                  placeholder="Room code (e.g. FAST-4K9A)"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                />
                <button type="button" className="btn btn-outline" onClick={handleJoinByCode}>
                  Join
                </button>
              </div>
            </div>
          </div>

          <div className="panel-card">
            <h3 className="display" style={{ margin: '0 0 12px', fontSize: '1.15rem' }}>
              Active Family Rooms ({onlineRooms.length})
            </h3>
            {onlineRooms.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '0.88rem' }}>
                No online rooms open yet. Click &ldquo;Create Room&rdquo; above and it will appear instantly on your sister&apos;s screen too!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {onlineRooms.map((room) => {
                  const isMine = room.hostId === user.uid || isOwner;
                  const joined = room.participantEmails.includes(email);
                  const isMyTurn = room.status === 'playing' && room.turnOwnerEmail === email;
                  return (
                    <div
                      key={room.id}
                      className="shop-item-card"
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong className="mono">{room.roomCode}</strong>
                          <span className="pill pill-teal">{EDITIONS[room.edition].badge}</span>
                          <span className={`pill ${isMyTurn ? 'pill-amber' : room.status === 'lobby' ? 'pill-sage' : ''}`}>
                            {room.status === 'lobby'
                              ? 'Waiting in Lobby'
                              : isMyTurn
                              ? 'Your Turn!'
                              : `Week ${room.week} • Playing`}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)', marginTop: 4 }}>
                          Players ({room.participantEmails.length}): {room.participantEmails.join(', ')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            navigator.clipboard?.writeText(room.roomCode).catch(() => {});
                            setCopiedId(room.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                        >
                          <Copy size={14} /> {copiedId === room.id ? 'Copied' : 'Code'}
                        </button>
                        {room.status === 'lobby' && room.hostId === user.uid && room.participantEmails.length >= 2 && (
                          <button
                            type="button"
                            className="btn btn-amber btn-sm"
                            onClick={() => handleQuickStartOnline(room)}
                          >
                            <Play size={14} /> Start Now
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleJoinRoom(room)}
                        >
                          {joined ? 'Open Room' : 'Join Match'}
                        </button>
                        {isMine && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title="Delete room"
                            onClick={() => deleteOnlineRoom(room.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PASS & PLAY */}
      {tab === 'hotseat' && (
        <div className="panel-card">
          <h2 className="display" style={{ margin: '0 0 6px', fontSize: '1.4rem' }}>
            Local Pass &amp; Play ({ed.badge})
          </h2>
          <p style={{ margin: '0 0 14px', color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
            Just like crowding around the 1991 family PC! Share one screen or pass the tablet between turns.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'block', marginBottom: 4 }}>Player 1</label>
              <input
                className="input"
                value={hotseatNames[0]}
                onChange={(e) => setHotseatNames([e.target.value, hotseatNames[1]])}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'block', marginBottom: 4 }}>Player 2</label>
              <input
                className="input"
                value={hotseatNames[1]}
                onChange={(e) => setHotseatNames([hotseatNames[0], e.target.value])}
              />
            </div>
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 700, marginTop: 14 }}>
            <input type="checkbox" checked={hotseatAI} onChange={(e) => setHotseatAI(e.target.checked)} />
            Add {ed.rivalName} AI as 3rd Rival
          </label>
          <div style={{ marginTop: 18 }}>
            <button type="button" className="btn btn-primary btn-lg" onClick={launchHotseat}>
              <Users size={18} /> Start Pass &amp; Play
            </button>
          </div>
        </div>
      )}

      {/* CLOUD SAVES */}
      {tab === 'saves' && (
        <div className="panel-card">
          <h2 className="display" style={{ margin: '0 0 12px', fontSize: '1.35rem' }}>
            Your Cloud-Synced Saves
          </h2>
          {savedGames.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '0.9rem' }}>
              No saved matches yet. Start any Solo or Pass &amp; Play game and it will automatically sync here so you can switch seamlessly between phone and PC!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {savedGames.map((sv) => (
                <div
                  key={sv.id}
                  className="shop-item-card"
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{sv.title}</strong>
                      <span className="pill pill-teal">{EDITIONS[sv.edition].badge}</span>
                      <span className="pill mono">Week {sv.week}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)', marginTop: 3 }}>
                      {sv.summary}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        try {
                          const parsed = JSON.parse(sv.stateJson) as GameState;
                          onStartLocalGame(parsed);
                        } catch {
                          setErrorMsg('Saved game data could not be parsed.');
                        }
                      }}
                    >
                      <Play size={14} /> Resume
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      title="Delete save"
                      onClick={() => deleteSavedGame(sv.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* HALL OF FAME */}
      {tab === 'fame' && (
        <div className="panel-card">
          <h2 className="display" style={{ margin: '0 0 12px', fontSize: '1.35rem' }}>
            Family Hall of Fame
          </h2>
          {leaderboard.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '0.9rem' }}>
              No champions crowned yet! Complete all four goals in any match to etch your victory record here.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {leaderboard.map((entry, i) => (
                <div
                  key={entry.id}
                  className="shop-item-card"
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="pill pill-amber mono">#{i + 1}</span>
                    <div>
                      <strong>
                        <Crown size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4, color: 'var(--gold)' }} />
                        {entry.winnerName}
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                        {EDITIONS[entry.edition].badge} • {entry.mode} • Goal Avg {entry.goalTarget}
                      </div>
                    </div>
                  </div>
                  <div className="mono" style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                    <strong>{entry.weeks} Weeks</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--sage)' }}>
                      ${entry.finalNetWorth.toLocaleString()} net worth
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* OWNER-ONLY FAMILY ACCESS MODAL */}
      {accessOpen && isOwner && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setAccessOpen(false)}>
          <div className="modal-sheet" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="interior-header" style={{ justifyContent: 'space-between' }}>
              <div>
                <h2 className="display" style={{ margin: 0, fontSize: '1.3rem' }}>
                  Private Family Allowlist
                </h2>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                  Only listed Google accounts can sign in and play.
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setAccessOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="interior-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {allowedMembers.map((m) => (
                  <div
                    key={m.email}
                    className="shop-item-card"
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <div>
                      <strong>{m.email}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>{m.label}</div>
                    </div>
                    {m.builtIn ? (
                      <span className="pill pill-teal">Protected</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeAllowedEmail(m.email)}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddFamilyEmail} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>Invite Another Google Account</div>
                <input
                  className="input"
                  type="email"
                  required
                  placeholder="family-member@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Label (e.g. Mom, Brother)"
                  value={newLabel}
                  maxLength={50}
                  onChange={(e) => setNewLabel(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <UserPlus size={15} /> Add to Allowlist
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
