import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Briefcase, CheckCircle2, Shield } from 'lucide-react';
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

interface ClassicInteriorProps {
  state: GameState;
  initialSpeech: string;
  onAction: (result: ActionResult) => void;
  onLeave: () => void;
}

const BOOK_COLORS = [
  { bg: '#22c55e', border: '#14532d', text: '#052e16' },
  { bg: '#6366f1', border: '#312e81', text: '#ffffff' },
  { bg: '#f59e0b', border: '#78350f', text: '#1c1917' },
  { bg: '#ec4899', border: '#831843', text: '#ffffff' },
  { bg: '#06b6d4', border: '#164e63', text: '#083344' },
  { bg: '#a855f7', border: '#581c87', text: '#ffffff' },
];

export const ClassicInterior: React.FC<ClassicInteriorProps> = ({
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
  const [showPunchClock, setShowPunchClock] = useState(false);

  // Reset sub-tabs & punch clock ONLY when entering a different building (never wipe Bank Broker or Punch Clock on action!)
  useEffect(() => {
    const apt = player.location === 'low_cost_housing' || player.location === 'security_apts';
    setSpeech(initialSpeech);
    setSpeechVisible(!apt && Boolean(initialSpeech));
    setEmpTab('location');
    setSelectedEmployer(null);
    setBankMode('main');
    setUniTab('open');
    setPawnTab('pawn');
    setShowPunchClock(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.location]);

  // Auto-hide speech banner after 5.5s (or click to dismiss)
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
      setShowPunchClock(true);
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

  // Exact original 9 employers order from Employment Office screenshot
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

  const EMPLOYER_LABELS: Record<string, string> = {
    zmart: 'Z-Mart Discount',
    monolith_burgers: 'Monolith Burgers',
    qt_clothing: 'Q.T. Clothing',
    socket_city: 'Socket City Appliance',
    hitech_u: 'Hi-Tech University',
    factory: 'Factory',
    bank: 'Bank',
    blacks_market: "Black's Market",
    rent_office: 'Rent Office',
  };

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

  const renderWorkButton = () => {
    if (!worksHere || !player.job) return null;
    return (
      <div className="c5k-work-group">
        <button
          type="button"
          className="c5k-btn c5k-btn-work"
          disabled={player.hoursRemaining <= 0 || !uniformOk}
          onClick={() => run(workShift(state, 1), true)}
          title={
            !uniformOk
              ? `Requires ${player.job.uniform} clothes!`
              : `Work 6h as ${player.job.title} ($${player.job.wage}/hr)`
          }
        >
          WORK {!uniformOk ? '(Need Outfit)' : '6h'}
        </button>
        {maxShiftsLeft > 1 && uniformOk && (
          <button
            type="button"
            className="c5k-btn c5k-btn-work-multi"
            disabled={player.hoursRemaining <= 0}
            onClick={() => run(workShift(state, Math.min(3, maxShiftsLeft)), true)}
            title="Work multiple consecutive shifts"
          >
            ×{Math.min(3, maxShiftsLeft)}
          </button>
        )}
      </div>
    );
  };

  const renderSpeechBubble = (side: 'left' | 'right' = 'right') => {
    if (!speechVisible || !speech) return null;
    return (
      <button
        type="button"
        className={`c5k-speech-bubble from-${side}`}
        onClick={() => setSpeechVisible(false)}
        title="Click to dismiss"
      >
        {speech}
      </button>
    );
  };

  const renderJobRow = (job: JobDefinition, showEmployer: boolean) => {
    const assess = getJobHireChance(state, player, job);
    const isZero = assess.chance === 0 && !assess.isCurrent;
    const canApply = player.hoursRemaining >= 1 && !(assess.isCurrent && !assess.isRaise);

    return (
      <div
        key={job.id}
        className={`c5k-job-row ${assess.chance > 0 ? 'is-ok' : isZero ? 'is-zero' : ''}`}
      >
        <div className="c5k-job-main">
          <div className="c5k-job-top">
            <span className="c5k-job-title">{job.title}</span>
            <span className="c5k-job-wage mono">${assess.offeredWage} Hr.</span>
            {assess.isCurrent && !assess.isRaise ? (
              <span className="c5k-tag c5k-tag-teal">CURRENT</span>
            ) : assess.chance === 0 ? (
              <span className="c5k-tag c5k-tag-red">0% CHANCE</span>
            ) : assess.chance === 100 ? (
              <span className="c5k-tag c5k-tag-green">{assess.isRaise ? '100% RAISE' : '100% HIRE'}</span>
            ) : (
              <span className="c5k-tag c5k-tag-amber">{assess.chance}%</span>
            )}
          </div>
          <div className="c5k-job-sub">
            {showEmployer && <strong>{EMPLOYER_LABELS[job.locationId]} • </strong>}
            {assess.chance === 0 && assess.reasons.length > 0 ? (
              <span style={{ color: '#991b1b', fontWeight: 700 }}>{assess.reasons.join(' • ')}</span>
            ) : (
              <span>
                Uniform: {job.uniform}
                {assess.uniformWarning && (
                  <strong style={{ color: '#b45309' }}> (buy clothes first)</strong>
                )}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          className={`c5k-mini-btn ${
            assess.isCurrent && !assess.isRaise
              ? 'is-muted'
              : assess.chance === 0
              ? 'is-red'
              : 'is-green'
          }`}
          disabled={!canApply}
          onClick={() => run(applyForJob(state, job.id))}
        >
          {assess.isCurrent && !assess.isRaise ? 'Yours' : assess.isRaise ? 'Raise' : 'Apply'}
        </button>
      </div>
    );
  };

  // =========================================================================
  // 1. EMPLOYMENT OFFICE (Authentic Mint Panel + Parchment Job Sheet + 3 Tabs)
  // =========================================================================
  if (player.location === 'employment_office') {
    const eligibleJobs = [...jobAssessments]
      .filter((x) => x.assess.chance > 0)
      .sort((a, b) => b.assess.offeredWage - a.assess.offeredWage);
    const byPayJobs = [...jobAssessments].sort(
      (a, b) => b.assess.offeredWage - a.assess.offeredWage || b.assess.chance - a.assess.chance
    );
    const activeWp = selectedEmployer
      ? workplaces.find((w) => w.locId === selectedEmployer) || null
      : null;

    return (
      <div className="c5k-panel c5k-emp">
        <div className="c5k-banner c5k-banner-emp">
          <span>E M P L O Y M E N T &nbsp;&nbsp; O F F I C E</span>
        </div>

        {/* If drilling into a specific employer -> Authentic Warm Parchment Job Sheet! */}
        {empTab === 'location' && activeWp ? (
          <div className="c5k-emp-parchment">
            <div className="c5k-emp-parchment-head">
              <button
                type="button"
                className="c5k-mini-btn"
                onClick={() => setSelectedEmployer(null)}
              >
                <ArrowLeft size={13} /> Employers
              </button>
              <strong className="c5k-emp-parchment-title">
                {EMPLOYER_LABELS[activeWp.locId]} Jobs Available:
              </strong>
              <span className="c5k-stat-inline mono">
                Exp {player.experience} • Dep {player.dependability}
              </span>
            </div>

            <div className="c5k-scroll-area">
              {activeWp.jobsAtLoc.map(({ job }) => renderJobRow(job, false))}
            </div>

            {renderSpeechBubble('right')}

            <div className="c5k-footer-bar">
              <button type="button" className="c5k-btn" onClick={() => setSelectedEmployer(null)}>
                BACK
              </button>
              <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
                DONE
              </button>
            </div>
          </div>
        ) : (
          <div className="c5k-emp-body">
            {/* Compact 3-Tab Switcher (Default: By Location!) */}
            <div className="c5k-emp-tabs">
              <button
                type="button"
                className={`c5k-tab ${empTab === 'location' ? 'active' : ''}`}
                onClick={() => setEmpTab('location')}
              >
                By Location
              </button>
              <button
                type="button"
                className={`c5k-tab ${empTab === 'eligible' ? 'active' : ''}`}
                onClick={() => setEmpTab('eligible')}
              >
                Eligible ({eligibleJobs.length})
              </button>
              <button
                type="button"
                className={`c5k-tab ${empTab === 'pay' ? 'active' : ''}`}
                onClick={() => setEmpTab('pay')}
              >
                By Pay
              </button>
              <span className="c5k-stat-inline mono" style={{ marginLeft: 'auto' }}>
                Exp {player.experience} • Dep {player.dependability} • {player.degrees.length} Deg
              </span>
            </div>

            {empTab === 'location' ? (
              <div className="c5k-emp-split">
                <div className="c5k-emp-left">
                  <div className="c5k-plaque-gold">E M P L O Y E R S</div>
                  <div className="c5k-employers-list">
                    {workplaces.map((wp) => (
                      <button
                        key={wp.locId}
                        type="button"
                        className={`c5k-employer-row ${wp.hasCurrentJob ? 'is-mine' : ''}`}
                        onClick={() => {
                          soundEngine.playSfx('click');
                          setSelectedEmployer(wp.locId);
                        }}
                      >
                        <span className="c5k-employer-name">
                          {wp.hasCurrentJob ? '★ ' : ''}
                          {EMPLOYER_LABELS[wp.locId]}
                        </span>
                        <span className="c5k-employer-meta">
                          <span className="mono">${wp.minWage}–${wp.maxWage}</span>
                          {wp.eligibleCount > 0 ? (
                            <span className="c5k-dot-badge green">{wp.eligibleCount} ok</span>
                          ) : (
                            <span className="c5k-dot-badge red">0%</span>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="c5k-emp-right">
                  <div className="c5k-portrait-box">
                    <img src={loc.clerkPortrait} alt={loc.clerkName} />
                  </div>
                  <div className="c5k-emp-note">
                    {player.job ? (
                      <>
                        <strong>Current Job:</strong> {player.job.title} (${player.job.wage}/hr)
                      </>
                    ) : (
                      <>Pick any employer on the left to apply! (Monolith Cook = 100% hire)</>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="c5k-scroll-area c5k-emp-list-full">
                {empTab === 'eligible' ? (
                  eligibleJobs.length === 0 ? (
                    <div className="c5k-empty-msg">
                      No eligible jobs right now — try again next week or study at Hi-Tech U!
                    </div>
                  ) : (
                    eligibleJobs.map(({ job }) => renderJobRow(job, true))
                  )
                ) : (
                  byPayJobs.map(({ job }) => renderJobRow(job, true))
                )}
              </div>
            )}

            {renderSpeechBubble('right')}

            <div className="c5k-footer-bar">
              <span />
              <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
                DONE
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. LOW-COST APARTMENT & LE SECURITY (Full-bleed 5K HD Room!)
  // =========================================================================
  if (player.location === 'low_cost_housing' || player.location === 'security_apts') {
    const isSec = player.apartment === 'security';
    const uniqueDurables = Array.from(new Set(player.durables.map((d) => d.id)));
    return (
      <div className={`c5k-panel c5k-apt ${isSec ? 'is-sec' : 'is-low'}`}>
        <div className={`c5k-banner ${isSec ? 'c5k-banner-sec' : 'c5k-banner-lowcost'}`}>
          {isSec ? 'LE SECURITY APARTMENTS' : 'LOW-COST APARTMENT'}
        </div>

        <div className="c5k-apt-scene">
          <img
            src={isSec ? '/assets/classic/apt_security.webp' : '/assets/classic/apt_low_cost.webp'}
            alt={loc.name}
            className="c5k-apt-bg"
          />

          <div className="c5k-apt-hud">
            <span className="c5k-apt-pill">
              Relaxation: <strong className="mono">{player.relaxation}/50</strong>
            </span>
            <span className="c5k-apt-pill">
              Rent: <strong className="mono">${player.lockedRent}/mo</strong>
            </span>
            {isSec && (
              <span className="c5k-apt-pill safe">
                <Shield size={12} /> Wild Willy Safe
              </span>
            )}
            {uniqueDurables.length > 0 && (
              <span className="c5k-apt-pill items">
                Items: {uniqueDurables.map((id) => ed.durables[id].name).join(', ')}
              </span>
            )}
          </div>

          {renderSpeechBubble('left')}
        </div>

        <div className="c5k-footer-bar c5k-footer-over">
          <button
            type="button"
            className="c5k-btn c5k-btn-relax"
            disabled={player.hoursRemaining < 1}
            onClick={() => run(relaxAtHome(state))}
          >
            RELAX (6h)
          </button>
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. MONOLITH BURGERS (Royal Blue Header + Yellow Menu + Burger/Punch-Clock)
  // =========================================================================
  if (player.location === 'monolith_burgers') {
    return (
      <div className="c5k-panel c5k-burgers">
        <div className="c5k-top-split">
          <div className="c5k-banner c5k-banner-burgers">
            <span className="c5k-burgers-m">Monolith</span>
            <span className="c5k-burgers-sub">b u r g e r s</span>
          </div>
          <div className="c5k-portrait-box top-right">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="c5k-shop-body">
          <div className="c5k-prop-box c5k-prop-blue">
            {showPunchClock ? (
              <div className="c5k-punch-clock">
                <div className="c5k-punch-dial">🕒</div>
                <div className="c5k-punch-label">CLOCKED IN!</div>
                <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 800 }}>
                  ${player.job?.wage}/hr
                </div>
              </div>
            ) : (
              <img src="/assets/classic/prop_burger.webp" alt="Monolith Burger" />
            )}
          </div>

          <div className="c5k-menu-list">
            {ed.fastFoodItems.map((item) => {
              const price = getAdjustedPrice(item.basePrice, state.economyReading);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="c5k-dotted-row"
                  disabled={player.cash < price}
                  onClick={() => {
                    setShowPunchClock(false);
                    run(buyStoreItem(state, item));
                  }}
                >
                  <span className="c5k-row-name">
                    {item.name}
                    {item.happiness > 0 && <em className="c5k-hap-note"> +{item.happiness}☺</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="c5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {renderSpeechBubble('right')}

        <div className="c5k-footer-bar">
          {renderWorkButton() || <span />}
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. BLACK'S MARKET (Charcoal Red Header + Lavender Menu + Grocery Bag)
  // =========================================================================
  if (player.location === 'blacks_market') {
    return (
      <div className="c5k-panel c5k-market">
        <div className="c5k-top-split">
          <div className="c5k-banner c5k-banner-market">
            <span>Black&apos;s Market</span>
          </div>
          <div className="c5k-portrait-box top-right">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="c5k-shop-body">
          <div className="c5k-prop-box c5k-prop-mint">
            <img src="/assets/classic/prop_groceries.webp" alt="Groceries" />
          </div>

          <div className="c5k-menu-list">
            {ed.freshFoodItems.map((item) => {
              const price = item.fixedPrice
                ? item.basePrice
                : getAdjustedPrice(item.basePrice, state.economyReading);
              const disabled =
                player.cash < price || (item.category === 'newspaper' && player.hoursRemaining < 1);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="c5k-dotted-row"
                  disabled={disabled}
                  onClick={() => run(buyStoreItem(state, item))}
                >
                  <span className="c5k-row-name">
                    {item.name}
                    {item.happiness > 0 && <em className="c5k-hap-note"> +{item.happiness}☺</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="c5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {renderSpeechBubble('right')}

        <div className="c5k-footer-bar">
          {renderWorkButton() || <span />}
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. QT CLOTHING (Striped Boutique Header + Periwinkle Body + 3 Tiers)
  // =========================================================================
  if (player.location === 'qt_clothing') {
    const itemsOrdered = [...ed.qtClothingItems].reverse(); // Business Suit -> Dress -> Casual (matching original!)
    return (
      <div className="c5k-panel c5k-qt">
        <div className="c5k-top-split">
          <div className="c5k-banner c5k-banner-qt">
            <span className="c5k-qt-sign">Q T &nbsp; C L O T H I N G</span>
          </div>
          <div className="c5k-portrait-box top-right">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="c5k-shop-body">
          <div className="c5k-prop-box c5k-qt-wardrobe">
            <div className="c5k-wardrobe-title">YOUR CLOSET</div>
            <div className="c5k-wardrobe-row">
              <span>Business</span>
              <strong className="mono">{player.clothes.business}w</strong>
            </div>
            <div className="c5k-wardrobe-row">
              <span>Dress</span>
              <strong className="mono">{player.clothes.dress}w</strong>
            </div>
            <div className="c5k-wardrobe-row">
              <span>Casual</span>
              <strong className="mono">{player.clothes.casual}w</strong>
            </div>
            <div className="c5k-wardrobe-badge">
              Wearing: <strong>{getBestClothingTier(player).toUpperCase()}</strong>
            </div>
          </div>

          <div className="c5k-menu-list" style={{ justifyContent: 'center', gap: 10 }}>
            {itemsOrdered.map((item) => {
              const price = getAdjustedPrice(item.basePrice, state.economyReading);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="c5k-dotted-row c5k-dotted-lg"
                  disabled={player.cash < price}
                  onClick={() => run(buyStoreItem(state, item))}
                >
                  <span className="c5k-row-name">
                    {item.name}
                    <small className="c5k-row-sub"> ({item.units}w)</small>
                  </span>
                  <span className="c5k-dots" />
                  <span className="c5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>
        </div>

        {renderSpeechBubble('right')}

        <div className="c5k-footer-bar">
          {renderWorkButton() || <span />}
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. Z-MART DISCOUNT STORE (White Z-Mart Logo + Mint Panel + 6 Weekly Deals)
  // =========================================================================
  if (player.location === 'zmart') {
    return (
      <div className="c5k-panel c5k-zmart">
        <div className="c5k-top-split">
          <div className="c5k-banner c5k-banner-zmart">
            <span className="c5k-zmart-z">Z-</span>
            <span className="c5k-zmart-mart">Mart</span>
            <span className="c5k-zmart-sub">DISCOUNT STORE</span>
          </div>
          <div className="c5k-portrait-box top-right">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        <div className="c5k-scroll-area c5k-zmart-list">
          {player.zmartInventory.map((token) => {
            if (token.startsWith('dur:')) {
              const id = token.slice(4) as DurableId;
              const d = ed.durables[id];
              const price = getAdjustedPrice(d.zmartPrice!, state.economyReading);
              const owned = hasDurable(player, id);
              return (
                <button
                  key={token}
                  type="button"
                  className={`c5k-dotted-row ${owned ? 'is-owned' : ''}`}
                  disabled={player.cash < price}
                  onClick={() => run(buyDurable(state, id, 'zmart'))}
                >
                  <span className="c5k-row-name">
                    {d.name} {owned && <em className="c5k-owned-tag">✓</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="c5k-row-price mono">${price}</span>
                </button>
              );
            }
            const extra = ed.zmartExtraItems.find((i) => i.id === token);
            if (!extra) return null;
            const price = getAdjustedPrice(extra.basePrice, state.economyReading);
            return (
              <button
                key={token}
                type="button"
                className="c5k-dotted-row"
                disabled={player.cash < price}
                onClick={() => run(buyStoreItem(state, extra))}
              >
                <span className="c5k-row-name">
                  {extra.name}
                  {extra.happiness < 0 && <em className="c5k-junk-tag"> (Junk!)</em>}
                </span>
                <span className="c5k-dots" />
                <span className="c5k-row-price mono">${price}</span>
              </button>
            );
          })}
        </div>

        {renderSpeechBubble('right')}

        <div className="c5k-footer-bar">
          {renderWorkButton() || <span />}
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. SOCKET CITY APPLIANCE STORE (Mirrored Layout: Fridge TL, Portrait BR!)
  // =========================================================================
  if (player.location === 'socket_city') {
    const durableIds = (Object.keys(ed.durables) as DurableId[]).filter(
      (id) => typeof ed.durables[id].socketPrice === 'number'
    );
    return (
      <div className="c5k-panel c5k-socket">
        <div className="c5k-socket-grid">
          {/* Top-Left Gleaming Appliance Showcase */}
          <div className="c5k-prop-box c5k-socket-fridge">
            <img src="/assets/classic/prop_appliance.webp" alt="Refrigerator" />
          </div>

          {/* Top-Right Socket City Banner */}
          <div className="c5k-banner c5k-banner-socket">
            <div className="c5k-socket-logo">🔌 Socket City</div>
            <div className="c5k-socket-sub">APPLIANCE STORE</div>
          </div>

          {/* Left/Main Appliances List */}
          <div className="c5k-scroll-area c5k-socket-list">
            {durableIds.map((id) => {
              const d = ed.durables[id];
              const price = getAdjustedPrice(d.socketPrice!, state.economyReading);
              const owned = hasDurable(player, id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`c5k-dotted-row ${owned ? 'is-owned' : ''}`}
                  disabled={player.cash < price}
                  onClick={() => run(buyDurable(state, id, 'socket_city'))}
                  title={d.description}
                >
                  <span className="c5k-row-name">
                    {d.name} {owned && <em className="c5k-owned-tag">✓</em>}
                  </span>
                  <span className="c5k-dots" />
                  <span className="c5k-row-price mono">${price}</span>
                </button>
              );
            })}
          </div>

          {/* Bottom-Right Salesman Portrait (EXACT original placement!) */}
          <div className="c5k-portrait-box c5k-socket-clerk">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
        </div>

        {renderSpeechBubble('right')}

        <div className="c5k-footer-bar">
          {renderWorkButton() || <span />}
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 8. HI-TECH UNIVERSITY (Dean TL on Green + Stacked Textbooks!)
  // =========================================================================
  if (player.location === 'hitech_u') {
    const fee = getAdjustedPrice(BASE_ENROLLMENT_FEE, state.economyReading);
    const lessonsReq = getLessonsRequiredForDegree(player);
    const available = getAvailableDegrees(state, player);
    const visible = uniTab === 'open' ? available : ed.degreeOrder;

    return (
      <div className="c5k-panel c5k-uni">
        <div className="c5k-top-split left-portrait">
          <div className="c5k-portrait-box top-left green-bg">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
          <div className="c5k-uni-head-col">
            <div className="c5k-banner c5k-banner-uni">HI-TECH UNIVERSITY</div>
            <div className="c5k-uni-meta-bar">
              <span className="mono">
                {player.degrees.length}/11 Degrees • {lessonsReq} lessons • Credits: {player.enrolledCredits}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`c5k-mini-btn ${uniTab === 'open' ? 'is-green' : ''}`}
                  onClick={() => setUniTab('open')}
                >
                  Open ({available.length})
                </button>
                <button
                  type="button"
                  className={`c5k-mini-btn ${uniTab === 'all' ? 'is-green' : ''}`}
                  onClick={() => setUniTab('all')}
                >
                  All 11
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="c5k-scroll-area c5k-books-stack">
          {visible.map((degId, idx) => {
            const def = ed.degrees[degId];
            const completed = player.degrees.includes(degId);
            const isAvail = available.includes(degId);
            const done = player.courseProgress[degId] || 0;
            const enrolled = done > 0;
            const needsFee = !enrolled && player.enrolledCredits <= 0;
            const col = BOOK_COLORS[idx % BOOK_COLORS.length];

            return (
              <button
                key={degId}
                type="button"
                className={`c5k-book-spine ${completed ? 'is-done' : !isAvail ? 'is-locked' : ''}`}
                style={
                  completed || !isAvail
                    ? undefined
                    : { background: col.bg, borderColor: col.border, color: col.text }
                }
                disabled={!isAvail || completed || player.hoursRemaining < 1 || (needsFee && player.cash < fee)}
                onClick={() => run(studyDegree(state, degId))}
                title={def.description}
              >
                <span className="c5k-book-title">
                  {completed && <CheckCircle2 size={14} style={{ marginRight: 5 }} />}
                  {def.name}
                </span>
                <span className="c5k-book-meta mono">
                  {completed
                    ? 'EARNED ✓'
                    : !isAvail
                    ? `Needs ${ed.degrees[def.prerequisite!].shortName}`
                    : enrolled
                    ? `${done}/${lessonsReq} — Study 6h`
                    : needsFee
                    ? `Enroll $${fee} + Study 6h`
                    : 'Start 6h'}
                </span>
              </button>
            );
          })}
        </div>

        {renderSpeechBubble('left')}

        <div className="c5k-footer-bar">
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="c5k-btn c5k-btn-enroll"
              disabled={player.cash < fee}
              onClick={() => run(enrollCourse(state))}
            >
              ENROLL (${fee})
            </button>
            {renderWorkButton()}
          </div>
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 9. THE FACTORY (Authentic Green PCB Circuit Board + Microchip Plaque!)
  // =========================================================================
  if (player.location === 'factory') {
    return (
      <div className="c5k-panel c5k-factory">
        <div className="c5k-pcb-chip">T H E &nbsp;&nbsp; F A C T O R Y</div>

        <div className="c5k-factory-body">
          <div className="c5k-portrait-box c5k-factory-portrait">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>

          <div className="c5k-factory-console">
            {worksHere && player.job ? (
              <>
                <div className="c5k-factory-role">
                  <Briefcase size={15} /> {player.job.title}
                </div>
                <div className="mono c5k-factory-wage">${player.job.wage}/hr • 6h/shift</div>
                {!uniformOk && (
                  <div className="c5k-factory-warn">
                    Need {player.job.uniform} clothes from QT Clothing to clock in!
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="c5k-btn c5k-btn-work"
                    disabled={player.hoursRemaining <= 0 || !uniformOk}
                    onClick={() => run(workShift(state, 1), true)}
                  >
                    WORK SHIFT (6h)
                  </button>
                  {maxShiftsLeft > 1 && uniformOk && (
                    <button
                      type="button"
                      className="c5k-btn c5k-btn-work-multi"
                      disabled={player.hoursRemaining <= 0}
                      onClick={() => run(workShift(state, Math.min(3, maxShiftsLeft)), true)}
                    >
                      WORK ×{Math.min(3, maxShiftsLeft)}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="c5k-factory-idle">
                <strong>Industrial Employment Center</strong>
                <p>
                  You don&apos;t work at The Factory yet! Apply at the{' '}
                  <strong>Employment Office</strong> — roles scale from Janitor ($7/hr) up to
                  General Manager ($25/hr).
                </p>
              </div>
            )}
          </div>
        </div>

        {renderSpeechBubble('left')}

        <div className="c5k-footer-bar">
          <span />
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 10. BANK + AUTHENTIC SKY-BLUE INVESTMENTS BROKER BOARD
  // =========================================================================
  if (player.location === 'bank') {
    if (bankMode === 'broker') {
      const activeSt = state.stocks[selectedStock];
      const activeDef = ed.stocks[selectedStock];
      const ownedQty = player.stocks[selectedStock] || 0;
      const maxBuy = Math.floor(player.cash / activeSt.price);

      return (
        <div className="c5k-panel c5k-investments">
          <div className="c5k-inv-head">
            <div className="c5k-plaque-gold">I N V E S T M E N T S</div>
            <div className="c5k-inv-cols">
              <span>Market Value</span>
              <span>Your Holdings</span>
            </div>
          </div>

          <div className="c5k-inv-rows">
            {STOCK_ORDER.map((sId) => {
              const def = ed.stocks[sId];
              const st = state.stocks[sId];
              const qty = player.stocks[sId] || 0;
              const val = qty * (sId === 'tbills' ? 100 : st.price);
              const isSel = selectedStock === sId;
              return (
                <button
                  key={sId}
                  type="button"
                  className={`c5k-inv-row ${isSel ? 'selected' : ''}`}
                  onClick={() => {
                    soundEngine.playSfx('click');
                    setSelectedStock(sId);
                  }}
                >
                  <span className="c5k-inv-name">{def.name.toUpperCase()}</span>
                  <span className="c5k-inv-val mono">${st.price}</span>
                  <span className="c5k-inv-hold mono">
                    ${val} {qty > 0 ? `(${qty})` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="c5k-inv-hint">
            Selected: <strong>{activeDef.name}</strong>
            {activeDef.fixed ? ' • Crash-proof ($3 sell fee)' : ` • ${ownedQty} shares owned`}
          </div>

          <div className="c5k-footer-bar">
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="c5k-btn c5k-btn-enroll"
                disabled={maxBuy < 1}
                onClick={() => run(tradeStock(state, selectedStock, 'buy', 1))}
              >
                BUY 1
              </button>
              {maxBuy >= 5 && (
                <button
                  type="button"
                  className="c5k-btn c5k-btn-enroll"
                  onClick={() => run(tradeStock(state, selectedStock, 'buy', 5))}
                >
                  BUY 5
                </button>
              )}
              <button
                type="button"
                className="c5k-btn c5k-btn-work"
                disabled={ownedQty < 1}
                onClick={() => run(tradeStock(state, selectedStock, 'sell', 1))}
              >
                SELL 1
              </button>
              {ownedQty > 1 && (
                <button
                  type="button"
                  className="c5k-btn c5k-btn-work-multi"
                  onClick={() => run(tradeStock(state, selectedStock, 'sell', ownedQty))}
                >
                  SELL ALL
                </button>
              )}
            </div>
            <button type="button" className="c5k-btn c5k-btn-done" onClick={() => setBankMode('main')}>
              DONE
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="c5k-panel c5k-bank">
        <div className="c5k-bank-grid">
          <div className="c5k-bank-left-col">
            <div className="c5k-portrait-box">
              <img src={loc.clerkPortrait} alt={loc.clerkName} />
            </div>
            <div className="c5k-prop-box c5k-bank-piggy">
              <img src="/assets/classic/prop_piggy.webp" alt="P.I.G.G.Y. Bank" />
              <div className="c5k-piggy-bal mono">Savings: ${player.bankBalance.toLocaleString()}</div>
            </div>
          </div>

          <div className="c5k-bank-right-col">
            <div className="c5k-banner c5k-banner-bank">B A N K</div>

            {bankMode === 'main' ? (
              <div className="c5k-bank-menu">
                <div className="c5k-bank-action-row">
                  <button
                    type="button"
                    className="c5k-bank-link"
                    disabled={player.cash < 100}
                    onClick={() => run(bankDeposit(state, 100))}
                  >
                    Deposit $100
                  </button>
                  <button
                    type="button"
                    className="c5k-mini-btn"
                    disabled={player.cash <= 0}
                    onClick={() => run(bankDeposit(state, player.cash))}
                  >
                    All (${player.cash})
                  </button>
                </div>

                <div className="c5k-bank-action-row">
                  <button
                    type="button"
                    className="c5k-bank-link"
                    disabled={player.bankBalance < 100}
                    onClick={() => run(bankWithdraw(state, 100))}
                  >
                    Withdraw $100
                  </button>
                  <button
                    type="button"
                    className="c5k-mini-btn"
                    disabled={player.bankBalance <= 0}
                    onClick={() => run(bankWithdraw(state, player.bankBalance))}
                  >
                    All (${player.bankBalance})
                  </button>
                </div>

                <button
                  type="button"
                  className="c5k-bank-link"
                  onClick={() => setBankMode('loans')}
                >
                  Loan Payment {player.loanDebt > 0 ? `(Owes $${player.loanDebt})` : ''}
                </button>

                <button
                  type="button"
                  className="c5k-bank-link"
                  onClick={() => setBankMode('loans')}
                >
                  Apply For Loan
                </button>

                <button
                  type="button"
                  className="c5k-bank-link highlight"
                  disabled={player.hoursRemaining < 1}
                  onClick={() => {
                    const res = visitBroker(state);
                    run(res);
                    if (res.ok) setBankMode('broker');
                  }}
                >
                  See The Broker (2h)
                </button>
              </div>
            ) : (
              <div className="c5k-bank-menu">
                <div className="c5k-emp-note" style={{ marginBottom: 6 }}>
                  Current Loan Debt: <strong className="mono">${player.loanDebt}</strong> • Payments $50/month
                </div>
                {player.loanDebt > 0 && (() => {
                  const monthlyPay = Math.min(45, player.loanDebt) + 5;
                  const fullPayoff = player.loanDebt + Math.ceil(player.loanDebt / 45) * 5;
                  return (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="c5k-mini-btn is-green"
                        disabled={player.cash < monthlyPay}
                        onClick={() => run(repayLoan(state, false))}
                      >
                        Pay ${monthlyPay}
                      </button>
                      <button
                        type="button"
                        className="c5k-mini-btn is-green"
                        disabled={player.cash < fullPayoff}
                        onClick={() => run(repayLoan(state, true))}
                      >
                        Pay Off (${fullPayoff})
                      </button>
                    </div>
                  );
                })()}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  <button
                    type="button"
                    className="c5k-mini-btn"
                    disabled={player.hoursRemaining < 1}
                    onClick={() => run(applyForLoan(state))}
                  >
                    Apply for Bank Loan (2h)
                  </button>
                </div>
                <button
                  type="button"
                  className="c5k-mini-btn"
                  style={{ marginTop: 8, alignSelf: 'flex-start' }}
                  onClick={() => setBankMode('main')}
                >
                  ← Back to Teller
                </button>
              </div>
            )}
          </div>
        </div>

        {renderSpeechBubble('left')}

        <div className="c5k-footer-bar">
          {renderWorkButton() || <span />}
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 11. PAWNSHOP (Visor Broker TL + Chunky PAWNSHOP Header + PAWN/REDEEM/BUY)
  // =========================================================================
  if (player.location === 'pawn_shop') {
    const myPawned = state.pawnShopItems.filter((p) => p.ownerPlayerId === player.id && !p.forSale);
    const forSale = state.pawnShopItems.filter((p) => p.forSale);

    return (
      <div className="c5k-panel c5k-pawn">
        <div className="c5k-top-split left-portrait">
          <div className="c5k-portrait-box top-left">
            <img src={loc.clerkPortrait} alt={loc.clerkName} />
          </div>
          <div className="c5k-pawn-head-col">
            <div className="c5k-banner c5k-banner-pawn">PAWNSHOP</div>
            <div className="c5k-pawn-buttons">
              <button
                type="button"
                className={`c5k-pawn-tab ${pawnTab === 'pawn' ? 'active' : ''}`}
                onClick={() => setPawnTab('pawn')}
              >
                PAWN ({player.durables.length})
              </button>
              <button
                type="button"
                className={`c5k-pawn-tab ${pawnTab === 'redeem' ? 'active' : ''}`}
                onClick={() => setPawnTab('redeem')}
              >
                REDEEM ({myPawned.length})
              </button>
              <button
                type="button"
                className={`c5k-pawn-tab ${pawnTab === 'buy' ? 'active' : ''}`}
                onClick={() => setPawnTab('buy')}
              >
                BUY ({forSale.length})
              </button>
            </div>
          </div>
        </div>

        <div className="c5k-scroll-area c5k-pawn-list">
          {pawnTab === 'pawn' &&
            (player.durables.length === 0 ? (
              <div className="c5k-empty-msg">You have no appliances or books to pawn right now.</div>
            ) : (
              player.durables.map((d, idx) => (
                <button
                  key={`${d.id}_${idx}`}
                  type="button"
                  className="c5k-dotted-row"
                  onClick={() => run(pawnDurable(state, idx))}
                >
                  <span className="c5k-row-name">{ed.durables[d.id].name}</span>
                  <span className="c5k-dots" />
                  <span className="c5k-row-price mono">Get ${getPawnOffer(state, d.purchasePrice)}</span>
                </button>
              ))
            ))}

          {pawnTab === 'redeem' &&
            (myPawned.length === 0 ? (
              <div className="c5k-empty-msg">No pawned items awaiting redemption.</div>
            ) : (
              myPawned.map((item) => {
                const cost = Math.round(item.purchasePrice * 0.5);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="c5k-dotted-row"
                    disabled={player.cash < cost}
                    onClick={() => run(redeemOrBuyPawnItem(state, item.id))}
                  >
                    <span className="c5k-row-name">{ed.durables[item.durableId].name}</span>
                    <span className="c5k-dots" />
                    <span className="c5k-row-price mono">${cost}</span>
                  </button>
                );
              })
            ))}

          {pawnTab === 'buy' &&
            (forSale.length === 0 ? (
              <div className="c5k-empty-msg">No forfeited bargains on the shelf this week.</div>
            ) : (
              forSale.map((item) => {
                const cost = Math.round(item.purchasePrice * 0.5);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="c5k-dotted-row"
                    disabled={player.cash < cost}
                    onClick={() => run(redeemOrBuyPawnItem(state, item.id))}
                  >
                    <span className="c5k-row-name">{ed.durables[item.durableId].name}</span>
                    <span className="c5k-dots" />
                    <span className="c5k-row-price mono">${cost}</span>
                  </button>
                );
              })
            ))}
        </div>

        {renderSpeechBubble('left')}

        <div className="c5k-footer-bar">
          <span />
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            EXIT
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 12. RENT OFFICE (Closed Porch Art OR Landlord Open Menu!)
  // =========================================================================
  const rentOpen = isRentOfficeOpen(state, player);
  const canRent = canUseRentServices(state, player);
  const lowRent = getAdjustedPrice(BASE_LOW_COST_RENT, state.economyReading);
  const secRent = getAdjustedPrice(BASE_SECURITY_RENT, state.economyReading);
  const nextRentWeek = Math.ceil(state.week / 4) * 4;

  if (!rentOpen) {
    return (
      <div className="c5k-panel c5k-rent-closed">
        <img src="/assets/classic/rent_closed.webp" alt="Rent Office Closed" className="c5k-apt-bg" />
        <div className="c5k-closed-ribbon">
          Rent Office opens on Week {nextRentWeek} (or if you work here).
        </div>
        <div className="c5k-footer-bar c5k-footer-over">
          <span />
          <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
            DONE
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="c5k-panel c5k-rent">
      <div className="c5k-top-split">
        <div className="c5k-banner c5k-banner-rent">R E N T &nbsp;&nbsp; O F F I C E</div>
        <div className="c5k-portrait-box top-right">
          <img src={loc.clerkPortrait} alt={loc.clerkName} />
        </div>
      </div>

      <div className="c5k-scroll-area c5k-rent-list">
        {!canRent ? (
          <div className="c5k-empty-msg">
            Rent services open on Week {nextRentWeek}. You can still clock in for your Rent Office job below!
          </div>
        ) : (
          <>
            <div className="c5k-emp-note">
              Current Lease: <strong>{player.apartment === 'security' ? 'Le Security' : 'Low-Cost Housing'}</strong> •{' '}
              <strong className="mono">${player.lockedRent}/mo</strong>
              {player.rentDebt > 0 && (
                <span style={{ color: '#991b1b', fontWeight: 800 }}> • Back Rent: ${player.rentDebt}</span>
              )}
            </div>

            <button
              type="button"
              className="c5k-dotted-row"
              disabled={player.cash < player.lockedRent}
              onClick={() => run(payRent(state))}
            >
              <span className="c5k-row-name">Pay Monthly Rent</span>
              <span className="c5k-dots" />
              <span className="c5k-row-price mono">${player.lockedRent}</span>
            </button>

            {player.rentPaidMonthsAhead === 0 && !player.rentExtensionActive && (
              <button
                type="button"
                className="c5k-dotted-row"
                onClick={() => run(askRentExtension(state))}
              >
                <span className="c5k-row-name">Ask for 1-Week Extension</span>
                <span className="c5k-dots" />
                <span className="c5k-row-price">Free</span>
              </button>
            )}

            <button
              type="button"
              className="c5k-dotted-row"
              disabled={player.apartment === 'security' || player.cash < secRent}
              onClick={() => run(switchApartment(state, 'security'))}
            >
              <span className="c5k-row-name">
                Move to Le Security {player.apartment === 'security' ? '(Current)' : '(Safe from Willy!)'}
              </span>
              <span className="c5k-dots" />
              <span className="c5k-row-price mono">${secRent}/mo</span>
            </button>

            <button
              type="button"
              className="c5k-dotted-row"
              disabled={player.apartment === 'low_cost' || player.cash < lowRent}
              onClick={() => run(switchApartment(state, 'low_cost'))}
            >
              <span className="c5k-row-name">
                Move to Low-Cost Housing {player.apartment === 'low_cost' ? '(Current)' : ''}
              </span>
              <span className="c5k-dots" />
              <span className="c5k-row-price mono">${lowRent}/mo</span>
            </button>
          </>
        )}
      </div>

      {renderSpeechBubble('right')}

      <div className="c5k-footer-bar">
        {renderWorkButton() || <span />}
        <button type="button" className="c5k-btn c5k-btn-done" onClick={onLeave}>
          DONE
        </button>
      </div>
    </div>
  );
};
