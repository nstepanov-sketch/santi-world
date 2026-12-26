import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Coins,
  GraduationCap,
  Home,
  Shield,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { EDITIONS, STOCK_ORDER } from '../game/editions';
import {
  applyForJob,
  applyForLoan,
  askRentExtension,
  bankDeposit,
  bankWithdraw,
  BASE_ENROLLMENT_FEE,
  BASE_LOW_COST_RENT,
  BASE_SECURITY_RENT,
  buyDurable,
  buyStoreItem,
  canUseRentServices,
  enrollCourse,
  getActivePlayer,
  getAdjustedPrice,
  getAvailableDegrees,
  getBestClothingTier,
  getLessonsRequiredForDegree,
  getPawnOffer,
  hasDurable,
  meetsUniformRequirement,
  pawnDurable,
  payRent,
  redeemOrBuyPawnItem,
  relaxAtHome,
  repayLoan,
  studyDegree,
  switchApartment,
  tradeStock,
  visitBroker,
  workShift,
  type ActionResult,
} from '../game/engine';
import type { DurableId, GameState, LocationId, StockId } from '../game/types';
import { TownClock } from './TownClock';

interface BuildingInteriorModalProps {
  state: GameState;
  initialSpeech: string;
  onAction: (result: ActionResult) => void;
  onLeave: () => void;
}

const Sparkline: React.FC<{ values: number[]; color: string }> = ({ values, color }) => {
  if (values.length < 2) {
    return <span style={{ fontSize: '0.72rem', color: 'var(--ink-soft)' }}>Steady</span>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 88;
  const h = 26;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - ((v - min) / range) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
};

export const BuildingInteriorModal: React.FC<BuildingInteriorModalProps> = ({
  state,
  initialSpeech,
  onAction,
  onLeave,
}) => {
  const ed = EDITIONS[state.edition];
  const player = getActivePlayer(state);
  const loc = ed.locations[player.location];

  const [speech, setSpeech] = useState(initialSpeech);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [brokerOpen, setBrokerOpen] = useState(false);
  const [pawnTab, setPawnTab] = useState<'pawn' | 'redeem' | 'buy'>('pawn');
  const [jobLocFilter, setJobLocFilter] = useState<LocationId | 'all'>('all');

  useEffect(() => {
    setSpeech(initialSpeech);
    setBrokerOpen(false);
  }, [player.location, initialSpeech]);

  useEffect(() => {
    soundEngine.setSpeakingListener(setIsSpeaking);
    return () => soundEngine.setSpeakingListener(null);
  }, []);

  const run = (res: ActionResult) => {
    if (res.voiceQuote) {
      setSpeech(res.voiceQuote);
      soundEngine.speak(res.voiceQuote, loc.clerkVoice);
    } else if (res.message) {
      setSpeech(res.message);
    }
    if (res.sfx) soundEngine.playSfx(res.sfx);
    onAction(res);
  };

  const worksHere = player.job && player.job.locationId === player.location;
  const uniformOk = worksHere ? meetsUniformRequirement(player, player.job!.uniform) : true;
  const maxShiftsLeft = Math.ceil(player.hoursRemaining / 6);

  const renderWorkBanner = () => {
    if (!worksHere || !player.job) return null;
    return (
      <div className="work-banner">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: 'var(--teal-dark)' }}>
            <Briefcase size={16} /> Your Workplace: {player.job.title}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            Pay: <strong className="mono">${player.job.wage}/hr</strong> (~${player.job.wage * 8}/shift) • Uniform:{' '}
            <strong>{player.job.uniform}</strong>
            {!uniformOk && (
              <span style={{ color: 'var(--crimson)', fontWeight: 800 }}> — Wrong outfit!</span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={player.hoursRemaining <= 0 || !uniformOk}
            onClick={() => run(workShift(state, 1))}
          >
            Work 1 Shift (6h)
          </button>
          {state.rules.fastLanePlus && maxShiftsLeft > 1 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={player.hoursRemaining <= 0 || !uniformOk}
              onClick={() => run(workShift(state, Math.min(3, maxShiftsLeft)))}
            >
              Work {Math.min(3, maxShiftsLeft)}x
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (player.location) {
      case 'low_cost_housing':
      case 'security_apts': {
        const isSec = player.apartment === 'security';
        const uniqueDurables = Array.from(new Set(player.durables.map((d) => d.id)));
        return (
          <>
            <div className="side-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
                  <Home size={17} /> {loc.name}
                  {isSec && (
                    <span className="pill pill-sage">
                      <Shield size={12} /> Burglar-Proof
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                  Relaxation: <strong className="mono">{player.relaxation}/50</strong> • Locked Rent:{' '}
                  <strong className="mono">${player.lockedRent}/mo</strong>
                  {hasDurable(player, 'hot_tub') && ' • Hot Tub prevents decay!'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={player.hoursRemaining < 1}
                onClick={() => run(relaxAtHome(state))}
              >
                <Sparkles size={16} /> Relax at Home (6h)
              </button>
            </div>

            <div className="side-card">
              <h3 style={{ marginBottom: 8 }}>Your Apartment Furnishings ({player.durables.length})</h3>
              {uniqueDurables.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-soft)' }}>
                  Just a cozy chair and big dreams! Appliances bought at {ed.locations.socket_city.shortName} or{' '}
                  {ed.locations.zmart.shortName} will appear here.
                </p>
              ) : (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {uniqueDurables.map((id) => (
                    <span key={id} className="pill pill-amber">
                      ✓ {ed.durables[id].name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        );
      }

      case 'monolith_burgers':
      case 'blacks_market':
      case 'qt_clothing': {
        const items =
          player.location === 'monolith_burgers'
            ? ed.fastFoodItems
            : player.location === 'blacks_market'
            ? ed.freshFoodItems
            : ed.qtClothingItems;

        return (
          <div className="shop-grid">
            {items.map((item) => {
              const price = item.fixedPrice ? item.basePrice : getAdjustedPrice(item.basePrice, state.economyReading);
              const cantAfford = player.cash < price || (item.category === 'newspaper' && player.hoursRemaining < 1);
              return (
                <div key={item.id} className="shop-item-card">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <strong style={{ fontSize: '0.94rem' }}>{item.name}</strong>
                      <span className="pill pill-amber mono">${price}</span>
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: '0.79rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                      {item.description}
                    </p>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    {item.happiness > 0 ? (
                      <span className="pill pill-sage">+{item.happiness} Hap</span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={cantAfford}
                      onClick={() => run(buyStoreItem(state, item))}
                    >
                      <ShoppingBag size={14} /> {item.category === 'newspaper' ? 'Read (1h)' : 'Buy'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'socket_city': {
        const durableIds = (Object.keys(ed.durables) as DurableId[]).filter(
          (id) => typeof ed.durables[id].socketPrice === 'number'
        );
        return (
          <div className="shop-grid">
            {durableIds.map((id) => {
              const d = ed.durables[id];
              const price = getAdjustedPrice(d.socketPrice!, state.economyReading);
              const owned = hasDurable(player, id);
              return (
                <div key={id} className="shop-item-card">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: '0.94rem' }}>{d.name}</strong>
                      <span className="pill pill-amber mono">${price}</span>
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                      {d.description}
                    </p>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {owned ? (
                      <span className="pill pill-teal">Owned ✓</span>
                    ) : (
                      <span className="pill pill-sage">+{d.socketHappiness || 0} Hap</span>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={player.cash < price}
                      onClick={() => run(buyDurable(state, id, 'socket_city'))}
                    >
                      Buy
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'zmart': {
        return (
          <>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              <strong>This Week&apos;s 6 Rotating Deals</strong> — inventory refreshes every turn!
            </div>
            <div className="shop-grid">
              {player.zmartInventory.map((token) => {
                if (token.startsWith('dur:')) {
                  const id = token.slice(4) as DurableId;
                  const d = ed.durables[id];
                  const price = getAdjustedPrice(d.zmartPrice!, state.economyReading);
                  const owned = hasDurable(player, id);
                  const savings =
                    d.socketPrice && d.zmartPrice
                      ? Math.round(((d.socketPrice - d.zmartPrice) / d.socketPrice) * 100)
                      : null;
                  return (
                    <div key={token} className="shop-item-card">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                          <strong>{d.name}</strong>
                          <span className="pill pill-amber mono">${price}</span>
                        </div>
                        <p style={{ margin: '5px 0 0', fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                          {d.description}
                        </p>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {owned && <span className="pill pill-teal">Owned</span>}
                          {savings !== null && savings > 0 && (
                            <span className="pill pill-sage">Save {savings}%</span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={player.cash < price}
                          onClick={() => run(buyDurable(state, id, 'zmart'))}
                        >
                          Buy
                        </button>
                      </div>
                    </div>
                  );
                }

                const extra = ed.zmartExtraItems.find((i) => i.id === token);
                if (!extra) return null;
                const price = getAdjustedPrice(extra.basePrice, state.economyReading);
                return (
                  <div key={token} className="shop-item-card">
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <strong>{extra.name}</strong>
                        <span className="pill pill-amber mono">${price}</span>
                      </div>
                      <p style={{ margin: '5px 0 0', fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                        {extra.description}
                      </p>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {extra.happiness > 0 ? (
                        <span className="pill pill-sage">+{extra.happiness} Hap</span>
                      ) : extra.happiness < 0 ? (
                        <span className="pill pill-crimson">Trap! {extra.happiness} Hap</span>
                      ) : (
                        <span className="pill">Discount</span>
                      )}
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={player.cash < price}
                        onClick={() => run(buyStoreItem(state, extra))}
                      >
                        Buy
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        );
      }

      case 'hitech_u': {
        const fee = getAdjustedPrice(BASE_ENROLLMENT_FEE, state.economyReading);
        const lessonsReq = getLessonsRequiredForDegree(player);
        const available = getAvailableDegrees(state, player);
        return (
          <>
            <div className="side-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 800 }}>
                  <GraduationCap size={16} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 5 }} />
                  Tuition Credits: <span className="mono">{player.enrolledCredits}</span> • Lessons per Degree:{' '}
                  <span className="mono">{lessonsReq}</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', marginTop: 2 }}>
                  Each degree grants +5 Happiness, +5 Dependability, and raises Max Career Stats by +5.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-amber btn-sm"
                disabled={player.cash < fee}
                onClick={() => run(enrollCourse(state))}
              >
                Pre-Pay Tuition (${fee})
              </button>
            </div>

            <div className="shop-grid">
              {ed.degreeOrder.map((degId) => {
                const def = ed.degrees[degId];
                const completed = player.degrees.includes(degId);
                const isAvail = available.includes(degId);
                const lessonsDone = player.courseProgress[degId] || 0;
                const isEnrolledHere = lessonsDone > 0;
                const needsFee = !isEnrolledHere && player.enrolledCredits <= 0;

                return (
                  <div
                    key={degId}
                    className="shop-item-card"
                    style={{
                      opacity: completed || isAvail ? 1 : 0.56,
                      borderColor: completed ? 'var(--sage)' : isEnrolledHere ? 'var(--teal)' : undefined,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <strong style={{ fontSize: '0.92rem' }}>{def.name}</strong>
                        {completed ? (
                          <span className="pill pill-sage">
                            <CheckCircle2 size={12} /> Earned
                          </span>
                        ) : isEnrolledHere ? (
                          <span className="pill pill-teal mono">
                            {lessonsDone}/{lessonsReq}
                          </span>
                        ) : !isAvail ? (
                          <span className="pill">Needs {ed.degrees[def.prerequisite!].shortName}</span>
                        ) : (
                          <span className="pill pill-amber">Open</span>
                        )}
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: '0.76rem', color: 'var(--ink-muted)', lineHeight: 1.38 }}>
                        {def.description}
                      </p>
                      {isEnrolledHere && (
                        <div className="goal-track" style={{ marginTop: 8 }}>
                          <div
                            className="goal-fill"
                            style={{ width: `${(lessonsDone / lessonsReq) * 100}%`, background: 'var(--teal)' }}
                          />
                        </div>
                      )}
                    </div>

                    {isAvail && !completed && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={player.hoursRemaining < 1 || (needsFee && player.cash < fee)}
                        onClick={() => run(studyDegree(state, degId))}
                      >
                        {isEnrolledHere
                          ? `Study Lesson (6h)`
                          : needsFee
                          ? `Enroll ($${fee}) & Study (6h)`
                          : `Start Course (6h)`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        );
      }

      case 'employment_office': {
        const workplaces = Array.from(new Set(ed.jobs.map((j) => j.locationId)));
        const filteredJobs =
          jobLocFilter === 'all' ? ed.jobs : ed.jobs.filter((j) => j.locationId === jobLocFilter);

        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Your Stats: <strong className="mono">{player.experience} Exp</strong> •{' '}
                <strong className="mono">{player.dependability} Dep</strong> •{' '}
                <strong className="mono">{player.degrees.length} Degrees</strong> • Outfit:{' '}
                <strong>{getBestClothingTier(player)}</strong>
              </div>
              <select
                className="input"
                style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
                value={jobLocFilter}
                onChange={(e) => setJobLocFilter(e.target.value as LocationId | 'all')}
              >
                <option value="all">All Workplaces (39 Roles)</option>
                {workplaces.map((w) => (
                  <option key={w} value={w}>
                    {ed.locations[w].name}
                  </option>
                ))}
              </select>
            </div>

            <div className="shop-grid">
              {filteredJobs.map((job) => {
                const wage = getAdjustedPrice(job.baseWage, state.economyReading);
                const isCurrent = player.job?.id === job.id;
                const canRaise = isCurrent && wage > player.job!.wage;
                const missingDegs = job.reqDegrees.filter((d) => !player.degrees.includes(d));
                const qualified =
                  job.alwaysAccept ||
                  (missingDegs.length === 0 &&
                    player.experience >= job.reqExperience &&
                    player.dependability >= job.reqDependability);

                return (
                  <div
                    key={job.id}
                    className="shop-item-card"
                    style={{
                      borderColor: isCurrent ? 'var(--teal)' : qualified ? 'rgba(46, 125, 79, 0.45)' : undefined,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <strong style={{ fontSize: '0.9rem' }}>{job.title}</strong>
                        <span className="pill pill-sage mono">${wage}/hr</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-soft)', marginTop: 2 }}>
                        {ed.locations[job.locationId].shortName} • Uniform: {job.uniform}
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                        {job.alwaysAccept ? (
                          <span className="pill pill-teal">Guaranteed Hire</span>
                        ) : (
                          <>
                            <span className={`pill mono ${player.experience >= job.reqExperience ? 'pill-sage' : ''}`}>
                              Exp {job.reqExperience}
                            </span>
                            <span className={`pill mono ${player.dependability >= job.reqDependability ? 'pill-sage' : ''}`}>
                              Dep {job.reqDependability}
                            </span>
                            {job.reqDegrees.map((d) => (
                              <span
                                key={d}
                                className={`pill ${player.degrees.includes(d) ? 'pill-sage' : 'pill-crimson'}`}
                              >
                                {ed.degrees[d].shortName}
                              </span>
                            ))}
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${isCurrent ? (canRaise ? 'btn-amber' : 'btn-outline') : qualified ? 'btn-primary' : 'btn-outline'}`}
                      disabled={player.hoursRemaining < 1 || (isCurrent && !canRaise)}
                      onClick={() => run(applyForJob(state, job.id))}
                    >
                      {isCurrent
                        ? canRaise
                          ? `Ask for Raise to $${wage} (4h)`
                          : 'Current Job'
                        : 'Apply (4h)'}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        );
      }

      case 'bank': {
        if (brokerOpen) {
          return (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: '1rem' }}>
                    <TrendingUp size={16} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 5 }} />
                    Stock Broker Desk
                  </strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                    Trading costs 0 extra hours while at the desk. {ed.stocks.tbills.name} are 100% crash-proof &amp; burglar-proof ($3 sell fee).
                  </div>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setBrokerOpen(false)}>
                  <ArrowLeft size={14} /> Back to Teller
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {STOCK_ORDER.map((sId: StockId) => {
                  const def = ed.stocks[sId];
                  const st = state.stocks[sId];
                  const owned = player.stocks[sId] || 0;
                  const maxBuy = Math.floor(player.cash / st.price);
                  const up = st.history.length >= 2 && st.price >= st.history[st.history.length - 2];

                  return (
                    <div
                      key={sId}
                      className="shop-item-card"
                      style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
                    >
                      <div style={{ minWidth: 145, flex: '1 1 150px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong>{def.name}</strong>
                          <span className="pill mono">{def.ticker}</span>
                        </div>
                        <div className="mono" style={{ fontSize: '0.84rem', marginTop: 3 }}>
                          <strong>${st.price}</strong>/sh • Own: <strong>{owned}</strong> ($
                          {(owned * st.price).toLocaleString()})
                        </div>
                      </div>

                      <Sparkline values={st.history} color={up ? '#2e7d4f' : '#b91c1c'} />

                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={maxBuy < 1}
                          onClick={() => run(tradeStock(state, sId, 'buy', 1))}
                        >
                          Buy 1
                        </button>
                        {state.rules.fastLanePlus && (
                          <>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={maxBuy < 5}
                              onClick={() => run(tradeStock(state, sId, 'buy', 5))}
                            >
                              +5
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={maxBuy < 1}
                              onClick={() => run(tradeStock(state, sId, 'buy', maxBuy))}
                            >
                              Max
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="btn btn-amber btn-sm"
                          disabled={owned < 1}
                          onClick={() => run(tradeStock(state, sId, 'sell', 1))}
                        >
                          Sell 1
                        </button>
                        {state.rules.fastLanePlus && owned > 1 && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => run(tradeStock(state, sId, 'sell', owned))}
                          >
                            Sell All
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          );
        }

        return (
          <div className="shop-grid">
            <div className="shop-item-card">
              <div>
                <strong>Savings Account</strong>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--teal)', marginTop: 4 }}>
                  ${player.bankBalance.toLocaleString()}
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', margin: '4px 0 0' }}>
                  Safe from {ed.banditName}, though Major Crashes can wipe bank savings.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" disabled={player.cash < 100} onClick={() => run(bankDeposit(state, 100))}>
                  Deposit $100
                </button>
                <button type="button" className="btn btn-outline btn-sm" disabled={player.cash <= 0} onClick={() => run(bankDeposit(state, player.cash))}>
                  Deposit All
                </button>
                <button type="button" className="btn btn-amber btn-sm" disabled={player.bankBalance < 100} onClick={() => run(bankWithdraw(state, 100))}>
                  Withdraw $100
                </button>
                <button type="button" className="btn btn-outline btn-sm" disabled={player.bankBalance <= 0} onClick={() => run(bankWithdraw(state, player.bankBalance))}>
                  Withdraw All
                </button>
              </div>
            </div>

            <div className="shop-item-card">
              <div>
                <strong>Stock Market Broker</strong>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', margin: '6px 0 0', lineHeight: 1.45 }}>
                  Buy low, sell high, or park wealth in crash-proof {ed.stocks.tbills.name}. Entering the broker desk costs 2 hours.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={player.hoursRemaining < 1}
                onClick={() => {
                  const res = visitBroker(state);
                  if (res.ok) setBrokerOpen(true);
                  run(res);
                }}
              >
                <TrendingUp size={16} /> See the Broker (2h)
              </button>
            </div>

            <div className="shop-item-card">
              <div>
                <strong>Bank Loans</strong>
                <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 800, color: player.loanDebt > 0 ? 'var(--crimson)' : 'var(--sage)', marginTop: 4 }}>
                  Debt: ${player.loanDebt.toLocaleString()}
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', margin: '4px 0 0' }}>
                  Monthly payment is $50 ($45 principal + $5 interest).
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={player.hoursRemaining < 1}
                  onClick={() => run(applyForLoan(state))}
                >
                  Apply for Loan (2h)
                </button>
                {player.loanDebt > 0 && (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => run(repayLoan(state, false))}>
                      Pay $50
                    </button>
                    <button type="button" className="btn btn-amber btn-sm" onClick={() => run(repayLoan(state, true))}>
                      Pay Off All
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      }

      case 'pawn_shop': {
        const myPawned = state.pawnShopItems.filter((p) => !p.forSale && p.ownerPlayerId === player.id);
        const forSale = state.pawnShopItems.filter((p) => p.forSale);
        return (
          <>
            <div className="tab-bar" style={{ marginBottom: 4 }}>
              <button type="button" className={`tab-btn ${pawnTab === 'pawn' ? 'active' : ''}`} onClick={() => setPawnTab('pawn')}>
                Pawn ({player.durables.length})
              </button>
              <button type="button" className={`tab-btn ${pawnTab === 'redeem' ? 'active' : ''}`} onClick={() => setPawnTab('redeem')}>
                Redeem ({myPawned.length})
              </button>
              <button type="button" className={`tab-btn ${pawnTab === 'buy' ? 'active' : ''}`} onClick={() => setPawnTab('buy')}>
                Bargains ({forSale.length})
              </button>
            </div>

            {pawnTab === 'pawn' && (
              player.durables.length === 0 ? (
                <p style={{ color: 'var(--ink-soft)', fontSize: '0.88rem' }}>You have no durables to pawn right now.</p>
              ) : (
                <div className="shop-grid">
                  {player.durables.map((d, idx) => {
                    const offer = getPawnOffer(state, d.purchasePrice);
                    return (
                      <div key={`${d.id}_${idx}`} className="shop-item-card">
                        <div>
                          <strong>{ed.durables[d.id].name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                            Loan Offer: <strong className="mono">${offer}</strong> (-1 Hap)
                          </div>
                        </div>
                        <button type="button" className="btn btn-amber btn-sm" onClick={() => run(pawnDurable(state, idx))}>
                          <Coins size={14} /> Pawn for ${offer}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {pawnTab === 'redeem' && (
              myPawned.length === 0 ? (
                <p style={{ color: 'var(--ink-soft)', fontSize: '0.88rem' }}>No items currently held in reserve for you.</p>
              ) : (
                <div className="shop-grid">
                  {myPawned.map((p) => {
                    const cost = Math.max(10, Math.round(p.purchasePrice * 0.5));
                    const wksLeft = Math.max(0, 3 - (state.week - p.pawnedWeek));
                    return (
                      <div key={p.id} className="shop-item-card">
                        <div>
                          <strong>{ed.durables[p.durableId].name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                            Redeem for <strong className="mono">${cost}</strong> ({wksLeft}w left)
                          </div>
                        </div>
                        <button type="button" className="btn btn-primary btn-sm" disabled={player.cash < cost} onClick={() => run(redeemOrBuyPawnItem(state, p.id))}>
                          Redeem (${cost})
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {pawnTab === 'buy' && (
              forSale.length === 0 ? (
                <p style={{ color: 'var(--ink-soft)', fontSize: '0.88rem' }}>No forfeited second-hand bargains on the shelf today.</p>
              ) : (
                <div className="shop-grid">
                  {forSale.map((p) => {
                    const cost = Math.max(10, Math.round(p.purchasePrice * 0.5));
                    return (
                      <div key={p.id} className="shop-item-card">
                        <div>
                          <strong>{ed.durables[p.durableId].name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                            Half-price bargain: <strong className="mono">${cost}</strong>
                          </div>
                        </div>
                        <button type="button" className="btn btn-primary btn-sm" disabled={player.cash < cost} onClick={() => run(redeemOrBuyPawnItem(state, p.id))}>
                          Buy (${cost})
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </>
        );
      }

      case 'rent_office': {
        const servicesOpen = canUseRentServices(state, player);
        const lowCostOffer = getAdjustedPrice(BASE_LOW_COST_RENT, state.economyReading);
        const securityOffer = getAdjustedPrice(BASE_SECURITY_RENT, state.economyReading);
        return (
          <>
            {!servicesOpen ? (
              <div className="alert-banner alert-info">
                Leasing desk services are only available on Rent Week (every 4th week) or during an active Rent Extension.
                You can still clock in for your shift above!
              </div>
            ) : (
              <div className="shop-grid">
                <div className="shop-item-card">
                  <div>
                    <strong>Monthly Rent</strong>
                    <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: 4 }}>
                      ${player.lockedRent}/mo
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', margin: '4px 0 0' }}>
                      {player.rentDebt > 0
                        ? `Overdue Garnishment Balance: $${player.rentDebt}`
                        : player.rentPaidMonthsAhead > 0
                        ? `Paid ${player.rentPaidMonthsAhead} month(s) ahead!`
                        : 'Due before the end of this week.'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => run(payRent(state))}>
                      {player.rentDebt > 0 ? `Clear Debt ($${player.rentDebt})` : `Pay Rent ($${player.lockedRent})`}
                    </button>
                    {player.rentDebt === 0 && player.rentPaidMonthsAhead === 0 && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => run(askRentExtension(state))}>
                        Ask Extension
                      </button>
                    )}
                  </div>
                </div>

                <div className="shop-item-card">
                  <div>
                    <strong>{ed.locations.low_cost_housing.name}</strong>
                    <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: 4 }}>
                      ${lowCostOffer}/mo
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', margin: '4px 0 0' }}>
                      Lock in today&apos;s rate! Affordable, though vulnerable to {ed.banditName}.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={player.cash < lowCostOffer || (player.apartment === 'low_cost' && lowCostOffer >= player.lockedRent)}
                    onClick={() => run(switchApartment(state, 'low_cost'))}
                  >
                    {player.apartment === 'low_cost' ? `Re-Lock at $${lowCostOffer}` : `Move In ($${lowCostOffer})`}
                  </button>
                </div>

                <div className="shop-item-card">
                  <div>
                    <strong>{ed.locations.security_apts.name}</strong>
                    <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--teal)', marginTop: 4 }}>
                      ${securityOffer}/mo
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', margin: '4px 0 0' }}>
                      100% immune to {ed.banditName} burglaries and showcases your appliances!
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-amber btn-sm"
                    disabled={player.cash < securityOffer || (player.apartment === 'security' && securityOffer >= player.lockedRent)}
                    onClick={() => run(switchApartment(state, 'security'))}
                  >
                    {player.apartment === 'security' ? `Re-Lock at $${securityOffer}` : `Upgrade ($${securityOffer})`}
                  </button>
                </div>
              </div>
            )}
          </>
        );
      }

      case 'factory':
        return (
          <div className="alert-banner alert-info">
            <strong>{loc.name}</strong> is a dedicated workplace offering the highest-paying careers in town!
            {!worksHere && ` Visit ${ed.locations.employment_office.name} to apply for positions here.`}
          </div>
        );
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet">
        <div className="interior-header">
          <div className={`clerk-portrait-wrap ${isSpeaking ? 'speaking' : ''}`}>
            <img className="clerk-portrait" src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <h2 className="display" style={{ margin: 0, fontSize: '1.35rem' }}>
                  {loc.name}
                </h2>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-soft)' }}>
                  {loc.clerkName}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => soundEngine.speak(speech, loc.clerkVoice)}
                title="Replay clerk voice"
              >
                <Volume2 size={15} /> Replay
              </button>
            </div>
            <div className="speech-bubble">&ldquo;{speech}&rdquo;</div>
          </div>
        </div>

        <div className="interior-body">
          {renderWorkBanner()}
          {renderContent()}
        </div>

        <div className="interior-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <TownClock hoursRemaining={player.hoursRemaining} size={46} />
            <div className="mono" style={{ fontSize: '0.88rem', fontWeight: 700 }}>
              Cash: <span style={{ color: 'var(--sage)' }}>${player.cash.toLocaleString()}</span>
            </div>
          </div>

          <button type="button" className="btn btn-primary" onClick={onLeave}>
            {player.hoursRemaining <= 0 ? 'Done (End Week)' : 'Leave Building'}
          </button>
        </div>
      </div>
    </div>
  );
};
