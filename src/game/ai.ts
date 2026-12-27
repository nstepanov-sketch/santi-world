import { EDITIONS } from './editions.ts';
import {
  applyForJob,
  bankDeposit,
  bankWithdraw,
  buyDurable,
  buyStoreItem,
  endPlayerTurn,
  enrollCourse,
  getActivePlayer,
  getAdjustedPrice,
  getAvailableDegrees,
  getBestClothingTier,
  getGoalProgress,
  getTravelHours,
  hasDurable,
  isRentDueWeek,
  leaveLocation,
  meetsUniformRequirement,
  moveAndEnterLocation,
  payRent,
  relaxAtHome,
  studyDegree,
  switchApartment,
  tradeStock,
  visitBroker,
  workShift,
  BASE_ENROLLMENT_FEE,
  BASE_SECURITY_RENT,
  getApartmentLocation,
  uid,
} from './engine.ts';
import type { DurableId, GameState, LocationId } from './types';
import type { SfxName } from '../audio/soundEngine';

export interface AITurnStep {
  id: string;
  fromLocation: LocationId;
  locationId: LocationId;
  bubbleText: string;
  sfx?: SfxName;
  hoursRemaining: number;
  stateAfter: GameState;
}

export interface AITurnPlan {
  aiPlayerId: string;
  aiPlayerName: string;
  actions: string[];
  steps: AITurnStep[];
  finalState: GameState;
}

function goTo(state: GameState, target: LocationId): GameState {
  let s = state;
  const p = getActivePlayer(s);
  if (p.insideLocation && p.location === target) return s;
  if (p.insideLocation) {
    const left = leaveLocation(s);
    s = left.state;
    if (left.turnEnded) return s;
  }
  if (getActivePlayer(s).hoursRemaining <= getTravelHours(getActivePlayer(s).location, target) + 2) {
    return s;
  }
  const moved = moveAndEnterLocation(s, target);
  return moved.state;
}

/**
 * Plans and simulates a full strategic turn for an AI rival (Jones / Avery),
 * recording every stop along the town loop so the UI can animate Jones walking
 * smoothly along the sidewalk from storefront to storefront in real time!
 */
export function planAITurn(initialState: GameState, includeSummaryModal = false): AITurnPlan {
  let s = initialState;
  const startPlayer = getActivePlayer(s);
  if (!startPlayer.isAI) {
    return {
      aiPlayerId: startPlayer.id,
      aiPlayerName: startPlayer.name,
      actions: [],
      steps: [],
      finalState: s,
    };
  }

  const aiId = startPlayer.id;
  const aiName = startPlayer.name;
  const ed = EDITIONS[s.edition];
  const actions: string[] = [];
  const steps: AITurnStep[] = [];

  const stillMyTurn = () => getActivePlayer(s).id === aiId && !s.gameEnded;
  const me = () => getActivePlayer(s);

  const recordStep = (fromLoc: LocationId, targetLoc: LocationId, bubbleText: string, sfx?: SfxName) => {
    actions.push(bubbleText);
    const aiNow = s.players.find((p) => p.id === aiId);
    steps.push({
      id: uid('ai_step'),
      fromLocation: fromLoc,
      locationId: targetLoc,
      bubbleText,
      sfx,
      hoursRemaining: aiNow ? aiNow.hoursRemaining : 0,
      stateAfter: structuredClone(s),
    });
  };

  if (me().hasWon) {
    return { aiPlayerId: aiId, aiPlayerName: aiName, actions, steps, finalState: s };
  }

  // 1. If short on cash for essentials, withdraw from Bank
  if (me().cash < 150 && me().bankBalance >= 200 && stillMyTurn()) {
    const fromLoc = me().location;
    s = goTo(s, 'bank');
    if (stillMyTurn() && me().insideLocation && me().location === 'bank') {
      const withdrawAmt = Math.min(me().bankBalance, 400);
      const r = bankWithdraw(s, withdrawAmt);
      s = r.state;
      if (r.ok) recordStep(fromLoc, 'bank', `Withdrew $${withdrawAmt}`, 'cash');
    }
  }

  // 2. Pay Rent if due on Week 4n (or upgrade to Security Apts when flush!)
  if (stillMyTurn() && (isRentDueWeek(s.week) || me().rentExtensionActive)) {
    const secRent = getAdjustedPrice(BASE_SECURITY_RENT, s.economyReading);
    if (me().rentPaidMonthsAhead === 0 || (me().apartment === 'low_cost' && me().cash > secRent + 600)) {
      const fromLoc = me().location;
      s = goTo(s, 'rent_office');
      if (stillMyTurn() && me().insideLocation && me().location === 'rent_office') {
        if (me().apartment === 'low_cost' && me().cash > secRent + 500) {
          const sw = switchApartment(s, 'security');
          s = sw.state;
          if (sw.ok) recordStep(fromLoc, 'rent_office', `Upgraded to ${ed.locations.security_apts.shortName}!`, 'cash');
        } else if (me().rentPaidMonthsAhead === 0) {
          const pr = payRent(s);
          s = pr.state;
          if (pr.ok) recordStep(fromLoc, 'rent_office', `Paid $${me().lockedRent} rent`, 'cash');
        }
      }
    }
  }

  // 3. Replace Clothes if wearing a barrel or down to 1 week
  if (stillMyTurn()) {
    const neededUniform = me().job?.uniform || 'casual';
    const needsClothes =
      getBestClothingTier(me()) === 'none' ||
      !meetsUniformRequirement(me(), neededUniform) ||
      (me().clothes.casual <= 1 && me().clothes.dress === 0 && me().clothes.business === 0);

    if (needsClothes) {
      const fromLoc = me().location;
      s = goTo(s, 'qt_clothing');
      if (stillMyTurn() && me().insideLocation && me().location === 'qt_clothing') {
        const targetItem =
          neededUniform === 'business'
            ? ed.qtClothingItems[2]
            : neededUniform === 'dress'
            ? ed.qtClothingItems[1]
            : ed.qtClothingItems[0];
        const fallbackItem = ed.qtClothingItems[0];
        const r = buyStoreItem(s, targetItem);
        if (r.ok) {
          s = r.state;
          recordStep(fromLoc, 'qt_clothing', `Bought ${targetItem.name}`, 'cash');
        } else {
          const r2 = buyStoreItem(s, fallbackItem);
          if (r2.ok) {
            s = r2.state;
            recordStep(fromLoc, 'qt_clothing', `Bought ${fallbackItem.name}`, 'cash');
          }
        }
      }
    }
  }

  // 4. Secure Food (prefer fresh groceries if AI owns Fridge, else Monolith Burgers)
  if (stillMyTurn()) {
    const fed = me().ateFastFoodThisTurn || (hasDurable(me(), 'refrigerator') && me().freshFood >= 1);
    if (!fed) {
      if (hasDurable(me(), 'refrigerator') && me().cash >= getAdjustedPrice(100, s.economyReading)) {
        const fromLoc = me().location;
        s = goTo(s, 'blacks_market');
        if (stillMyTurn() && me().insideLocation && me().location === 'blacks_market') {
          const r = buyStoreItem(s, ed.freshFoodItems[1]);
          if (r.ok) {
            s = r.state;
            recordStep(fromLoc, 'blacks_market', 'Stocked fresh groceries', 'cash');
          }
        }
      } else {
        const fromLoc = me().location;
        s = goTo(s, 'monolith_burgers');
        if (stillMyTurn() && me().insideLocation && me().location === 'monolith_burgers') {
          const meal = me().cash >= getAdjustedPrice(89, s.economyReading) ? ed.fastFoodItems[2] : ed.fastFoodItems[0];
          const r = buyStoreItem(s, meal);
          if (r.ok) {
            s = r.state;
            recordStep(fromLoc, 'monolith_burgers', `Grabbed ${meal.name}`, 'cash');
          }
        }
      }
    }
  }

  // 5. Get a Job or Upgrade Job when qualified for significantly better pay
  if (stillMyTurn() && me().hoursRemaining >= 10) {
    const currentWage = me().job?.wage || 0;
    const qualifiedJobs = ed.jobs
      .filter((j) => {
        if (!j.alwaysAccept) {
          if (me().experience < j.reqExperience || me().dependability < j.reqDependability) return false;
          if (!j.reqDegrees.every((d) => me().degrees.includes(d))) return false;
        }
        return true;
      })
      .map((j) => ({ j, wage: getAdjustedPrice(j.baseWage, s.economyReading) }))
      .sort((a, b) => b.wage - a.wage);

    const bestJob = qualifiedJobs[0];
    if (bestJob && (!me().job || bestJob.wage >= currentWage + 4)) {
      const fromLoc = me().location;
      s = goTo(s, 'employment_office');
      if (stillMyTurn() && me().insideLocation && me().location === 'employment_office') {
        const res = applyForJob(s, bestJob.j.id);
        s = res.state;
        if (res.ok) {
          recordStep(fromLoc, 'employment_office', `Hired: ${bestJob.j.title} ($${bestJob.wage}/hr)!`, 'graduate');
        } else if (!me().job) {
          const fallback = applyForJob(s, 'mb_cook');
          s = fallback.state;
          if (fallback.ok) recordStep(fromLoc, 'employment_office', `Hired: ${ed.jobs[0].title}!`, 'work');
        }
      }
    }
  }

  // 6. Decide strategic focus based on lowest unmet goal
  const progress = getGoalProgress(me(), s.stocks);

  // Study if Education goal unmet and has cash/time
  if (stillMyTurn() && !progress.met.education && me().hoursRemaining >= 14 && me().cash >= 80) {
    const avail = getAvailableDegrees(s, me());
    if (avail.length > 0) {
      const activeDeg = avail.find((d) => (me().courseProgress[d] || 0) > 0) || avail[0];
      const fromLoc = me().location;
      s = goTo(s, 'hitech_u');
      if (stillMyTurn() && me().insideLocation && me().location === 'hitech_u') {
        if (me().enrolledCredits === 0 && !(me().courseProgress[activeDeg] || 0)) {
          if (me().cash >= getAdjustedPrice(BASE_ENROLLMENT_FEE, s.economyReading)) {
            s = enrollCourse(s).state;
          }
        }
        let studied = 0;
        const diff = me().aiDifficulty || 'fair';
        const maxSessions = diff === 'easy' ? 2 : diff === 'hard' ? (me().job ? 4 : 6) : me().job ? 3 : 5;
        while (stillMyTurn() && studied < maxSessions && me().hoursRemaining >= 6) {
          const r = studyDegree(s, activeDeg);
          s = r.state;
          if (!r.ok) break;
          studied += 1;
          if (me().degrees.includes(activeDeg)) {
            recordStep(fromLoc, 'hitech_u', `Graduated: ${ed.degrees[activeDeg].shortName}!`, 'graduate');
            break;
          }
        }
        if (studied > 0 && !me().degrees.includes(activeDeg)) {
          recordStep(fromLoc, 'hitech_u', `Studied ${ed.degrees[activeDeg].shortName} (${studied}x)`, 'study');
        }
      }
    }
  }

  // Buy helpful durables when flush with cash
  if (stillMyTurn() && me().cash >= 700 && me().hoursRemaining >= 8) {
    const wishlist: DurableId[] = ['refrigerator', 'microwave', 'hot_tub', 'color_tv', 'stereo', 'computer'];
    const targetDur = wishlist.find(
      (d) =>
        !hasDurable(me(), d) &&
        typeof ed.durables[d].socketPrice === 'number' &&
        me().cash >= getAdjustedPrice(ed.durables[d].socketPrice!, s.economyReading) + 250
    );
    if (targetDur) {
      const fromLoc = me().location;
      s = goTo(s, 'socket_city');
      if (stillMyTurn() && me().insideLocation && me().location === 'socket_city') {
        const r = buyDurable(s, targetDur, 'socket_city');
        s = r.state;
        if (r.ok) recordStep(fromLoc, 'socket_city', `Bought ${ed.durables[targetDur].name}!`, 'cash');
      }
    }
  }

  // Relax if low relaxation or needs happiness
  if (
    stillMyTurn() &&
    (me().relaxation <= 14 || (!progress.met.happiness && !me().relaxedThisTurn)) &&
    me().hoursRemaining >= 10
  ) {
    const home = getApartmentLocation(me().apartment);
    const fromLoc = me().location;
    s = goTo(s, home);
    if (stillMyTurn() && me().insideLocation && me().location === home) {
      const r = relaxAtHome(s);
      s = r.state;
      if (r.ok) recordStep(fromLoc, home, 'Relaxed at home', 'relax');
    }
  }

  // Work remaining hours!
  if (stillMyTurn() && me().job && meetsUniformRequirement(me(), me().job!.uniform) && me().hoursRemaining >= 6) {
    const workLoc = me().job!.locationId;
    const fromLoc = me().location;
    const diff = me().aiDifficulty || 'fair';
    const maxShifts = diff === 'easy' ? 4 : diff === 'hard' ? 10 : 8;
    s = goTo(s, workLoc);
    if (stillMyTurn() && me().insideLocation && me().location === workLoc) {
      const r = workShift(s, maxShifts);
      s = r.state;
      if (r.ok) recordStep(fromLoc, workLoc, `Worked shifts as ${me().job!.title}`, 'work');
    }
  }

  // Protect excess cash in Bank or T-Bills if near Bank or carrying > $900
  if (stillMyTurn() && me().cash >= 900 && me().hoursRemaining >= 6) {
    const fromLoc = me().location;
    s = goTo(s, 'bank');
    if (stillMyTurn() && me().insideLocation && me().location === 'bank') {
      const safeKeep = 350;
      const toSave = me().cash - safeKeep;
      if (me().hoursRemaining >= 3 && toSave >= 300) {
        s = visitBroker(s).state;
        const tb = tradeStock(s, 'tbills', 'buy', Math.floor(toSave / 100));
        s = tb.state;
        if (tb.ok) recordStep(fromLoc, 'bank', `Invested in ${ed.stocks.tbills.name}`, 'cash');
      } else {
        const dep = bankDeposit(s, toSave);
        s = dep.state;
        if (dep.ok) recordStep(fromLoc, 'bank', `Deposited $${toSave}`, 'cash');
      }
    }
  }

  // Finish AI turn cleanly (walk back home visually on final step!)
  if (stillMyTurn()) {
    const ended = endPlayerTurn(s);
    s = ended.state;
  }

  if (includeSummaryModal) {
    const aiAfter = s.players.find((p) => p.id === aiId);
    if (aiAfter) {
      const prog = getGoalProgress(aiAfter, s.stocks);
      s.pendingModals.unshift({
        id: uid('ai_recap'),
        kind: 'ai_summary',
        title: `${aiName}'s Week Summary`,
        subtitle: `Overall Goal Progress: ${prog.overallPct}%`,
        body:
          actions.length > 0
            ? actions.join(' • ')
            : `${aiName} cruised through town planning their next big move.`,
        portrait: s.edition === 'modern' ? '/assets/modern/avery_walk.webp' : '/assets/classic/jones_walk.webp',
      });
    }
  }

  return {
    aiPlayerId: aiId,
    aiPlayerName: aiName,
    actions,
    steps,
    finalState: s,
  };
}

/**
 * Backward-compatible synchronous AI turn runner (used by tests & instant skip).
 */
export function runAITurn(initialState: GameState): GameState {
  return planAITurn(initialState, true).finalState;
}
