import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  Shield,
  Sparkles,
  TrendingDown,
  TrendingUp,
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
  isRentOfficeOpen,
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

interface ModernInteriorProps {
  state: GameState;
  initialSpeech: string;
  onAction: (result: ActionResult) => void;
  onLeave: () => void;
}

const COURSE_ACCENTS = [
  { bg: '#ecfdf5', border: '#10b981', bar: '#059669' },
  { bg: '#eff6ff', border: '#3b82f6', bar: '#2563eb' },
  { bg: '#fffbeb', border: '#f59e0b', bar: '#d97706' },
  { bg: '#fdf2f8', border: '#ec4899', bar: '#db2777' },
  { bg: '#f0f9ff', border: '#06b6d4', bar: '#0891b2' },
  { bg: '#f5f3ff', border: '#8b5cf6', bar: '#7c3aed' },
];

const Sparkline: React.FC<{ values: number[]; color: string }> = ({ values, color }) => {
  if (values.length < 2) {
    return <span style={{ fontSize: '0.78em', opacity: 0.65 }}>Flat</span>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 64;
  const h = 20;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - ((v - min) / range) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ display: 'block' }}>
      <polyline fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
};

export const ModernInterior: React.FC<ModernInteriorProps> = ({
  state,
  initialSpeech,
  onAction,
  onLeave,
}) => {
  const ed = EDITIONS[state.edition];
  const player = getActivePlayer(state);
  const loc = ed.locations[player.location];

  const isApartment = player.location === 'low_cost_housing' || player.location === 'security_apts';
  const [speech, setSpeech] = useState(initialSpeech);
  const [speechVisible, setSpeechVisible] = useState(!isApartment && Boolean(initialSpeech));
  const [empTab, setEmpTab] = useState<'location' | 'eligible' | 'pay'>('location');
  const [selectedEmployer, setSelectedEmployer] = useState<LocationId | null>(null);
  const [bankMode, setBankMode] = useState<'main' | 'broker' | 'loans'>('main');
  const [selectedStock, setSelectedStock] = useState<StockId>('tbills');
  const [uniTab, setUniTab] = useState<'open' | 'all'>('open');
  const [pawnTab, setPawnTab] = useState<'pawn' | 'redeem' | 'buy'>('pawn');
  const [showShiftCard, setShowShiftCard] = useState(false);

  // Reset sub-views strictly when entering a different location (never wipe Trading Desk or Shift Card on action!)
  useEffect(() => {
    const apt = player.location === 'low_cost_housing' || player.location === 'security_apts';
    setSpeech(initialSpeech);
    setSpeechVisible(!apt && Boolean(initialSpeech));
    setEmpTab('location');
    setSelectedEmployer(null);
    setBankMode('main');
    setUniTab('open');
    setPawnTab('pawn');
    setShowShiftCard(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.location]);

  useEffect(() => {
    if (!speechVisible) return;
    const t = window.setTimeout(() => setSpeechVisible(false), 5500);
    return () => window.clearTimeout(t);
  }, [speech, speechVisible]);

  const run = (res: ActionResult, isWork = false) => {
    const nextText = res.voiceQuote || res.message;
    if (nextText) {
      setSpeech(nextText);
      setSpeechVisible(true);
    }
    if (isWork && res.ok) {
      setShowShiftCard(true);
    }
    if (res.sfx) soundEngine.playSfx(res.sfx);
    onAction(res);
  };

  const worksHere = Boolean(player.job && player.job.locationId === player.location);
  const uniformOk = worksHere ? meetsUniformRequirement(player, player.job!.uniform) : true;
  const maxShiftsLeft = Math.ceil(player.hoursRemaining / 6);

  const jobAssessments = useMemo(
    () => ed.jobs.map((job) => ({ job, assess: getJobHireChance(state, player, job) })),
    [ed.jobs, state, player]
  );

  const EMPLOYER_ORDER: LocationId[] = [
    'zmart',
    'monolith_burgers',
    'qt_clothing',
    'socket_city',
    'hitech_u',
    'factory',
    'bank',
    'blacks_market',
    'rent_office',
  ];

  const workplaces = useMemo(() => {
    return EMPLOYER_ORDER.map((locId) => {
      const jobsAtLoc = jobAssessments.filter((x) => x.job.locationId === locId);
      const eligibleCount = jobsAtLoc.filter((x) => x.assess.chance > 0).length;
      const minWage = jobsAtLoc.length ? Math.min(...jobsAtLoc.map((x) => x.assess.offeredWage)) : 0;
      const maxWage = jobsAtLoc.length ? Math.max(...jobsAtLoc.map((x) => x.assess.offeredWage)) : 0;
      const hasCurrentJob = player.job?.locationId === locId;
      return { locId, jobsAtLoc, eligibleCount, minWage, maxWage, hasCurrentJob };
    });
  }, [jobAssessments, player.job]);

  const renderSpeech = () => {
    if (!speechVisible || !speech) return null;
    return (
      <div
        className="m5k-speech-banner"
        onClick={() => setSpeechVisible(false)}
        title="Click to dismiss"
      >
        {speech}
      </div>
    );
  };

  const renderWorkButton = () => {
    if (!worksHere || !player.job) return null;
    return (
      <div className="c5k-work-group">
        <button
          type="button"
          className="m5k-btn m5k-btn-amber"
          disabled={player.hoursRemaining <= 0 || !uniformOk}
          onClick={() => run(workShift(state, 1), true)}
          title={
            !uniformOk
              ? `Requires ${player.job.uniform} wardrobe!`
              : `Work 6h as ${player.job.title} ($${player.job.wage}/hr)`
          }
        >
          <Clock size={13} /> {!uniformOk ? 'Need Outfit' : 'Work 6h'}
        </button>
        {maxShiftsLeft > 1 && uniformOk && (
          <button
            type="button"
            className="m5k-btn m5k-btn-coral"
            disabled={player.hoursRemaining <= 0}
            onClick={() => run(workShift(state, Math.min(3, maxShiftsLeft)), true)}
          >
            ×{Math.min(3, maxShiftsLeft)}
          </button>
        )}
      </div>
    );
  };

  const renderJobRow = (
    item: { job: JobDefinition; assess: ReturnType<typeof getJobHireChance> },
    showEmployer = false
  ) => {
    const { job, assess } = item;
    const isCurrent = player.job?.id === job.id;
    const isZero = assess.chance === 0 && !isCurrent;
    const isHired = assess.chance === 100 && !isCurrent;
    const canAskRaise = Boolean(isCurrent && player.job && assess.offeredWage > player.job.wage);

    return (
      <div
        key={job.id}
        className={`m5k-job-row ${isCurrent ? 'is-current' : isZero ? 'is-zero' : 'is-ok'}`}
      >
        <div className="c5k-job-main">
          <div className="c5k-job-top">
            <span className="c5k-job-title">{job.title}</span>
            <span className="m5k-job-wage mono">${assess.offeredWage}/hr</span>
            {showEmployer && (
              <span className="m5k-job-emp">• {ed.locations[job.locationId].shortName}</span>
            )}
            {isCurrent ? (
              <span className="c5k-tag c5k-tag-teal">CURRENT</span>
            ) : isZero ? (
              <span className="c5k-tag c5k-tag-red">0% CHANCE</span>
            ) : isHired ? (
              <span className="c5k-tag c5k-tag-green">100% HIRE</span>
            ) : (
              <span className="c5k-tag c5k-tag-amber">{assess.chance}% ODDS</span>
            )}
          </div>
          <div className="c5k-job-sub">
            {isCurrent ? (
              canAskRaise ? (
                <span style={{ color: '#047857', fontWeight: 700 }}>
                  Market wage ${assess.offeredWage}/hr — ready for merit raise!
                </span>
              ) : (
                `Current wage $${player.job!.wage}/hr • Outfit: ${job.uniform}`
              )
            ) : isZero ? (
              <span style={{ color: '#b91c1c', fontWeight: 700 }}>{assess.reasons.join(' • ')}</span>
            ) : (
              `Outfit: ${job.uniform}${
                job.reqDegrees.length > 0
                  ? ` • ${job.reqDegrees.map((d) => ed.degrees[d].shortName).join(' + ')}`
                  : ''
              }`
            )}
          </div>
        </div>
        <button
          type="button"
          className={`m5k-mini-btn ${
            isCurrent
              ? canAskRaise
                ? 'is-teal'
                : ''
              : isZero
              ? 'is-red'
              : 'is-teal'
          }`}
          disabled={player.hoursRemaining < 1 || (isCurrent && !canAskRaise)}
          onClick={() => run(applyForJob(state, job.id))}
        >
          {isCurrent ? (canAskRaise ? 'Raise' : 'Active') : 'Apply'}
        </button>
      </div>
    );
  };

  // =========================================================================
  // 1. TALENT HUB (Modern Recruiting Studio + 3-Tab Matcher)
  // =========================================================================
  if (player.location === 'employment_office') {
    const eligibleJobs = jobAssessments
      .filter((x) => x.assess.chance > 0 || player.job?.id === x.job.id)
      .sort((a, b) => b.assess.offeredWage - a.assess.offeredWage);
    const byPayJobs = [...jobAssessments].sort(
      (a, b) => b.assess.offeredWage - a.assess.offeredWage || b.assess.chance - a.assess.chance
    );
    const activeEmpData = selectedEmployer
      ? workplaces.find((w) => w.locId === selectedEmployer) || null
      : null;

    return (
      <div className="m5k-panel m5k-talent">
        <div className="m5k-banner m5k-banner-talent">
          <span>TALENT HUB</span>
          <span className="m5k-banner-meta mono">
            Exp {player.experience} • Dep {player.dependability} • {player.degrees.length} Certs
          </span>
        </div>

        {empTab === 'location' && activeEmpData ? (
          <div className="m5k-talent-drill">
            <div className="m5k-subbar">
              <button
                type="button"
                className="m5k-mini-btn"
                onClick={() => setSelectedEmployer(null)}
              >
                <ArrowLeft size={12} /> Employers
              </button>
              <strong>{ed.locations[activeEmpData.locId].name} Open Roles</strong>
            </div>
            <div className="m5k-scroll-area">
              {activeEmpData.jobsAtLoc.map((item) => renderJobRow(item, false))}
            </div>
            {renderSpeech()}
            <div className="m5k-footer-bar">
              <button type="button" className="m5k-btn m5k-btn-ghost" onClick={() => setSelectedEmployer(null)}>
                Back
              </button>
              <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="m5k-talent-body">
            <div className="m5k-tabs-row">
              <button
                type="button"
                className={`m5k-tab ${empTab === 'location' ? 'active' : ''}`}
                onClick={() => {
                  setEmpTab('location');
                  setSelectedEmployer(null);
                }}
              >
                By Employer
              </button>
              <button
                type="button"
                className={`m5k-tab ${empTab === 'eligible' ? 'active' : ''}`}
                onClick={() => setEmpTab('eligible')}
              >
                Eligible ({eligibleJobs.length})
              </button>
              <button
                type="button"
                className={`m5k-tab ${empTab === 'pay' ? 'active' : ''}`}
                onClick={() => setEmpTab('pay')}
              >
                By Pay
              </button>
            </div>

            {empTab === 'location' ? (
              <div className="m5k-talent-split">
                <div className="m5k-employers-col">
                  {workplaces.map((wp) => (
                    <button
                      key={wp.locId}
                      type="button"
                      className={`m5k-employer-row ${wp.hasCurrentJob ? 'is-mine' : ''}`}
                      onClick={() => setSelectedEmployer(wp.locId)}
                    >
                      <span className="m5k-emp-name">{ed.locations[wp.locId].shortName}</span>
                      <span className="m5k-emp-meta mono">
                        ${wp.minWage}–${wp.maxWage}
                        {wp.eligibleCount > 0 ? (
                          <span className="c5k-dot-badge green">{wp.eligibleCount} ok</span>
                        ) : (
                          <span className="c5k-dot-badge red">0%</span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="m5k-portrait-col">
                  <div className="m5k-portrait-frame">
                    <img src={loc.clerkPortrait} alt={loc.clerkName} />
                  </div>
                  <div className="m5k-clerk-caption">
                    <strong>{loc.clerkName}</strong>
                    <span>
                      {player.job
                        ? `${player.job.title} ($${player.job.wage}/hr)`
                        : 'Roast & Bite Barista = 100% hire!'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="m5k-scroll-area">
                {(empTab === 'eligible' ? eligibleJobs : byPayJobs).map((item) =>
                  renderJobRow(item, true)
                )}
              </div>
            )}

            {renderSpeech()}

            <div className="m5k-footer-bar">
              <span className="m5k-footer-hint">Esc exits Talent Hub</span>
              <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. MICRO-LOFTS & SKYLINE SUITES (Full-Bleed 5K Sunlit Interiors!)
  // =========================================================================
  if (player.location === 'low_cost_housing' || player.location === 'security_apts') {
    const isSec = player.location === 'security_apts';
    const roomImg = isSec ? '/assets/modern/apt_skyline.webp' : '/assets/modern/apt_microloft.webp';
    return (
      <div className="m5k-panel m5k-apt">
        <div className={`m5k-banner ${isSec ? 'm5k-banner-skyline' : 'm5k-banner-loft'}`}>
          <span>{isSec ? 'SKYLINE SUITES PENTHOUSE' : 'MICRO-LOFT STUDIO'}</span>
          <span className="m5k-banner-meta mono">
            Recharge {player.relaxation}/50 • Lease ${player.lockedRent}/mo
          </span>
        </div>

        <div className="m5k-apt-scene">
          <img src={roomImg} alt={loc.name} className="c5k-apt-bg" />
          <div className="m5k-apt-hud">
            {isSec && (
              <span className="m5k-apt-pill safe">
                <Shield size={12} /> Smart-Key Protected
              </span>
            )}
            {player.durables.length > 0 && (
              <span className="m5k-apt-pill">
                Tech: {player.durables.map((d) => ed.durables[d.id].name).join(', ')}
              </span>
            )}
          </div>
          {renderSpeech()}
        </div>

        <div className="c5k-footer-bar c5k-footer-over">
          <button
            type="button"
            className="m5k-btn m5k-btn-teal"
            disabled={player.hoursRemaining < 1}
            onClick={() => run(relaxAtHome(state))}
          >
            <Sparkles size={13} /> Recharge (6h)
          </button>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. ROAST & BITE CAFÉ (Warm Espresso & Terracotta + Smash Burger/Matcha Tray)
  // =========================================================================
  if (player.location === 'monolith_burgers') {
    return (
      <div className="m5k-panel m5k-cafe">
        <div className="m5k-top-split">
          <div className="m5k-hero-banner m5k-banner-cafe">
            <span className="m5k-cafe-title">ROAST &amp; BITE</span>
            <span className="m5k-cafe-sub">CRAFT COFFEE &amp; SMASH BURGERS</span>
          </div>
          <div className="m5k-portrait-box">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="m5k-shop-body">
          <div className="m5k-prop-box">
            {showShiftCard ? (
              <div className="m5k-shift-clock">
                <Clock size={34} />
                <strong>SHIFT LOGGED!</strong>
                <span className="mono">${player.job?.wage || 5}/hr • Barista Deck</span>
              </div>
            ) : (
              <img src="/assets/modern/prop_cafe.webp" alt="Roast & Bite Smash Burger & Matcha" />
            )}
          </div>

          <div className="m5k-menu-list">
            {ed.fastFoodItems.map((item) => {
              const price = getAdjustedPrice(item.basePrice, state.economyReading);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="m5k-dotted-row"
                  disabled={player.cash < price}
                  onClick={() => run(buyStoreItem(state, item))}
                >
                  <span className="c5k-row-name">
                    {item.name}
                    {item.happiness > 0 && <em className="c5k-hap-note"> +{item.happiness}☺</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="m5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          {renderWorkButton() || <span className="m5k-footer-hint">Quick bite feeds you this week</span>}
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. GREENLEAF MARKET (Botanical Sage Glasshouse + Canvas Tote Prop)
  // =========================================================================
  if (player.location === 'blacks_market') {
    return (
      <div className="m5k-panel m5k-market">
        <div className="m5k-top-split">
          <div className="m5k-hero-banner m5k-banner-market">
            <span className="m5k-market-title">GreenLeaf Market</span>
            <span className="m5k-market-sub">ORGANIC MEAL PREP • RAFFLE • BRIEFING</span>
          </div>
          <div className="m5k-portrait-box">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="m5k-shop-body">
          <div className="m5k-prop-box">
            <img src="/assets/modern/prop_groceries.webp" alt="Organic Groceries Tote" />
          </div>
          <div className="m5k-menu-list">
            {ed.freshFoodItems.map((item) => {
              const price = item.fixedPrice
                ? item.basePrice
                : getAdjustedPrice(item.basePrice, state.economyReading);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="m5k-dotted-row"
                  disabled={player.cash < price}
                  onClick={() => run(buyStoreItem(state, item))}
                >
                  <span className="c5k-row-name">
                    {item.name}
                    {item.happiness > 0 && <em className="c5k-hap-note"> +{item.happiness}☺</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="m5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          {renderWorkButton() || <span className="m5k-footer-hint">Smart Fridge stores 6w fresh food</span>}
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. THREADS STUDIO (Editorial Noir & Warm Champagne Atelier)
  // =========================================================================
  if (player.location === 'qt_clothing') {
    const itemsOrdered = [...ed.qtClothingItems].reverse();
    const curTier = getBestClothingTier(player);
    return (
      <div className="m5k-panel m5k-threads">
        <div className="m5k-top-split">
          <div className="m5k-hero-banner m5k-banner-threads">
            <span className="m5k-threads-title">THREADS STUDIO</span>
            <span className="m5k-threads-sub">CAPSULE WARDROBE &amp; TAILORING</span>
          </div>
          <div className="m5k-portrait-box">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="m5k-shop-body">
          <div className="m5k-wardrobe-card">
            <div className="m5k-wardrobe-head">YOUR CLOSET</div>
            <div className="m5k-wardrobe-line">
              <span>Executive</span>
              <strong className="mono">{player.clothes.business}w</strong>
            </div>
            <div className="m5k-wardrobe-line">
              <span>Smart-Casual</span>
              <strong className="mono">{player.clothes.dress}w</strong>
            </div>
            <div className="m5k-wardrobe-line">
              <span>Streetwear</span>
              <strong className="mono">{player.clothes.casual}w</strong>
            </div>
            <div className="m5k-wardrobe-pill">
              Wearing: <strong>{curTier.toUpperCase()}</strong>
            </div>
          </div>

          <div className="m5k-menu-list">
            {itemsOrdered.map((item) => {
              const price = getAdjustedPrice(item.basePrice, state.economyReading);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="m5k-dotted-row m5k-row-tall"
                  disabled={player.cash < price}
                  onClick={() => run(buyStoreItem(state, item))}
                >
                  <span className="c5k-row-name">
                    {item.name}
                    {item.happiness > 0 && <em className="c5k-hap-note"> +{item.happiness}☺</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="m5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          {renderWorkButton() || <span className="m5k-footer-hint">Lasts 11–13 weeks per capsule</span>}
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. DROPSHOP OUTLET (Crisp Electric-Teal Flash Drop Gallery)
  // =========================================================================
  if (player.location === 'zmart') {
    return (
      <div className="m5k-panel m5k-dropshop">
        <div className="m5k-top-split">
          <div className="m5k-hero-banner m5k-banner-dropshop">
            <span className="m5k-dropshop-title">DROPSHOP</span>
            <span className="m5k-dropshop-sub">6 ROTATING FLASH DROPS WEEKLY</span>
          </div>
          <div className="m5k-portrait-box">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="m5k-scroll-area">
          {player.zmartInventory.map((key) => {
            if (key.startsWith('dur:')) {
              const dId = key.replace('dur:', '') as DurableId;
              const def = ed.durables[dId];
              const price = getAdjustedPrice(def.zmartPrice || def.socketPrice || 100, state.economyReading);
              const owned = hasDurable(player, dId);
              return (
                <button
                  key={key}
                  type="button"
                  className={`m5k-dotted-row ${owned ? 'is-owned' : ''}`}
                  disabled={player.cash < price || owned}
                  onClick={() => run(buyDurable(state, dId, 'zmart'))}
                >
                  <span className="c5k-row-name">
                    {def.name} {owned && <em className="c5k-owned-tag">✓ Owned</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="m5k-row-price mono">${price}</span>
                </button>
              );
            }
            const extraId = key.replace('item:', '');
            const item = ed.zmartExtraItems.find((x) => x.id === extraId);
            if (!item) return null;
            const price = getAdjustedPrice(item.basePrice, state.economyReading);
            return (
              <button
                key={key}
                type="button"
                className="m5k-dotted-row"
                disabled={player.cash < price}
                onClick={() => run(buyStoreItem(state, item))}
              >
                <span className="c5k-row-name">
                  {item.name}
                  {item.category === 'junk' && <em className="c5k-junk-tag"> (gag drop)</em>}
                  {item.happiness > 0 && <em className="c5k-hap-note"> +{item.happiness}☺</em>}
                </span>
                <span className="c5k-dots" />
                <span className="m5k-row-price mono">${price}</span>
              </button>
            );
          })}
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          {renderWorkButton() || <span className="m5k-footer-hint">Fresh inventory every Monday</span>}
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. CIRCUIT LAB (Mirrored Flagship Tech Showroom: Tech Plinth TL, Specialist BR!)
  // =========================================================================
  if (player.location === 'socket_city') {
    const durableIds = (Object.keys(ed.durables) as DurableId[]).filter(
      (id) => typeof ed.durables[id].socketPrice === 'number'
    );
    return (
      <div className="m5k-panel m5k-circuit">
        <div className="c5k-socket-grid m5k-circuit-grid">
          <div className="m5k-prop-box m5k-circuit-prop c5k-socket-fridge">
            <img src="/assets/modern/prop_tech.webp" alt="Circuit Lab Flagship Hardware" />
          </div>
          <div className="m5k-banner-circuit">
            <span className="m5k-circuit-title">CIRCUIT LAB</span>
            <span className="m5k-circuit-sub">FLAGSHIP SMART HOME &amp; WORKSTATIONS</span>
          </div>

          <div className="m5k-scroll-area c5k-socket-list">
            {durableIds.map((id) => {
              const def = ed.durables[id];
              const price = getAdjustedPrice(def.socketPrice!, state.economyReading);
              const owned = hasDurable(player, id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`m5k-dotted-row ${owned ? 'is-owned' : ''}`}
                  disabled={player.cash < price || owned}
                  onClick={() => run(buyDurable(state, id, 'socket_city'))}
                >
                  <span className="c5k-row-name">
                    {def.name} {owned && <em className="c5k-owned-tag">✓</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="m5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>

          <div className="m5k-portrait-box c5k-socket-clerk">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          {renderWorkButton() || <span className="m5k-footer-hint">Workstation cuts courses by 1 session</span>}
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 8. APEX ACADEMY (Sunlit Oak & Deep Navy Stackable Certification Cards)
  // =========================================================================
  if (player.location === 'hitech_u') {
    const fee = getAdjustedPrice(BASE_ENROLLMENT_FEE, state.economyReading);
    const lessonsNeeded = getLessonsRequiredForDegree(player);
    const available = getAvailableDegrees(state, player);
    const shownDegrees = uniTab === 'open' ? available : ed.degreeOrder;

    return (
      <div className="m5k-panel m5k-apex">
        <div className="m5k-top-split left-portrait">
          <div className="m5k-portrait-box">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
          <div className="c5k-uni-head-col">
            <div className="m5k-banner-apex">
              <span className="m5k-apex-title">APEX ACADEMY</span>
              <span className="m5k-apex-sub">
                {player.degrees.length}/11 Credentials • {lessonsNeeded} sessions/track
              </span>
            </div>
            <div className="m5k-apex-bar">
              <span>
                {player.enrolledCredits > 0 ? `Active Credits: ${player.enrolledCredits}` : `Enrollment: $${fee}`}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`m5k-tab ${uniTab === 'open' ? 'active' : ''}`}
                  onClick={() => setUniTab('open')}
                >
                  Open ({available.length})
                </button>
                <button
                  type="button"
                  className={`m5k-tab ${uniTab === 'all' ? 'active' : ''}`}
                  onClick={() => setUniTab('all')}
                >
                  All 11
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="m5k-scroll-area">
          {shownDegrees.map((degId, idx) => {
            const deg = ed.degrees[degId];
            const completed = player.degrees.includes(degId);
            const progCount = player.courseProgress[degId] || 0;
            const prereqMet = !deg.prerequisite || player.degrees.includes(deg.prerequisite);
            const col = COURSE_ACCENTS[idx % COURSE_ACCENTS.length];
            const pct = completed ? 100 : Math.round((progCount / lessonsNeeded) * 100);

            return (
              <button
                key={degId}
                type="button"
                className={`m5k-course-card ${completed ? 'is-done' : !prereqMet ? 'is-locked' : ''}`}
                style={
                  !completed && prereqMet
                    ? { background: col.bg, borderColor: col.border }
                    : undefined
                }
                disabled={completed || !prereqMet || player.hoursRemaining < 1}
                onClick={() => {
                  if (progCount === 0 && player.enrolledCredits === 0) {
                    const enr = enrollCourse(state);
                    if (!enr.ok) {
                      run(enr);
                      return;
                    }
                    run(studyDegree(enr.state, degId));
                  } else {
                    run(studyDegree(state, degId));
                  }
                }}
              >
                <div className="m5k-course-top">
                  <span className="m5k-course-name">
                    {completed && <CheckCircle2 size={13} style={{ marginRight: 5 }} />}
                    {deg.name}
                  </span>
                  <span className="mono m5k-course-meta">
                    {completed
                      ? 'Earned'
                      : !prereqMet
                      ? `Needs ${ed.degrees[deg.prerequisite!].shortName}`
                      : progCount > 0
                      ? `${progCount}/${lessonsNeeded} • Study 6h`
                      : player.enrolledCredits > 0
                      ? 'Start 6h'
                      : `Enroll $${fee} + Study 6h`}
                  </span>
                </div>
                {prereqMet && (
                  <div className="m5k-course-track">
                    <div
                      className="m5k-course-fill"
                      style={{ width: `${pct}%`, background: completed ? '#059669' : col.bar }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="m5k-btn m5k-btn-teal"
              disabled={player.cash < fee}
              onClick={() => run(enrollCourse(state))}
            >
              Enroll (${fee})
            </button>
            {renderWorkButton()}
          </div>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 9. CLOUDCORP HQ (Sleek Slate-and-Glass Tech Campus Engineering Deck!)
  // =========================================================================
  if (player.location === 'factory') {
    return (
      <div className="m5k-panel m5k-cloudcorp">
        <div className="m5k-banner m5k-banner-cloud">
          <span>CLOUDCORP CAMPUS HQ</span>
          <span className="m5k-banner-meta">TOP EXECUTIVE &amp; ENGINEERING TRACK</span>
        </div>

        <div className="m5k-cloud-body">
          <div className="m5k-portrait-box m5k-cloud-portrait">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>

          <div className="m5k-cloud-deck">
            {worksHere && player.job ? (
              <>
                <div className="m5k-cloud-role">
                  <Briefcase size={16} /> {player.job.title}
                </div>
                <div className="m5k-cloud-wage mono">
                  ${player.job.wage}/hr • 6h Sprint Block
                </div>
                {showShiftCard && (
                  <div className="m5k-cloud-status">✓ Milestone shipped! Payroll deposited.</div>
                )}
                {!uniformOk && (
                  <div className="c5k-factory-warn">
                    Requires {player.job.uniform} wardrobe from Threads Studio!
                  </div>
                )}
                <div className="m5k-cloud-actions">
                  <button
                    type="button"
                    className="m5k-btn m5k-btn-amber"
                    disabled={player.hoursRemaining <= 0 || !uniformOk}
                    onClick={() => run(workShift(state, 1), true)}
                  >
                    Clock Sprint (6h)
                  </button>
                  {maxShiftsLeft > 1 && uniformOk && (
                    <button
                      type="button"
                      className="m5k-btn m5k-btn-coral"
                      disabled={player.hoursRemaining <= 0}
                      onClick={() => run(workShift(state, Math.min(3, maxShiftsLeft)), true)}
                    >
                      Work ×{Math.min(3, maxShiftsLeft)}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="m5k-cloud-idle">
                <strong>CloudCorp Innovation Campus</strong>
                <p>
                  Visit <strong>Talent Hub</strong> to apply for engineering, product, or leadership roles — all the way up to <strong>VP of Product ($25/hr base)</strong>!
                </p>
              </div>
            )}
          </div>
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          <span className="m5k-footer-hint">9 career tiers • Highest salaries in town</span>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 10. VANGUARD VAULT + LIVE MARKETS DESK WITH 12-WEEK SPARKLINES!
  // =========================================================================
  if (player.location === 'bank') {
    if (bankMode === 'broker') {
      const selDef = ed.stocks[selectedStock];
      const selState = state.stocks[selectedStock];
      const held = player.stocks[selectedStock] || 0;
      const canBuy = player.cash >= selState.price;
      const canBuy5 = player.cash >= selState.price * 5;
      const canSell = held > 0;

      return (
        <div className="m5k-panel m5k-markets">
          <div className="m5k-banner m5k-banner-markets">
            <span>VANGUARD MARKETS DESK</span>
            <span className="m5k-banner-meta mono">Cash ${player.cash.toLocaleString()}</span>
          </div>

          <div className="m5k-market-list">
            {STOCK_ORDER.map((sId) => {
              const def = ed.stocks[sId];
              const st = state.stocks[sId];
              const shares = player.stocks[sId] || 0;
              const val = shares * st.price;
              const prev = st.history.length >= 2 ? st.history[st.history.length - 2] : st.price;
              const up = st.price >= prev;
              const isSel = selectedStock === sId;
              return (
                <button
                  key={sId}
                  type="button"
                  className={`m5k-market-row ${isSel ? 'selected' : ''}`}
                  onClick={() => setSelectedStock(sId)}
                >
                  <div className="m5k-mkt-name">
                    <strong>{def.name}</strong>
                    <span className="mono">{def.ticker}</span>
                  </div>
                  <div className="m5k-mkt-spark">
                    <Sparkline values={st.history} color={def.fixed ? '#64748b' : up ? '#10b981' : '#ef4444'} />
                  </div>
                  <div className={`m5k-mkt-price mono ${up ? 'up' : 'down'}`}>
                    ${st.price}
                    {!def.fixed && (up ? <TrendingUp size={11} /> : <TrendingDown size={11} />)}
                  </div>
                  <div className="m5k-mkt-hold mono">
                    {shares > 0 ? `${shares} ($${val})` : '$0'}
                  </div>
                </button>
              );
            })}
          </div>

          {renderSpeech()}

          <div className="m5k-footer-bar">
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="m5k-btn m5k-btn-teal"
                disabled={!canBuy}
                onClick={() => run(tradeStock(state, selectedStock, 'buy', 1))}
              >
                Buy 1
              </button>
              {state.rules.fastLanePlus && (
                <button
                  type="button"
                  className="m5k-btn m5k-btn-ghost"
                  disabled={!canBuy5}
                  onClick={() => run(tradeStock(state, selectedStock, 'buy', 5))}
                >
                  Buy 5
                </button>
              )}
              <button
                type="button"
                className="m5k-btn m5k-btn-amber"
                disabled={!canSell}
                onClick={() => run(tradeStock(state, selectedStock, 'sell', 1))}
              >
                Sell 1
              </button>
              {state.rules.fastLanePlus && held > 1 && (
                <button
                  type="button"
                  className="m5k-btn m5k-btn-coral"
                  onClick={() => run(tradeStock(state, selectedStock, 'sell', held))}
                >
                  Sell All
                </button>
              )}
            </div>
            <button type="button" className="m5k-btn m5k-btn-primary" onClick={() => setBankMode('main')}>
              Back
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="m5k-panel m5k-vault">
        <div className="m5k-vault-grid">
          <div className="m5k-vault-left">
            <div className="m5k-portrait-box">
              <img src={loc.clerkPortrait} alt={loc.clerkName} />
            </div>
            <div className="m5k-vault-piggy">
              <img src="/assets/modern/prop_vault.webp" alt="Vanguard Vault Reserve" />
              <div className="c5k-piggy-bal mono">Vault: ${player.bankBalance.toLocaleString()}</div>
            </div>
          </div>

          <div className="m5k-vault-right">
            <div className="m5k-banner m5k-banner-vault">VANGUARD VAULT</div>

            {bankMode === 'main' ? (
              <div className="m5k-vault-menu">
                <div className="c5k-bank-action-row">
                  <button
                    type="button"
                    className="m5k-vault-btn"
                    disabled={player.cash <= 0}
                    onClick={() => run(bankDeposit(state, Math.min(100, player.cash)))}
                  >
                    Deposit ${Math.min(100, Math.max(0, player.cash))}
                  </button>
                  <button
                    type="button"
                    className="m5k-mini-btn"
                    disabled={player.cash <= 0}
                    onClick={() => run(bankDeposit(state, player.cash))}
                  >
                    All (${player.cash})
                  </button>
                </div>

                <div className="c5k-bank-action-row">
                  <button
                    type="button"
                    className="m5k-vault-btn"
                    disabled={player.bankBalance <= 0}
                    onClick={() => run(bankWithdraw(state, Math.min(100, player.bankBalance)))}
                  >
                    Withdraw ${Math.min(100, Math.max(0, player.bankBalance))}
                  </button>
                  <button
                    type="button"
                    className="m5k-mini-btn"
                    disabled={player.bankBalance <= 0}
                    onClick={() => run(bankWithdraw(state, player.bankBalance))}
                  >
                    All (${player.bankBalance})
                  </button>
                </div>

                <button
                  type="button"
                  className="m5k-vault-btn"
                  disabled={player.loanDebt <= 0}
                  onClick={() => setBankMode('loans')}
                >
                  Credit Line Payment {player.loanDebt > 0 ? `(Owes $${player.loanDebt})` : '(Debt-Free)'}
                </button>

                <button
                  type="button"
                  className="m5k-vault-btn"
                  onClick={() => setBankMode('loans')}
                >
                  Apply For Credit Line
                </button>

                <button
                  type="button"
                  className="m5k-vault-btn highlight"
                  disabled={player.hoursRemaining < 1}
                  onClick={() => {
                    const res = visitBroker(state);
                    run(res);
                    if (res.ok) setBankMode('broker');
                  }}
                >
                  Open Live Markets Desk (2h) →
                </button>
              </div>
            ) : (
              <div className="m5k-vault-menu">
                <div className="m5k-clerk-caption">
                  Credit Balance: <strong className="mono">${player.loanDebt}</strong> • Payments $50/mo
                </div>
                {player.loanDebt > 0 && (() => {
                  const monthlyPay = Math.min(45, player.loanDebt) + 5;
                  const fullPayoff = player.loanDebt + Math.ceil(player.loanDebt / 45) * 5;
                  return (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="m5k-mini-btn is-teal"
                        disabled={player.cash < monthlyPay}
                        onClick={() => run(repayLoan(state, false))}
                      >
                        Pay ${monthlyPay}
                      </button>
                      <button
                        type="button"
                        className="m5k-mini-btn is-teal"
                        disabled={player.cash < fullPayoff}
                        onClick={() => run(repayLoan(state, true))}
                      >
                        Pay Off (${fullPayoff})
                      </button>
                    </div>
                  );
                })()}
                <button
                  type="button"
                  className="m5k-vault-btn"
                  disabled={player.hoursRemaining < 1}
                  onClick={() => run(applyForLoan(state))}
                >
                  Apply for Credit Line (2h)
                </button>
                <button
                  type="button"
                  className="m5k-mini-btn"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => setBankMode('main')}
                >
                  ← Back to Vault
                </button>
              </div>
            )}
          </div>
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          {renderWorkButton() || <span className="m5k-footer-hint">Vault funds stay safe from Porch Pirate Phil</span>}
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 11. RE-SELL EXCHANGE (Curated Amber-Mustard Vintage & Tech Hub)
  // =========================================================================
  if (player.location === 'pawn_shop') {
    const myPawned = state.pawnShopItems.filter((p) => p.ownerPlayerId === player.id && !p.forSale);
    const forSale = state.pawnShopItems.filter((p) => p.forSale);

    return (
      <div className="m5k-panel m5k-resell">
        <div className="m5k-top-split left-portrait">
          <div className="m5k-portrait-box">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
          <div className="c5k-pawn-head-col">
            <div className="m5k-banner m5k-banner-resell">RE-SELL EXCHANGE</div>
            <div className="m5k-resell-tabs">
              <button
                type="button"
                className={`m5k-tab ${pawnTab === 'pawn' ? 'active' : ''}`}
                onClick={() => setPawnTab('pawn')}
              >
                Sell ({player.durables.length})
              </button>
              <button
                type="button"
                className={`m5k-tab ${pawnTab === 'redeem' ? 'active' : ''}`}
                onClick={() => setPawnTab('redeem')}
              >
                Reclaim ({myPawned.length})
              </button>
              <button
                type="button"
                className={`m5k-tab ${pawnTab === 'buy' ? 'active' : ''}`}
                onClick={() => setPawnTab('buy')}
              >
                Pre-Owned ({forSale.length})
              </button>
            </div>
          </div>
        </div>

        <div className="m5k-scroll-area">
          {pawnTab === 'pawn' &&
            (player.durables.length === 0 ? (
              <div className="c5k-empty-msg">No tech or study guides to flip right now.</div>
            ) : (
              player.durables.map((d, idx) => (
                <button
                  key={`${d.id}_${idx}`}
                  type="button"
                  className="m5k-dotted-row"
                  onClick={() => run(pawnDurable(state, idx))}
                >
                  <span className="c5k-row-name">{ed.durables[d.id].name}</span>
                  <span className="c5k-dots" />
                  <span className="m5k-row-price mono">Get ${getPawnOffer(state, d.purchasePrice)}</span>
                </button>
              ))
            ))}

          {pawnTab === 'redeem' &&
            (myPawned.length === 0 ? (
              <div className="c5k-empty-msg">No items currently held for reclamation.</div>
            ) : (
              myPawned.map((item) => {
                const cost = Math.round(item.purchasePrice * 0.5);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="m5k-dotted-row"
                    disabled={player.cash < cost}
                    onClick={() => run(redeemOrBuyPawnItem(state, item.id))}
                  >
                    <span className="c5k-row-name">{ed.durables[item.durableId].name}</span>
                    <span className="c5k-dots" />
                    <span className="m5k-row-price mono">${cost}</span>
                  </button>
                );
              })
            ))}

          {pawnTab === 'buy' &&
            (forSale.length === 0 ? (
              <div className="c5k-empty-msg">Curated pre-owned shelves are empty this week.</div>
            ) : (
              forSale.map((item) => {
                const cost = Math.round(item.purchasePrice * 0.5);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="m5k-dotted-row"
                    disabled={player.cash < cost}
                    onClick={() => run(redeemOrBuyPawnItem(state, item.id))}
                  >
                    <span className="c5k-row-name">{ed.durables[item.durableId].name}</span>
                    <span className="c5k-dots" />
                    <span className="m5k-row-price mono">${cost}</span>
                  </button>
                );
              })
            ))}
        </div>

        {renderSpeech()}

        <div className="m5k-footer-bar">
          <span className="m5k-footer-hint">Reclaim within 3 weeks at 50%</span>
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 12. LEASING OFFICE (Closed Cedar Pavilion OR Open Leasing Manager)
  // =========================================================================
  const rentOpen = isRentOfficeOpen(state, player);
  const canRent = canUseRentServices(state, player);
  const lowRent = getAdjustedPrice(BASE_LOW_COST_RENT, state.economyReading);
  const secRent = getAdjustedPrice(BASE_SECURITY_RENT, state.economyReading);

  if (!rentOpen && !worksHere) {
    return (
      <div className="m5k-panel m5k-apt">
        <div className="m5k-apt-scene">
          <img
            src="/assets/modern/leasing_closed.webp"
            alt="Leasing Office Closed"
            className="c5k-apt-bg"
          />
          <div className="c5k-closed-ribbon">
            Opens on Week {Math.ceil(state.week / 4) * 4} for monthly lease settlement
          </div>
        </div>
        <div className="c5k-footer-bar c5k-footer-over">
          <span />
          <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="m5k-panel m5k-leasing">
      <div className="m5k-top-split">
        <div className="m5k-hero-banner m5k-banner-leasing">
          <span className="m5k-leasing-title">LEASING CONCIERGE</span>
          <span className="m5k-leasing-sub">
            Lease: ${player.lockedRent}/mo • Owed: ${player.rentDebt}
          </span>
        </div>
        <div className="m5k-portrait-box">
          <img src={loc.clerkPortrait} alt={loc.clerkName} />
        </div>
      </div>

      <div className="m5k-scroll-area">
        <button
          type="button"
          className="m5k-dotted-row"
          disabled={!canRent || player.cash < (player.rentDebt > 0 ? Math.min(player.rentDebt, player.cash) : player.lockedRent)}
          onClick={() => run(payRent(state))}
        >
          <span className="c5k-row-name">
            {player.rentDebt > 0 ? `Settle Past-Due Lease ($${player.rentDebt})` : 'Pay Monthly Lease'}
          </span>
          <span className="c5k-dots" />
          <span className="m5k-row-price mono">${player.rentDebt > 0 ? player.rentDebt : player.lockedRent}</span>
        </button>

        <button
          type="button"
          className="m5k-dotted-row"
          disabled={!canRent || player.rentExtensionActive || player.rentPaidMonthsAhead > 0}
          onClick={() => run(askRentExtension(state))}
        >
          <span className="c5k-row-name">Request 1-Week Grace Extension</span>
          <span className="c5k-dots" />
          <span className="m5k-row-price mono">Free</span>
        </button>

        <button
          type="button"
          className="m5k-dotted-row"
          disabled={!canRent || player.apartment === 'security' || player.cash < secRent}
          onClick={() => run(switchApartment(state, 'security'))}
        >
          <span className="c5k-row-name">
            Upgrade to Skyline Suites {player.apartment === 'security' ? '(Current)' : '(100% Safe!)'}
          </span>
          <span className="c5k-dots" />
          <span className="m5k-row-price mono">${secRent}/mo</span>
        </button>

        <button
          type="button"
          className="m5k-dotted-row"
          disabled={!canRent || player.apartment === 'low_cost' || player.cash < lowRent}
          onClick={() => run(switchApartment(state, 'low_cost'))}
        >
          <span className="c5k-row-name">
            Move to Micro-Lofts {player.apartment === 'low_cost' ? '(Current)' : '(Budget Saver)'}
          </span>
          <span className="c5k-dots" />
          <span className="m5k-row-price mono">${lowRent}/mo</span>
        </button>
      </div>

      {renderSpeech()}

      <div className="m5k-footer-bar">
        {renderWorkButton() || <span className="m5k-footer-hint">Rent settles every 4th week</span>}
        <button type="button" className="m5k-btn m5k-btn-primary" onClick={onLeave}>
          Done
        </button>
      </div>
    </div>
  );
};
