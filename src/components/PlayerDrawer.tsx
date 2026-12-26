import React, { useState } from 'react';
import { Award, Briefcase, CheckCircle2, Heart, Package, Sparkles, TrendingUp, X } from 'lucide-react';
import { EDITIONS, STOCK_ORDER } from '../game/editions';
import {
  getBestClothingTier,
  getFoodStorageCapacity,
  getGoalProgress,
  getStockPortfolioValue,
} from '../game/engine';
import type { GameState, PlayerState } from '../game/types';

interface PlayerDrawerProps {
  state: GameState;
  initialTab?: 'goals' | 'inventory' | 'log';
  onClose: () => void;
}

export const PlayerDrawer: React.FC<PlayerDrawerProps> = ({
  state,
  initialTab = 'goals',
  onClose,
}) => {
  const [tab, setTab] = useState<'goals' | 'inventory' | 'log'>(initialTab);
  const [selectedPlayerId, setSelectedPlayerId] = useState(
    state.players[state.currentPlayerIndex].id
  );

  const ed = EDITIONS[state.edition];
  const player: PlayerState =
    state.players.find((p) => p.id === selectedPlayerId) ||
    state.players[state.currentPlayerIndex];

  const stockTotal = getStockPortfolioValue(player, state.stocks);
  const foodCap = getFoodStorageCapacity(player);
  const bestClothes = getBestClothingTier(player);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
        <div className="interior-header" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>
              Who&apos;s Winning &amp; Life Dossier
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
              Week {state.week} • {ed.title}
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        <div className="interior-body">
          <div className="tab-bar" style={{ marginBottom: 4 }}>
            <button
              type="button"
              className={`tab-btn ${tab === 'goals' ? 'active' : ''}`}
              onClick={() => setTab('goals')}
            >
              <Sparkles size={15} /> Goals Race
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'inventory' ? 'active' : ''}`}
              onClick={() => setTab('inventory')}
            >
              <Package size={15} /> Life &amp; Assets
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'log' ? 'active' : ''}`}
              onClick={() => setTab('log')}
            >
              <TrendingUp size={15} /> Town Feed
            </button>
          </div>

          {tab === 'goals' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {state.players.map((p) => {
                const prog = getGoalProgress(p, state.stocks);
                const rows = [
                  { key: 'wealth', label: 'Wealth', val: prog.values.wealth, goal: p.goals.wealth, pct: prog.percents.wealth, met: prog.met.wealth, color: '#0f6b64', extra: `$${prog.liquidAssets.toLocaleString()}` },
                  { key: 'happiness', label: 'Happiness', val: prog.values.happiness, goal: p.goals.happiness, pct: prog.percents.happiness, met: prog.met.happiness, color: '#c2410c', extra: '' },
                  { key: 'education', label: 'Education', val: prog.values.education, goal: p.goals.education, pct: prog.percents.education, met: prog.met.education, color: '#1d4ed8', extra: `${p.degrees.length}/11 deg` },
                  { key: 'career', label: 'Career', val: prog.values.career, goal: p.goals.career, pct: prog.percents.career, met: prog.met.career, color: '#b4690e', extra: p.job ? p.job.title : 'Unemployed' },
                ];
                return (
                  <div key={p.id} className="side-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          className="hud-avatar"
                          style={{ borderColor: p.accentColor }}
                          src={
                            getBestClothingTier(p) === 'none'
                              ? '/assets/portraits/barrel_oops.webp'
                              : `/assets/portraits/${p.avatarId}.webp`
                          }
                          alt={p.name}
                        />
                        <div>
                          <div style={{ fontWeight: 800 }}>
                            {p.name} {p.hasWon ? '🏆' : ''}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>
                            {p.job ? `${p.job.title} ($${p.job.wage}/hr)` : 'Job Hunting'} •{' '}
                            {p.apartment === 'security'
                              ? ed.locations.security_apts.shortName
                              : ed.locations.low_cost_housing.shortName}
                          </div>
                        </div>
                      </div>
                      <span className="pill pill-teal mono">{prog.overallPct}%</span>
                    </div>

                    {rows.map((r) => (
                      <div key={r.key} className="goal-row">
                        <div className="goal-row-head">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            {r.met && <CheckCircle2 size={14} color="#166534" />}
                            {r.label}
                            {r.extra && (
                              <span style={{ fontWeight: 500, color: 'var(--ink-soft)' }}>
                                ({r.extra})
                              </span>
                            )}
                          </span>
                          <span className="mono">
                            {r.val}/{r.goal}
                          </span>
                        </div>
                        <div className="goal-track">
                          <div
                            className="goal-fill"
                            style={{ width: `${r.pct}%`, background: r.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'inventory' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {state.players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`btn btn-sm ${p.id === player.id ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setSelectedPlayerId(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              <div className="shop-grid">
                <div className="shop-item-card">
                  <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Briefcase size={15} /> Career &amp; Stats
                  </div>
                  <div style={{ fontSize: '0.84rem', lineHeight: 1.65 }}>
                    <div>
                      Job: <strong>{player.job ? `${player.job.title} ($${player.job.wage}/hr)` : 'None'}</strong>
                    </div>
                    <div>
                      Experience: <strong className="mono">{player.experience}</strong> • Dependability:{' '}
                      <strong className="mono">{player.dependability}</strong>
                    </div>
                    <div>
                      Relaxation: <strong className="mono">{player.relaxation}/50</strong> • Happiness:{' '}
                      <strong className="mono">{player.happiness}/100</strong>
                    </div>
                  </div>
                </div>

                <div className="shop-item-card">
                  <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Heart size={15} /> Wardrobe &amp; Food
                  </div>
                  <div style={{ fontSize: '0.84rem', lineHeight: 1.65 }}>
                    <div>
                      Wearing:{' '}
                      <strong>
                        {bestClothes === 'none' ? 'Wooden Barrel!' : bestClothes.toUpperCase()}
                      </strong>
                    </div>
                    <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      Casual {player.clothes.casual}w • Dress {player.clothes.dress}w • Suit {player.clothes.business}w
                    </div>
                    <div>
                      Fresh Food:{' '}
                      <strong className="mono">
                        {player.freshFood}w{foodCap > 0 ? ` / ${foodCap}w cap` : ' (No Fridge!)'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="shop-item-card">
                  <div style={{ fontWeight: 800 }}>Finances &amp; Portfolio</div>
                  <div style={{ fontSize: '0.84rem', lineHeight: 1.65 }} className="mono">
                    <div>Cash: ${player.cash.toLocaleString()}</div>
                    <div>Bank: ${player.bankBalance.toLocaleString()}</div>
                    <div>Stocks: ${stockTotal.toLocaleString()}</div>
                    <div style={{ color: player.loanDebt + player.rentDebt > 0 ? 'var(--crimson)' : 'var(--sage)' }}>
                      Debt: ${(player.loanDebt + player.rentDebt).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="shop-item-card">
                  <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Award size={15} /> Degrees ({player.degrees.length}/11)
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {player.degrees.length === 0 ? (
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-soft)' }}>No degrees earned yet.</span>
                    ) : (
                      player.degrees.map((d) => (
                        <span key={d} className="pill pill-teal">
                          {ed.degrees[d].shortName}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="side-card">
                <div style={{ fontWeight: 800, marginBottom: 8 }}>
                  Owned Durables ({player.durables.length})
                </div>
                {player.durables.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-soft)' }}>
                    None yet — visit {ed.locations.socket_city.shortName} or {ed.locations.zmart.shortName}!
                  </p>
                ) : (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {player.durables.map((d, i) => (
                      <span key={`${d.id}_${i}`} className="pill pill-amber">
                        {ed.durables[d.id].name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {stockTotal > 0 && (
                <div className="side-card">
                  <div style={{ fontWeight: 800, marginBottom: 8 }}>Stock Holdings</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {STOCK_ORDER.filter((id) => player.stocks[id] > 0).map((id) => (
                      <span key={id} className="pill pill-sage mono">
                        {ed.stocks[id].ticker}: {player.stocks[id]} sh ($
                        {(player.stocks[id] * state.stocks[id].price).toLocaleString()})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'log' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {state.activityLog.map((entry, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '9px 12px',
                    background: 'var(--bg-card)',
                    borderRadius: 11,
                    border: '1px solid var(--border)',
                    fontSize: '0.84rem',
                  }}
                >
                  <span className="pill mono" style={{ marginRight: 8 }}>
                    Wk {entry.week}
                  </span>
                  <strong>{entry.playerName}:</strong> {entry.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
