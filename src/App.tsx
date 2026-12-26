import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Copy,
  Package,
  Play,
  Sparkles,
  Users,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { AudioMixerPopover } from './components/AudioMixerPopover';
import { BuildingInteriorModal } from './components/BuildingInteriorModal';
import { EventModal } from './components/EventModal';
import { GameBoard } from './components/GameBoard';
import { MainMenu } from './components/MainMenu';
import { PlayerDrawer } from './components/PlayerDrawer';
import { PrivateGate } from './components/PrivateGate';
import { auth } from './firebase/client';
import {
  checkUserAllowlisted,
  recordHallOfFameWin,
  saveGameToCloud,
  startOnlineRoom,
  subscribeAllowedEmails,
  subscribeLeaderboard,
  subscribeOnlineRooms,
  subscribeRoom,
  subscribeSavedGames,
  syncOnlineRoomGameState,
  type AllowedMemberRecord,
  type HallOfFameRecord,
  type OnlineRoomPayload,
  type OnlineRoomRecord,
  type SavedGameRecord,
} from './firebase/cloudService';
import { runAITurn } from './game/ai';
import { EDITIONS } from './game/editions';
import {
  createNewGame,
  dismissTopModal,
  endPlayerTurn,
  getActivePlayer,
  getBestClothingTier,
  getGoalProgress,
  getShortestRingPath,
  getSmartAlerts,
  isRentOfficeOpen,
  leaveLocation,
  moveAndEnterLocation,
  type ActionResult,
  type NewPlayerInput,
} from './game/engine';
import type { EditionId, GameState, LocationId } from './game/types';

export function App() {
  const [authState, setAuthState] = useState<'checking' | 'signed_out' | 'unauthorized' | 'allowed'>('checking');
  const [user, setUser] = useState<User | null>(null);
  const [isOwner, setIsOwner] = useState(false);

  const [edition, setEdition] = useState<EditionId>('classic');
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>([]);
  const [onlineRooms, setOnlineRooms] = useState<OnlineRoomRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<HallOfFameRecord[]>([]);
  const [allowedMembers, setAllowedMembers] = useState<AllowedMemberRecord[]>([]);

  // Active game session (either local/cloud-saved OR real-time online room)
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<OnlineRoomRecord | null>(null);
  const [interiorSpeech, setInteriorSpeech] = useState('');
  const [statusMessage, setStatusMessage] = useState('Welcome to the Fast Lane! Tap any building to begin.');
  const [drawerTab, setDrawerTab] = useState<'goals' | 'inventory' | 'log' | null>(null);
  const [saveBadge, setSaveBadge] = useState<string | null>(null);
  const [walkingLoc, setWalkingLoc] = useState<LocationId | null>(null);

  const recordedWinRef = useRef<Set<string>>(new Set());
  const walkTimerRef = useRef<number | null>(null);

  // 1. Auth & Private Allowlist Gate
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setUser(null);
        setIsOwner(false);
        setAuthState('signed_out');
        setGameState(null);
        setActiveRoomId(null);
        return;
      }
      setUser(u);
      setAuthState('checking');
      const verdict = await checkUserAllowlisted(u);
      setIsOwner(verdict.isOwner);
      setAuthState(verdict.allowed ? 'allowed' : 'unauthorized');
    });
    return () => unsubAuth();
  }, []);

  // 2. Scoped Firestore Listeners (ONLY attached after allowlist check passes!)
  useEffect(() => {
    if (authState !== 'allowed' || !user) return;
    const unsubs = [
      subscribeSavedGames(user, setSavedGames),
      subscribeOnlineRooms(user, setOnlineRooms),
      subscribeLeaderboard(setLeaderboard),
      subscribeAllowedEmails(user, setAllowedMembers),
    ];
    return () => unsubs.forEach((u) => u());
  }, [authState, user]);

  // 3. Active Online Room Real-Time Subscription
  useEffect(() => {
    if (!activeRoomId || authState !== 'allowed') {
      setActiveRoom(null);
      return;
    }
    const unsub = subscribeRoom(activeRoomId, (room) => {
      setActiveRoom(room);
      if (room && room.status !== 'lobby') {
        try {
          const payload = JSON.parse(room.stateJson) as OnlineRoomPayload;
          if (payload.gameState) {
            setGameState(payload.gameState);
            setEdition(payload.gameState.edition);
          }
        } catch {
          // ignore malformed snapshot
        }
      }
    });
    return () => unsub();
  }, [activeRoomId, authState]);

  // 4. Sync Music Edition
  useEffect(() => {
    if (gameState) {
      soundEngine.startMusic(gameState.edition);
    }
  }, [gameState?.edition]);

  // 5. Record solo/hotseat Hall of Fame wins via server endpoint (online wins recorded server-side on sync)
  useEffect(() => {
    if (!gameState || !user || gameState.mode === 'online') return;
    for (const wId of gameState.winnerIds) {
      const key = `${gameState.id}:${wId}`;
      if (recordedWinRef.current.has(key)) continue;
      const winner = gameState.players.find((p) => p.id === wId);
      if (!winner) continue;
      recordedWinRef.current.add(key);
      const prog = getGoalProgress(winner, gameState.stocks);
      const avgGoal = Math.round(
        (winner.goals.wealth + winner.goals.happiness + winner.goals.education + winner.goals.career) / 4
      );
      recordHallOfFameWin({
        matchId: gameState.id,
        winnerId: winner.id,
        winnerName: winner.name,
        isAI: winner.isAI,
        edition: gameState.edition,
        mode: gameState.mode === 'hotseat' ? 'hotseat' : 'solo',
        weeks: winner.wonWeek || gameState.week,
        goalTarget: avgGoal,
        finalNetWorth: prog.liquidAssets,
      }).catch(() => {});
    }
  }, [gameState, user]);

  const persistState = async (next: GameState) => {
    if (!user) return;
    if (activeRoomId) {
      await syncOnlineRoomGameState(activeRoomId, next);
    } else if (next.mode === 'solo' || next.mode === 'hotseat') {
      const p0 = next.players[0];
      const prog = getGoalProgress(p0, next.stocks);
      const title =
        next.mode === 'solo'
          ? `${p0.name} vs. ${next.players[1]?.name || 'Solo'}`
          : next.players.map((p) => p.name).join(' & ');
      const summary = `${prog.overallPct}% Goals • $${prog.liquidAssets.toLocaleString()} Net Worth • ${p0.job?.title || 'Job Hunting'}`;
      setSaveBadge('Saving…');
      try {
        await saveGameToCloud(user, next, title, summary);
        setSaveBadge('Saved');
        setTimeout(() => setSaveBadge(null), 1600);
      } catch {
        setSaveBadge(null);
      }
    }
  };

  const commitState = (next: GameState, msg?: string) => {
    let finalState = next;
    // Automatically run AI rival turn(s) when turn lands on AI!
    let guard = 0;
    while (
      getActivePlayer(finalState).isAI &&
      finalState.pendingModals.every((m) => m.kind !== 'victory') &&
      guard < 4
    ) {
      finalState = runAITurn(finalState);
      guard += 1;
    }

    setGameState(finalState);
    if (msg) setStatusMessage(msg);
    persistState(finalState).catch(() => {});
  };

  if (authState !== 'allowed' || !user) {
    return (
      <PrivateGate
        mode={authState === 'checking' ? 'checking' : authState === 'unauthorized' ? 'unauthorized' : 'signed_out'}
        userEmail={user?.email || undefined}
      />
    );
  }

  // Waiting Room Lobby for Online Family Match
  if (activeRoomId && activeRoom && activeRoom.status === 'lobby') {
    const payload = JSON.parse(activeRoom.stateJson || '{}') as OnlineRoomPayload;
    const seats = payload.lobby?.seats || [];
    const roomEd = EDITIONS[activeRoom.edition];
    const isHost = activeRoom.hostId === user.uid;

    const handleLaunchOnline = async () => {
      soundEngine.unlock();
      const players: NewPlayerInput[] = seats.map((s) => ({
        id: s.uid,
        name: s.name,
        email: s.email,
        avatarId: s.avatarId,
        accentColor: s.accentColor,
        isAI: false,
        goals: s.goals,
      }));
      if (payload.lobby?.includeAI) {
        players.push({
          id: 'ai_rival',
          name: roomEd.rivalName,
          avatarId: 'jones_rival',
          accentColor: '#b4690e',
          isAI: true,
          goals: seats[0]?.goals || { wealth: 50, happiness: 50, education: 50, career: 50 },
        });
      }
      const fresh = createNewGame({
        id: activeRoom.id,
        edition: activeRoom.edition,
        mode: 'online',
        players,
        rules: {
          fastLanePlus: payload.lobby?.fastLanePlus ?? true,
          showTravelPreview: payload.lobby?.fastLanePlus ?? true,
        },
      });
      await startOnlineRoom(activeRoom.id, fresh);
    };

    return (
      <div className="menu-shell" style={{ maxWidth: 680 }}>
        <div className="panel-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveRoomId(null)}>
              <ArrowLeft size={15} /> Back to Menu
            </button>
            <span className="pill pill-teal">{roomEd.badge}</span>
          </div>

          <h1 className="display" style={{ margin: '0 0 6px', fontSize: '1.65rem' }}>
            Family Room Lobby: <span className="mono">{activeRoom.roomCode}</span>
          </h1>
          <p style={{ margin: '0 0 16px', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
            Your sister can open the app on her phone or PC, go to <strong>Online Family</strong>, and tap <strong>Join Match</strong> (or enter code <strong className="mono">{activeRoom.roomCode}</strong>).
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
            {seats.map((seat) => (
              <div key={seat.uid} className="shop-item-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img className="hud-avatar" src={`/assets/portraits/${seat.avatarId}.webp`} alt={seat.name} />
                  <div>
                    <strong>{seat.name}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>{seat.email}</div>
                  </div>
                </div>
                <span className="pill pill-sage">
                  <CheckCircle2 size={13} /> Seated
                </span>
              </div>
            ))}
            {payload.lobby?.includeAI && (
              <div className="shop-item-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img className="hud-avatar" src="/assets/portraits/jones_rival.webp" alt={roomEd.rivalName} />
                  <div>
                    <strong>{roomEd.rivalName} (AI Rival)</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>Automated strategic rival</div>
                  </div>
                </div>
                <span className="pill pill-amber">Ready</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigator.clipboard?.writeText(activeRoom.roomCode).catch(() => {})}
            >
              <Copy size={15} /> Copy Code
            </button>
            {isHost ? (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleLaunchOnline}
              >
                <Play size={17} /> Start Match ({seats.length} {seats.length === 1 ? 'Human' : 'Humans'})
              </button>
            ) : (
              <span className="pill pill-amber" style={{ padding: '10px 14px' }}>
                <Users size={15} /> Waiting for {activeRoom.hostName} to start the match…
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Main Menu when not in an active game
  if (!gameState) {
    return (
      <MainMenu
        user={user}
        isOwner={isOwner}
        edition={edition}
        onChangeEdition={setEdition}
        savedGames={savedGames}
        onlineRooms={onlineRooms}
        leaderboard={leaderboard}
        allowedMembers={allowedMembers}
        onStartLocalGame={(fresh) => {
          soundEngine.unlock();
          soundEngine.playSfx('weekend');
          setActiveRoomId(null);
          setEdition(fresh.edition);
          setGameState(fresh);
          setStatusMessage(`Week ${fresh.week}: ${getActivePlayer(fresh).name}'s turn!`);
          persistState(fresh).catch(() => {});
        }}
        onOpenOnlineRoom={(roomId) => {
          soundEngine.unlock();
          setActiveRoomId(roomId);
        }}
      />
    );
  }

  // Active Game Session!
  const ed = EDITIONS[gameState.edition];
  const activePlayer = getActivePlayer(gameState);
  const myEmail = (user.email || '').toLowerCase();
  const isMyTurn =
    gameState.mode !== 'online'
      ? !activePlayer.isAI
      : !activePlayer.isAI && (activePlayer.email || '').toLowerCase() === myEmail;

  const progress = getGoalProgress(activePlayer, gameState.stocks);
  const alerts = gameState.rules.fastLanePlus ? getSmartAlerts(gameState, activePlayer) : [];
  const topModal = gameState.pendingModals[0] || null;
  const wearingBarrel = getBestClothingTier(activePlayer) === 'none';

  const handleSelectLocation = (locId: LocationId) => {
    if (!isMyTurn || walkingLoc) return;
    soundEngine.unlock();

    // Quick-reject closed rent office or wrong apartment without wasting walk animation
    if (
      (locId === 'rent_office' && !isRentOfficeOpen(gameState, activePlayer)) ||
      (locId === 'low_cost_housing' && activePlayer.apartment !== 'low_cost') ||
      (locId === 'security_apts' && activePlayer.apartment !== 'security')
    ) {
      const res = moveAndEnterLocation(gameState, locId);
      if (res.sfx) soundEngine.playSfx(res.sfx);
      setStatusMessage(res.message);
      return;
    }

    const commitArrival = () => {
      setWalkingLoc(null);
      const res = moveAndEnterLocation(gameState, locId);
      if (res.sfx) soundEngine.playSfx(res.sfx);
      if (res.ok) {
        setInteriorSpeech(res.message);
        if (res.voiceQuote) {
          soundEngine.speak(res.voiceQuote, ed.locations[locId].clerkVoice);
        }
        commitState(res.state, res.message);
      } else {
        setStatusMessage(res.message);
      }
    };

    const path = getShortestRingPath(activePlayer.location, locId);
    if (path.length <= 1 || activePlayer.location === locId) {
      commitArrival();
      return;
    }

    let stepIdx = 0;
    const stepNext = () => {
      setWalkingLoc(path[stepIdx]);
      soundEngine.playSfx('footstep');
      stepIdx += 1;
      if (stepIdx >= path.length) {
        walkTimerRef.current = window.setTimeout(commitArrival, 120);
      } else {
        walkTimerRef.current = window.setTimeout(stepNext, 110);
      }
    };
    stepNext();
  };

  const handleBuildingAction = (res: ActionResult) => {
    commitState(res.state, res.message);
  };

  const handleLeaveBuilding = () => {
    soundEngine.stopVoice();
    const res = leaveLocation(gameState);
    if (res.sfx) soundEngine.playSfx(res.sfx);
    commitState(res.state, res.message);
  };

  const handleEndTurn = () => {
    if (!isMyTurn) return;
    soundEngine.stopVoice();
    const res = endPlayerTurn(gameState);
    soundEngine.playSfx('weekend');
    commitState(res.state, res.message);
  };

  const handleDismissModal = () => {
    const next = dismissTopModal(gameState);
    setGameState(next);
    if (activeRoomId && isMyTurn && !next.gameEnded && activeRoom?.status === 'playing') {
      syncOnlineRoomGameState(activeRoomId, next).catch(() => {});
    }
  };

  return (
    <div className="game-shell">
      {/* Top Sticky HUD */}
      <header className="hud-bar">
        <div className="hud-inner">
          <div className="hud-player">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                soundEngine.stopVoice();
                if (walkTimerRef.current) window.clearTimeout(walkTimerRef.current);
                setWalkingLoc(null);
                setGameState(null);
                setActiveRoomId(null);
              }}
              title="Back to Main Menu"
            >
              <ArrowLeft size={15} />
            </button>

            <img
              className="hud-avatar"
              style={{ borderColor: activePlayer.accentColor }}
              src={
                wearingBarrel
                  ? '/assets/portraits/barrel_oops.webp'
                  : `/assets/portraits/${activePlayer.avatarId}.webp`
              }
              alt={activePlayer.name}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', lineHeight: 1.15 }}>
                {activePlayer.name}
                {gameState.mode === 'online' && (
                  <span className={`pill ${isMyTurn ? 'pill-sage' : 'pill-amber'}`} style={{ marginLeft: 6 }}>
                    {isMyTurn ? 'Your Turn' : 'Watching Live'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--ink-soft)' }}>
                {activePlayer.job ? `${activePlayer.job.title} ($${activePlayer.job.wage}/hr)` : 'Unemployed'}
              </div>
            </div>
          </div>

          <div className="hud-stats-strip">
            <div className="stat-chip mono">
              <span className="label">Cash</span>
              <span style={{ color: 'var(--sage)' }}>${activePlayer.cash.toLocaleString()}</span>
            </div>
            <div className="stat-chip mono">
              <span className="label">Bank</span>
              <span>${activePlayer.bankBalance.toLocaleString()}</span>
            </div>
            <div className="stat-chip mono">
              <span className="label">Net</span>
              <span style={{ color: 'var(--teal)' }}>${progress.liquidAssets.toLocaleString()}</span>
            </div>
            {saveBadge && (
              <span className="pill pill-teal desktop-only">
                <Cloud size={12} /> {saveBadge}
              </span>
            )}
            <AudioMixerPopover />
            <button
              type="button"
              className="btn btn-outline btn-sm desktop-only"
              onClick={() => setDrawerTab('goals')}
            >
              <Sparkles size={15} /> Goals ({progress.overallPct}%)
            </button>
          </div>
        </div>
      </header>

      {/* Main Board + Desktop Sidebar */}
      <main className="game-main">
        <GameBoard
          state={gameState}
          canAct={isMyTurn && !activePlayer.insideLocation && !topModal && !walkingLoc}
          walkingLoc={walkingLoc}
          statusMessage={statusMessage}
          onSelectLocation={handleSelectLocation}
          onEndTurn={handleEndTurn}
          onOpenGoals={() => setDrawerTab('goals')}
        />

        <aside className="game-sidebar desktop-only">
          {/* Active Player 4 Goals Card */}
          <div className="side-card">
            <h3>
              <span>{activePlayer.name}&apos;s Goals</span>
              <span className="pill pill-teal mono">{progress.overallPct}%</span>
            </h3>
            {[
              { label: 'Wealth', val: progress.values.wealth, goal: activePlayer.goals.wealth, pct: progress.percents.wealth, met: progress.met.wealth, color: '#0f6b64' },
              { label: 'Happiness', val: progress.values.happiness, goal: activePlayer.goals.happiness, pct: progress.percents.happiness, met: progress.met.happiness, color: '#c2410c' },
              { label: 'Education', val: progress.values.education, goal: activePlayer.goals.education, pct: progress.percents.education, met: progress.met.education, color: '#1d4ed8' },
              { label: 'Career', val: progress.values.career, goal: activePlayer.goals.career, pct: progress.percents.career, met: progress.met.career, color: '#b4690e' },
            ].map((g) => (
              <div key={g.label} className="goal-row">
                <div className="goal-row-head">
                  <span>
                    {g.met ? '★ ' : ''}
                    {g.label}
                  </span>
                  <span className="mono">
                    {g.val}/{g.goal}
                  </span>
                </div>
                <div className="goal-track">
                  <div className="goal-fill" style={{ width: `${g.pct}%`, background: g.color }} />
                </div>
              </div>
            ))}

            <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              <button type="button" className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setDrawerTab('goals')}>
                Race Standings
              </button>
              <button type="button" className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setDrawerTab('inventory')}>
                Inventory
              </button>
            </div>
          </div>

          {/* Smart Fast Lane+ Alerts */}
          {alerts.length > 0 && (
            <div className="side-card" style={{ background: 'var(--amber-soft)', borderColor: 'rgba(180, 105, 14, 0.3)' }}>
              <h3 style={{ color: '#92400e', fontSize: '0.94rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={15} /> Weekly Checklist
                </span>
              </h3>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', color: '#78350f', lineHeight: 1.5 }}>
                {alerts.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Standings Preview */}
          <div className="side-card">
            <h3>Race Standings</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {gameState.players.map((p) => {
                const pr = getGoalProgress(p, gameState.stocks);
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 8px',
                      borderRadius: 10,
                      background: p.id === activePlayer.id ? 'var(--teal-soft)' : 'var(--bg-parchment)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img
                        src={`/assets/portraits/${p.avatarId}.webp`}
                        alt={p.name}
                        style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                      />
                      <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>{p.name}</span>
                    </div>
                    <span className="mono" style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--teal-dark)' }}>
                      {pr.overallPct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Town Feed (fills tall desktop screens cleanly) */}
          <div className="side-card side-feed-card">
            <h3>
              <span>Town Feed</span>
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDrawerTab('log')}>
                Full Log
              </button>
            </h3>
            {gameState.activityLog.length === 0 ? (
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                Your moves, raises, and town news will appear here.
              </div>
            ) : (
              <div className="side-feed-list">
                {gameState.activityLog.slice(0, 14).map((entry, idx) => (
                  <div key={`${entry.week}_${idx}`} className="side-feed-item">
                    <span className="mono" style={{ fontWeight: 800, color: 'var(--teal-dark)' }}>
                      W{entry.week}
                    </span>{' '}
                    <strong>{entry.playerName}:</strong> {entry.text}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Mobile Persistent Bottom Dock */}
      <nav className="mobile-dock" aria-label="Quick controls">
        <button type="button" className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setDrawerTab('goals')}>
          <Sparkles size={15} /> Goals ({progress.overallPct}%)
        </button>
        <button type="button" className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setDrawerTab('inventory')}>
          <Package size={15} /> Life
        </button>
        {alerts.length > 0 && (
          <button
            type="button"
            className="btn btn-amber btn-sm"
            onClick={() => setStatusMessage(alerts[0])}
            title={alerts.join(' | ')}
          >
            <AlertTriangle size={15} /> {alerts.length}
          </button>
        )}
      </nav>

      {/* Active Building Interior Modal */}
      {activePlayer.insideLocation && isMyTurn && !topModal && (
        <BuildingInteriorModal
          state={gameState}
          initialSpeech={interiorSpeech || ed.locations[activePlayer.location].greetings[0]}
          onAction={handleBuildingAction}
          onLeave={handleLeaveBuilding}
        />
      )}

      {/* Turn Event / Weekend / Wild Willy / Newspaper / Victory Modal */}
      {topModal && (
        <EventModal
          modal={topModal}
          onDismiss={handleDismissModal}
          onReturnToMenu={() => {
            setGameState(null);
            setActiveRoomId(null);
          }}
        />
      )}

      {/* Goals, Inventory & Town Feed Drawer */}
      {drawerTab && (
        <PlayerDrawer
          state={gameState}
          initialTab={drawerTab}
          onClose={() => setDrawerTab(null)}
        />
      )}
    </div>
  );
}

export default App;
