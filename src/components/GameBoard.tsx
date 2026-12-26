import React, { useState } from 'react';
import {
  Briefcase,
  Home,
  LayoutGrid,
  List,
  Lock,
  Sparkles,
  TrendingDown,
  TrendingUp,
  FastForward,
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
import type { GameState, LocationId } from '../game/types';
import { TownClock } from './TownClock';

interface GameBoardProps {
  state: GameState;
  canAct: boolean;
  statusMessage: string;
  onSelectLocation: (locId: LocationId) => void;
  onEndTurn: () => void;
  onOpenGoals: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  canAct,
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
    const playersHere = state.players.filter((p) => p.location === locId);
    return { isMyJob, isMyHome, isClosed, isRentUrgent, isOtherApt, totalCost, playersHere };
  };

  return (
    <div>
      {/* Mobile-friendly View Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="pill pill-teal">{ed.badge}</span>
          <span className="pill">
            Month {monthNum} • Week {weekInMonth}/4
          </span>
          {isRentDueWeek(state.week) && (
            <span className="pill pill-amber">Rent Week!</span>
          )}
        </div>

        <div style={{ display: 'inline-flex', background: 'var(--bg-warm)', padding: 3, borderRadius: 10 }}>
          <button
            type="button"
            className={`btn btn-sm ${mobileView === 'board' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ padding: '5px 10px' }}
            onClick={() => setMobileView('board')}
          >
            <LayoutGrid size={14} /> Board
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mobileView === 'list' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ padding: '5px 10px' }}
            onClick={() => setMobileView('list')}
          >
            <List size={14} /> Quick List
          </button>
        </div>
      </div>

      {mobileView === 'list' ? (
        <div className="side-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 12,
              flexWrap: 'wrap',
            }}
          >
            <TownClock hoursRemaining={activePlayer.hoursRemaining} size={54} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onOpenGoals}>
                <Sparkles size={14} /> Goals
              </button>
              <button
                type="button"
                className="btn btn-amber btn-sm"
                onClick={onEndTurn}
                disabled={!canAct}
              >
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
                  className={`board-tile ${activePlayer.location === locId ? 'is-here' : ''} ${
                    meta.isClosed || meta.isOtherApt ? 'is-closed' : ''
                  } ${meta.isRentUrgent ? 'is-urgent' : ''}`}
                  style={{ minHeight: 108 }}
                  disabled={!canAct}
                  onClick={() => onSelectLocation(locId)}
                >
                  <img className="board-tile-img" src={loc.image} alt={loc.name} loading="lazy" />
                  <div className="board-tile-scrim" />
                  <div className="board-tile-badges">
                    <div>
                      {meta.isMyJob && <span className="tile-tag work">WORK</span>}
                      {meta.isMyHome && <span className="tile-tag home">HOME</span>}
                      {meta.isRentUrgent && <span className="tile-tag rent">RENT DUE</span>}
                      {meta.isClosed && <span className="tile-tag closed">CLOSED</span>}
                    </div>
                    {state.rules.showTravelPreview && !meta.isClosed && !meta.isOtherApt && (
                      <span className="tile-tag mono">{meta.totalCost}h</span>
                    )}
                  </div>
                  <div className="board-tile-label">
                    <div className="name" style={{ fontSize: '0.82rem' }}>{loc.shortName}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="board-frame">
          <div className="board-grid">
            {ed.locationOrder.map((locId) => {
              const loc = ed.locations[locId];
              const meta = renderTileMeta(locId);
              return (
                <button
                  key={locId}
                  type="button"
                  style={{ gridArea: loc.gridArea }}
                  className={`board-tile ${activePlayer.location === locId ? 'is-here' : ''} ${
                    meta.isClosed || meta.isOtherApt ? 'is-closed' : ''
                  } ${meta.isRentUrgent ? 'is-urgent' : ''}`}
                  disabled={!canAct}
                  onMouseEnter={() => setHoveredLoc(locId)}
                  onMouseLeave={() => setHoveredLoc(null)}
                  onClick={() => onSelectLocation(locId)}
                  aria-label={`${loc.name}${meta.isClosed ? ' (closed)' : ''}`}
                >
                  <img className="board-tile-img" src={loc.image} alt={loc.name} />
                  <div className="board-tile-scrim" />

                  <div className="board-tile-badges">
                    <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                      {meta.isMyJob && (
                        <span className="tile-tag work">
                          <Briefcase size={10} style={{ display: 'inline', verticalAlign: '-1px' }} /> JOB
                        </span>
                      )}
                      {meta.isMyHome && (
                        <span className="tile-tag home">
                          <Home size={10} style={{ display: 'inline', verticalAlign: '-1px' }} /> HOME
                        </span>
                      )}
                      {meta.isRentUrgent && <span className="tile-tag rent">DUE</span>}
                      {meta.isClosed && (
                        <span className="tile-tag closed">
                          <Lock size={9} style={{ display: 'inline', verticalAlign: '-1px' }} /> WK {Math.ceil(state.week / 4) * 4}
                        </span>
                      )}
                    </div>

                    {state.rules.showTravelPreview && !meta.isClosed && !meta.isOtherApt && (
                      <span className="tile-tag mono">{meta.totalCost}h</span>
                    )}
                  </div>

                  {meta.playersHere.length > 0 && (
                    <div className="tile-tokens">
                      {meta.playersHere.map((p) => {
                        const wearingBarrel = getBestClothingTier(p) === 'none';
                        return (
                          <div
                            key={p.id}
                            className={`pawn-token ${p.id === activePlayer.id ? 'active-pawn' : ''}`}
                            style={{ borderColor: p.accentColor }}
                            title={`${p.name}${wearingBarrel ? ' (Wearing a Barrel!)' : ''}`}
                          >
                            <img
                              src={
                                wearingBarrel
                                  ? '/assets/portraits/barrel_oops.webp'
                                  : `/assets/portraits/${p.avatarId}.webp`
                              }
                              alt={p.name}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="board-tile-label">
                    <div className="name">{loc.shortName}</div>
                    <div className="sub">{loc.tagline.slice(0, 34)}…</div>
                  </div>
                </button>
              );
            })}

            {/* Center Sunlit Park Plaza */}
            <div className="board-center">
              <img
                className="board-center-bg"
                src={ed.boardCenterImage}
                alt={`${ed.title} central town park`}
              />
              <div className="board-center-scrim" />

              <div className="board-center-top">
                <div className="plaza-badge">
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--ink-soft)', textTransform: 'uppercase' }}>
                    Economy Index
                  </div>
                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontWeight: 800,
                      fontSize: '0.92rem',
                      color: econPositive ? 'var(--sage)' : 'var(--crimson)',
                    }}
                  >
                    {econPositive ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                    {econPct}%
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-amber btn-sm"
                  onClick={onEndTurn}
                  disabled={!canAct}
                  title="End your week early"
                >
                  <FastForward size={14} /> End Week
                </button>
              </div>

              <div className="board-center-middle">
                <div className="clock-plaza-wrap">
                  <TownClock
                    hoursRemaining={activePlayer.hoursRemaining}
                    previewCost={previewCost}
                    size={58}
                  />
                  <div className="desktop-only" style={{ textAlign: 'left', maxWidth: 165 }}>
                    <div className="display" style={{ fontWeight: 800, fontSize: '0.96rem', lineHeight: 1.1 }}>
                      Week {state.week}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      {canAct
                        ? 'Tap any building around the square to visit.'
                        : `Waiting for ${activePlayer.name}…`}
                    </div>
                  </div>
                </div>
              </div>

              <div className="board-center-bottom">
                <div className="center-toast">{statusMessage}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
