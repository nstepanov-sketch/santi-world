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
import { ClassicBoard } from './components/ClassicBoard';
import { EventModal } from './components/EventModal';
import { GameBoard, type LiveActorMotion } from './components/GameBoard';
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
import { planAITurn, runAITurn, type AITurnPlan } from './game/ai';
import { CLASSIC_STOP_COORDS, sampleClassicCurve } from './game/classicPath';
import { EDITIONS } from './game/editions';
import {
  createNewGame,
  dismissTopModal,
  endPlayerTurn,
  getActivePlayer,
  getBestClothingTier,
  getGoalProgress,
  getSmartAlerts,
  isRentOfficeOpen,
  leaveLocation,
  moveAndEnterLocation,
  type ActionResult,
  type NewPlayerInput,
} from './game/engine';
import { buildWalkWaypoints, sampleWalkPolyline, SIDEWALK_COORDS } from './game/townPath';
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
  const [statusMessage, setStatusMessage] = useState('Welcome to the Fast Lane! Click any storefront to begin.');
  const [drawerTab, setDrawerTab] = useState<'goals' | 'inventory' | 'log' | null>(null);
  const [classicStatusOverlay, setClassicStatusOverlay] = useState<'stats' | 'goals' | null>(null);
  const [saveBadge, setSaveBadge] = useState<string | null>(null);
  const [actorMotion, setActorMotion] = useState<LiveActorMotion | null>(null);
  const [aiSpeed, setAiSpeed] = useState<1 | 2>(1);
  const [activeAIPlan, setActiveAIPlan] = useState<AITurnPlan | null>(null);

  const recordedWinRef = useRef<Set<string>>(new Set());
  const animRafRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const animRunIdRef = useRef(0);
  const aiSpeedRef = useRef<1 | 2>(1);
  const sfxModalIdRef = useRef<string | null>(null);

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

  const cancelAnimations = () => {
    animRunIdRef.current += 1;
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    setActorMotion(null);
    setActiveAIPlan(null);
  };

  // Cleanup active animations on unmount
  useEffect(() => {
    return () => {
      if (animRafRef.current !== null) window.cancelAnimationFrame(animRafRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  // Pure musical SFX stingers for major turn events (ZERO TTS robots!)
  useEffect(() => {
    const modal = gameState?.pendingModals[0];
    if (!modal || sfxModalIdRef.current === modal.id) return;
    sfxModalIdRef.current = modal.id;
    if (modal.kind === 'wild_willy') soundEngine.playSfx('willy');
    else if (modal.kind === 'barrel') soundEngine.playSfx('barrel');
    else if (modal.kind === 'victory') soundEngine.playSfx('victory');
    else if (modal.kind === 'weekend') soundEngine.playSfx('weekend');
    else if (modal.kind === 'diploma') soundEngine.playSfx('graduate');
  }, [gameState?.pendingModals]);

  // Global keyboard shortcuts: ESC exits popups / interiors cleanly, F4 = Stats, F6 = Goals!
  useEffect(() => {
    if (!gameState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (e.key === 'Escape') {
        if (drawerTab) {
          e.preventDefault();
          setDrawerTab(null);
          return;
        }
        if (classicStatusOverlay) {
          e.preventDefault();
          setClassicStatusOverlay(null);
          return;
        }
        const top = gameState.pendingModals[0];
        if (top) {
          e.preventDefault();
          const next = dismissTopModal(gameState);
          setGameState(next);
          if (getActivePlayer(next).isAI && next.pendingModals.length === 0 && !next.gameEnded) {
            playLiveAITurn(next);
          } else if (activeRoomId && !next.gameEnded && activeRoom?.status === 'playing') {
            syncOnlineRoomGameState(activeRoomId, next).catch(() => {});
          }
          return;
        }
        const active = getActivePlayer(gameState);
        if (active.insideLocation && !active.isAI && !activeAIPlan && !actorMotion) {
          e.preventDefault();
          const res = leaveLocation(gameState);
          if (res.sfx) soundEngine.playSfx(res.sfx);
          commitState(res.state, res.message);
        }
      } else if (e.key === 'F4' && gameState.edition === 'classic') {
        e.preventDefault();
        setClassicStatusOverlay((cur) => (cur === 'stats' ? null : 'stats'));
      } else if (e.key === 'F6' && gameState.edition === 'classic') {
        e.preventDefault();
        setClassicStatusOverlay((cur) => (cur === 'goals' ? null : 'goals'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  /**
   * Smoothly animates a player's token along either the winding curved 5K Classic road
   * OR the Modern cobblestone sidewalk loop with rhythmic step SFX!
   */
  const animateSidewalkWalk = (
    runId: number,
    playerId: string,
    fromLoc: LocationId,
    toLoc: LocationId,
    speedMult: number,
    targetEdition: EditionId,
    onDone: () => void
  ) => {
    const waypoints = buildWalkWaypoints(fromLoc, toLoc);
    const stopCoords = targetEdition === 'classic' ? CLASSIC_STOP_COORDS : SIDEWALK_COORDS;
    if (waypoints.length <= 1) {
      const pt = stopCoords[toLoc];
      setActorMotion({
        playerId,
        x: pt.x,
        y: pt.y,
        facingLeft: false,
        isWalking: false,
        activeLocation: toLoc,
      });
      onDone();
      return;
    }

    const hops = waypoints.length - 1;
    const durationMs = Math.max(300, Math.round((hops * 240) / speedMult));
    const startTs = performance.now();
    let lastFootstepTs = startTs - 120;
    const stepInterval = Math.round(175 / speedMult);

    const frame = (now: number) => {
      if (animRunIdRef.current !== runId) return;
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      const sample =
        targetEdition === 'classic'
          ? sampleClassicCurve(fromLoc, toLoc, t)
          : sampleWalkPolyline(waypoints, t);

      if (now - lastFootstepTs >= stepInterval && t < 0.96) {
        soundEngine.playSfx('footstep');
        lastFootstepTs = now;
      }

      setActorMotion({
        playerId,
        x: sample.x,
        y: sample.y,
        facingLeft: sample.facingLeft,
        isWalking: t < 1,
        activeLocation: sample.locId,
      });

      if (t < 1) {
        animRafRef.current = window.requestAnimationFrame(frame);
      } else {
        animRafRef.current = null;
        onDone();
      }
    };

    animRafRef.current = window.requestAnimationFrame(frame);
  };

  /**
   * Choreographs Jones's turn LIVE on the town board so you watch his marble roll
   * along the winding road while goofy animated Jones jogs around town!
   */
  const playLiveAITurn = (startState: GameState) => {
    const plan = planAITurn(startState, false);
    if (plan.steps.length === 0) {
      setGameState(plan.finalState);
      persistState(plan.finalState).catch(() => {});
      return;
    }

    cancelAnimations();
    const runId = animRunIdRef.current;
    setActiveAIPlan(plan);
    setGameState(startState);
    setStatusMessage(`${plan.aiPlayerName} is hitting the town…`);

    let stepIndex = 0;

    const finishPlan = (skipped = false) => {
      if (animRunIdRef.current !== runId && !skipped) return;
      if (animRafRef.current !== null) window.cancelAnimationFrame(animRafRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
      animRafRef.current = null;
      animTimerRef.current = null;
      setActorMotion(null);
      setActiveAIPlan(null);

      let resolved = plan.finalState;
      let guard = 0;
      while (
        getActivePlayer(resolved).isAI &&
        resolved.pendingModals.length === 0 &&
        !resolved.gameEnded &&
        guard < 3
      ) {
        resolved = runAITurn(resolved);
        guard += 1;
      }

      setGameState(resolved);
      const summary =
        plan.actions.length > 0
          ? `${plan.aiPlayerName}: ${plan.actions.join(' • ')}`
          : `${plan.aiPlayerName} wrapped up Week ${startState.week}.`;
      setStatusMessage(summary);
      persistState(resolved).catch(() => {});
    };

    const stopCoords = startState.edition === 'classic' ? CLASSIC_STOP_COORDS : SIDEWALK_COORDS;

    const runStep = () => {
      if (animRunIdRef.current !== runId) return;
      if (stepIndex >= plan.steps.length) {
        finishPlan(false);
        return;
      }
      const step = plan.steps[stepIndex];
      const speed = aiSpeedRef.current;
      const edCur = EDITIONS[startState.edition];
      setStatusMessage(`${plan.aiPlayerName} heading to ${edCur.locations[step.locationId].shortName}…`);

      animateSidewalkWalk(
        runId,
        plan.aiPlayerId,
        step.fromLocation,
        step.locationId,
        speed,
        startState.edition,
        () => {
          if (animRunIdRef.current !== runId) return;
          const pt = stopCoords[step.locationId];
          setGameState(step.stateAfter);
          setStatusMessage(`${plan.aiPlayerName}: ${step.bubbleText}`);
          if (step.sfx) soundEngine.playSfx(step.sfx);
          setActorMotion({
            playerId: plan.aiPlayerId,
            x: pt.x,
            y: pt.y,
            facingLeft: step.locationId === 'factory' || step.locationId === 'bank' || step.locationId === 'blacks_market',
            isWalking: false,
            activeLocation: step.locationId,
            bubbleText: step.bubbleText,
          });

          stepIndex += 1;
          const pauseMs = Math.round(980 / aiSpeedRef.current);
          animTimerRef.current = window.setTimeout(runStep, pauseMs);
        }
      );
    };

    animTimerRef.current = window.setTimeout(runStep, 260);
  };

  const skipLiveAITurn = () => {
    if (!activeAIPlan) return;
    const plan = activeAIPlan;
    cancelAnimations();
    setGameState(plan.finalState);
    const summary =
      plan.actions.length > 0
        ? `${plan.aiPlayerName}: ${plan.actions.join(' • ')}`
        : `${plan.aiPlayerName} finished their turn.`;
    setStatusMessage(summary);
    persistState(plan.finalState).catch(() => {});
  };

  const commitState = (next: GameState, msg?: string) => {
    setGameState(next);
    if (msg) setStatusMessage(msg);

    // If turn landed on an AI rival and no blocking modal is open, animate Jones LIVE around town!
    if (
      getActivePlayer(next).isAI &&
      next.pendingModals.length === 0 &&
      !next.gameEnded
    ) {
      playLiveAITurn(next);
      return;
    }

    persistState(next).catch(() => {});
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
          soundEngine.startMusic(fresh.edition);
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
    if (!isMyTurn || actorMotion || activeAIPlan) return;
    soundEngine.unlock();
    setClassicStatusOverlay(null);

    // Quick-reject wrong apartment cleanly; in Classic mode, let Rent Office open its authentic "OFFICE CLOSED" porch!
    if (
      (locId === 'rent_office' && gameState.edition !== 'classic' && !isRentOfficeOpen(gameState, activePlayer)) ||
      (locId === 'low_cost_housing' && activePlayer.apartment !== 'low_cost') ||
      (locId === 'security_apts' && activePlayer.apartment !== 'security')
    ) {
      const res = moveAndEnterLocation(gameState, locId);
      if (res.sfx) soundEngine.playSfx(res.sfx);
      setStatusMessage(res.message);
      return;
    }

    const commitArrival = () => {
      setActorMotion(null);
      // In Classic mode, clicking a closed Rent Office shows the authentic "OFFICE CLOSED" porch without failing!
      if (
        gameState.edition === 'classic' &&
        locId === 'rent_office' &&
        !isRentOfficeOpen(gameState, activePlayer)
      ) {
        const next = JSON.parse(JSON.stringify(gameState)) as GameState;
        const p = getActivePlayer(next);
        p.location = 'rent_office';
        p.insideLocation = true;
        soundEngine.playSfx('click');
        setInteriorSpeech('Office Closed! Rent Office opens on Week ' + Math.ceil(next.week / 4) * 4 + '.');
        commitState(next, `Rent Office is closed until Week ${Math.ceil(next.week / 4) * 4}.`);
        return;
      }

      const res = moveAndEnterLocation(gameState, locId);
      if (res.sfx) soundEngine.playSfx(res.sfx);
      if (res.ok) {
        setInteriorSpeech(res.message);
        commitState(res.state, res.message);
      } else {
        setStatusMessage(res.message);
      }
    };

    if (activePlayer.location === locId) {
      commitArrival();
      return;
    }

    const runId = ++animRunIdRef.current;
    setStatusMessage(`Walking to ${ed.locations[locId].shortName}…`);
    animateSidewalkWalk(
      runId,
      activePlayer.id,
      activePlayer.location,
      locId,
      1.35,
      gameState.edition,
      () => {
        if (animRunIdRef.current !== runId) return;
        animTimerRef.current = window.setTimeout(commitArrival, 80);
      }
    );
  };

  const handleBuildingAction = (res: ActionResult) => {
    commitState(res.state, res.message);
  };

  const handleLeaveBuilding = () => {
    const res = leaveLocation(gameState);
    if (res.sfx) soundEngine.playSfx(res.sfx);
    commitState(res.state, res.message);
  };

  const handleEndTurn = () => {
    if (!isMyTurn || actorMotion || activeAIPlan) return;
    soundEngine.unlock();
    setClassicStatusOverlay(null);
    const res = endPlayerTurn(gameState);
    if (res.state.pendingModals.length === 0) {
      soundEngine.playSfx('weekend');
    }
    commitState(res.state, res.message);
  };

  const handleDismissModal = () => {
    const next = dismissTopModal(gameState);
    setGameState(next);
    if (
      getActivePlayer(next).isAI &&
      next.pendingModals.length === 0 &&
      !next.gameEnded
    ) {
      playLiveAITurn(next);
      return;
    }
    if (activeRoomId && isMyTurn && !next.gameEnded && activeRoom?.status === 'playing') {
      syncOnlineRoomGameState(activeRoomId, next).catch(() => {});
    }
  };

  // =========================================================================
  // FULL-VIEWPORT 5K FAITHFUL CLASSIC 1991 EDITION!
  // =========================================================================
  if (gameState.edition === 'classic') {
    const econPct = Math.round((1 + gameState.economyReading / 60) * 100);
    return (
      <div className="c5k-app-shell">
        {/* Ultra-Slim Classic Sierra Top Bar (gives 96%+ of 2560x1440 / 5K screen to the Board!) */}
        <header className="c5k-topbar">
          <div className="c5k-topbar-left">
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => {
                cancelAnimations();
                setClassicStatusOverlay(null);
                setGameState(null);
                setActiveRoomId(null);
              }}
              title="Back to Main Menu"
            >
              <ArrowLeft size={14} /> <span className="desktop-only">Menu</span>
            </button>

            <span className="c5k-top-player">
              <strong>{activePlayer.name}</strong>
              <span className="desktop-only" style={{ color: '#cbd5e1', marginLeft: 6 }}>
                {activePlayer.job ? `${activePlayer.job.title} ($${activePlayer.job.wage}/hr)` : 'Unemployed'}
              </span>
            </span>

            {gameState.mode === 'online' && (
              <span className={`pill ${isMyTurn ? 'pill-sage' : 'pill-amber'}`}>
                {isMyTurn ? 'Your Turn' : 'Watching Live'}
              </span>
            )}
          </div>

          <div className="c5k-topbar-right">
            <span className="c5k-top-chip mono">
              Cash <strong style={{ color: '#86efac' }}>${activePlayer.cash.toLocaleString()}</strong>
            </span>
            <span className="c5k-top-chip mono desktop-only">
              Bank <strong>${activePlayer.bankBalance.toLocaleString()}</strong>
            </span>
            <span className="c5k-top-chip mono desktop-only">
              Econ <strong>{econPct}%</strong>
            </span>
            {saveBadge && (
              <span className="pill pill-teal desktop-only">
                <Cloud size={11} /> {saveBadge}
              </span>
            )}
            <button
              type="button"
              className={`btn btn-xs ${classicStatusOverlay === 'stats' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setClassicStatusOverlay((v) => (v === 'stats' ? null : 'stats'))}
              title="Statistics (F4)"
            >
              Stats
            </button>
            <button
              type="button"
              className={`btn btn-xs ${classicStatusOverlay === 'goals' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setClassicStatusOverlay((v) => (v === 'goals' ? null : 'goals'))}
              title="Goals Progress (F6)"
            >
              <Sparkles size={13} /> Goals ({progress.overallPct}%)
            </button>
            <AudioMixerPopover compact />
          </div>
        </header>

        <main className="c5k-main-stage">
          <ClassicBoard
            state={gameState}
            canAct={isMyTurn && !activePlayer.insideLocation && !topModal && !actorMotion && !activeAIPlan && !classicStatusOverlay}
            isMyTurn={isMyTurn}
            actorMotion={actorMotion}
            aiPlayback={
              activeAIPlan
                ? {
                    aiName: activeAIPlan.aiPlayerName,
                    speed: aiSpeed,
                    onToggleSpeed: () => {
                      const nextSpd: 1 | 2 = aiSpeed === 1 ? 2 : 1;
                      aiSpeedRef.current = nextSpd;
                      setAiSpeed(nextSpd);
                    },
                    onSkip: skipLiveAITurn,
                  }
                : null
            }
            statusMessage={statusMessage}
            interiorSpeech={interiorSpeech}
            topModal={topModal}
            statusOverlay={classicStatusOverlay}
            alerts={alerts}
            onSelectLocation={handleSelectLocation}
            onBuildingAction={handleBuildingAction}
            onLeaveBuilding={handleLeaveBuilding}
            onEndTurn={handleEndTurn}
            onDismissModal={handleDismissModal}
            onReturnToMenu={() => {
              cancelAnimations();
              setClassicStatusOverlay(null);
              setGameState(null);
              setActiveRoomId(null);
            }}
            onSetStatusOverlay={setClassicStatusOverlay}
          />
        </main>
      </div>
    );
  }

  const interiorElement =
    activePlayer.insideLocation && isMyTurn && !topModal && !activeAIPlan ? (
      <BuildingInteriorModal
        state={gameState}
        initialSpeech={interiorSpeech || ed.locations[activePlayer.location].greetings[0]}
        onAction={handleBuildingAction}
        onLeave={handleLeaveBuilding}
      />
    ) : null;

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
                cancelAnimations();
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
          canAct={isMyTurn && !activePlayer.insideLocation && !topModal && !actorMotion && !activeAIPlan}
          actorMotion={actorMotion}
          aiPlayback={
            activeAIPlan
              ? {
                  aiName: activeAIPlan.aiPlayerName,
                  speed: aiSpeed,
                  onToggleSpeed: () => {
                    const nextSpd: 1 | 2 = aiSpeed === 1 ? 2 : 1;
                    aiSpeedRef.current = nextSpd;
                    setAiSpeed(nextSpd);
                  },
                  onSkip: skipLiveAITurn,
                }
              : null
          }
          statusMessage={statusMessage}
          interiorOverlay={interiorElement}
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

        {/* Compact Mobile-Only Goals & Checklist Strip below Town Diorama */}
        <section className="mobile-summary-strip">
          <div className="side-card" style={{ padding: '10px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
              <strong className="display" style={{ fontSize: '0.94rem' }}>
                {activePlayer.name}&apos;s Goals
              </strong>
              <span className="pill pill-teal mono">{progress.overallPct}% overall</span>
            </div>
            <div className="mobile-goals-2x2">
              {[
                { label: 'Wealth', val: progress.values.wealth, goal: activePlayer.goals.wealth, pct: progress.percents.wealth, color: '#0f6b64' },
                { label: 'Happiness', val: progress.values.happiness, goal: activePlayer.goals.happiness, pct: progress.percents.happiness, color: '#c2410c' },
                { label: 'Education', val: progress.values.education, goal: activePlayer.goals.education, pct: progress.percents.education, color: '#1d4ed8' },
                { label: 'Career', val: progress.values.career, goal: activePlayer.goals.career, pct: progress.percents.career, color: '#b4690e' },
              ].map((g) => (
                <div key={g.label}>
                  <div className="goal-row-head" style={{ fontSize: '0.72rem' }}>
                    <span>{g.label}</span>
                    <span className="mono">{g.val}/{g.goal}</span>
                  </div>
                  <div className="goal-track" style={{ height: 6 }}>
                    <div className="goal-fill" style={{ width: `${g.pct}%`, background: g.color }} />
                  </div>
                </div>
              ))}
            </div>
            {alerts.length > 0 && (
              <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid var(--border)', fontSize: '0.74rem', color: '#92400e', fontWeight: 700 }}>
                ⚠ {alerts[0]}
              </div>
            )}
          </div>
        </section>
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

      {/* Turn Event / Weekend / Wild Willy / Newspaper / Victory Modal */}
      {topModal && (
        <EventModal
          modal={topModal}
          onDismiss={handleDismissModal}
          onReturnToMenu={() => {
            cancelAnimations();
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
