import React, { useState } from 'react';
import {
  FastForward,
  LayoutGrid,
  List,
  Lock,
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
import type { GameState, LocationId, PlayerState } from '../game/types';
import { BuildingIcon } from './BuildingIcon';
import { TownClock } from './TownClock';

interface GameBoardProps {
  state: GameState;
  canAct: boolean;
  walkingLoc?: LocationId | null;
  statusMessage: string;
  onSelectLocation: (locId: LocationId) => void;
  onEndTurn: () => void;
  onOpenGoals: () => void;
}

const PAWN_COLORS: Record<string, string> = {
  '#0f6b64': '#0d9488',
  '#be123c': '#e11d48',
  '#b4690e': '#d97706',
  '#1d4ed8': '#2563eb',
};

function getPawnInitials(player: PlayerState): string {
  const parts = player.name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return player.name.slice(0, 2).toUpperCase();
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  canAct,
  walkingLoc,
  statusMessage,
  onSelectLocation,
  onEndTurn,
  onOpenGoals,
}) => {
  const [hoveredLoc, setHoveredLoc] = useState<LocationId | null>(null);
  const [mobileView, setMobileView] = useState<'board' | 'list'>('board');

  const ed = EDITIONS[state.edition];
  const activePlayer = getActivePlayer(state);
  const myHome = getApartmentLocation(activePlayer.apartment);
  const activeVisualLoc = walkingLoc || activePlayer.location;

  const previewCost =
    hoveredLoc && state.rules.showTravelPreview && canAct && !activePlayer.insideLocation
      ? Math.min(activePlayer.hoursRemaining, getTravelHours(activePlayer.location, hoveredLoc) + 2)
      : 0;

  const econPct = Math.round((1 + state.economyReading / 60) * 100);
  const econPositive = state.economyReading >= 0;
  const monthNum = Math.ceil(state.week / 4);
  const weekInMonth = ((state.week - 1) % 4) + 1;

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

    const playersHere = state.players.filter((p) => {
      const loc = p.id === activePlayer.id ? activeVisualLoc : p.location;
      return loc === locId;
    });

    let badgeText = '';
    if (isMyJob) badgeText = 'JOB';
    else if (isMyHome) badgeText = 'HOME';
    else if (isRentUrgent) badgeText = 'DUE';
    else if (isClosed) badgeText = `WK ${Math.ceil(state.week / 4) * 4}`;

    return { isMyJob, isMyHome, isClosed, isRentUrgent, isOtherApt, totalCost, playersHere, badgeText };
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
            <LayoutGrid size={13} /> Board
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
              const isHere = activeVisualLoc === locId;
              return (
                <button
                  key={locId}
                  type="button"
                  className={`board-tile ${isHere ? 'is-here' : ''} ${
                    meta.isClosed || meta.isOtherApt ? 'is-closed' : ''
                  } ${meta.isRentUrgent ? 'is-urgent' : ''}`}
                  style={{ minHeight: 74 }}
                  disabled={!canAct}
                  onClick={() => onSelectLocation(locId)}
                >
                  <div className="tile-awning" style={{ background: loc.accent }}>
                    <span>{meta.badgeText || (isHere ? 'HERE' : '')}</span>
                    {state.rules.showTravelPreview && !meta.isClosed && !meta.isOtherApt && (
                      <span className="tile-hours mono">{meta.totalCost}h</span>
                    )}
                  </div>
                  <div className="tile-body" style={{ flexDirection: 'row', justifyContent: 'flex-start', padding: '6px 8px', gap: 8 }}>
                    <BuildingIcon locationId={locId} size={30} />
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div className="tile-title" style={{ fontSize: '0.78rem' }}>{loc.shortName}</div>
                      {isHere && <span className="pill pill-teal" style={{ marginTop: 2 }}>You are here</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={`board-frame ${state.edition === 'modern' ? 'modern-theme' : ''}`}>
          <div className="board-grid">
            {ed.locationOrder.map((locId) => {
              const loc = ed.locations[locId];
              const meta = renderTileMeta(locId);
              const isHere = activeVisualLoc === locId;

              return (
                <button
                  key={locId}
                  type="button"
                  style={{ gridArea: loc.gridArea }}
                  className={`board-tile ${isHere ? 'is-here' : ''} ${
                    walkingLoc === locId ? 'is-walking' : ''
                  } ${meta.isClosed || meta.isOtherApt ? 'is-closed' : ''} ${
                    meta.isRentUrgent ? 'is-urgent' : ''
                  }`}
                  disabled={!canAct}
                  onMouseEnter={() => setHoveredLoc(locId)}
                  onMouseLeave={() => setHoveredLoc(null)}
                  onClick={() => onSelectLocation(locId)}
                  aria-label={`${loc.name}${meta.isClosed ? ' (closed)' : ''}`}
                >
                  <div className="tile-awning" style={{ background: meta.isClosed ? '#57534e' : loc.accent }}>
                    <span>
                      {meta.isClosed && <Lock size={9} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 2 }} />}
                      {meta.badgeText}
                    </span>
                    {state.rules.showTravelPreview && !meta.isClosed && !meta.isOtherApt && (
                      <span className="tile-hours mono">{meta.totalCost}h</span>
                    )}
                  </div>

                  <div className="tile-body">
                    <BuildingIcon locationId={locId} size={36} />
                    <div className="tile-title">{loc.shortName}</div>
                  </div>

                  {/* Oversized, unmistakable high-contrast player game pieces */}
                  {meta.playersHere.length > 0 && (
                    <div className="tile-tokens">
                      {meta.playersHere.map((p) => {
                        const isActive = p.id === activePlayer.id;
                        const wearingBarrel = getBestClothingTier(p) === 'none';
                        const bg = PAWN_COLORS[p.accentColor] || p.accentColor || '#0d9488';
                        return (
                          <div
                            key={p.id}
                            className={`pawn-marble ${isActive ? 'active-pawn' : ''}`}
                            style={{ background: wearingBarrel ? '#92400e' : bg }}
                            title={`${p.name}${wearingBarrel ? ' (Wearing a Barrel!)' : ''}`}
                          >
                            <span>{wearingBarrel ? '🛢' : getPawnInitials(p)}</span>
                            {isActive && (
                              <span className="pawn-tag">
                                {p.isAI ? p.name.slice(0, 5).toUpperCase() : 'YOU'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}

            {/* Clean Classic Center Plaza */}
            <div className={`board-center ${state.edition === 'modern' ? 'modern-center' : ''}`}>
              <div className="board-center-top">
                <span
                  className={`pill mono center-econ-pill ${econPositive ? 'pill-sage' : 'pill-crimson'}`}
                  title="Economy price & wage multiplier"
                >
                  {econPositive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  Econ {econPct}%
                </span>

                <button
                  type="button"
                  className="btn btn-amber btn-xs center-end-btn"
                  onClick={onEndTurn}
                  disabled={!canAct}
                >
                  <FastForward size={13} /> End Wk
                </button>
              </div>

              <div className="center-clock-stage">
                <TownClock
                  className="center-town-clock"
                  hoursRemaining={activePlayer.hoursRemaining}
                  previewCost={previewCost}
                  size={54}
                />
                <div className="desktop-only center-week-meta">
                  <div className="display center-week-title">
                    Week {state.week}
                  </div>
                  <div className="center-week-hint">
                    {walkingLoc
                      ? `Walking to ${ed.locations[walkingLoc].shortName}…`
                      : canAct
                      ? 'Click any building to walk there.'
                      : `Waiting for ${activePlayer.name}…`}
                  </div>
                </div>
              </div>

              <div className="center-toast">{statusMessage}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
