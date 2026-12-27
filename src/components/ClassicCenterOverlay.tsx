import React, { useEffect } from 'react';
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

interface ClassicEventOverlayProps {
  modal: TurnEventModal;
  playerName: string;
  onDismiss: () => void;
  onReturnToMenu?: () => void;
}

/**
 * Renders authentic 1991 in-center-frame event cards:
 * - "Oh What a Weekend!" (forest-green golden banner + mint/beige checkerboard!)
 * - "Daily ☆ News" (crisp folded white broadsheet newspaper!)
 * - Wild Willy / Barrel / Diploma / Victory classic cards!
 */
export const ClassicEventOverlay: React.FC<ClassicEventOverlayProps> = ({
  modal,
  playerName,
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

  // 1. OH WHAT A WEEKEND! (Exact Checkerboard Card from 1991 original!)
  if (modal.kind === 'weekend') {
    return (
      <div className="c5k-panel c5k-weekend-card">
        <div className="c5k-weekend-banner">
          <span>Oh What a Weekend!</span>
        </div>
        <div className="c5k-weekend-checker">
          <div className="c5k-weekend-player">{playerName}</div>
          <div className="c5k-weekend-body">{modal.body}</div>
          <div className="c5k-weekend-cost">
            {typeof modal.cost === 'number' && modal.cost > 0
              ? `You spent $${modal.cost}.`
              : typeof modal.gain === 'number' && modal.gain > 0
              ? `You earned $${modal.gain}!`
              : 'No extra cost this weekend!'}
            {typeof modal.happinessDelta === 'number' && modal.happinessDelta !== 0 && (
              <span className="c5k-weekend-hap">
                {' '}
                ({modal.happinessDelta > 0 ? `+${modal.happinessDelta}` : modal.happinessDelta}{' '}
                Happiness)
              </span>
            )}
          </div>
        </div>
        <div className="c5k-footer-bar c5k-footer-over">
          <span />
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onDismiss}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // 2. DAILY ☆ NEWS (Exact Folded Newspaper from 1991 original!)
  if (modal.kind === 'newspaper' || modal.kind === 'crash') {
    return (
      <div className="c5k-panel c5k-newspaper-card">
        <div className="c5k-news-sheet">
          <div className="c5k-news-masthead">
            <span>Daily</span>
            <span className="c5k-news-star">☆</span>
            <span>News</span>
          </div>
          <div className="c5k-news-headline">{modal.title}</div>
          <div className="c5k-news-columns">
            <p>{modal.body}</p>
          </div>
          {typeof modal.cost === 'number' && modal.cost > 0 && (
            <div className="c5k-news-impact">Market impact: -${modal.cost}</div>
          )}
          <div className="c5k-news-broadsheet" aria-hidden="true">
            <div className="c5k-news-col">
              <span className="c5k-news-subhead">LOCAL BRIEF</span>
              <div className="c5k-news-line" />
              <div className="c5k-news-line short" />
              <div className="c5k-news-line" />
              <div className="c5k-news-line" />
              <div className="c5k-news-line short" />
            </div>
            <div className="c5k-news-col">
              <span className="c5k-news-subhead">MARKET WATCH</span>
              <div className="c5k-news-line" />
              <div className="c5k-news-line" />
              <div className="c5k-news-line short" />
              <div className="c5k-news-line" />
              <div className="c5k-news-line" />
            </div>
            <div className="c5k-news-col">
              <span className="c5k-news-subhead">CLASSIFIEDS</span>
              <div className="c5k-news-line short" />
              <div className="c5k-news-line" />
              <div className="c5k-news-line" />
              <div className="c5k-news-line short" />
              <div className="c5k-news-line" />
            </div>
          </div>
        </div>
        <div className="c5k-footer-bar c5k-footer-over">
          <span />
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onDismiss}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // 3. OTHER CLASSIC CARDS (Wild Willy, Barrel, Diploma, Lottery, Victory!)
  return (
    <div className="c5k-panel c5k-event-generic">
      <div className={`c5k-banner ${modal.kind === 'victory' ? 'c5k-banner-emp' : 'c5k-banner-rent'}`}>
        {modal.title}
      </div>
      <div className="c5k-event-generic-body">
        {modal.portrait && (
          <img src={modal.portrait} alt={modal.title} className="c5k-event-portrait" />
        )}
        <p className="c5k-event-text">{modal.body}</p>
        <div className="c5k-event-pills">
          {typeof modal.cost === 'number' && modal.cost > 0 && (
            <span className="c5k-tag c5k-tag-red mono">-${modal.cost}</span>
          )}
          {typeof modal.gain === 'number' && modal.gain > 0 && (
            <span className="c5k-tag c5k-tag-green mono">+${modal.gain}</span>
          )}
          {typeof modal.hoursLost === 'number' && modal.hoursLost > 0 && (
            <span className="c5k-tag c5k-tag-amber mono">-{modal.hoursLost} Hours</span>
          )}
          {typeof modal.happinessDelta === 'number' && modal.happinessDelta !== 0 && (
            <span className={`c5k-tag mono ${modal.happinessDelta > 0 ? 'c5k-tag-green' : 'c5k-tag-red'}`}>
              {modal.happinessDelta > 0 ? `+${modal.happinessDelta}` : modal.happinessDelta} Happiness
            </span>
          )}
        </div>
      </div>
      <div className="c5k-footer-bar">
        {modal.kind === 'victory' && onReturnToMenu ? (
          <button type="button" className="c5k-btn" onClick={onReturnToMenu}>
            MAIN MENU
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="c5k-btn c5k-btn-done" onClick={onDismiss}>
          DONE
        </button>
      </div>
    </div>
  );
};

interface ClassicStatusSheetProps {
  state: GameState;
  mode: 'stats' | 'goals';
  onSwitchMode: (mode: 'stats' | 'goals') => void;
  onClose: () => void;
}

/**
 * Authentic in-center-frame Classic Status screens:
 * - STATISTICS: Dot-matrix tractor-feed sprocket printout!
 * - GOALS: Classic 4-pillar goal progress bars for every player!
 */
export const ClassicStatusSheet: React.FC<ClassicStatusSheetProps> = ({
  state,
  mode,
  onSwitchMode,
  onClose,
}) => {
  const ed = EDITIONS[state.edition];
  const active = state.players[state.currentPlayerIndex];

  if (mode === 'stats') {
    const stockVal = getStockPortfolioValue(active, state.stocks);
    const goodsVal = getDurablesAssetValue(active);
    const foodCap = getFoodStorageCapacity(active);
    const bestOutfit = getBestClothingTier(active);

    return (
      <div className="c5k-panel c5k-dotmatrix">
        <div className="c5k-sprocket left" aria-hidden="true" />
        <div className="c5k-sprocket right" aria-hidden="true" />

        <div className="c5k-dm-inner">
          <div className="c5k-dm-head">
            <span>S T A T I S T I C S</span>
            <button
              type="button"
              className="c5k-mini-btn is-green"
              onClick={() => onSwitchMode('goals')}
            >
              View Goals (F6)
            </button>
          </div>

          <div className="c5k-dm-box">
            <div className="c5k-dm-player">{active.name} — Week #{state.week}</div>
            <div className="c5k-dm-grid mono">
              <div>Job: {active.job ? `${active.job.title} ($${active.job.wage}/hr)` : 'Unemployed'}</div>
              <div>Home: {active.apartment === 'security' ? 'Le Security' : 'Low-Cost Apts'}</div>
              <div>Cash: ${active.cash.toLocaleString()}</div>
              <div>Savings: ${active.bankBalance.toLocaleString()}</div>
              <div>Stocks: ${stockVal.toLocaleString()}</div>
              <div>Total Goods: ${goodsVal.toLocaleString()}</div>
              <div>Rent Owed: ${active.rentDebt}</div>
              <div>Loan Balance: ${active.loanDebt}</div>
              <div>Experience: {active.experience}</div>
              <div>Dependability: {active.dependability}</div>
              <div>Happiness: {active.happiness}/100</div>
              <div>Relaxation: {active.relaxation}/50</div>
              <div>Outfit: {bestOutfit === 'none' ? 'BARREL!' : bestOutfit.toUpperCase()}</div>
              <div>Fresh Food: {active.freshFood}w {foodCap > 0 ? `/ ${foodCap}w` : '(No Fridge)'}</div>
            </div>
            <div className="c5k-dm-footer-lists">
              <div>
                <strong>Degrees ({active.degrees.length}/11):</strong>{' '}
                {active.degrees.length === 0
                  ? 'None'
                  : active.degrees.map((d) => ed.degrees[d].shortName).join(', ')}
              </div>
              <div>
                <strong>Possessions ({active.durables.length}):</strong>{' '}
                {active.durables.length === 0
                  ? 'None'
                  : active.durables.map((d) => ed.durables[d.id].name).join(', ')}
              </div>
            </div>
          </div>

          <div className="c5k-footer-bar">
            <span />
            <button type="button" className="c5k-btn c5k-btn-done" onClick={onClose}>
              DONE
            </button>
          </div>
        </div>
      </div>
    );
  }

  // GOALS BAR CHART (Classic blue Goals Progress board!)
  return (
    <div className="c5k-panel c5k-goals-board">
      <div className="c5k-goals-head">
        <span className="c5k-goals-title">G O A L S &nbsp;&nbsp; P R O G R E S S</span>
        <button
          type="button"
          className="c5k-mini-btn"
          onClick={() => onSwitchMode('stats')}
        >
          Statistics (F4)
        </button>
      </div>

      <div className="c5k-scroll-area c5k-goals-list">
        {state.players.map((p) => {
          const prog = getGoalProgress(p, state.stocks);
          const pillars = [
            { label: '💵 Wealth', val: prog.values.wealth, goal: p.goals.wealth, pct: prog.percents.wealth, col: '#16a34a' },
            { label: '😊 Happy', val: prog.values.happiness, goal: p.goals.happiness, pct: prog.percents.happiness, col: '#f59e0b' },
            { label: '🎓 Educ.', val: prog.values.education, goal: p.goals.education, pct: prog.percents.education, col: '#2563eb' },
            { label: '💼 Career', val: prog.values.career, goal: p.goals.career, pct: prog.percents.career, col: '#9333ea' },
          ];
          return (
            <div key={p.id} className="c5k-goal-player-card">
              <div className="c5k-goal-player-top">
                <strong>
                  {p.name} {p.hasWon ? '🏆' : ''}
                </strong>
                <span className="mono">
                  ${prog.liquidAssets.toLocaleString()} Net • {prog.overallPct}% Total
                </span>
              </div>
              <div className="c5k-goal-bars">
                {pillars.map((b) => (
                  <div key={b.label} className="c5k-goal-bar-item">
                    <div className="c5k-goal-bar-head">
                      <span>{b.label}</span>
                      <span className="mono">
                        {b.val}/{b.goal}
                      </span>
                    </div>
                    <div className="c5k-goal-track">
                      <div className="c5k-goal-fill" style={{ width: `${b.pct}%`, background: b.col }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="c5k-footer-bar">
        <span />
        <button type="button" className="c5k-btn c5k-btn-done" onClick={onClose}>
          DONE
        </button>
      </div>
    </div>
  );
};
