import React, { useState } from 'react';
import {
  FastForward,
  Gauge,
  LayoutGrid,
  List,
  Lock,
  SkipForward,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { EDITIONS } from '../game/editions';
import {
  getActivePlayer,
  getApartmentLocation,
  getBestClothingTier,
  getTravelHours,
  isRentDueWeek,
  isRentOfficeOpen,
} from '../game/engine';
import {
  getPlayerSpriteUrl,
  getStandingOffset,
  SIDEWALK_COORDS,
} from '../game/townPath';
import type { GameState, LocationId } from '../game/types';
import { TownClock } from './TownClock';

export interface LiveActorMotion {
  playerId: string;
  x: number;
  y: number;
  facingLeft: boolean;
  isWalking: boolean;
  activeLocation: LocationId;
  bubbleText?: string | null;
}

export interface LiveAIPlaybackControls {
  aiName: string;
  speed: 1 | 2;
  onToggleSpeed: () => void;
  onSkip: () => void;
}

interface GameBoardProps {
  state: GameState;
  canAct: boolean;
  actorMotion?: LiveActorMotion | null;
  aiPlayback?: LiveAIPlaybackControls | null;
  statusMessage: string;
  interiorOverlay?: React.ReactNode;
  onSelectLocation: (locId: LocationId) => void;
  onEndTurn: () => void;
  onOpenGoals: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  canAct,
  actorMotion,
  aiPlayback,
  statusMessage,
  interiorOverlay,
  onSelectLocation,
  onEndTurn,
  onOpenGoals,
}) => {
  const [hoveredLoc, setHoveredLoc] = useState<LocationId | null>(null);
  const [mobileView, setMobileView] = useState<'board' | 'list'>('board');

  const ed = EDITIONS[state.edition];
  const activePlayer = getActivePlayer(state);
  const myHome = getApartmentLocation(activePlayer.apartment);

  const previewCost =
    hoveredLoc && state.rules.showTravelPreview && canAct && !activePlayer.insideLocation && !aiPlayback
      ? Math.min(activePlayer.hoursRemaining, getTravelHours(activePlayer.location, hoveredLoc) + 2)
      : 0;

  const econPct = Math.round((1 + state.economyReading / 60) * 100);
  const econPositive = state.economyReading >= 0;
  const monthNum = Math.ceil(state.week / 4);
  const weekInMonth = ((state.week - 1) % 4) + 1;

  // Group non-moving players by location so shared curbs space figurines cleanly side-by-side
  const staticGroups = new Map<LocationId, string[]>();
  for (const p of state.players) {
    if (actorMotion && actorMotion.playerId === p.id) continue;
    const arr = staticGroups.get(p.location) || [];
    arr.push(p.id);
    staticGroups.set(p.location, arr);
  }

  const renderTileMeta = (locId: LocationId) => {
    const isMyJob = activePlayer.job?.locationId === locId;
    const isMyHome = myHome === locId;
    const isClosed = locId === 'rent_office' && !isRentOfficeOpen(state, activePlayer);
    const isRentUrgent =
      locId === 'rent_office' &&
      !isClosed &&
      ((isRentDueWeek(state.week) && activePlayer.rentPaidMonthsAhead === 0) ||
        activePlayer.rentExtensionActive ||
        activePlayer.rentDebt > 0);
    const isOtherApt =
      (locId === 'low_cost_housing' && activePlayer.apartment !== 'low_cost') ||
      (locId === 'security_apts' && activePlayer.apartment !== 'security');
    const travel = getTravelHours(activePlayer.location, locId);
    const totalCost = travel + 2;

    const isFocusedByMotion = actorMotion?.activeLocation === locId;
    const isHere = actorMotion
      ? isFocusedByMotion
      : activePlayer.location === locId;

    let badgeText = '';
    if (isMyJob) badgeText = 'JOB';
    else if (isMyHome) badgeText = 'HOME';
    else if (isRentUrgent) badgeText = 'DUE';
    else if (isClosed) badgeText = `WK ${Math.ceil(state.week / 4) * 4}`;

    return {
      isMyJob,
      isMyHome,
      isClosed,
      isRentUrgent,
      isOtherApt,
      totalCost,
      isHere,
      isFocusedByMotion,
      badgeText,
    };
  };

  return (
    <div className="board-stage">
      {/* Slim Top Strip */}
      <div
        className="board-strip"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6,
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="pill pill-teal">{ed.badge}</span>
          <span className="pill">
            Mo {monthNum} • Wk {weekInMonth}/4
          </span>
          {isRentDueWeek(state.week) && <span className="pill pill-amber">Rent Week!</span>}
          {aiPlayback && (
            <span className="pill pill-amber">
              {aiPlayback.aiName}&apos;s Turn Live
            </span>
          )}
        </div>

        <div
          className="mobile-only-flex"
          style={{ display: 'inline-flex', background: 'var(--bg-warm)', padding: 2, borderRadius: 9 }}
        >
          <button
            type="button"
            className={`btn btn-xs ${mobileView === 'board' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMobileView('board')}
          >
            <LayoutGrid size={13} /> Town
          </button>
          <button
            type="button"
            className={`btn btn-xs ${mobileView === 'list' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMobileView('list')}
          >
            <List size={13} /> List
          </button>
        </div>
      </div>

      {mobileView === 'list' ? (
        <div className="side-card" style={{ padding: 10 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginBottom: 10,
            }}
          >
            <TownClock hoursRemaining={activePlayer.hoursRemaining} size={48} />
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onOpenGoals}>
                <Sparkles size={14} /> Goals
              </button>
              <button type="button" className="btn btn-amber btn-sm" onClick={onEndTurn} disabled={!canAct}>
                <FastForward size={14} /> End Week
              </button>
            </div>
          </div>

          <div className="mobile-list-grid">
            {ed.locationOrder.map((locId) => {
              const loc = ed.locations[locId];
              const meta = renderTileMeta(locId);
              return (
                <button
                  key={locId}
                  type="button"
                  className={`mobile-town-card ${meta.isHere ? 'is-here' : ''} ${
                    meta.isClosed || meta.isOtherApt ? 'is-closed' : ''
                  }`}
                  disabled={!canAct}
                  onClick={() => onSelectLocation(locId)}
                >
                  <img src={loc.image} alt={loc.name} className="mobile-town-thumb" />
                  <div className="mobile-town-info">
                    <div className="mobile-town-name">{loc.shortName}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      {meta.badgeText && <span className="pill pill-amber">{meta.badgeText}</span>}
                      {state.rules.showTravelPreview && !meta.isClosed && !meta.isOtherApt && (
                        <span className="pill mono">{meta.totalCost}h</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={`board-frame diorama-frame ${state.edition === 'modern' ? 'modern-theme' : ''}`}>
          <div className="board-grid diorama-grid">
            {/* Continuous Cobblestone Street & Sidewalk Ring Overlay */}
            <svg
              className="town-street-svg"
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* Paved stone sidewalk ring hugging all 13 storefronts */}
              <rect
                x="182"
                y="238"
                width="636"
                height="524"
                rx="18"
                fill="none"
                stroke="#d9ccb0"
                strokeWidth="36"
              />
              {/* Warm sunlit cobblestone road */}
              <rect
                x="196"
                y="250"
                width="608"
                height="500"
                rx="12"
                fill="none"
                stroke="#8c8376"
                strokeWidth="16"
              />
              {/* Subtle dashed avenue lane markings */}
              <rect
                x="196"
                y="250"
                width="608"
                height="500"
                rx="12"
                fill="none"
                stroke="#f5e6be"
                strokeWidth="2.5"
                strokeDasharray="14 14"
                opacity="0.7"
              />
              {/* 4 Corner Crosswalk Stripes */}
              <g stroke="#fff8e7" strokeWidth="3" opacity="0.82">
                <line x1="210" y1="234" x2="210" y2="262" />
                <line x1="220" y1="234" x2="220" y2="262" />
                <line x1="780" y1="234" x2="780" y2="262" />
                <line x1="790" y1="234" x2="790" y2="262" />
                <line x1="210" y1="738" x2="210" y2="766" />
                <line x1="220" y1="738" x2="220" y2="766" />
                <line x1="780" y1="738" x2="780" y2="766" />
                <line x1="790" y1="738" x2="790" y2="766" />
              </g>
            </svg>

            {/* All 13 Hand-Painted Illustrated Storefront Buildings */}
            {ed.locationOrder.map((locId) => {
              const loc = ed.locations[locId];
              const meta = renderTileMeta(locId);
              const hasSmoke = locId === 'factory' || locId === 'rent_office';
              const hasNeon = locId === 'socket_city';

              return (
                <button
                  key={locId}
                  type="button"
                  style={{ gridArea: loc.gridArea }}
                  className={`board-tile diorama-tile ${meta.isHere ? 'is-here' : ''} ${
                    meta.isFocusedByMotion ? 'is-walking' : ''
                  } ${meta.isClosed || meta.isOtherApt ? 'is-closed' : ''} ${
                    meta.isRentUrgent ? 'is-urgent' : ''
                  }`}
                  disabled={!canAct}
                  onMouseEnter={() => setHoveredLoc(locId)}
                  onMouseLeave={() => setHoveredLoc(null)}
                  onClick={() => onSelectLocation(locId)}
                  aria-label={`${loc.name}${meta.isClosed ? ' (closed)' : ''}`}
                >
                  {/* Full Hand-Painted Storybook Building Art */}
                  <img
                    src={loc.image}
                    alt={loc.name}
                    className="storefront-art"
                    loading="eager"
                    draggable={false}
                  />

                  {/* Subtle Living Ambient Town Details */}
                  {hasSmoke && (
                    <div className="ambient-smoke" aria-hidden="true">
                      <span className="smoke-puff puff-1" />
                      <span className="smoke-puff puff-2" />
                      <span className="smoke-puff puff-3" />
                    </div>
                  )}
                  {hasNeon && <div className="ambient-neon-glow" aria-hidden="true" />}

                  {/* Crisp Top Corner Badges (never cluttering the storefront facade!) */}
                  <div className="storefront-badges">
                    {meta.badgeText ? (
                      <span
                        className="curb-badge"
                        style={{ background: meta.isClosed ? '#57534e' : loc.accent }}
                      >
                        {meta.isClosed && (
                          <Lock size={9} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 2 }} />
                        )}
                        {meta.badgeText}
                      </span>
                    ) : (
                      <span />
                    )}

                    {state.rules.showTravelPreview && !meta.isClosed && !meta.isOtherApt && !aiPlayback && (
                      <span className="curb-hours mono">{meta.totalCost}h</span>
                    )}
                  </div>

                  {/* Carved Wooden / Enamel Storefront Street Signplate */}
                  <div className="storefront-signplate">
                    <span className="signplate-dot" style={{ background: loc.accent }} />
                    <span className="signplate-text">{loc.shortName}</span>
                  </div>
                </button>
              );
            })}

            {/* Lush Hand-Painted Central Town Square Park & Brass Town Clock */}
            <div className={`board-center diorama-center ${state.edition === 'modern' ? 'modern-center' : ''}`}>
              <img
                src={ed.boardCenterImage}
                alt="Town Square Park"
                className="center-park-art"
                draggable={false}
              />
              {/* Soft animated sunlit cloud & fountain shimmer over the park */}
              <div className="center-park-shimmer" aria-hidden="true" />
              <div className="center-park-vignette" aria-hidden="true" />

              <div className="board-center-top">
                <span
                  className={`pill mono center-econ-pill ${econPositive ? 'pill-sage' : 'pill-crimson'}`}
                  title="Economy price & wage multiplier"
                >
                  {econPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  Econ {econPct}%
                </span>

                {aiPlayback ? (
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs center-end-btn"
                      onClick={aiPlayback.onToggleSpeed}
                      title="Toggle rival playback speed"
                    >
                      <Gauge size={13} /> {aiPlayback.speed}×
                    </button>
                    <button
                      type="button"
                      className="btn btn-amber btn-xs center-end-btn"
                      onClick={aiPlayback.onSkip}
                    >
                      <SkipForward size={13} /> Skip
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-amber btn-xs center-end-btn"
                    onClick={onEndTurn}
                    disabled={!canAct}
                  >
                    <FastForward size={13} /> End Wk
                  </button>
                )}
              </div>

              <div className={`center-clock-stage ${aiPlayback ? 'is-rival-turn' : ''}`}>
                <TownClock
                  className="center-town-clock"
                  hoursRemaining={activePlayer.hoursRemaining}
                  previewCost={previewCost}
                  size={54}
                />
                <div className="desktop-only center-week-meta">
                  <div className="display center-week-title">
                    {aiPlayback ? `${aiPlayback.aiName}'s Turn` : `Week ${state.week}`}
                  </div>
                  <div className="center-week-hint">
                    {aiPlayback
                      ? 'Watch your rival hustle around town!'
                      : actorMotion
                      ? `Walking to ${ed.locations[actorMotion.activeLocation].shortName}…`
                      : canAct
                      ? 'Click any storefront to walk there.'
                      : `Waiting for ${activePlayer.name}…`}
                  </div>
                </div>
              </div>

              <div className="center-toast">{statusMessage}</div>
            </div>

            {/* LIVE ANIMATED FULL-BODY WALKING CHARACTER FIGURINES ON THE SIDEWALK! */}
            <div className="town-actors-layer" aria-hidden="true">
              {state.players.map((p) => {
                const isMovingThisPlayer = actorMotion && actorMotion.playerId === p.id;
                const wearingBarrel = getBestClothingTier(p) === 'none';
                const spriteUrl = getPlayerSpriteUrl(p, wearingBarrel);
                const isActive = p.id === activePlayer.id;

                let x: number;
                let y: number;
                let facingLeft = false;
                let isWalking = false;
                let bubbleText: string | null = null;

                if (isMovingThisPlayer && actorMotion) {
                  x = actorMotion.x;
                  y = actorMotion.y;
                  facingLeft = actorMotion.facingLeft;
                  isWalking = actorMotion.isWalking;
                  bubbleText = actorMotion.bubbleText || null;
                } else {
                  const base = SIDEWALK_COORDS[p.location];
                  const grp = staticGroups.get(p.location) || [p.id];
                  const idx = Math.max(0, grp.indexOf(p.id));
                  const off = getStandingOffset(p.location, idx, grp.length);
                  x = base.x + off.x;
                  y = base.y + off.y;
                  // Face naturally toward the town center or right
                  facingLeft = p.location === 'factory' || p.location === 'bank' || p.location === 'blacks_market';
                }

                const labelText = p.isAI
                  ? p.name.slice(0, 6).toUpperCase()
                  : isActive
                  ? 'YOU'
                  : p.name.slice(0, 5).toUpperCase();

                return (
                  <div
                    key={p.id}
                    className={`town-actor ${isActive ? 'is-active' : ''} ${isWalking ? 'is-walking' : ''} ${
                      p.isAI ? 'is-rival' : 'is-human'
                    }`}
                    style={{
                      left: `${x}%`,
                      top: `${y}%`,
                      zIndex: isMovingThisPlayer ? 28 : isActive ? 24 : 20,
                    }}
                  >
                    {/* Live Comic Action Speech Bubble (always above head, edge-clamped so center park buttons stay clear!) */}
                    {bubbleText && (
                      <div
                        className={`actor-speech-bubble ${
                          x < 26 ? 'align-left' : x > 74 ? 'align-right' : ''
                        }`}
                      >
                        {bubbleText}
                      </div>
                    )}

                    {/* Cute Sidewalk Dust Puffs while striding */}
                    {isWalking && (
                      <div className="walk-dust">
                        <span className="dust-dot d1" />
                        <span className="dust-dot d2" />
                      </div>
                    )}

                    {/* Glowing Pedestal Ground Ring (unmistakable on iPhone!) */}
                    <div
                      className="actor-pedestal"
                      style={{
                        borderColor: p.isAI ? '#f59e0b' : isActive ? '#fde047' : p.accentColor,
                      }}
                    />

                    {/* Full-Body Hand-Painted Die-Cut Walking Figurine */}
                    <div className={`actor-sprite-wrap ${facingLeft ? 'face-left' : ''}`}>
                      <img
                        src={spriteUrl}
                        alt={p.name}
                        className="actor-sprite-img"
                        draggable={false}
                      />
                    </div>

                    {/* Bold High-Contrast Nameplate Tag */}
                    <div
                      className="actor-nameplate"
                      style={{
                        background: p.isAI ? '#92400e' : isActive ? '#0f4c45' : '#292524',
                        color: isActive || p.isAI ? '#fef08a' : '#faf5e8',
                      }}
                    >
                      {labelText}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Classic Sierra In-Town Storefront Interior (framed by the surrounding town on desktop!) */}
          {interiorOverlay}
        </div>
      )}
    </div>
  );
};
