import React, { useState } from 'react';
import { FastForward, Gauge, Lock, SkipForward } from 'lucide-react';
import {
  CLASSIC_CALCULATOR_BOX,
  CLASSIC_CENTER_FRAME,
  CLASSIC_CLOCK_DIAL,
  CLASSIC_HOTSPOTS,
  CLASSIC_STOP_COORDS,
  getClassicMarbleColor,
} from '../game/classicPath';
import { EDITIONS } from '../game/editions';
import {
  getActivePlayer,
  getApartmentLocation,
  getBestClothingTier,
  getTravelHours,
  isRentDueWeek,
  isRentOfficeOpen,
} from '../game/engine';
import type { GameState, LocationId, PlayerState, TurnEventModal } from '../game/types';
import type { LiveActorMotion, LiveAIPlaybackControls } from './GameBoard';
import { ClassicEventOverlay, ClassicStatusSheet } from './ClassicCenterOverlay';
import { ClassicInterior } from './ClassicInterior';
import type { ActionResult } from '../game/engine';

interface ClassicBoardProps {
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

function getClassicCharacterImage(player: PlayerState, playerIndex: number): string {
  if (player.isAI || player.avatarId === 'jones_rival') {
    return '/assets/classic/jones_walk.webp';
  }
  if (getBestClothingTier(player) === 'none') {
    return '/assets/sprites/barrel.webp';
  }
  const slot = player.classicCharacterId || (player.avatarId === 'avatar_player1' ? 2 : 1);
  const clamped = ((slot - 1) % 4) + 1;
  if (!player.classicCharacterId && playerIndex > 0) {
    return `/assets/classic/char_${((playerIndex) % 4) + 1}.webp`;
  }
  return `/assets/classic/char_${clamped}.webp`;
}

export const ClassicBoard: React.FC<ClassicBoardProps> = ({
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
  const [calcDetail, setCalcDetail] = useState(false);

  const ed = EDITIONS[state.edition];
  const activePlayer = getActivePlayer(state);
  const activeIndex = state.currentPlayerIndex;
  const myHome = getApartmentLocation(activePlayer.apartment);

  const hoursSpent = Math.max(0, Math.min(60, 60 - activePlayer.hoursRemaining));
  const spentDeg = (hoursSpent / 60) * 360;

  const previewCost =
    hoveredLoc && state.rules.showTravelPreview && canAct && !activePlayer.insideLocation && !aiPlayback
      ? Math.min(activePlayer.hoursRemaining, getTravelHours(activePlayer.location, hoveredLoc) + 2)
      : 0;
  const previewEndDeg = Math.min(360, ((hoursSpent + previewCost) / 60) * 360);

  // Show the iconic Pocket Calculator in bottom-right whenever inside a building or on Weekend/Newspaper/Bank!
  const showCalculator =
    (activePlayer.insideLocation && !statusOverlay) ||
    topModal?.kind === 'weekend' ||
    topModal?.kind === 'newspaper' ||
    topModal?.kind === 'wild_willy' ||
    topModal?.kind === 'lottery';

  // Group resting marbles by location so two players at the same building sit cleanly side-by-side
  const staticGroups = new Map<LocationId, string[]>();
  for (const p of state.players) {
    if (actorMotion && actorMotion.playerId === p.id) continue;
    const arr = staticGroups.get(p.location) || [];
    arr.push(p.id);
    staticGroups.set(p.location, arr);
  }

  const isWalkingNow = Boolean(actorMotion && actorMotion.isWalking);
  const activeCharImg = getClassicCharacterImage(activePlayer, activeIndex);
  const activeMarbleStyle = getClassicMarbleColor(activeIndex, activePlayer.isAI);

  const renderCenterContent = () => {
    if (topModal) {
      return (
        <ClassicEventOverlay
          modal={topModal}
          playerName={activePlayer.name}
          onDismiss={onDismissModal}
          onReturnToMenu={onReturnToMenu}
        />
      );
    }

    if (statusOverlay) {
      return (
        <ClassicStatusSheet
          state={state}
          mode={statusOverlay}
          onSwitchMode={(m) => onSetStatusOverlay(m)}
          onClose={() => onSetStatusOverlay(null)}
        />
      );
    }

    if (activePlayer.insideLocation && isMyTurn && !aiPlayback) {
      return (
        <ClassicInterior
          state={state}
          initialSpeech={interiorSpeech || ed.locations[activePlayer.location].greetings[0]}
          onAction={onBuildingAction}
          onLeave={onLeaveBuilding}
        />
      );
    }

    // AUTHENTIC 1991 SKY-BLUE WALKING CENTER PANEL!
    const cornerBadgeContent = activePlayer.isAI ? (
      <img
        src="/assets/classic/jones_walk.webp"
        alt="Jones"
        className="c5k-corner-jones-face"
        draggable={false}
      />
    ) : (
      <span className="c5k-corner-num">{activeIndex + 1}</span>
    );

    return (
      <div className={`c5k-walk-stage ${activePlayer.isAI ? 'is-jones' : ''}`}>
        {/* Authentic 4 Corner Player / Jones Square Badges */}
        {(['tl', 'tr', 'bl', 'br'] as const).map((pos) => (
          <div
            key={pos}
            className={`c5k-corner-tile ${pos}`}
            style={{ background: activePlayer.isAI ? '#8fb2e8' : activeMarbleStyle.badgeBg }}
          >
            {cornerBadgeContent}
          </div>
        ))}

        {/* Full-Body 5K HD Character (or Goofy Animated Jones!) Striding in Center */}
        <div
          className={`c5k-walk-actor ${isWalkingNow ? 'is-striding' : 'is-idle'} ${
            actorMotion?.facingLeft ? 'face-left' : ''
          }`}
        >
          <img src={activeCharImg} alt={activePlayer.name} draggable={false} />
        </div>

        {/* Live Action / Jones Speech Ribbon */}
        {(actorMotion?.bubbleText || statusMessage) && (
          <div className="c5k-walk-ribbon">
            <span>{actorMotion?.bubbleText || statusMessage}</span>
            {aiPlayback ? (
              <div className="c5k-ribbon-actions">
                <button
                  type="button"
                  className="c5k-mini-btn"
                  onClick={aiPlayback.onToggleSpeed}
                  title="Toggle Jones turn speed"
                >
                  <Gauge size={12} /> {aiPlayback.speed}×
                </button>
                <button
                  type="button"
                  className="c5k-mini-btn is-green"
                  onClick={aiPlayback.onSkip}
                >
                  <SkipForward size={12} /> Skip
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="c5k-mini-btn is-green"
                disabled={!canAct}
                onClick={onEndTurn}
                title="Finish your week"
              >
                <FastForward size={12} /> End Wk
              </button>
            )}
          </div>
        )}

        {/* Compact Top Alert Pill if Hungry / Rent Due / Barrel */}
        {alerts.length > 0 && !aiPlayback && !isWalkingNow && (
          <div className="c5k-walk-alert">{alerts[0]}</div>
        )}
      </div>
    );
  };

  return (
    <div className="c5k-stage-outer">
      {/* FULL-VIEWPORT 16:9 5K CLASSIC BOARD */}
      <div className="c5k-board-aspect">
        <img
          src="/assets/classic/board_5k.webp"
          alt="Classic Fast Lane Town Board"
          className="c5k-board-img"
          draggable={false}
        />

        {/* 13 Pixel-Aligned Interactive Building Hotspots */}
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
          if (isMyJob) badge = 'JOB';
          else if (isRentUrgent) badge = 'RENT DUE';
          else if (isMyHome) badge = 'HOME';

          return (
            <button
              key={spot.id}
              type="button"
              className={`c5k-hotspot ${isHovered ? 'is-hover' : ''} ${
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
              {badge && <span className={`c5k-spot-badge ${isRentUrgent ? 'urgent' : ''}`}>{badge}</span>}
              {isHovered && canAct && (
                <span className="c5k-spot-hover-pill mono">
                  {isClosed ? (
                    <>
                      <Lock size={10} /> Wk {Math.ceil(state.week / 4) * 4}
                    </>
                  ) : isOtherApt ? (
                    'Other Apt'
                  ) : (
                    `${totalCost}h`
                  )}
                </span>
              )}
            </button>
          );
        })}

        {/* LIVE STONE TOWN CLOCK MONUMENT DIAL (Overlaid right onto the painted stone arch!) */}
        <div
          className="c5k-clock-overlay"
          style={{
            left: `${CLASSIC_CLOCK_DIAL.cx - CLASSIC_CLOCK_DIAL.width / 2}%`,
            top: `${CLASSIC_CLOCK_DIAL.cy - CLASSIC_CLOCK_DIAL.height / 2}%`,
            width: `${CLASSIC_CLOCK_DIAL.width}%`,
            height: `${CLASSIC_CLOCK_DIAL.height}%`,
          }}
          title={`${activePlayer.hoursRemaining} hours remaining of 60 this week`}
        >
          <svg viewBox="0 0 100 100" className="c5k-clock-svg">
            <circle cx="50" cy="50" r="46" fill="#f7e89b" stroke="#2c2419" strokeWidth="4" />
            {/* Preview cost slice (soft amber) */}
            {previewCost > 0 && (
              <path
                d={describePieSlice(50, 50, 44, spentDeg, previewEndDeg)}
                fill="rgba(245, 158, 11, 0.55)"
              />
            )}
            {/* Spent hours slice (iconic bright red wedge!) */}
            {spentDeg >= 359.5 ? (
              <circle cx="50" cy="50" r="44" fill="#d92626" />
            ) : spentDeg > 0.5 ? (
              <path d={describePieSlice(50, 50, 44, 0, spentDeg)} fill="#d92626" />
            ) : null}
            {/* 12 classic black dot hour ticks */}
            {Array.from({ length: 12 }).map((_, i) => {
              const rad = ((i * 30 - 90) * Math.PI) / 180;
              const tx = 50 + Math.cos(rad) * 37;
              const ty = 50 + Math.sin(rad) * 37;
              return <circle key={i} cx={tx} cy={ty} r={i % 3 === 0 ? 3.2 : 2.1} fill="#1c1917" />;
            })}
            <circle cx="50" cy="50" r="3.5" fill="#1c1917" />
          </svg>
        </div>

        {/* ENGRAVED "Week # N" ON THE STONE CLOCK BASE */}
        <div className="c5k-week-engraving mono">
          Week # {state.week}
        </div>

        {/* GLOSSY 3D SMILEY-FACE MARBLES ON THE WINDING PAINTED SIDEWALK */}
        <div className="c5k-marbles-layer" aria-hidden="true">
          {state.players.map((p, idx) => {
            const isMoving = actorMotion && actorMotion.playerId === p.id;
            const style = getClassicMarbleColor(idx, p.isAI);
            let x: number;
            let y: number;

            if (isMoving && actorMotion) {
              x = actorMotion.x;
              y = actorMotion.y;
            } else {
              const base = CLASSIC_STOP_COORDS[p.location];
              const grp = staticGroups.get(p.location) || [p.id];
              const posInGrp = Math.max(0, grp.indexOf(p.id));
              const offset = grp.length > 1 ? (posInGrp - (grp.length - 1) / 2) * 2.1 : 0;
              x = base.x + offset;
              y = base.y;
            }

            return (
              <div
                key={p.id}
                className={`c5k-marble ${isMoving ? 'is-rolling' : ''} ${
                  p.id === activePlayer.id ? 'is-active' : ''
                }`}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  background: style.bg,
                  borderColor: style.rim,
                }}
                title={p.name}
              >
                {p.isAI ? (
                  <span className="c5k-marble-stripe" />
                ) : (
                  <span className="c5k-marble-smile" />
                )}
              </div>
            );
          })}
        </div>

        {/* CENTER BLACK-FRAMED WINDOW (Walking Stage / Interiors / Weekend / News / Stats / Goals) */}
        <div
          className={`c5k-center-window ${
            activePlayer.insideLocation || topModal || statusOverlay ? 'has-mobile-sheet' : ''
          }`}
          style={{
            left: `${CLASSIC_CENTER_FRAME.left}%`,
            top: `${CLASSIC_CENTER_FRAME.top}%`,
            width: `${CLASSIC_CENTER_FRAME.width}%`,
            height: `${CLASSIC_CENTER_FRAME.height}%`,
          }}
        >
          <div className="c5k-center-desktop-wrap">{renderCenterContent()}</div>
          {(activePlayer.insideLocation || topModal || statusOverlay) && (
            <div className="c5k-center-mobile-summary">
              <img src={activeCharImg} alt={activePlayer.name} className="c5k-center-mob-avatar" />
              <div className="c5k-center-mob-label">
                {topModal
                  ? topModal.title
                  : statusOverlay === 'stats'
                  ? 'Statistics'
                  : statusOverlay === 'goals'
                  ? 'Goals Progress'
                  : ed.locations[activePlayer.location].name}
              </div>
            </div>
          )}
        </div>

        {/* ICONIC POCKET CALCULATOR OVER BOTTOM-RIGHT CORNER ($ Cash!) */}
        {showCalculator && (
          <button
            type="button"
            className="c5k-calculator"
            style={{
              left: `${CLASSIC_CALCULATOR_BOX.left}%`,
              top: `${CLASSIC_CALCULATOR_BOX.top}%`,
              width: `${CLASSIC_CALCULATOR_BOX.width}%`,
              height: `${CLASSIC_CALCULATOR_BOX.height}%`,
            }}
            onClick={() => setCalcDetail((v) => !v)}
            title="Click to inspect Cash & Bank balance"
          >
            <div className="c5k-calc-top">
              <span className="c5k-calc-c">C</span>
              <span className="c5k-calc-dollar">$</span>
              <span className="c5k-calc-lcd mono">
                {calcDetail ? `BK ${activePlayer.bankBalance}` : activePlayer.cash}
              </span>
            </div>
            <div className="c5k-calc-keys" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} className="c5k-calc-key" />
              ))}
            </div>
          </button>
        )}
      </div>

      {/* MOBILE IPHONE ONE-THUMB QUICK DOCK (Visible only on narrow mobile portrait!) */}
      <div className="c5k-mobile-dock mobile-only">
        {activePlayer.insideLocation || topModal || statusOverlay ? (
          <div className="c5k-mobile-sheet">{renderCenterContent()}</div>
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
