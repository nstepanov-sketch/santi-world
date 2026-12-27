import React, { useState } from 'react';
import { FastForward, Gauge, Lock, SkipForward, TrendingDown, TrendingUp } from 'lucide-react';
import {
  CLASSIC_HOTSPOTS,
  CLASSIC_STOP_COORDS,
} from '../game/classicPath';
import { EDITIONS } from '../game/editions';
import {
  getActivePlayer,
  getApartmentLocation,
  getBestClothingTier,
  getGoalProgress,
  getTravelHours,
  isRentDueWeek,
  isRentOfficeOpen,
  type ActionResult,
} from '../game/engine';
import type { GameState, LocationId, PlayerState, TurnEventModal } from '../game/types';
import type { LiveActorMotion, LiveAIPlaybackControls } from './GameBoard';
import { ModernEventOverlay, ModernStatusSheet } from './ModernCenterOverlay';
import { ModernInterior } from './ModernInterior';

// Exact pixel-measured center window & architectural clock monument on `public/assets/modern/board_modern_5k.webp`
const MODERN_CENTER_FRAME = {
  left: 22.81,
  top: 23.61,
  width: 54.09,
  height: 47.22,
};

const MODERN_CLOCK_DIAL = {
  cx: 49.98,
  cy: 87.62,
  width: 5.72,
  height: 10.12,
};

const MODERN_WALLET_BOX = {
  left: 79.2,
  top: 81.2,
  width: 19.2,
  height: 16.5,
};

interface ModernBoardProps {
  state: GameState;
  canAct: boolean;
  isMyTurn: boolean;
  actorMotion?: LiveActorMotion | null;
  aiPlayback?: LiveAIPlaybackControls | null;
  statusMessage: string;
  interiorSpeech: string;
  topModal: TurnEventModal | null;
  statusOverlay: 'stats' | 'goals' | null;
  alerts: string[];
  onSelectLocation: (locId: LocationId) => void;
  onBuildingAction: (res: ActionResult) => void;
  onLeaveBuilding: () => void;
  onEndTurn: () => void;
  onDismissModal: () => void;
  onReturnToMenu: () => void;
  onSetStatusOverlay: (mode: 'stats' | 'goals' | null) => void;
}

function getModernCharacterImage(player: PlayerState, playerIndex: number): string {
  if (player.isAI || player.avatarId === 'jones_rival') {
    return '/assets/modern/avery_walk.webp';
  }
  if (getBestClothingTier(player) === 'none') {
    return '/assets/sprites/barrel.webp';
  }
  const slot = player.classicCharacterId || (player.avatarId === 'avatar_player2' ? 2 : 1);
  const clamped = ((slot - 1) % 4) + 1;
  if (!player.classicCharacterId && playerIndex > 0) {
    return `/assets/modern/char_m${(playerIndex % 4) + 1}.webp`;
  }
  return `/assets/modern/char_m${clamped}.webp`;
}

const MODERN_PUCK_PALETTE = [
  { bg: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)', ring: '#ccfbf1' },
  { bg: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)', ring: '#ffedd5' },
  { bg: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', ring: '#dbeafe' },
  { bg: 'linear-gradient(135deg, #eab308 0%, #a16207 100%)', ring: '#fef9c3' },
];

export const ModernBoard: React.FC<ModernBoardProps> = ({
  state,
  canAct,
  isMyTurn,
  actorMotion,
  aiPlayback,
  statusMessage,
  interiorSpeech,
  topModal,
  statusOverlay,
  alerts,
  onSelectLocation,
  onBuildingAction,
  onLeaveBuilding,
  onEndTurn,
  onDismissModal,
  onReturnToMenu,
  onSetStatusOverlay,
}) => {
  const [hoveredLoc, setHoveredLoc] = useState<LocationId | null>(null);
  const [walletMode, setWalletMode] = useState<'cash' | 'bank' | 'net'>('cash');

  const ed = EDITIONS[state.edition];
  const activePlayer = getActivePlayer(state);
  const activeIndex = state.currentPlayerIndex;
  const myHome = getApartmentLocation(activePlayer.apartment);
  const prog = getGoalProgress(activePlayer, state.stocks);
  const econPct = Math.round((1 + state.economyReading / 60) * 100);
  const econUp = state.economyReading >= 0;

  const hoursSpent = Math.max(0, Math.min(60, 60 - activePlayer.hoursRemaining));
  const spentDeg = (hoursSpent / 60) * 360;

  const previewCost =
    hoveredLoc && state.rules.showTravelPreview && canAct && !activePlayer.insideLocation && !aiPlayback
      ? Math.min(activePlayer.hoursRemaining, getTravelHours(activePlayer.location, hoveredLoc) + 2)
      : 0;
  const previewEndDeg = Math.min(360, ((hoursSpent + previewCost) / 60) * 360);

  const showWallet =
    (activePlayer.insideLocation && !statusOverlay) ||
    topModal?.kind === 'weekend' ||
    topModal?.kind === 'newspaper' ||
    topModal?.kind === 'wild_willy' ||
    topModal?.kind === 'lottery';

  const staticGroups = new Map<LocationId, string[]>();
  for (const p of state.players) {
    if (actorMotion && actorMotion.playerId === p.id) continue;
    const arr = staticGroups.get(p.location) || [];
    arr.push(p.id);
    staticGroups.set(p.location, arr);
  }

  const isWalkingNow = Boolean(actorMotion && actorMotion.isWalking);
  const activeCharImg = getModernCharacterImage(activePlayer, activeIndex);

  const cycleWallet = () => {
    setWalletMode((m) => (m === 'cash' ? 'bank' : m === 'bank' ? 'net' : 'cash'));
  };

  const renderCenterContent = () => {
    if (topModal) {
      return (
        <ModernEventOverlay
          modal={topModal}
          playerName={activePlayer.name}
          economyReading={state.economyReading}
          stockTip={state.stockTip}
          onDismiss={onDismissModal}
          onReturnToMenu={onReturnToMenu}
        />
      );
    }

    if (statusOverlay) {
      return (
        <ModernStatusSheet
          state={state}
          mode={statusOverlay}
          onSwitchMode={onSetStatusOverlay}
          onClose={() => onSetStatusOverlay(null)}
        />
      );
    }

    if (activePlayer.insideLocation && isMyTurn && !aiPlayback) {
      return (
        <ModernInterior
          state={state}
          initialSpeech={interiorSpeech || ed.locations[activePlayer.location].greetings[0]}
          onAction={onBuildingAction}
          onLeave={onLeaveBuilding}
        />
      );
    }

    // SUNLIT MODERN 5K WALKING STUDIO + LIVE GOAL TELEMETRY BAR!
    const goalMini = [
      { k: 'W', label: 'Wealth', pct: prog.percents.wealth, color: '#10b981' },
      { k: 'H', label: 'Happy', pct: prog.percents.happiness, color: '#f59e0b' },
      { k: 'E', label: 'Educ', pct: prog.percents.education, color: '#3b82f6' },
      { k: 'C', label: 'Career', pct: prog.percents.career, color: '#8b5cf6' },
    ];

    return (
      <div className={`m5k-walk-stage ${activePlayer.isAI ? 'is-rival' : ''}`}>
        {/* Modern Signature Advantage: Frosted-Glass Live Goals & Economy Telemetry Header */}
        <div className="m5k-telemetry-strip">
          <div className="m5k-mini-goals">
            {goalMini.map((g) => (
              <div key={g.k} className="m5k-mini-goal" title={`${g.label}: ${g.pct}%`}>
                <span>{g.label}</span>
                <div className="m5k-mini-track">
                  <div className="m5k-mini-fill" style={{ width: `${g.pct}%`, background: g.color }} />
                </div>
              </div>
            ))}
          </div>
          <span className={`m5k-econ-pill mono ${econUp ? 'up' : 'down'}`}>
            {econUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />} {econPct}%
          </span>
        </div>

        {/* Full-Body 5K Modern Character or Rival Avery (Forward stride, ZERO pocket mirroring!) */}
        <div className={`c5k-walk-actor m5k-walk-actor ${isWalkingNow ? 'is-striding' : 'is-idle'}`}>
          <img src={activeCharImg} alt={activePlayer.name} draggable={false} />
          <span className="c5k-walk-shadow" aria-hidden="true" />
        </div>

        {/* Subtle Player / Rival Nametag Pill */}
        <div className="m5k-actor-badge">
          <strong>{activePlayer.name}</strong>
          <span className="mono">{activePlayer.hoursRemaining}h left</span>
        </div>

        {/* Alert Pill if Hungry / Rent Due */}
        {alerts.length > 0 && !aiPlayback && !isWalkingNow && (
          <div className="m5k-walk-alert">{alerts[0]}</div>
        )}

        {/* Frosted Bottom Action Bar */}
        <div className="m5k-walk-ribbon">
          <span className="m5k-ribbon-text">{actorMotion?.bubbleText || statusMessage}</span>
          {aiPlayback ? (
            <div className="c5k-ribbon-actions">
              <button
                type="button"
                className="m5k-mini-btn"
                onClick={aiPlayback.onToggleSpeed}
                title="Toggle rival turn speed"
              >
                <Gauge size={12} /> {aiPlayback.speed}×
              </button>
              <button
                type="button"
                className="m5k-mini-btn is-teal"
                onClick={aiPlayback.onSkip}
              >
                <SkipForward size={12} /> Skip
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="m5k-mini-btn is-teal"
              disabled={!canAct}
              onClick={onEndTurn}
              title="Finish your week"
            >
              <FastForward size={12} /> End Wk
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="c5k-stage-outer m5k-stage-outer">
      {/* FULL-VIEWPORT 16:9 5K MODERN CITY BOARD */}
      <div className="c5k-board-aspect m5k-board-aspect">
        <img
          src="/assets/modern/board_modern_5k.webp"
          alt="Fast Lane Modern 5K City Board"
          className="c5k-board-img"
          draggable={false}
        />

        {/* 13 Pixel-Aligned Interactive Modern Storefront Hotspots */}
        {CLASSIC_HOTSPOTS.map((spot) => {
          const loc = ed.locations[spot.id];
          const isMyJob = activePlayer.job?.locationId === spot.id;
          const isMyHome = myHome === spot.id;
          const isClosed = spot.id === 'rent_office' && !isRentOfficeOpen(state, activePlayer);
          const isRentUrgent =
            spot.id === 'rent_office' &&
            !isClosed &&
            ((isRentDueWeek(state.week) && activePlayer.rentPaidMonthsAhead === 0) ||
              activePlayer.rentExtensionActive ||
              activePlayer.rentDebt > 0);
          const isOtherApt =
            (spot.id === 'low_cost_housing' && activePlayer.apartment !== 'low_cost') ||
            (spot.id === 'security_apts' && activePlayer.apartment !== 'security');
          const totalCost = getTravelHours(activePlayer.location, spot.id) + 2;
          const isHovered = hoveredLoc === spot.id;
          const isActiveTarget = actorMotion?.activeLocation === spot.id;

          let badge = '';
          if (isMyJob) badge = 'WORK';
          else if (isRentUrgent) badge = 'LEASE DUE';
          else if (isMyHome) badge = 'HOME';

          return (
            <button
              key={spot.id}
              type="button"
              className={`c5k-hotspot m5k-hotspot ${isHovered ? 'is-hover' : ''} ${
                isActiveTarget ? 'is-target' : ''
              } ${isRentUrgent ? 'is-urgent' : ''} ${
                isClosed || isOtherApt ? 'is-dim' : ''
              }`}
              style={{
                left: `${spot.left}%`,
                top: `${spot.top}%`,
                width: `${spot.width}%`,
                height: `${spot.height}%`,
                zIndex: spot.zIndex || 5,
              }}
              disabled={!canAct}
              onMouseEnter={() => setHoveredLoc(spot.id)}
              onMouseLeave={() => setHoveredLoc(null)}
              onClick={() => onSelectLocation(spot.id)}
              aria-label={`${loc.name}${isClosed ? ' (closed)' : ''}`}
              title={`${loc.name}${isClosed ? ' (Opens Week 4)' : ` (${totalCost}h)`}`}
            >
              {badge && <span className={`m5k-spot-badge ${isRentUrgent ? 'urgent' : ''}`}>{badge}</span>}
              {isHovered && canAct && (
                <span className="m5k-spot-hover-pill mono">
                  {isClosed ? (
                    <>
                      <Lock size={10} /> Wk {Math.ceil(state.week / 4) * 4}
                    </>
                  ) : isOtherApt ? (
                    'Other Home'
                  ) : (
                    `${totalCost}h`
                  )}
                </span>
              )}
            </button>
          );
        })}

        {/* LIVE ARCHITECTURAL LIMESTONE TOWN CLOCK MONUMENT DIAL */}
        <div
          className="c5k-clock-overlay"
          style={{
            left: `${MODERN_CLOCK_DIAL.cx - MODERN_CLOCK_DIAL.width / 2}%`,
            top: `${MODERN_CLOCK_DIAL.cy - MODERN_CLOCK_DIAL.height / 2}%`,
            width: `${MODERN_CLOCK_DIAL.width}%`,
            height: `${MODERN_CLOCK_DIAL.height}%`,
          }}
          title={`${activePlayer.hoursRemaining} hours remaining of 60 this week`}
        >
          <svg viewBox="0 0 100 100" className="c5k-clock-svg">
            <circle cx="50" cy="50" r="46" fill="#fbf6e9" stroke="#334155" strokeWidth="3.8" />
            {previewCost > 0 && (
              <path
                d={describePieSlice(50, 50, 44, spentDeg, previewEndDeg)}
                fill="rgba(245, 158, 11, 0.5)"
              />
            )}
            {spentDeg >= 359.5 ? (
              <circle cx="50" cy="50" r="44" fill="#0f766e" />
            ) : spentDeg > 0.5 ? (
              <path d={describePieSlice(50, 50, 44, 0, spentDeg)} fill="#0f766e" />
            ) : null}
            {Array.from({ length: 12 }).map((_, i) => {
              const rad = ((i * 30 - 90) * Math.PI) / 180;
              const tx = 50 + Math.cos(rad) * 37;
              const ty = 50 + Math.sin(rad) * 37;
              return <circle key={i} cx={tx} cy={ty} r={i % 3 === 0 ? 3.1 : 1.9} fill="#1e293b" />;
            })}
            <circle cx="50" cy="50" r="3.4" fill="#1e293b" />
          </svg>
        </div>

        {/* SEAMLESSLY ENGRAVED "Week # N" ON THE LIMESTONE PLINTH */}
        <div className="c5k-week-engraving m5k-week-engraving mono">
          Week # {state.week}
        </div>

        {/* MODERN FROSTED MAP PUCKS GLIDING ALONG THE CURVED BOULEVARD */}
        <div className="c5k-marbles-layer" aria-hidden="true">
          {state.players.map((p, idx) => {
            const isMoving = actorMotion && actorMotion.playerId === p.id;
            const pal = p.isAI
              ? { bg: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)', ring: '#e2e8f0' }
              : MODERN_PUCK_PALETTE[idx % MODERN_PUCK_PALETTE.length];
            let x: number;
            let y: number;

            if (isMoving && actorMotion) {
              x = actorMotion.x;
              y = actorMotion.y;
            } else {
              const base = CLASSIC_STOP_COORDS[p.location];
              const grp = staticGroups.get(p.location) || [p.id];
              const posInGrp = Math.max(0, grp.indexOf(p.id));
              const offset = grp.length > 1 ? (posInGrp - (grp.length - 1) / 2) * 2.2 : 0;
              x = base.x + offset;
              y = base.y;
            }

            const initial = (p.name.trim()[0] || 'P').toUpperCase();

            return (
              <div
                key={p.id}
                className={`m5k-puck ${isMoving ? 'is-rolling' : ''} ${
                  p.id === activePlayer.id ? 'is-active' : ''
                }`}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  background: pal.bg,
                  borderColor: pal.ring,
                }}
                title={p.name}
              >
                <span>{initial}</span>
              </div>
            );
          })}
        </div>

        {/* CENTER FRAMED WINDOW (Sunlit Studio / Bespoke Interiors / Postcard / Morning Brief / Dashboard) */}
        <div
          className={`c5k-center-window m5k-center-window ${
            activePlayer.insideLocation || topModal || statusOverlay ? 'has-mobile-sheet' : ''
          }`}
          style={{
            left: `${MODERN_CENTER_FRAME.left}%`,
            top: `${MODERN_CENTER_FRAME.top}%`,
            width: `${MODERN_CENTER_FRAME.width}%`,
            height: `${MODERN_CENTER_FRAME.height}%`,
          }}
        >
          <div className="c5k-center-desktop-wrap">{renderCenterContent()}</div>
          {(activePlayer.insideLocation || topModal || statusOverlay) && (
            <div className="c5k-center-mobile-summary m5k-center-mobile-summary">
              <img src={activeCharImg} alt={activePlayer.name} className="c5k-center-mob-avatar" />
              <div className="c5k-center-mob-label">
                {topModal
                  ? topModal.title
                  : statusOverlay === 'stats'
                  ? 'Portfolio & Status'
                  : statusOverlay === 'goals'
                  ? 'Life Goals'
                  : ed.locations[activePlayer.location].name}
              </div>
            </div>
          )}
        </div>

        {/* SLEEK MODERN WALLET CARD OVER BOTTOM-RIGHT CORNER (Tap to cycle Cash / Vault / Net Worth!) */}
        {showWallet && (
          <button
            type="button"
            className="m5k-wallet-card"
            style={{
              left: `${MODERN_WALLET_BOX.left}%`,
              top: `${MODERN_WALLET_BOX.top}%`,
              width: `${MODERN_WALLET_BOX.width}%`,
              height: `${MODERN_WALLET_BOX.height}%`,
            }}
            onClick={cycleWallet}
            title="Click to cycle Cash / Vault / Net Worth"
          >
            <div className="m5k-wallet-top">
              <span className="m5k-wallet-label">
                {walletMode === 'cash' ? 'CASH ON HAND' : walletMode === 'bank' ? 'VANGUARD VAULT' : 'NET WORTH'}
              </span>
              <span className="m5k-wallet-chip" aria-hidden="true" />
            </div>
            <div className="m5k-wallet-amount mono">
              $
              {(walletMode === 'cash'
                ? activePlayer.cash
                : walletMode === 'bank'
                ? activePlayer.bankBalance
                : prog.liquidAssets
              ).toLocaleString()}
            </div>
            <div className="m5k-wallet-foot">
              <span>{activePlayer.hoursRemaining}h left</span>
              <span>Tap to switch</span>
            </div>
          </button>
        )}
      </div>

      {/* MOBILE IPHONE ONE-THUMB QUICK DOCK */}
      <div className="c5k-mobile-dock mobile-only">
        {activePlayer.insideLocation || topModal || statusOverlay ? (
          <div className="c5k-mobile-sheet m5k-mobile-sheet">{renderCenterContent()}</div>
        ) : (
          <div className="c5k-mobile-quicklist">
            <div className="c5k-mobile-list-head">
              <strong>
                {activePlayer.name} • <span className="mono">${activePlayer.cash}</span> •{' '}
                <span className="mono">{activePlayer.hoursRemaining}h</span>
              </strong>
              <button
                type="button"
                className="btn btn-amber btn-xs"
                disabled={!canAct}
                onClick={onEndTurn}
              >
                <FastForward size={12} /> End Wk
              </button>
            </div>
            <div className="c5k-mobile-chips">
              {CLASSIC_HOTSPOTS.map((spot) => {
                const loc = ed.locations[spot.id];
                const isClosed = spot.id === 'rent_office' && !isRentOfficeOpen(state, activePlayer);
                const isJob = activePlayer.job?.locationId === spot.id;
                const hrs = getTravelHours(activePlayer.location, spot.id) + 2;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    className={`c5k-mobile-chip ${isJob ? 'is-job' : ''} ${isClosed ? 'is-closed' : ''}`}
                    disabled={!canAct}
                    onClick={() => onSelectLocation(spot.id)}
                  >
                    <span>{loc.shortName}</span>
                    <span className="mono">{isClosed ? 'Wk4' : `${hrs}h`}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function describePieSlice(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const startRad = ((startDeg - 90) * Math.PI) / 180;
  const endRad = ((endDeg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}
