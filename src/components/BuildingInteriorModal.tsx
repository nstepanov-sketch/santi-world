import React, { useEffect, useMemo, useState } from 'react';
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
  getJobHireChance,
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
import type { DurableId, GameState, JobDefinition, LocationId, StockId } from '../game/types';
import { TownClock } from './TownClock';

interface BuildingInteriorModalProps {
  state: GameState;
  initialSpeech: string;
  onAction: (result: ActionResult) => void;
  onLeave: () => void;
}

const Sparkline: React.FC<{ values: number[]; color: string }> = ({ values, color }) => {
  if (values.length < 2) {
    return <span style={{ fontSize: '0.7rem', color: 'var(--ink-soft)' }}>Flat</span>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 68;
  const h = 22;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - ((v - min) / range) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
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

  // Employment 3-tab state (Default: By Location!)
  const [empTab, setEmpTab] = useState<'location' | 'eligible' | 'pay'>('location');
  const [selectedWorkplace, setSelectedWorkplace] = useState<LocationId | null>(null);

  // Bank 3-tab state (Savings, Broker, Loans)
  const [bankTab, setBankTab] = useState<'savings' | 'broker' | 'loans'>('savings');
  const [brokerUnlocked, setBrokerUnlocked] = useState(false);

  // University 2-tab state
  const [uniTab, setUniTab] = useState<'available' | 'all'>('available');

  // Pawn 3-tab state
  const [pawnTab, setPawnTab] = useState<'pawn' | 'redeem' | 'buy'>('pawn');

  useEffect(() => {
    setBrokerUnlocked(false);
    setBankTab('savings');
    setEmpTab('location');
    setSelectedWorkplace(null);
    setUniTab('available');
  }, [player.location]);

  useEffect(() => {
    setSpeech(initialSpeech);
  }, [initialSpeech]);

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

  // Precompute job assessments for Employment Office
  const jobAssessments = useMemo(() => {
    return ed.jobs.map((job) => ({
      job,
      assess: getJobHireChance(state, player, job),
    }));
  }, [ed.jobs, state, player]);

  const workplaces = useMemo(() => {
    const ids = Array.from(new Set(ed.jobs.map((j) => j.locationId)));
    return ids.map((locId) => {
      const jobsAtLoc = jobAssessments.filter((x) => x.job.locationId === locId);
      const eligibleCount = jobsAtLoc.filter((x) => x.assess.chance > 0).length;
      const minWage = Math.min(...jobsAtLoc.map((x) => x.assess.offeredWage));
      const maxWage = Math.max(...jobsAtLoc.map((x) => x.assess.offeredWage));
      const hasCurrentJob = player.job?.locationId === locId;
      return { locId, jobsAtLoc, eligibleCount, minWage, maxWage, hasCurrentJob };
    });
  }, [ed.jobs, jobAssessments, player.job]);

  const renderWorkBanner = () => {
    if (!worksHere || !player.job) return null;
    return (
      <div className="work-banner">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: '0.86rem', color: 'var(--teal-dark)' }}>
            <Briefcase size={14} /> {player.job.title} • <span className="mono">${player.job.wage}/hr</span>
          </div>
          {!uniformOk && (
            <div style={{ fontSize: '0.75rem', color: 'var(--crimson)', fontWeight: 700 }}>
              Need {player.job.uniform} clothes to work!
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={player.hoursRemaining <= 0 || !uniformOk}
            onClick={() => run(workShift(state, 1))}
          >
            Work (6h)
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

  const renderJobRow = (job: JobDefinition, showWorkplace: boolean) => {
    const assess = getJobHireChance(state, player, job);
    const isZero = assess.chance === 0 && !assess.isCurrent;
    const canApply = player.hoursRemaining >= 1 && !(assess.isCurrent && !assess.isRaise);

    return (
      <div
        key={job.id}
        className={`ledger-row ${assess.chance > 0 ? 'is-highlight' : isZero ? 'is-zero' : ''}`}
      >
        <div className="ledger-main">
          <div className="ledger-title">
            <span>{job.title}</span>
            <span className="pill pill-sage mono">${assess.offeredWage}/hr</span>
            {assess.isCurrent && !assess.isRaise ? (
              <span className="pill pill-teal">Your Job</span>
            ) : assess.chance === 0 ? (
              <span className="pill pill-red-solid mono">0% Chance</span>
            ) : assess.chance === 100 ? (
              <span className="pill pill-sage mono">
                {assess.isRaise ? '100% Raise' : '100% Hire'}
              </span>
            ) : (
              <span className={`pill mono ${assess.chance >= 65 ? 'pill-teal' : 'pill-amber'}`}>
                {assess.chance}% Chance
              </span>
            )}
          </div>

          <div className="ledger-sub">
            {showWorkplace && <strong>{ed.locations[job.locationId].shortName} • </strong>}
            {assess.chance === 0 && assess.reasons.length > 0 ? (
              <span style={{ color: 'var(--crimson)', fontWeight: 700 }}>
                {assess.reasons.join(' • ')}
              </span>
            ) : (
              <>
                Uniform: {job.uniform}
                {assess.uniformWarning && (
                  <span style={{ color: 'var(--amber)', fontWeight: 700 }}> (need clothes)</span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="ledger-actions">
          <button
            type="button"
            className={`btn btn-xs ${
              assess.isCurrent && !assess.isRaise
                ? 'btn-outline'
                : assess.chance === 0
                ? 'btn-danger-outline'
                : assess.isRaise
                ? 'btn-amber'
                : 'btn-primary'
            }`}
            disabled={!canApply}
            onClick={() => run(applyForJob(state, job.id))}
          >
            {assess.isCurrent && !assess.isRaise
              ? 'Current'
              : assess.isRaise
              ? 'Raise 4h'
              : 'Apply 4h'}
          </button>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (player.location) {
      case 'employment_office': {
        const eligibleJobs = [...jobAssessments]
          .filter((x) => x.assess.chance > 0)
          .sort((a, b) => b.assess.offeredWage - a.assess.offeredWage);

        const byPayJobs = [...jobAssessments].sort(
          (a, b) => b.assess.offeredWage - a.assess.offeredWage || b.assess.chance - a.assess.chance
        );

        const activeWorkplace = selectedWorkplace
          ? workplaces.find((w) => w.locId === selectedWorkplace) || null
          : null;

        return (
          <>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              <span className="pill mono">Exp {player.experience}</span>
              <span className="pill mono">Dep {player.dependability}</span>
              <span className="pill mono">{player.degrees.length} Deg</span>
              <span className="pill">Outfit: {getBestClothingTier(player)}</span>
            </div>

            <div className="tab-bar" style={{ marginBottom: 2 }}>
              <button
                type="button"
                className={`tab-btn ${empTab === 'location' ? 'active' : ''}`}
                onClick={() => setEmpTab('location')}
              >
                By Location
              </button>
              <button
                type="button"
                className={`tab-btn ${empTab === 'eligible' ? 'active' : ''}`}
                onClick={() => setEmpTab('eligible')}
              >
                Eligible ({eligibleJobs.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${empTab === 'pay' ? 'active' : ''}`}
                onClick={() => setEmpTab('pay')}
              >
                By Pay
              </button>
            </div>

            {empTab === 'location' && !activeWorkplace && (
              <div className="workplace-picker-grid">
                {workplaces.map((wp) => {
                  const wpLoc = ed.locations[wp.locId];
                  return (
                    <button
                      key={wp.locId}
                      type="button"
                      className={`workplace-card ${wp.hasCurrentJob ? 'is-current-job' : wp.eligibleCount > 0 ? 'has-openings' : ''}`}
                      onClick={() => setSelectedWorkplace(wp.locId)}
                    >
                      <img src={wpLoc.image} alt={wpLoc.name} className="workplace-mini-thumb" />
                      <div className="workplace-card-name">{wpLoc.shortName}</div>
                      <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-soft)' }}>
                        ${wp.minWage}–${wp.maxWage}/hr
                      </div>
                      {wp.eligibleCount > 0 ? (
                        <span className="pill pill-sage">
                          {wp.hasCurrentJob ? `★ ${wp.eligibleCount} open` : `${wp.eligibleCount} eligible`}
                        </span>
                      ) : wp.hasCurrentJob ? (
                        <span className="pill pill-teal">★ Your Job</span>
                      ) : (
                        <span className="pill pill-crimson">0% match</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {empTab === 'location' && activeWorkplace && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => setSelectedWorkplace(null)}
                  >
                    <ArrowLeft size={13} /> All 9 Locations
                  </button>
                  <strong style={{ fontSize: '0.88rem' }}>
                    {ed.locations[activeWorkplace.locId].name}
                  </strong>
                </div>
                <div className="ledger-list">
                  {activeWorkplace.jobsAtLoc.map(({ job }) => renderJobRow(job, false))}
                </div>
              </>
            )}

            {empTab === 'eligible' && (
              eligibleJobs.length === 0 ? (
                <div className="alert-banner alert-warn">
                  No jobs have a hire chance right now (you may have already been turned down this week). Check back next week!
                </div>
              ) : (
                <div className="ledger-list">
                  {eligibleJobs.map(({ job }) => renderJobRow(job, true))}
                </div>
              )
            )}

            {empTab === 'pay' && (
              <div className="ledger-list">
                {byPayJobs.map(({ job }) => renderJobRow(job, true))}
              </div>
            )}
          </>
        );
      }

      case 'low_cost_housing':
      case 'security_apts': {
        const isSec = player.apartment === 'security';
        const uniqueDurables = Array.from(new Set(player.durables.map((d) => d.id)));
        return (
          <>
            <div className="ledger-list">
              <div className="ledger-row is-highlight">
                <div className="ledger-main">
                  <div className="ledger-title">
                    <Home size={15} /> {loc.name}
                    {isSec && (
                      <span className="pill pill-sage">
                        <Shield size={11} /> Safe
                      </span>
                    )}
                  </div>
                  <div className="ledger-sub">
                    Relaxation <strong className="mono">{player.relaxation}/50</strong> • Rent{' '}
                    <strong className="mono">${player.lockedRent}/mo</strong>
                    {hasDurable(player, 'hot_tub') && ' • Hot Tub locks decay'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={player.hoursRemaining < 1}
                  onClick={() => run(relaxAtHome(state))}
                >
                  <Sparkles size={14} /> Relax (6h)
                </button>
              </div>
            </div>

            <div className="side-card" style={{ padding: '10px 12px' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', marginBottom: 6 }}>
                Your Appliances ({player.durables.length})
              </div>
              {uniqueDurables.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                  None yet — appliances from {ed.locations.socket_city.shortName} or {ed.locations.zmart.shortName} appear here.
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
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
          <div className="ledger-list">
            {items.map((item) => {
              const price = item.fixedPrice ? item.basePrice : getAdjustedPrice(item.basePrice, state.economyReading);
              const cantAfford = player.cash < price || (item.category === 'newspaper' && player.hoursRemaining < 1);
              return (
                <div key={item.id} className="ledger-row">
                  <div className="ledger-main">
                    <div className="ledger-title">
                      <span>{item.name}</span>
                      {item.happiness > 0 && <span className="pill pill-sage">+{item.happiness} Hap</span>}
                    </div>
                    <div className="ledger-sub">{item.description}</div>
                  </div>
                  <div className="ledger-actions">
                    <span className="pill pill-amber mono">${price}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      disabled={cantAfford}
                      onClick={() => run(buyStoreItem(state, item))}
                    >
                      <ShoppingBag size={12} /> {item.category === 'newspaper' ? '1h' : 'Buy'}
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
          <div className="ledger-list">
            {durableIds.map((id) => {
              const d = ed.durables[id];
              const price = getAdjustedPrice(d.socketPrice!, state.economyReading);
              const owned = hasDurable(player, id);
              return (
                <div key={id} className={`ledger-row ${owned ? 'is-highlight' : ''}`}>
                  <div className="ledger-main">
                    <div className="ledger-title">
                      <span>{d.name}</span>
                      {owned ? (
                        <span className="pill pill-teal">Owned ✓</span>
                      ) : (
                        <span className="pill pill-sage">+{d.socketHappiness || 0} Hap</span>
                      )}
                    </div>
                    <div className="ledger-sub">{d.description}</div>
                  </div>
                  <div className="ledger-actions">
                    <span className="pill pill-amber mono">${price}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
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
          <div className="ledger-list">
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
                  <div key={token} className="ledger-row">
                    <div className="ledger-main">
                      <div className="ledger-title">
                        <span>{d.name}</span>
                        {owned && <span className="pill pill-teal">Owned</span>}
                        {savings !== null && savings > 0 && (
                          <span className="pill pill-sage">-{savings}%</span>
                        )}
                      </div>
                      <div className="ledger-sub">{d.description}</div>
                    </div>
                    <div className="ledger-actions">
                      <span className="pill pill-amber mono">${price}</span>
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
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
                <div key={token} className={`ledger-row ${extra.happiness < 0 ? 'is-zero' : ''}`}>
                  <div className="ledger-main">
                    <div className="ledger-title">
                      <span>{extra.name}</span>
                      {extra.happiness > 0 && <span className="pill pill-sage">+{extra.happiness} Hap</span>}
                      {extra.happiness < 0 && <span className="pill pill-crimson">Junk {extra.happiness} Hap</span>}
                    </div>
                    <div className="ledger-sub">{extra.description}</div>
                  </div>
                  <div className="ledger-actions">
                    <span className="pill pill-amber mono">${price}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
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
        );
      }

      case 'hitech_u': {
        const fee = getAdjustedPrice(BASE_ENROLLMENT_FEE, state.economyReading);
        const lessonsReq = getLessonsRequiredForDegree(player);
        const available = getAvailableDegrees(state, player);
        const visibleDegrees = uniTab === 'available' ? available : ed.degreeOrder;

        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <span className="pill pill-teal mono">
                  <GraduationCap size={12} /> {player.degrees.length}/11
                </span>
                <span className="pill mono">{lessonsReq} lessons/deg</span>
                <span className="pill mono">Credits: {player.enrolledCredits}</span>
              </div>
              <button
                type="button"
                className="btn btn-amber btn-xs"
                disabled={player.cash < fee}
                onClick={() => run(enrollCourse(state))}
              >
                Pre-Pay Tuition (${fee})
              </button>
            </div>

            <div className="tab-bar" style={{ marginBottom: 2 }}>
              <button type="button" className={`tab-btn ${uniTab === 'available' ? 'active' : ''}`} onClick={() => setUniTab('available')}>
                Open Courses ({available.length})
              </button>
              <button type="button" className={`tab-btn ${uniTab === 'all' ? 'active' : ''}`} onClick={() => setUniTab('all')}>
                All 11 Degrees
              </button>
            </div>

            <div className="ledger-list">
              {visibleDegrees.map((degId) => {
                const def = ed.degrees[degId];
                const completed = player.degrees.includes(degId);
                const isAvail = available.includes(degId);
                const lessonsDone = player.courseProgress[degId] || 0;
                const isEnrolledHere = lessonsDone > 0;
                const needsFee = !isEnrolledHere && player.enrolledCredits <= 0;

                return (
                  <div key={degId} className={`ledger-row ${completed || isEnrolledHere ? 'is-highlight' : !isAvail ? 'is-zero' : ''}`}>
                    <div className="ledger-main">
                      <div className="ledger-title">
                        <span>{def.name}</span>
                        {completed ? (
                          <span className="pill pill-sage">
                            <CheckCircle2 size={11} /> Earned
                          </span>
                        ) : isEnrolledHere ? (
                          <span className="pill pill-teal mono">
                            {lessonsDone}/{lessonsReq}
                          </span>
                        ) : !isAvail ? (
                          <span className="pill pill-crimson">Needs {ed.degrees[def.prerequisite!].shortName}</span>
                        ) : null}
                      </div>
                      <div className="ledger-sub">{def.description}</div>
                    </div>

                    {isAvail && !completed && (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        disabled={player.hoursRemaining < 1 || (needsFee && player.cash < fee)}
                        onClick={() => run(studyDegree(state, degId))}
                      >
                        {isEnrolledHere ? 'Study 6h' : needsFee ? `$${fee} + 6h` : 'Start 6h'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        );
      }

      case 'bank': {
        return (
          <>
            <div className="tab-bar" style={{ marginBottom: 2 }}>
              <button type="button" className={`tab-btn ${bankTab === 'savings' ? 'active' : ''}`} onClick={() => setBankTab('savings')}>
                Savings (${player.bankBalance.toLocaleString()})
              </button>
              <button
                type="button"
                className={`tab-btn ${bankTab === 'broker' ? 'active' : ''}`}
                onClick={() => setBankTab('broker')}
              >
                <TrendingUp size={13} /> Broker
              </button>
              <button type="button" className={`tab-btn ${bankTab === 'loans' ? 'active' : ''}`} onClick={() => setBankTab('loans')}>
                Loans {player.loanDebt > 0 ? `($${player.loanDebt})` : ''}
              </button>
            </div>

            {bankTab === 'savings' && (
              <div className="ledger-list">
                <div className="ledger-row is-highlight">
                  <div className="ledger-main">
                    <div className="ledger-title">
                      Bank Balance: <span className="mono" style={{ color: 'var(--teal)' }}>${player.bankBalance.toLocaleString()}</span>
                    </div>
                    <div className="ledger-sub">
                      Protected from {ed.banditName} muggings (Major Crashes can still wipe bank deposits — use {ed.stocks.tbills.name} for crash protection!).
                    </div>
                  </div>
                </div>
                <div className="ledger-row">
                  <div className="ledger-main">
                    <div className="ledger-title">Deposit Cash</div>
                  </div>
                  <div className="ledger-actions">
                    <button type="button" className="btn btn-primary btn-xs" disabled={player.cash < 100} onClick={() => run(bankDeposit(state, 100))}>
                      +$100
                    </button>
                    <button type="button" className="btn btn-primary btn-xs" disabled={player.cash < 500} onClick={() => run(bankDeposit(state, 500))}>
                      +$500
                    </button>
                    <button type="button" className="btn btn-outline btn-xs" disabled={player.cash <= 0} onClick={() => run(bankDeposit(state, player.cash))}>
                      All
                    </button>
                  </div>
                </div>
                <div className="ledger-row">
                  <div className="ledger-main">
                    <div className="ledger-title">Withdraw Cash</div>
                  </div>
                  <div className="ledger-actions">
                    <button type="button" className="btn btn-amber btn-xs" disabled={player.bankBalance < 100} onClick={() => run(bankWithdraw(state, 100))}>
                      -$100
                    </button>
                    <button type="button" className="btn btn-amber btn-xs" disabled={player.bankBalance < 500} onClick={() => run(bankWithdraw(state, 500))}>
                      -$500
                    </button>
                    <button type="button" className="btn btn-outline btn-xs" disabled={player.bankBalance <= 0} onClick={() => run(bankWithdraw(state, player.bankBalance))}>
                      All
                    </button>
                  </div>
                </div>
              </div>
            )}

            {bankTab === 'broker' && (
              !brokerUnlocked ? (
                <div className="ledger-list">
                  <div className="ledger-row">
                    <div className="ledger-main">
                      <div className="ledger-title">Step Into the Trading Desk</div>
                      <div className="ledger-sub">
                        Costs 2 hours once to enter; buying and selling shares takes 0 extra hours.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={player.hoursRemaining < 1}
                      onClick={() => {
                        const res = visitBroker(state);
                        if (res.ok) setBrokerUnlocked(true);
                        run(res);
                      }}
                    >
                      Enter Desk (2h)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="ledger-list">
                  {STOCK_ORDER.map((sId: StockId) => {
                    const def = ed.stocks[sId];
                    const st = state.stocks[sId];
                    const owned = player.stocks[sId] || 0;
                    const maxBuy = Math.floor(player.cash / st.price);
                    const up = st.history.length >= 2 && st.price >= st.history[st.history.length - 2];
                    return (
                      <div key={sId} className="ledger-row">
                        <div className="ledger-main">
                          <div className="ledger-title">
                            <span>{def.name}</span>
                            <span className="pill mono">${st.price}</span>
                            {owned > 0 && <span className="pill pill-sage mono">Own {owned}</span>}
                          </div>
                          <div className="ledger-sub">
                            {def.fixed ? 'Crash-proof ($3 sell fee)' : `Value: $${(owned * st.price).toLocaleString()}`}
                          </div>
                        </div>
                        <div className="desktop-only">
                          <Sparkline values={st.history} color={up ? '#1e7a44' : '#c61f1f'} />
                        </div>
                        <div className="ledger-actions">
                          <button type="button" className="btn btn-primary btn-xs" disabled={maxBuy < 1} onClick={() => run(tradeStock(state, sId, 'buy', 1))}>
                            +1
                          </button>
                          {state.rules.fastLanePlus && (
                            <button type="button" className="btn btn-outline btn-xs" disabled={maxBuy < 1} onClick={() => run(tradeStock(state, sId, 'buy', maxBuy))}>
                              Max
                            </button>
                          )}
                          <button type="button" className="btn btn-amber btn-xs" disabled={owned < 1} onClick={() => run(tradeStock(state, sId, 'sell', 1))}>
                            -1
                          </button>
                          {state.rules.fastLanePlus && owned > 1 && (
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => run(tradeStock(state, sId, 'sell', owned))}>
                              All
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {bankTab === 'loans' && (
              <div className="ledger-list">
                <div className="ledger-row">
                  <div className="ledger-main">
                    <div className="ledger-title">
                      Loan Balance: <span className="mono" style={{ color: player.loanDebt > 0 ? 'var(--crimson)' : 'var(--sage)' }}>${player.loanDebt.toLocaleString()}</span>
                    </div>
                    <div className="ledger-sub">Monthly payment is $50 ($45 principal + $5 interest).</div>
                  </div>
                  <div className="ledger-actions">
                    <button type="button" className="btn btn-outline btn-xs" disabled={player.hoursRemaining < 1} onClick={() => run(applyForLoan(state))}>
                      Apply (2h)
                    </button>
                    {player.loanDebt > 0 && (
                      <>
                        <button type="button" className="btn btn-primary btn-xs" onClick={() => run(repayLoan(state, false))}>
                          Pay $50
                        </button>
                        <button type="button" className="btn btn-amber btn-xs" onClick={() => run(repayLoan(state, true))}>
                          Pay All
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        );
      }

      case 'pawn_shop': {
        const myPawned = state.pawnShopItems.filter((p) => !p.forSale && p.ownerPlayerId === player.id);
        const forSale = state.pawnShopItems.filter((p) => p.forSale);
        return (
          <>
            <div className="tab-bar" style={{ marginBottom: 2 }}>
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
                <div className="alert-banner alert-info">No durables in your inventory to pawn.</div>
              ) : (
                <div className="ledger-list">
                  {player.durables.map((d, idx) => {
                    const offer = getPawnOffer(state, d.purchasePrice);
                    return (
                      <div key={`${d.id}_${idx}`} className="ledger-row">
                        <div className="ledger-main">
                          <div className="ledger-title">{ed.durables[d.id].name}</div>
                          <div className="ledger-sub">Loan offer: ${offer} (-1 Hap) • Redeem for ${Math.round(d.purchasePrice * 0.5)}</div>
                        </div>
                        <button type="button" className="btn btn-amber btn-xs" onClick={() => run(pawnDurable(state, idx))}>
                          <Coins size={12} /> Pawn ${offer}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {pawnTab === 'redeem' && (
              myPawned.length === 0 ? (
                <div className="alert-banner alert-info">No items currently held in reserve for you.</div>
              ) : (
                <div className="ledger-list">
                  {myPawned.map((p) => {
                    const cost = Math.max(10, Math.round(p.purchasePrice * 0.5));
                    const wksLeft = Math.max(0, 3 - (state.week - p.pawnedWeek));
                    return (
                      <div key={p.id} className="ledger-row">
                        <div className="ledger-main">
                          <div className="ledger-title">{ed.durables[p.durableId].name}</div>
                          <div className="ledger-sub">{wksLeft} weeks left before forfeiture</div>
                        </div>
                        <button type="button" className="btn btn-primary btn-xs" disabled={player.cash < cost} onClick={() => run(redeemOrBuyPawnItem(state, p.id))}>
                          Redeem ${cost}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {pawnTab === 'buy' && (
              forSale.length === 0 ? (
                <div className="alert-banner alert-info">No second-hand bargains available right now.</div>
              ) : (
                <div className="ledger-list">
                  {forSale.map((p) => {
                    const cost = Math.max(10, Math.round(p.purchasePrice * 0.5));
                    return (
                      <div key={p.id} className="ledger-row">
                        <div className="ledger-main">
                          <div className="ledger-title">{ed.durables[p.durableId].name}</div>
                          <div className="ledger-sub">Half-price second-hand deal</div>
                        </div>
                        <button type="button" className="btn btn-primary btn-xs" disabled={player.cash < cost} onClick={() => run(redeemOrBuyPawnItem(state, p.id))}>
                          Buy ${cost}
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
        return !servicesOpen ? (
          <div className="alert-banner alert-info">
            Leasing desk opens on Rent Week (every 4th week) or during an active extension. You can still clock in for your shift above!
          </div>
        ) : (
          <div className="ledger-list">
            <div className="ledger-row is-highlight">
              <div className="ledger-main">
                <div className="ledger-title">
                  Monthly Rent: <span className="mono">${player.lockedRent}/mo</span>
                </div>
                <div className="ledger-sub">
                  {player.rentDebt > 0
                    ? `Garnishment Debt: $${player.rentDebt}`
                    : player.rentPaidMonthsAhead > 0
                    ? `Covered ${player.rentPaidMonthsAhead} month(s) ahead`
                    : 'Due before end of week'}
                </div>
              </div>
              <div className="ledger-actions">
                <button type="button" className="btn btn-primary btn-xs" onClick={() => run(payRent(state))}>
                  {player.rentDebt > 0 ? `Clear $${player.rentDebt}` : `Pay $${player.lockedRent}`}
                </button>
                {player.rentDebt === 0 && player.rentPaidMonthsAhead === 0 && (
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => run(askRentExtension(state))}>
                    Extend
                  </button>
                )}
              </div>
            </div>

            <div className="ledger-row">
              <div className="ledger-main">
                <div className="ledger-title">{ed.locations.low_cost_housing.name}</div>
                <div className="ledger-sub">Lock in ${lowCostOffer}/mo (vulnerable to {ed.banditName})</div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                disabled={player.cash < lowCostOffer || (player.apartment === 'low_cost' && lowCostOffer >= player.lockedRent)}
                onClick={() => run(switchApartment(state, 'low_cost'))}
              >
                {player.apartment === 'low_cost' ? `Lock $${lowCostOffer}` : `Move $${lowCostOffer}`}
              </button>
            </div>

            <div className="ledger-row">
              <div className="ledger-main">
                <div className="ledger-title">{ed.locations.security_apts.name}</div>
                <div className="ledger-sub">Lock in ${securityOffer}/mo • 100% burglar-proof!</div>
              </div>
              <button
                type="button"
                className="btn btn-amber btn-xs"
                disabled={player.cash < securityOffer || (player.apartment === 'security' && securityOffer >= player.lockedRent)}
                onClick={() => run(switchApartment(state, 'security'))}
              >
                {player.apartment === 'security' ? `Lock $${securityOffer}` : `Upgrade $${securityOffer}`}
              </button>
            </div>
          </div>
        );
      }

      case 'factory':
        return (
          <div className="alert-banner alert-info">
            <strong>{loc.name}</strong> offers the highest-paying careers in town.
            {!worksHere && ` Apply at ${ed.locations.employment_office.name} to land a role here!`}
          </div>
        );
    }
  };

  return (
    <div className="modal-backdrop in-town-interior-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet sierra-interior-sheet">
        {/* Mobile Compact Illustrated Header (hidden on wide desktop where left clerk stage renders) */}
        <div className="interior-header mobile-interior-header">
          <div className={`clerk-portrait-wrap ${isSpeaking ? 'speaking' : ''}`}>
            <img className="clerk-portrait" src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <h2 className="display" style={{ margin: 0, fontSize: '1.12rem', lineHeight: 1.15 }}>
                {loc.name}
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => soundEngine.speak(speech, loc.clerkVoice)}
                title="Replay clerk voice"
              >
                <Volume2 size={14} />
              </button>
            </div>
            <div className="speech-strip">&ldquo;{speech}&rdquo;</div>
          </div>
        </div>

        {/* Classic Sierra Two-Column Interior Stage (Left: Big Illustrated Clerk Counter, Right: Crisp Interactive Menu) */}
        <div className="sierra-interior-split">
          <aside className="clerk-stage-pane desktop-only">
            <div className="clerk-stage-banner" style={{ borderBottomColor: loc.accent }}>
              <span className="clerk-banner-dot" style={{ background: loc.accent }} />
              <div>
                <h2 className="display" style={{ margin: 0, fontSize: '1.22rem', lineHeight: 1.1 }}>
                  {loc.name}
                </h2>
                <div style={{ fontSize: '0.73rem', color: 'var(--ink-soft)', marginTop: 2 }}>
                  {loc.clerkName}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                style={{ marginLeft: 'auto' }}
                onClick={() => soundEngine.speak(speech, loc.clerkVoice)}
                title="Replay clerk voice"
              >
                <Volume2 size={14} />
              </button>
            </div>

            <div className={`clerk-big-frame ${isSpeaking ? 'speaking' : ''}`}>
              <img src={loc.clerkPortrait} alt={loc.clerkName} className="clerk-big-art" />
              {isSpeaking && <span className="clerk-talking-badge">Speaking</span>}
            </div>

            <div className="clerk-comic-bubble">
              &ldquo;{speech}&rdquo;
            </div>

            <div className="clerk-stage-footer">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <TownClock hoursRemaining={player.hoursRemaining} size={44} />
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--ink-soft)', textTransform: 'uppercase' }}>
                    Pocket Cash
                  </div>
                  <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--sage)' }}>
                    ${player.cash.toLocaleString()}
                  </div>
                </div>
              </div>

              <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={onLeave}>
                {player.hoursRemaining <= 0 ? 'Done — End Week' : 'Step Back Outside'}
              </button>
            </div>
          </aside>

          <div className="interior-body interior-counter-pane">
            {renderWorkBanner()}
            {renderContent()}
          </div>
        </div>

        {/* Mobile Bottom Footer */}
        <div className="interior-footer mobile-interior-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TownClock hoursRemaining={player.hoursRemaining} size={40} />
            <div className="mono" style={{ fontSize: '0.88rem', fontWeight: 800 }}>
              <span style={{ color: 'var(--sage)' }}>${player.cash.toLocaleString()}</span>
            </div>
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={onLeave}>
            {player.hoursRemaining <= 0 ? 'Done (End Week)' : 'Leave Building'}
          </button>
        </div>
      </div>
    </div>
  );
};
