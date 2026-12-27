import React, { useEffect } from 'react';
import { Award, Newspaper, Sparkles, Sun, TrendingDown, TrendingUp } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { EDITIONS } from '../game/editions';
import {
  getBestClothingTier,
  getDurablesAssetValue,
  getFoodStorageCapacity,
  getGoalProgress,
  getStockPortfolioValue,
} from '../game/engine';
import type { GameState, TurnEventModal } from '../game/types';

interface ModernEventOverlayProps {
  modal: TurnEventModal;
  playerName: string;
  economyReading: number;
  stockTip: string;
  onDismiss: () => void;
  onReturnToMenu?: () => void;
}

/**
 * Apple Arcade / Modern 5K in-frame event overlays:
 * - Sunlit Coastal Weekend Postcard
 * - The Fast Lane Morning Brief (Editorial Financial Digest + Market Tip)
 * - Victory / Diploma / Porch Pirate Phil / Laundry Crisis modern frosted cards
 */
export const ModernEventOverlay: React.FC<ModernEventOverlayProps> = ({
  modal,
  playerName,
  economyReading,
  stockTip,
  onDismiss,
  onReturnToMenu,
}) => {
  useEffect(() => {
    switch (modal.kind) {
      case 'weekend':
        soundEngine.playSfx('weekend');
        break;
      case 'wild_willy':
        soundEngine.playSfx('willy');
        break;
      case 'lottery':
        soundEngine.playSfx('lottery');
        break;
      case 'barrel':
        soundEngine.playSfx('barrel');
        break;
      case 'diploma':
        soundEngine.playSfx('graduate');
        break;
      case 'crash':
        soundEngine.playSfx('crash');
        break;
      case 'victory':
        soundEngine.playSfx('victory');
        break;
      case 'newspaper':
        soundEngine.playSfx('newspaper');
        break;
      default:
        soundEngine.playSfx('click');
    }
  }, [modal.id, modal.kind]);

  // 1. SUNLIT MODERN WEEKEND POSTCARD
  if (modal.kind === 'weekend') {
    return (
      <div className="m5k-panel m5k-weekend-card">
        <div className="m5k-weekend-head">
          <span className="m5k-weekend-kicker">
            <Sun size={15} /> WEEKEND RECAP
          </span>
          <span className="m5k-weekend-stamp">POSTCARD</span>
        </div>
        <div className="m5k-weekend-body-wrap">
          <div className="m5k-weekend-who">{playerName}</div>
          {modal.title && <div className="m5k-weekend-title">{modal.title}</div>}
          <div className="m5k-weekend-quote">{modal.body}</div>
          <div className="m5k-weekend-pills">
            {typeof modal.cost === 'number' && modal.cost > 0 ? (
              <span className="m5k-chip is-cost mono">Spent ${modal.cost}</span>
            ) : typeof modal.gain === 'number' && modal.gain > 0 ? (
              <span className="m5k-chip is-gain mono">Earned +${modal.gain}</span>
            ) : (
              <span className="m5k-chip is-neutral">Zero Extra Spend</span>
            )}
            {typeof modal.happinessDelta === 'number' && modal.happinessDelta !== 0 && (
              <span className={`m5k-chip ${modal.happinessDelta > 0 ? 'is-gain' : 'is-cost'}`}>
                {modal.happinessDelta > 0 ? `+${modal.happinessDelta}` : modal.happinessDelta} Happiness
              </span>
            )}
          </div>
        </div>
        <div className="m5k-footer-bar">
          <span className="m5k-footer-hint">Press Esc or click Continue</span>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onDismiss}>
            Continue
          </button>
        </div>
      </div>
    );
  }

  // 2. THE FAST LANE MORNING BRIEF (Editorial Financial Digest)
  if (modal.kind === 'newspaper' || modal.kind === 'crash') {
    const econPct = Math.round((1 + economyReading / 60) * 100);
    const econUp = economyReading >= 0;
    return (
      <div className="m5k-panel m5k-brief-card">
        <div className="m5k-brief-masthead">
          <div className="m5k-brief-brand">
            <Newspaper size={16} />
            <span>THE FAST LANE MORNING BRIEF</span>
          </div>
          <span className={`m5k-chip mono ${econUp ? 'is-gain' : 'is-cost'}`}>
            {econUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />} Economy {econPct}%
          </span>
        </div>

        <div className="m5k-brief-content">
          <h3 className="m5k-brief-headline">{modal.title}</h3>
          <p className="m5k-brief-copy">{modal.body}</p>
          {typeof modal.cost === 'number' && modal.cost > 0 && (
            <div className="m5k-brief-alert">Market impact: -${modal.cost}</div>
          )}
          {stockTip && (
            <div className="m5k-brief-tip">
              <strong>MARKET DESK SIGNAL:</strong> {stockTip}
            </div>
          )}
        </div>

        <div className="m5k-footer-bar">
          <span className="m5k-footer-hint">Press Esc to close briefing</span>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onDismiss}>
            Got It
          </button>
        </div>
      </div>
    );
  }

  // 3. GENERIC MODERN EVENT / DIPLOMA / PORCH PIRATE / VICTORY
  return (
    <div className="m5k-panel m5k-event-card">
      <div className="m5k-banner m5k-banner-navy">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {modal.kind === 'victory' ? <Award size={16} /> : <Sparkles size={15} />}
          {modal.title}
        </span>
      </div>
      <div className="m5k-event-body">
        {modal.portrait && <img src={modal.portrait} alt={modal.title} className="m5k-event-portrait" />}
        {modal.subtitle && <div className="m5k-event-sub">{modal.subtitle}</div>}
        <p className="m5k-event-text">{modal.body}</p>
        <div className="m5k-weekend-pills">
          {typeof modal.cost === 'number' && modal.cost > 0 && (
            <span className="m5k-chip is-cost mono">-${modal.cost}</span>
          )}
          {typeof modal.gain === 'number' && modal.gain > 0 && (
            <span className="m5k-chip is-gain mono">+${modal.gain}</span>
          )}
          {typeof modal.happinessDelta === 'number' && modal.happinessDelta !== 0 && (
            <span className={`m5k-chip ${modal.happinessDelta > 0 ? 'is-gain' : 'is-cost'}`}>
              {modal.happinessDelta > 0 ? `+${modal.happinessDelta}` : modal.happinessDelta} Happiness
            </span>
          )}
          {typeof modal.hoursLost === 'number' && modal.hoursLost > 0 && (
            <span className="m5k-chip is-cost mono">-{modal.hoursLost}h</span>
          )}
        </div>
      </div>
      <div className="m5k-footer-bar">
        {modal.kind === 'victory' && onReturnToMenu ? (
          <button type="button" className="m5k-btn m5k-btn-ghost" onClick={onReturnToMenu}>
            Main Menu
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="m5k-btn m5k-btn-primary" onClick={onDismiss}>
          {modal.kind === 'victory' ? 'Keep Playing' : 'Continue'}
        </button>
      </div>
    </div>
  );
};

interface ModernStatusSheetProps {
  state: GameState;
  mode: 'stats' | 'goals';
  onSwitchMode: (mode: 'stats' | 'goals') => void;
  onClose: () => void;
}

/**
 * Modern 5K In-Frame Financial Telemetry (`F4`) & Goals Tracker (`F6`).
 */
export const ModernStatusSheet: React.FC<ModernStatusSheetProps> = ({
  state,
  mode,
  onSwitchMode,
  onClose,
}) => {
  const ed = EDITIONS[state.edition];
  const player = state.players[state.currentPlayerIndex];
  const stockVal = getStockPortfolioValue(player, state.stocks);
  const durablesVal = getDurablesAssetValue(player);
  const netWorth = player.cash + player.bankBalance + stockVal - player.loanDebt;
  const foodCap = getFoodStorageCapacity(player);
  const outfit = getBestClothingTier(player);

  if (mode === 'stats') {
    return (
      <div className="m5k-panel m5k-telemetry-sheet">
        <div className="m5k-sheet-head">
          <div>
            <div className="m5k-sheet-title">PORTFOLIO &amp; STATUS</div>
            <div className="m5k-sheet-sub">
              {player.name} • Week {state.week} • Net Worth <strong className="mono">${netWorth.toLocaleString()}</strong>
            </div>
          </div>
          <button type="button" className="m5k-mini-btn is-teal" onClick={() => onSwitchMode('goals')}>
            Goals (F6)
          </button>
        </div>

        <div className="m5k-telemetry-body">
          <div className="m5k-kpi-grid">
            <div className="m5k-kpi-card">
              <span>Role</span>
              <strong>{player.job ? `${player.job.title} ($${player.job.wage}/hr)` : 'Seeking Role'}</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Residence</span>
              <strong>{player.apartment === 'security' ? 'Skyline Suites' : 'Micro-Lofts'}</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Cash / Vault</span>
              <strong className="mono">${player.cash.toLocaleString()} / ${player.bankBalance.toLocaleString()}</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Markets / Gear</span>
              <strong className="mono">${stockVal.toLocaleString()} / ${durablesVal.toLocaleString()}</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Exp / Dependability</span>
              <strong className="mono">{player.experience} / {player.dependability}</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Happiness / Recharge</span>
              <strong className="mono">{player.happiness}/100 • {player.relaxation}/50</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Wardrobe / Meals</span>
              <strong>{outfit.toUpperCase()} • {player.freshFood}/{foodCap}w</strong>
            </div>
            <div className="m5k-kpi-card">
              <span>Lease / Credit Debt</span>
              <strong className="mono">${player.rentDebt} / ${player.loanDebt}</strong>
            </div>
          </div>

          <div className="m5k-inventory-strip">
            <div>
              <strong>Credentials ({player.degrees.length}/11):</strong>{' '}
              {player.degrees.length > 0 ? player.degrees.map((d) => ed.degrees[d].shortName).join(', ') : 'None yet'}
            </div>
            <div>
              <strong>Home Tech ({player.durables.length}):</strong>{' '}
              {player.durables.length > 0 ? player.durables.map((d) => ed.durables[d.id].name).join(', ') : 'None yet'}
            </div>
          </div>
        </div>

        <div className="m5k-footer-bar">
          <span className="m5k-footer-hint">Press Esc to return to city map</span>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="m5k-panel m5k-goals-sheet">
      <div className="m5k-sheet-head">
        <div>
          <div className="m5k-sheet-title">LIFE GOALS TRACKER</div>
          <div className="m5k-sheet-sub">Reach 100% in all four tracks to win the race</div>
        </div>
        <button type="button" className="m5k-mini-btn" onClick={() => onSwitchMode('stats')}>
          Status (F4)
        </button>
      </div>

      <div className="m5k-scroll-area m5k-goals-cards">
        {state.players.map((p) => {
          const prog = getGoalProgress(p, state.stocks);
          const rows = [
            { label: 'Wealth', val: prog.values.wealth, target: p.goals.wealth, pct: prog.percents.wealth, color: '#10b981' },
            { label: 'Happiness', val: prog.values.happiness, target: p.goals.happiness, pct: prog.percents.happiness, color: '#f59e0b' },
            { label: 'Education', val: prog.values.education, target: p.goals.education, pct: prog.percents.education, color: '#3b82f6' },
            { label: 'Career', val: prog.values.career, target: p.goals.career, pct: prog.percents.career, color: '#8b5cf6' },
          ];
          return (
            <div key={p.id} className="m5k-goal-card">
              <div className="m5k-goal-card-top">
                <strong style={{ color: p.accentColor }}>{p.name}</strong>
                <span className="mono">
                  ${prog.liquidAssets.toLocaleString()} Net • <strong>{prog.overallPct}%</strong>
                </span>
              </div>
              <div className="m5k-goal-bars">
                {rows.map((r) => (
                    <div key={r.label} className="m5k-goal-item">
                      <div className="m5k-goal-item-head">
                        <span>{r.label}</span>
                        <span className="mono">{r.val}/{r.target}</span>
                      </div>
                      <div className="m5k-goal-track">
                        <div className="m5k-goal-fill" style={{ width: `${r.pct}%`, background: r.color }} />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="m5k-footer-bar">
        <span className="m5k-footer-hint">Press Esc to close</span>
        <button type="button" className="m5k-btn m5k-btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
};
