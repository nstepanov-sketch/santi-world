import { EDITIONS, LOCATION_ORDER, STOCK_ORDER } from './editions.ts';
import type {
  ApartmentType,
  ClothingTier,
  DegreeId,
  DurableDefinition,
  DurableId,
  EditionId,
  GameMode,
  GameRulesConfig,
  GameState,
  JobDefinition,
  LocationId,
  PlayerGoals,
  PlayerState,
  StockId,
  StockState,
  StoreItemDefinition,
  TicketId,
  TurnEventModal,
} from './types';

export interface ActionResult {
  state: GameState;
  ok: boolean;
  message: string;
  sfx?: import('../audio/soundEngine').SfxName;
  voiceQuote?: string;
  turnEnded?: boolean;
}

export interface NewPlayerInput {
  id: string;
  name: string;
  email?: string;
  avatarId: 'avatar_player1' | 'avatar_player2' | 'jones_rival';
  classicCharacterId?: 1 | 2 | 3 | 4;
  accentColor: string;
  isAI: boolean;
  aiDifficulty?: 'easy' | 'fair' | 'hard';
  goals: PlayerGoals;
}

export const BASE_LOW_COST_RENT = 325;
export const BASE_SECURITY_RENT = 500;
export const BASE_ENROLLMENT_FEE = 50;
export const MAX_WEEK_HOURS = 60;

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function getEconomyMultiplier(reading: number): number {
  return 1 + reading / 60;
}

export function getAdjustedPrice(basePrice: number, reading: number): number {
  return Math.max(1, Math.round(basePrice * getEconomyMultiplier(reading)));
}

export function getApartmentLocation(apartment: ApartmentType): LocationId {
  return apartment === 'security' ? 'security_apts' : 'low_cost_housing';
}

export function getRingDistance(from: LocationId, to: LocationId): number {
  if (from === to) return 0;
  const a = LOCATION_ORDER.indexOf(from);
  const b = LOCATION_ORDER.indexOf(to);
  const n = LOCATION_ORDER.length;
  const diff = Math.abs(a - b);
  return Math.min(diff, n - diff);
}

export function getTravelHours(from: LocationId, to: LocationId): number {
  const steps = getRingDistance(from, to);
  if (steps === 0) return 0;
  // Classic 1991: full lap ~10h, opposite side (~6 steps) ~4.5h
  return Math.round(steps * 0.75 * 2) / 2;
}

export function getShortestRingPath(from: LocationId, to: LocationId): LocationId[] {
  if (from === to) return [to];
  const n = LOCATION_ORDER.length;
  const start = LOCATION_ORDER.indexOf(from);
  const end = LOCATION_ORDER.indexOf(to);
  const cwDist = (end - start + n) % n;
  const ccwDist = (start - end + n) % n;
  const step = cwDist <= ccwDist ? 1 : -1;
  const steps = Math.min(cwDist, ccwDist);
  const path: LocationId[] = [];
  for (let i = 1; i <= steps; i++) {
    path.push(LOCATION_ORDER[(start + step * i + n) % n]);
  }
  return path;
}

export function getBestClothingTier(player: PlayerState): ClothingTier {
  if (player.clothes.business > 0) return 'business';
  if (player.clothes.dress > 0) return 'dress';
  if (player.clothes.casual > 0) return 'casual';
  return 'none';
}

const TIER_RANK: Record<ClothingTier, number> = {
  none: 0,
  casual: 1,
  dress: 2,
  business: 3,
};

export function meetsUniformRequirement(player: PlayerState, required: Exclude<ClothingTier, 'none'>): boolean {
  return TIER_RANK[getBestClothingTier(player)] >= TIER_RANK[required];
}

export function hasDurable(player: PlayerState, id: DurableId): boolean {
  return player.durables.some((d) => d.id === id);
}

export function countDurable(player: PlayerState, id: DurableId): number {
  return player.durables.filter((d) => d.id === id).length;
}

export function getFoodStorageCapacity(player: PlayerState): number {
  if (!hasDurable(player, 'refrigerator')) return 0;
  return hasDurable(player, 'freezer') ? 12 : 6;
}

export function getLessonsRequiredForDegree(player: PlayerState): number {
  let lessons = 10;
  if (hasDurable(player, 'computer')) lessons -= 1;
  if (hasDurable(player, 'encyclopedia') && hasDurable(player, 'dictionary') && hasDurable(player, 'atlas')) {
    lessons -= 1;
  }
  return lessons;
}

export function getStockPortfolioValue(player: PlayerState, stocks: Record<StockId, StockState>): number {
  return STOCK_ORDER.reduce((sum, id) => {
    const qty = player.stocks[id] || 0;
    const price = id === 'tbills' ? 100 : stocks[id].price;
    return sum + qty * price;
  }, 0);
}

export function getDurablesAssetValue(player: PlayerState): number {
  return player.durables.reduce((sum, d) => sum + Math.round(d.purchasePrice * 0.5), 0);
}

export function getLiquidAssets(player: PlayerState, stocks: Record<StockId, StockState>): number {
  const stockVal = getStockPortfolioValue(player, stocks);
  const durablesVal = getDurablesAssetValue(player);
  return Math.round(player.cash + player.bankBalance + stockVal + durablesVal - player.loanDebt - player.rentDebt);
}

export function getGoalProgress(player: PlayerState, stocks: Record<StockId, StockState>) {
  const liquidAssets = getLiquidAssets(player, stocks);
  const wealthVal = clamp(Math.floor(Math.max(0, liquidAssets) / 100), 0, 100);
  const happinessVal = clamp(Math.round(player.happiness), 0, 100);
  const educationVal = clamp(1 + 9 * player.degrees.length, 0, 100);
  const careerVal = clamp(Math.floor(1.25 * player.dependability), 0, 100);

  const wealthPct = Math.min(100, Math.round((wealthVal / player.goals.wealth) * 100));
  const happinessPct = Math.min(100, Math.round((happinessVal / player.goals.happiness) * 100));
  const educationPct = Math.min(100, Math.round((educationVal / player.goals.education) * 100));
  const careerPct = Math.min(100, Math.round((careerVal / player.goals.career) * 100));
  const overallPct = Math.round((wealthPct + happinessPct + educationPct + careerPct) / 4);

  const met = {
    wealth: wealthVal >= player.goals.wealth,
    happiness: happinessVal >= player.goals.happiness,
    education: educationVal >= player.goals.education,
    career: careerVal >= player.goals.career,
  };

  return {
    liquidAssets,
    values: { wealth: wealthVal, happiness: happinessVal, education: educationVal, career: careerVal },
    percents: { wealth: wealthPct, happiness: happinessPct, education: educationPct, career: careerPct },
    met,
    allMet: met.wealth && met.happiness && met.education && met.career,
    overallPct,
  };
}

export function isRentDueWeek(week: number): boolean {
  return week > 0 && week % 4 === 0;
}

export function isRentOfficeOpen(state: GameState, player: PlayerState): boolean {
  return (
    isRentDueWeek(state.week) ||
    player.rentExtensionActive ||
    player.rentDebt > 0 ||
    player.job?.locationId === 'rent_office'
  );
}

export function canUseRentServices(state: GameState, player: PlayerState): boolean {
  return isRentDueWeek(state.week) || player.rentExtensionActive || player.rentDebt > 0;
}

export function rollZMartInventory(edition: EditionId): string[] {
  const ed = EDITIONS[edition];
  const durableIds = (Object.keys(ed.durables) as DurableId[]).filter(
    (d) => typeof ed.durables[d].zmartPrice === 'number'
  );
  const pool: string[] = [
    ...durableIds.map((d) => `dur:${d}`),
    ...ed.zmartExtraItems.map((i) => i.id),
  ];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 6);
}

export function createInitialStocks(edition: EditionId): Record<StockId, StockState> {
  const ed = EDITIONS[edition];
  const out = {} as Record<StockId, StockState>;
  for (const id of STOCK_ORDER) {
    const def = ed.stocks[id];
    out[id] = {
      id,
      price: def.basePrice,
      history: [def.basePrice],
      trend: 0,
    };
  }
  return out;
}

export function createInitialPlayer(input: NewPlayerInput, edition: EditionId): PlayerState {
  return {
    id: input.id || uid('p'),
    name: input.name,
    email: input.email,
    avatarId: input.avatarId,
    classicCharacterId: input.classicCharacterId,
    accentColor: input.accentColor,
    isAI: input.isAI,
    aiDifficulty: input.aiDifficulty,
    goals: {
      wealth: clamp(input.goals.wealth, 10, 100),
      happiness: clamp(input.goals.happiness, 10, 100),
      education: clamp(input.goals.education, 10, 100),
      career: clamp(input.goals.career, 10, 100),
    },
    hasWon: false,

    location: 'low_cost_housing',
    insideLocation: false,
    hoursRemaining: MAX_WEEK_HOURS,

    cash: 200,
    bankBalance: 0,
    loanDebt: 0,
    loanDefaults: 0,
    loanPaidMonthsAhead: 0,
    stocks: {
      tbills: 0,
      gold: 0,
      silver: 0,
      pork_bellies: 0,
      blue_chip: 0,
      penny: 0,
    },

    apartment: 'low_cost',
    lockedRent: BASE_LOW_COST_RENT,
    rentDebt: 0,
    rentPaidMonthsAhead: 0,
    rentExtensionActive: false,
    rentExtensionsUsed: 0,
    hasGarnishmentHistory: false,

    job: null,
    experience: 0,
    dependability: 10,
    degrees: [],
    enrolledCredits: 0,
    courseProgress: {},
    turnedDownJobsThisTurn: [],

    happiness: 25,
    relaxation: 10,
    relaxedThisTurn: false,
    freshFood: 0,
    ateFastFoodThisTurn: true, // Week 1 starts fed so player isn't starved on Turn 1
    fastFoodHappinessUsedThisTurn: false,
    softDrinkHappinessUsedThisTurn: false,
    freshFoodHappinessUsedThisTurn: false,
    lotteryHappinessUsedThisTurn: false,
    lotteryTickets: 0,
    clothes: {
      casual: 6,
      dress: 0,
      business: 0,
    },
    durables: [],
    tickets: { baseball: 0, theatre: 0, concert: 0 },
    ticketHappinessUsedThisTurn: {},
    zmartInventory: rollZMartInventory(edition),
    charityReceived: false,
  };
}

export function createNewGame(params: {
  id?: string;
  edition: EditionId;
  mode: GameMode;
  players: NewPlayerInput[];
  rules?: Partial<GameRulesConfig>;
}): GameState {
  const ed = EDITIONS[params.edition];
  const players = params.players.map((p) => createInitialPlayer(p, params.edition));
  return {
    id: params.id || uid('game'),
    edition: params.edition,
    mode: params.mode,
    rules: {
      fastLanePlus: params.rules?.fastLanePlus ?? true,
      showTravelPreview: params.rules?.showTravelPreview ?? true,
    },
    week: 1,
    currentPlayerIndex: 0,
    players,
    economyIndex: 0,
    economyReading: 0,
    economyHistory: [0],
    lastHeadline: `${ed.newspaperName}: Welcome to Week 1! Markets open steady as a fresh race begins.`,
    stockTip: 'Markets are balanced. Keep an eye on Penny and Blue Chip swings next week.',
    stocks: createInitialStocks(params.edition),
    pawnShopItems: [],
    lastWeekendKey: '',
    pendingModals: [],
    activityLog: [
      {
        week: 1,
        playerName: 'Town Crier',
        text: `A new ${ed.title} race begins! First player to achieve all four life goals wins.`,
      },
    ],
    winnerIds: [],
    gameEnded: false,
    updatedAt: new Date().toISOString(),
  };
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

function pushLog(state: GameState, playerName: string, text: string) {
  state.activityLog.unshift({ week: state.week, playerName, text });
  if (state.activityLog.length > 60) {
    state.activityLog.length = 60;
  }
}

export function getActivePlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getSmartAlerts(state: GameState, player: PlayerState): string[] {
  const alerts: string[] = [];
  const ed = EDITIONS[state.edition];
  const fed = player.ateFastFoodThisTurn || (hasDurable(player, 'refrigerator') && player.freshFood >= 1);
  if (!fed) {
    alerts.push(
      `Hungry! Eat at ${ed.locations.monolith_burgers.shortName} or stock a ${ed.durables.refrigerator.name} before turn ends.`
    );
  }
  const bestClothes = getBestClothingTier(player);
  if (bestClothes === 'none') {
    alerts.push(`Wearing a barrel! Buy clothes at ${ed.locations.qt_clothing.shortName} or ${ed.locations.zmart.shortName}.`);
  } else if (
    (player.clothes.casual === 1 && player.clothes.dress === 0 && player.clothes.business === 0) ||
    (player.job && player.clothes[player.job.uniform] === 1)
  ) {
    alerts.push(`Clothes almost worn out (1 week left) — visit ${ed.locations.qt_clothing.shortName}.`);
  }
  if (isRentDueWeek(state.week) && player.rentPaidMonthsAhead === 0) {
    alerts.push(`Rent ($${player.lockedRent}) due this week at ${ed.locations.rent_office.shortName}!`);
  } else if (player.rentExtensionActive) {
    alerts.push(`Rent Extension expires this week ($${player.lockedRent})!`);
  } else if (player.rentDebt > 0) {
    alerts.push(`Rent Debt: $${player.rentDebt} (20% wage garnishment active).`);
  }
  if (player.loanDebt > 0 && isRentDueWeek(state.week) && player.loanPaidMonthsAhead === 0) {
    alerts.push(`Bank Loan payment ($50) due this week at ${ed.locations.bank.shortName}.`);
  }
  if (player.relaxation <= 12) {
    alerts.push('Low Relaxation — relax at home to avoid Doctor visits!');
  }
  return alerts;
}

// =========================================================================
// MOVEMENT & LOCATION ENTRY / EXIT
// =========================================================================

export function moveAndEnterLocation(state: GameState, target: LocationId): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  if (player.insideLocation) {
    return { state, ok: false, message: 'Leave your current building first.' };
  }

  // Rent office closed check
  if (target === 'rent_office' && !isRentOfficeOpen(next, player)) {
    return {
      state,
      ok: false,
      message: `${ed.locations.rent_office.name} is closed until Week ${Math.ceil(next.week / 4) * 4} (end of month).`,
      sfx: 'reject',
    };
  }

  // Can only enter your own apartment
  if (target === 'low_cost_housing' && player.apartment !== 'low_cost') {
    return {
      state,
      ok: false,
      message: `You live at ${ed.locations.security_apts.name} now! Visit ${ed.locations.rent_office.shortName} to switch.`,
      sfx: 'reject',
    };
  }
  if (target === 'security_apts' && player.apartment !== 'security') {
    return {
      state,
      ok: false,
      message: `You haven't rented at ${ed.locations.security_apts.name} yet! Visit ${ed.locations.rent_office.shortName} on rent week.`,
      sfx: 'reject',
    };
  }

  const travelHrs = getTravelHours(player.location, target);
  const enterHrs = 2;

  if (player.hoursRemaining <= 0) {
    return endPlayerTurn(next);
  }

  // If hours expire while walking -> turn ends immediately before arriving (classic 1991!)
  if (travelHrs >= player.hoursRemaining) {
    player.hoursRemaining = 0;
    pushLog(next, player.name, `Ran out of hours walking to ${ed.locations[target].shortName}.`);
    const ended = endPlayerTurn(next);
    return {
      ...ended,
      message: `Time ran out on the way to ${ed.locations[target].shortName}! Week complete.`,
    };
  }

  player.location = target;
  player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - travelHrs - enterHrs) * 2) / 2);
  player.insideLocation = true;
  next.updatedAt = new Date().toISOString();

  const greeting = pickRandom(ed.locations[target].greetings);
  return {
    state: next,
    ok: true,
    message: greeting,
    sfx: 'doorbell',
    voiceQuote: greeting,
  };
}

export function leaveLocation(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  if (!player.insideLocation) {
    return { state, ok: true, message: 'Already outside.' };
  }

  const leaving = player.location;
  player.insideLocation = false;

  // Classic Wild Willy Street Robbery check on exiting Bank (1/31) or Black's Market (1/51) on Week >= 4
  if (next.week >= 4 && player.cash > 0 && (leaving === 'bank' || leaving === 'blacks_market')) {
    const chance = leaving === 'bank' ? 1 / 31 : 1 / 51;
    if (Math.random() < chance) {
      const stolen = player.cash;
      player.cash = 0;
      player.happiness = clamp(player.happiness - 3, 0, 100);
      next.lastHeadline = `${ed.banditName.toUpperCase()} STRIKES! ${player.name} mugged for $${stolen} outside ${ed.locations[leaving].name}!`;
      next.pendingModals.push({
        id: uid('willy'),
        kind: 'wild_willy',
        title: `${ed.banditName} Strikes!`,
        subtitle: `Outside ${ed.locations[leaving].name}`,
        body: `Out of the shadows leaps ${ed.banditName}! He swipes every dollar in your wallet ($${stolen}) and dashes down the alley!`,
        cost: stolen,
        happinessDelta: -3,
        portrait: '/assets/portraits/wild_willy.webp',
      });
      pushLog(next, player.name, `Mugged by ${ed.banditName} for $${stolen} leaving ${ed.locations[leaving].shortName}!`);
    }
  }

  // If 0 hours remaining when leaving a building -> turn ends immediately!
  if (player.hoursRemaining <= 0) {
    const ended = endPlayerTurn(next);
    return {
      ...ended,
      message: `${player.name}'s 60-hour week is finished!`,
    };
  }

  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Stepped out of ${ed.locations[leaving].shortName}.`,
    sfx: 'footstep',
  };
}

// =========================================================================
// WORK, JOBS & RAISES
// =========================================================================

export function workShift(state: GameState, shifts = 1): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  if (!player.insideLocation || !player.job || player.job.locationId !== player.location) {
    return { state, ok: false, message: "You don't work here!", sfx: 'reject' };
  }
  if (player.hoursRemaining <= 0) {
    return { state, ok: false, message: 'No hours left on the clock this week!', sfx: 'reject' };
  }
  if (!meetsUniformRequirement(player, player.job.uniform)) {
    const best = getBestClothingTier(player);
    const msg =
      best === 'none'
        ? `You can't clock in wearing a barrel! Buy ${player.job.uniform} clothes first.`
        : `Your ${player.job.title} role requires ${player.job.uniform} clothes (visit ${ed.locations.qt_clothing.shortName}).`;
    return { state, ok: false, message: msg, sfx: 'reject' };
  }

  let totalNetPay = 0;
  let totalGarnished = 0;
  let shiftsDone = 0;
  const maxExp = Math.min(100, player.job.reqExperience + 10 + 5 * player.degrees.length);
  const maxDep = Math.min(100, player.job.reqDependability + 10 + 5 * player.degrees.length);

  for (let i = 0; i < shifts; i++) {
    if (player.hoursRemaining <= 0) break;
    const hrsSpent = Math.min(6, player.hoursRemaining);
    const grossPay = Math.round(player.job.wage * 8 * (hrsSpent / 6));
    let garnished = 0;
    if (player.rentDebt > 0) {
      garnished = Math.min(player.rentDebt, Math.max(1, Math.round(grossPay * 0.2)));
      player.rentDebt -= garnished;
      totalGarnished += garnished;
    }
    const netPay = grossPay - garnished;
    player.cash += netPay;
    player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - hrsSpent) * 2) / 2);

    if (player.experience < maxExp) player.experience = Math.min(maxExp, player.experience + 1);
    if (player.dependability < maxDep) player.dependability = Math.min(maxDep, player.dependability + 1);

    totalNetPay += netPay;
    shiftsDone += 1;
  }

  const garnText = totalGarnished > 0 ? ` ($${totalGarnished} garnished for rent debt)` : '';
  const msg = `Worked ${shiftsDone} shift${shiftsDone > 1 ? 's' : ''} as ${player.job.title} — earned $${totalNetPay}${garnText}!`;
  pushLog(next, player.name, msg);
  next.updatedAt = new Date().toISOString();
  return { state: next, ok: true, message: msg, sfx: 'work' };
}

export interface JobHireAssessment {
  chance: number; // 0..100
  isCurrent: boolean;
  isRaise: boolean;
  offeredWage: number;
  reasons: string[];
  uniformWarning: boolean;
}

export function getJobHireChance(
  state: GameState,
  player: PlayerState,
  def: JobDefinition
): JobHireAssessment {
  const ed = EDITIONS[state.edition];
  const offeredWage = getAdjustedPrice(def.baseWage, state.economyReading);
  const isCurrent = player.job?.id === def.id;
  const uniformWarning = !meetsUniformRequirement(player, def.uniform);

  if (isCurrent && player.job) {
    if (offeredWage <= player.job.wage) {
      return {
        chance: 0,
        isCurrent: true,
        isRaise: false,
        offeredWage,
        reasons: [`Already making $${player.job.wage}/hr`],
        uniformWarning,
      };
    }
    const reqDepForRaise = def.reqDependability + 5 * player.job.raisesTaken;
    if (player.dependability < reqDepForRaise) {
      return {
        chance: 0,
        isCurrent: true,
        isRaise: true,
        offeredWage,
        reasons: [`Need ${reqDepForRaise} Dep for raise`],
        uniformWarning,
      };
    }
    return {
      chance: 100,
      isCurrent: true,
      isRaise: true,
      offeredWage,
      reasons: [],
      uniformWarning,
    };
  }

  const reasons: string[] = [];
  const missingDegrees = def.reqDegrees.filter((d) => !player.degrees.includes(d));
  if (missingDegrees.length > 0) {
    reasons.push(`Need ${missingDegrees.map((d) => ed.degrees[d].shortName).join(' + ')}`);
  }
  if (!def.alwaysAccept && player.experience < def.reqExperience) {
    reasons.push(`Need ${def.reqExperience} Exp (${player.experience})`);
  }
  if (!def.alwaysAccept && player.dependability < def.reqDependability) {
    reasons.push(`Need ${def.reqDependability} Dep (${player.dependability})`);
  }
  if (!def.alwaysAccept && player.turnedDownJobsThisTurn.includes(def.id)) {
    reasons.push('Turned down this week');
  }

  if (reasons.length > 0) {
    return {
      chance: 0,
      isCurrent: false,
      isRaise: false,
      offeredWage,
      reasons,
      uniformWarning,
    };
  }

  if (def.alwaysAccept) {
    return {
      chance: 100,
      isCurrent: false,
      isRaise: false,
      offeredWage,
      reasons: [],
      uniformWarning,
    };
  }

  const luck = Math.min(
    100,
    Math.round(30 + (10 + player.dependability + player.experience + 8 * player.degrees.length) / 3)
  );
  return {
    chance: luck,
    isCurrent: false,
    isRaise: false,
    offeredWage,
    reasons: [],
    uniformWarning,
  };
}

export function applyForJob(state: GameState, jobId: string): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  if (!player.insideLocation || player.location !== 'employment_office') {
    return { state, ok: false, message: 'Visit the Employment Office to apply.', sfx: 'reject' };
  }
  if (player.hoursRemaining < 1) {
    return { state, ok: false, message: 'Not enough hours left this week to interview!', sfx: 'reject' };
  }

  const def: JobDefinition | undefined = ed.jobs.find((j) => j.id === jobId);
  if (!def) {
    return { state, ok: false, message: 'Position not found.', sfx: 'reject' };
  }

  player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - 4) * 2) / 2);
  const offeredWage = getAdjustedPrice(def.baseWage, next.economyReading);

  // Asking for a Raise at current job
  if (player.job && player.job.id === def.id) {
    if (offeredWage <= player.job.wage) {
      player.happiness = clamp(player.happiness - 1, 0, 100);
      return {
        state: next,
        ok: false,
        message: `You already earn $${player.job.wage}/hr — current market rate is $${offeredWage}/hr.`,
        sfx: 'reject',
      };
    }
    const reqDepForRaise = def.reqDependability + 5 * player.job.raisesTaken;
    if (player.dependability >= reqDepForRaise) {
      player.job.wage = offeredWage;
      player.job.raisesTaken += 1;
      player.happiness = clamp(player.happiness + 3, 0, 100);
      const msg = `Raise approved! Your ${def.title} pay jumps to $${offeredWage}/hr (+3 Happiness)!`;
      pushLog(next, player.name, msg);
      next.updatedAt = new Date().toISOString();
      return { state: next, ok: true, message: msg, sfx: 'cash', voiceQuote: 'Congratulations! Your raise has been approved!' };
    }
    player.happiness = clamp(player.happiness - 1, 0, 100);
    return {
      state: next,
      ok: false,
      message: `Raise denied — needs ${reqDepForRaise} Dependability (you have ${player.dependability}).`,
      sfx: 'reject',
      voiceQuote: 'Sorry, we need to see higher dependability before granting another raise.',
    };
  }

  // Check Degrees
  const missingDegrees = def.reqDegrees.filter((d) => !player.degrees.includes(d));
  if (missingDegrees.length > 0) {
    player.happiness = clamp(player.happiness - 1, 0, 100);
    const names = missingDegrees.map((d) => ed.degrees[d].shortName).join(' + ');
    return {
      state: next,
      ok: false,
      message: `Not enough Education! Requires: ${names}.`,
      sfx: 'reject',
      voiceQuote: `Not enough education! You'll need ${names} first.`,
    };
  }

  // Check Experience & Dependability
  if (!def.alwaysAccept && player.experience < def.reqExperience) {
    player.happiness = clamp(player.happiness - 1, 0, 100);
    return {
      state: next,
      ok: false,
      message: `Not enough Experience! Needs ${def.reqExperience} (you have ${player.experience}).`,
      sfx: 'reject',
      voiceQuote: 'Sorry, not enough experience for that position yet.',
    };
  }
  if (!def.alwaysAccept && player.dependability < def.reqDependability) {
    player.happiness = clamp(player.happiness - 1, 0, 100);
    return {
      state: next,
      ok: false,
      message: `Poor Work History! Needs ${def.reqDependability} Dependability (you have ${player.dependability}).`,
      sfx: 'reject',
      voiceQuote: 'Your dependability needs a little boost before they will hire you.',
    };
  }

  // Check "No Openings" luck roll (classic 1991 formula)
  if (!def.alwaysAccept) {
    if (player.turnedDownJobsThisTurn.includes(def.id)) {
      player.happiness = clamp(player.happiness - 1, 0, 100);
      return {
        state: next,
        ok: false,
        message: 'No openings right now — try again next week!',
        sfx: 'reject',
      };
    }
    const luck = 30 + (10 + player.dependability + player.experience + 8 * player.degrees.length) / 3;
    if (randInt(1, 100) > luck) {
      player.turnedDownJobsThisTurn.push(def.id);
      player.happiness = clamp(player.happiness - 1, 0, 100);
      return {
        state: next,
        ok: false,
        message: `No openings for ${def.title} this week! (-1 Happiness)`,
        sfx: 'reject',
        voiceQuote: 'Ooh, tough break — no openings there this week!',
      };
    }
  }

  // Hired!
  player.job = {
    id: def.id,
    locationId: def.locationId,
    title: def.title,
    wage: offeredWage,
    baseWage: def.baseWage,
    reqExperience: def.reqExperience,
    reqDependability: def.reqDependability,
    reqDegrees: [...def.reqDegrees],
    uniform: def.uniform,
    raisesTaken: 0,
  };
  player.happiness = clamp(player.happiness + 3, 0, 100);
  const msg = `You're hired as ${def.title} at ${ed.locations[def.locationId].shortName} for $${offeredWage}/hr (+3 Happiness)!`;
  pushLog(next, player.name, msg);
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: msg,
    sfx: 'cash',
    voiceQuote: `You're hired! Welcome aboard as ${def.title}!`,
  };
}

// =========================================================================
// HI-TECH U / APEX ACADEMY
// =========================================================================

export function getAvailableDegrees(state: GameState, player: PlayerState): DegreeId[] {
  const ed = EDITIONS[state.edition];
  return ed.degreeOrder.filter((id) => {
    if (player.degrees.includes(id)) return false;
    const prereq = ed.degrees[id].prerequisite;
    return prereq === null || player.degrees.includes(prereq);
  });
}

export function enrollCourse(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  if (!player.insideLocation || player.location !== 'hitech_u') {
    return { state, ok: false, message: 'Visit the University to enroll.', sfx: 'reject' };
  }
  const fee = getAdjustedPrice(BASE_ENROLLMENT_FEE, next.economyReading);
  if (player.cash < fee) {
    return { state, ok: false, message: `Enrollment costs $${fee}. Not enough cash!`, sfx: 'reject' };
  }
  player.cash -= fee;
  player.enrolledCredits += 1;
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Paid $${fee} tuition! Pick any available degree below to begin studying.`,
    sfx: 'cash',
  };
}

export function studyDegree(state: GameState, degreeId: DegreeId): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  if (!player.insideLocation || player.location !== 'hitech_u') {
    return { state, ok: false, message: 'Must be inside University to study.', sfx: 'reject' };
  }
  if (player.hoursRemaining < 1) {
    return { state, ok: false, message: 'No hours left this week to study!', sfx: 'reject' };
  }
  const available = getAvailableDegrees(next, player);
  if (!available.includes(degreeId)) {
    return { state, ok: false, message: 'Degree is locked or already completed.', sfx: 'reject' };
  }

  const currentLessons = player.courseProgress[degreeId];
  const isActive = typeof currentLessons === 'number' && currentLessons > 0;

  if (!isActive) {
    const activeCount = Object.values(player.courseProgress).filter((v) => typeof v === 'number' && v > 0).length;
    if (activeCount >= 4) {
      return { state, ok: false, message: 'You can only have 4 active courses simultaneously.', sfx: 'reject' };
    }
    if (player.enrolledCredits <= 0) {
      const fee = getAdjustedPrice(BASE_ENROLLMENT_FEE, next.economyReading);
      if (player.cash < fee) {
        return { state, ok: false, message: `Pay $${fee} tuition first to enroll!`, sfx: 'reject' };
      }
      // Seamless QoL: auto-enroll if player clicks study directly and has cash
      player.cash -= fee;
    } else {
      player.enrolledCredits -= 1;
    }
  }

  player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - 6) * 2) / 2);
  const completed = (player.courseProgress[degreeId] || 0) + 1;
  const required = getLessonsRequiredForDegree(player);

  if (completed >= required) {
    delete player.courseProgress[degreeId];
    player.degrees.push(degreeId);
    player.happiness = clamp(player.happiness + 5, 0, 100);
    player.dependability = clamp(player.dependability + 5, 0, 100);
    const degName = ed.degrees[degreeId].name;
    next.pendingModals.push({
      id: uid('diploma'),
      kind: 'diploma',
      title: `Graduated: ${degName}!`,
      subtitle: ed.locations.hitech_u.name,
      body: `Congratulations! You earned your ${degName} degree! You receive +5 Happiness, +5 Dependability, and +5 permanent Max Career Stats.`,
      happinessDelta: 5,
      portrait: '/assets/portraits/clerk_professor.webp',
    });
    pushLog(next, player.name, `Graduated with a ${degName} degree!`);
    next.updatedAt = new Date().toISOString();
    return {
      state: next,
      ok: true,
      message: `Graduated with ${degName}!`,
      sfx: 'graduate',
      voiceQuote: `Bravo! You graduated with your ${degName} degree!`,
    };
  }

  player.courseProgress[degreeId] = completed;
  const left = required - completed;
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Studied ${ed.degrees[degreeId].shortName} (${completed}/${required} lessons — ${left} left).`,
    sfx: 'study',
  };
}

// =========================================================================
// SHOPPING: FOOD, CLOTHES, SOCKET CITY, Z-MART, BLACK'S MARKET
// =========================================================================

export function buyStoreItem(state: GameState, item: StoreItemDefinition): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  const price = item.fixedPrice ? item.basePrice : getAdjustedPrice(item.basePrice, next.economyReading);
  if (player.cash < price) {
    return { state, ok: false, message: `You need $${price} cash (you have $${player.cash}).`, sfx: 'reject' };
  }
  if (item.category === 'newspaper' && player.hoursRemaining < 1) {
    return { state, ok: false, message: 'Reading the paper takes 1 hour — none left!', sfx: 'reject' };
  }

  player.cash -= price;
  let hapGain = 0;

  switch (item.category) {
    case 'fast_food':
      player.ateFastFoodThisTurn = true;
      if (!player.fastFoodHappinessUsedThisTurn && item.happiness > 0) {
        player.fastFoodHappinessUsedThisTurn = true;
        hapGain = item.happiness;
      }
      break;
    case 'soft_drink':
      if (!player.softDrinkHappinessUsedThisTurn && item.happiness > 0) {
        player.softDrinkHappinessUsedThisTurn = true;
        hapGain = item.happiness;
      }
      break;
    case 'fresh_food':
      player.freshFood += item.units || 1;
      if (!player.freshFoodHappinessUsedThisTurn && item.happiness > 0) {
        player.freshFoodHappinessUsedThisTurn = true;
        hapGain = item.happiness;
      }
      break;
    case 'clothes':
      if (item.clothingTier) {
        player.clothes[item.clothingTier] += item.units || 9;
        hapGain = item.happiness;
      }
      break;
    case 'ticket':
      if (item.ticketId) {
        player.tickets[item.ticketId] = (player.tickets[item.ticketId] || 0) + 1;
        if (!player.ticketHappinessUsedThisTurn[item.ticketId]) {
          player.ticketHappinessUsedThisTurn[item.ticketId] = true;
          hapGain = item.happiness;
        }
      }
      break;
    case 'junk':
      hapGain = item.happiness; // negative!
      break;
    case 'lottery':
      player.lotteryTickets += item.units || 10;
      if (!player.lotteryHappinessUsedThisTurn) {
        player.lotteryHappinessUsedThisTurn = true;
        hapGain = item.happiness;
      }
      break;
    case 'newspaper':
      player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - 1) * 2) / 2);
      next.pendingModals.push({
        id: uid('news'),
        kind: 'newspaper',
        title: ed.newspaperName,
        subtitle: `Week ${next.week} Edition`,
        body: `${next.lastHeadline}\n\nMarket Desk Signal: ${next.stockTip}`,
        portrait: '/assets/portraits/clerk_market.webp',
      });
      next.updatedAt = new Date().toISOString();
      return { state: next, ok: true, message: 'Picked up the latest edition!', sfx: 'newspaper' };
  }

  if (hapGain !== 0) {
    player.happiness = clamp(player.happiness + hapGain, 0, 100);
  }

  const loc = ed.locations[player.location];
  const quote = loc.buyQuotes ? pickRandom(loc.buyQuotes) : undefined;
  const hapStr = hapGain > 0 ? ` (+${hapGain} Happiness)` : hapGain < 0 ? ` (${hapGain} Happiness!)` : '';
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Bought ${item.name} for $${price}${hapStr}.`,
    sfx: hapGain < 0 ? 'reject' : 'cash',
    voiceQuote: quote,
  };
}

export function buyDurable(state: GameState, durableId: DurableId, store: 'socket_city' | 'zmart'): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];
  const def: DurableDefinition = ed.durables[durableId];

  const basePrice = store === 'socket_city' ? def.socketPrice : def.zmartPrice;
  if (typeof basePrice !== 'number') {
    return { state, ok: false, message: 'Not sold at this store.', sfx: 'reject' };
  }
  const price = getAdjustedPrice(basePrice, next.economyReading);
  if (player.cash < price) {
    return { state, ok: false, message: `Costs $${price} — not enough cash!`, sfx: 'reject' };
  }

  const alreadyOwned = hasDurable(player, durableId);
  player.cash -= price;
  player.durables.push({ id: durableId, boughtAt: store, purchasePrice: price });

  let hapGain = 0;
  if (!alreadyOwned) {
    hapGain = (store === 'socket_city' ? def.socketHappiness : def.zmartHappiness) || 0;
    if (hapGain > 0) player.happiness = clamp(player.happiness + hapGain, 0, 100);
  }

  const quote = ed.locations[store].buyQuotes ? pickRandom(ed.locations[store].buyQuotes!) : undefined;
  const hapStr = hapGain > 0 ? ` (+${hapGain} Happiness!)` : '';
  pushLog(next, player.name, `Bought ${def.name} for $${price} at ${ed.locations[store].shortName}.`);
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Purchased ${def.name} for $${price}${hapStr}`,
    sfx: 'cash',
    voiceQuote: quote,
  };
}

// =========================================================================
// PAWN SHOP
// =========================================================================

export function getPawnOffer(state: GameState, originalPrice: number): number {
  return Math.max(10, Math.round(originalPrice * 0.4 * getEconomyMultiplier(state.economyReading)));
}

export function pawnDurable(state: GameState, durableIndex: number): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  if (!player.insideLocation || player.location !== 'pawn_shop') {
    return { state, ok: false, message: 'Must be at the Pawn Shop.', sfx: 'reject' };
  }
  if (next.pawnShopItems.length >= 6) {
    return { state, ok: false, message: 'Pawn Shop shelves are full (max 6 items).', sfx: 'reject' };
  }
  const item = player.durables[durableIndex];
  if (!item) return { state, ok: false, message: 'Item not found.', sfx: 'reject' };
  if (next.pawnShopItems.some((p) => p.durableId === item.id)) {
    return { state, ok: false, message: `Pawn Shop already holds a ${ed.durables[item.id].name}.`, sfx: 'reject' };
  }

  const offer = getPawnOffer(next, item.purchasePrice);
  player.durables.splice(durableIndex, 1);
  player.cash += offer;
  player.happiness = clamp(player.happiness - 1, 0, 100);
  next.pawnShopItems.push({
    id: uid('pawn'),
    durableId: item.id,
    ownerPlayerId: player.id,
    purchasePrice: item.purchasePrice,
    pawnedWeek: next.week,
    forSale: false,
  });

  const msg = `Pawned ${ed.durables[item.id].name} for $${offer}. Redeem within 3 weeks for $${Math.round(item.purchasePrice * 0.5)}.`;
  pushLog(next, player.name, msg);
  next.updatedAt = new Date().toISOString();
  return { state: next, ok: true, message: msg, sfx: 'cash' };
}

export function redeemOrBuyPawnItem(state: GameState, pawnId: string): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];

  const idx = next.pawnShopItems.findIndex((p) => p.id === pawnId);
  if (idx === -1) return { state, ok: false, message: 'Item no longer available.', sfx: 'reject' };
  const pawned = next.pawnShopItems[idx];

  const isOwnerRedeem = !pawned.forSale && pawned.ownerPlayerId === player.id;
  if (!isOwnerRedeem && !pawned.forSale) {
    return { state, ok: false, message: 'Reserved for the original owner for 3 weeks.', sfx: 'reject' };
  }

  const cost = Math.max(10, Math.round(pawned.purchasePrice * 0.5));
  if (player.cash < cost) {
    return { state, ok: false, message: `Need $${cost} cash to pick this up.`, sfx: 'reject' };
  }

  player.cash -= cost;
  player.durables.push({
    id: pawned.durableId,
    boughtAt: 'pawn_shop',
    purchasePrice: pawned.purchasePrice,
  });
  next.pawnShopItems.splice(idx, 1);

  const verb = isOwnerRedeem ? 'Redeemed' : 'Bought second-hand';
  const msg = `${verb} ${ed.durables[pawned.durableId].name} for $${cost}!`;
  pushLog(next, player.name, msg);
  next.updatedAt = new Date().toISOString();
  return { state: next, ok: true, message: msg, sfx: 'cash' };
}

// =========================================================================
// BANK & STOCK BROKER
// =========================================================================

export function bankDeposit(state: GameState, amount: number): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const actual = Math.min(player.cash, Math.max(0, Math.floor(amount)));
  if (actual <= 0) return { state, ok: false, message: 'No cash to deposit.', sfx: 'reject' };
  player.cash -= actual;
  player.bankBalance += actual;
  next.updatedAt = new Date().toISOString();
  return { state: next, ok: true, message: `Deposited $${actual} into savings.`, sfx: 'cash' };
}

export function bankWithdraw(state: GameState, amount: number): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const actual = Math.min(player.bankBalance, Math.max(0, Math.floor(amount)));
  if (actual <= 0) return { state, ok: false, message: 'No funds to withdraw.', sfx: 'reject' };
  player.bankBalance -= actual;
  player.cash += actual;
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Withdrew $${actual} cash. Watch for ${EDITIONS[next.edition].banditName} outside!`,
    sfx: 'cash',
  };
}

export function applyForLoan(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  if (player.hoursRemaining < 1) {
    return { state, ok: false, message: 'Not enough hours left to apply for a loan.', sfx: 'reject' };
  }
  player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - 2) * 2) / 2);

  const wageScore = (player.job?.wage || 0) * 40;
  const assetScore = Math.max(0, getLiquidAssets(player, next.stocks)) * 0.25;
  const penalty = player.loanDefaults * 250;
  const creditLimit = Math.floor((wageScore + assetScore - penalty) / 50) * 50;

  if (creditLimit < 150 || player.loanDebt > 1500) {
    player.happiness = clamp(player.happiness - 2, 0, 100);
    return {
      state: next,
      ok: false,
      message: 'Loan application denied! Build your wage or assets first (-2 Happiness).',
      sfx: 'reject',
      voiceQuote: 'I am terribly sorry, but the loan committee declined your application.',
    };
  }

  const granted = clamp(creditLimit, 150, 1000);
  player.cash += granted;
  player.loanDebt += granted;
  pushLog(next, player.name, `Approved for a $${granted} bank loan.`);
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Loan approved for $${granted}! Pay $50 ($45 principal + $5 interest) each Month.`,
    sfx: 'cash',
    voiceQuote: `Approved! Here is your $${granted} loan — do remember our monthly payments!`,
  };
}

export function repayLoan(state: GameState, payAll = false): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  if (player.loanDebt <= 0) {
    return { state, ok: false, message: 'You have no loan balance!', sfx: 'reject' };
  }
  if (payAll) {
    const interest = Math.ceil(player.loanDebt / 45) * 5;
    const total = player.loanDebt + interest;
    if (player.cash < total) {
      return { state, ok: false, message: `Paying off full loan requires $${total} cash.`, sfx: 'reject' };
    }
    player.cash -= total;
    player.loanDebt = 0;
    player.loanPaidMonthsAhead = 0;
    next.updatedAt = new Date().toISOString();
    return { state: next, ok: true, message: `Paid off your entire loan ($${total})! Debt-free!`, sfx: 'cash' };
  }

  const principal = Math.min(45, player.loanDebt);
  const total = principal + 5;
  if (player.cash < total) {
    return { state, ok: false, message: `One loan payment costs $${total} ($${principal} + $5 interest).`, sfx: 'reject' };
  }
  player.cash -= total;
  player.loanDebt -= principal;
  player.loanPaidMonthsAhead += 1;
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Paid $${total} toward your loan ($${player.loanDebt} remaining).`,
    sfx: 'cash',
  };
}

export function visitBroker(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  if (player.hoursRemaining < 1) {
    return { state, ok: false, message: 'Visiting the Broker requires at least 1 hour.', sfx: 'reject' };
  }
  player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - 2) * 2) / 2);
  next.updatedAt = new Date().toISOString();
  return { state: next, ok: true, message: 'Welcome to the Trading Desk! Buying & selling takes 0 extra hours.', sfx: 'click' };
}

export function tradeStock(state: GameState, stockId: StockId, action: 'buy' | 'sell', quantity: number): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];
  const def = ed.stocks[stockId];
  const currentPrice = def.fixed ? def.basePrice : next.stocks[stockId].price;
  const qty = Math.max(1, Math.floor(quantity));

  if (action === 'buy') {
    const affordable = Math.floor(player.cash / currentPrice);
    const actualQty = Math.min(qty, affordable);
    if (actualQty <= 0) {
      return { state, ok: false, message: `Need $${currentPrice} cash to buy 1 share of ${def.name}.`, sfx: 'reject' };
    }
    const cost = actualQty * currentPrice;
    player.cash -= cost;
    player.stocks[stockId] = (player.stocks[stockId] || 0) + actualQty;
    next.updatedAt = new Date().toISOString();
    return { state: next, ok: true, message: `Bought ${actualQty} ${def.name} for $${cost}.`, sfx: 'cash' };
  }

  const owned = player.stocks[stockId] || 0;
  const actualQty = Math.min(qty, owned);
  if (actualQty <= 0) {
    return { state, ok: false, message: `You don't own any ${def.name}.`, sfx: 'reject' };
  }
  const sellUnit = def.sellFee ? currentPrice - def.sellFee : currentPrice;
  const proceeds = actualQty * sellUnit;
  player.stocks[stockId] -= actualQty;
  player.cash += proceeds;
  next.updatedAt = new Date().toISOString();
  return { state: next, ok: true, message: `Sold ${actualQty} ${def.name} for $${proceeds}.`, sfx: 'cash' };
}

// =========================================================================
// RENT OFFICE & APARTMENTS
// =========================================================================

export function payRent(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  if (!canUseRentServices(next, player)) {
    return { state, ok: false, message: 'Rent Office desk is only open at end of month or during an extension.', sfx: 'reject' };
  }

  if (player.rentDebt > 0) {
    if (player.cash < player.rentDebt) {
      return { state, ok: false, message: `Full garnishment debt is $${player.rentDebt}. Need more cash.`, sfx: 'reject' };
    }
    const paid = player.rentDebt;
    player.cash -= paid;
    player.rentDebt = 0;
    next.updatedAt = new Date().toISOString();
    return { state: next, ok: true, message: `Cleared $${paid} rent debt! Wage garnishment lifted.`, sfx: 'cash' };
  }

  if (player.cash < player.lockedRent) {
    return { state, ok: false, message: `Rent is $${player.lockedRent}. Ask for a Rent Extension if short!`, sfx: 'reject' };
  }

  player.cash -= player.lockedRent;
  player.rentExtensionActive = false;
  player.rentPaidMonthsAhead += 1;
  pushLog(next, player.name, `Paid $${player.lockedRent} monthly rent.`);
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Paid $${player.lockedRent} rent! (${player.rentPaidMonthsAhead} month${player.rentPaidMonthsAhead > 1 ? 's' : ''} covered)`,
    sfx: 'cash',
    voiceQuote: 'Thank you. See you next month!',
  };
}

export function askRentExtension(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  if (!canUseRentServices(next, player)) {
    return { state, ok: false, message: 'Rent services unavailable right now.', sfx: 'reject' };
  }
  if (player.rentPaidMonthsAhead > 0) {
    return { state, ok: false, message: 'Your rent is already paid!', sfx: 'reject' };
  }
  if (player.hasGarnishmentHistory) {
    return {
      state,
      ok: false,
      message: 'Extension denied — prior wage garnishment disqualifies future extensions.',
      sfx: 'reject',
      voiceQuote: "Sorry, your rent must be paid now. What do I look like, a bank?",
    };
  }
  const approvalChance = Math.max(0.15, 0.85 - player.rentExtensionsUsed * 0.22);
  if (Math.random() <= approvalChance) {
    player.rentExtensionActive = true;
    player.rentExtensionsUsed += 1;
    next.updatedAt = new Date().toISOString();
    return {
      state: next,
      ok: true,
      message: 'Rent Extension approved! You have 1 extra week to pay.',
      sfx: 'click',
      voiceQuote: 'Fine, fine... you can pay your rent next week.',
    };
  }
  return {
    state: next,
    ok: false,
    message: 'Extension REJECTED! Pay your rent this week or face wage garnishment.',
    sfx: 'reject',
    voiceQuote: 'No! Pay your rent now!',
  };
}

export function switchApartment(state: GameState, targetApt: ApartmentType): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const ed = EDITIONS[next.edition];
  if (!canUseRentServices(next, player)) {
    return { state, ok: false, message: 'You can only switch apartments on rent week.', sfx: 'reject' };
  }
  const baseRent = targetApt === 'security' ? BASE_SECURITY_RENT : BASE_LOW_COST_RENT;
  const newRent = getAdjustedPrice(baseRent, next.economyReading);
  if (player.cash < newRent) {
    return { state, ok: false, message: `Moving in requires $${newRent} (1st month rent up front).`, sfx: 'reject' };
  }

  player.cash -= newRent;
  player.apartment = targetApt;
  player.lockedRent = newRent;
  player.rentPaidMonthsAhead = 1;
  player.rentExtensionActive = false;

  const aptName = ed.locations[getApartmentLocation(targetApt)].name;
  pushLog(next, player.name, `Moved into ${aptName} at $${newRent}/mo locked rent!`);
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Welcome to ${aptName}! Your monthly rent is locked at $${newRent}/mo.`,
    sfx: 'cash',
    voiceQuote:
      targetApt === 'security'
        ? 'A wise choice! 24-hour security and zero Wild Willy worries!'
        : 'Welcome back! Just remember, the neighbors have plenty of character.',
  };
}

export function relaxAtHome(state: GameState): ActionResult {
  const next = cloneState(state);
  const player = getActivePlayer(next);
  const homeLoc = getApartmentLocation(player.apartment);

  if (!player.insideLocation || player.location !== homeLoc) {
    return { state, ok: false, message: 'Go home to your apartment to relax.', sfx: 'reject' };
  }
  if (player.hoursRemaining < 1) {
    return { state, ok: false, message: 'No hours left this week to relax!', sfx: 'reject' };
  }

  player.hoursRemaining = Math.max(0, Math.round((player.hoursRemaining - 6) * 2) / 2);
  player.relaxation = clamp(player.relaxation + 3, 10, 50);
  let hapStr = '';
  if (!player.relaxedThisTurn) {
    player.relaxedThisTurn = true;
    player.happiness = clamp(player.happiness + 2, 0, 100);
    hapStr = ' & +2 Happiness';
  }
  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Relaxed at home! +3 Relaxation (${player.relaxation}/50)${hapStr}.`,
    sfx: 'relax',
  };
}

// =========================================================================
// ECONOMY, STOCKS & TURN TRANSITION
// =========================================================================

function advanceEconomyAndStocks(state: GameState, activePlayer: PlayerState) {
  const ed = EDITIONS[state.edition];

  // Shift economy index (-3..+3) with mean reversion
  const drift = randInt(-1, 1) + (state.economyIndex > 1 ? -0.35 : state.economyIndex < -1 ? 0.35 : 0);
  state.economyIndex = clamp(Math.round(state.economyIndex + drift), -3, 3);
  const deltaReading = state.economyIndex * randInt(3, 7) + randInt(-6, 6);
  state.economyReading = clamp(state.economyReading + deltaReading, -30, 90);

  let crashTriggered = false;
  let boomTriggered = false;

  // Market Crash (Week >= 8, only if economy isn't already bottomed out)
  const crashChance = Math.max(0.035, 0.08 / state.players.length);
  if (state.week >= 8 && state.economyReading > -20 && Math.random() < crashChance) {
    crashTriggered = true;
    const severity = pickRandom(['Minor', 'Moderate', 'Major'] as const);
    state.economyIndex = clamp(state.economyIndex - (severity === 'Major' ? 3 : 2), -3, 3);
    state.economyReading = clamp(
      state.economyReading - (severity === 'Major' ? 35 : severity === 'Moderate' ? 22 : 12),
      -30,
      90
    );

    const stockVal = getStockPortfolioValue(activePlayer, state.stocks);
    let hapLoss = severity === 'Major' ? 6 : severity === 'Moderate' ? 3 : 2;
    if (stockVal >= 1000) hapLoss += severity === 'Major' ? 5 : severity === 'Moderate' ? 2 : 1;
    activePlayer.happiness = clamp(activePlayer.happiness - hapLoss, 0, 100);

    const impacts: string[] = [];
    if (severity === 'Major') {
      for (const p of state.players) {
        if (p.bankBalance > 0) {
          impacts.push(`${p.name} lost $${p.bankBalance} in bank savings!`);
          p.bankBalance = 0;
        }
        if (p.job && Math.random() < 0.45) {
          impacts.push(`${p.name} was laid off from ${p.job.title}!`);
          p.job = null;
          p.happiness = clamp(p.happiness - 4, 0, 100);
        }
      }
    } else if (severity === 'Moderate') {
      for (const p of state.players) {
        if (p.job && Math.random() < 0.4) {
          p.job.wage = Math.max(4, Math.round(p.job.wage * 0.8));
          p.happiness = clamp(p.happiness - 2, 0, 100);
          impacts.push(`${p.name} took a 20% pay cut to $${p.job.wage}/hr.`);
        }
      }
    }

    state.lastHeadline = `${severity.toUpperCase()} MARKET CRASH! Prices and wages tumble across town!`;
    state.pendingModals.push({
      id: uid('crash'),
      kind: 'crash',
      title: `${severity} Market Crash!`,
      subtitle: ed.newspaperName,
      body:
        impacts.length > 0
          ? `Economic shockwave hits town! ${impacts.join(' ')}`
          : 'Prices and new job offers drop sharply — a great time to lock in cheap rent or buy stocks low!',
      happinessDelta: -hapLoss,
      portrait: '/assets/portraits/clerk_bank.webp',
    });
    pushLog(state, 'Economy', `${severity} Market Crash! Index ${state.economyReading >= 0 ? '+' : ''}${state.economyReading}`);
  } else if (state.week >= 4 && state.economyReading < 55 && Math.random() < 0.09) {
    boomTriggered = true;
    state.economyIndex = clamp(state.economyIndex + 2, -3, 3);
    state.economyReading = clamp(state.economyReading + randInt(14, 24), -30, 90);
    state.lastHeadline = 'ECONOMIC BOOM! Wages surge and markets rally — ask for a Raise!';
    pushLog(state, 'Economy', 'Economic Boom! Great week to negotiate a raise.');
  }

  state.economyHistory.push(state.economyReading);
  if (state.economyHistory.length > 20) state.economyHistory.shift();

  // Advance stocks with genuine momentum so Newspaper tips actually work!
  let hottest: { id: StockId; trend: number } = { id: 'blue_chip', trend: -99 };
  let coldest: { id: StockId; trend: number } = { id: 'penny', trend: 99 };

  for (const id of STOCK_ORDER) {
    const def = ed.stocks[id];
    const st = state.stocks[id];
    if (def.fixed) {
      st.price = def.basePrice;
      st.history.push(st.price);
      if (st.history.length > 12) st.history.shift();
      continue;
    }
    const econBias = state.economyIndex * 0.04 + (crashTriggered ? -0.18 : 0) + (boomTriggered ? 0.16 : 0);
    const meanRev = ((def.basePrice * getEconomyMultiplier(state.economyReading) - st.price) / def.basePrice) * 0.18;
    const volatility = id === 'penny' ? 0.28 : id === 'pork_bellies' ? 0.2 : 0.14;
    const pctChange = econBias + meanRev + (Math.random() * 2 - 1) * volatility + st.trend * 0.25;

    const newPrice = clamp(Math.round(st.price * (1 + pctChange)), def.minPrice, def.maxPrice);
    st.trend = clamp(pctChange, -0.3, 0.3);
    st.price = newPrice;
    st.history.push(newPrice);
    if (st.history.length > 12) st.history.shift();

    if (st.trend > hottest.trend) hottest = { id, trend: st.trend };
    if (st.trend < coldest.trend) coldest = { id, trend: st.trend };
  }

  const econLabel =
    state.economyReading > 35
      ? 'Booming (high wages & prices)'
      : state.economyReading < -10
      ? 'Recession (bargain appliances & rent lock-in!)'
      : 'Steady';
  state.stockTip = `Economy: ${econLabel}. Analysts see momentum in ${ed.stocks[hottest.id].name} ($${state.stocks[hottest.id].price}) and bargain dips in ${ed.stocks[coldest.id].name} ($${state.stocks[coldest.id].price}).`;
}

function resolveStartOfTurnEvents(state: GameState, player: PlayerState) {
  const ed = EDITIONS[state.edition];
  player.location = getApartmentLocation(player.apartment);
  player.insideLocation = false;
  player.hoursRemaining = MAX_WEEK_HOURS;
  player.relaxedThisTurn = false;
  player.fastFoodHappinessUsedThisTurn = false;
  player.softDrinkHappinessUsedThisTurn = false;
  player.freshFoodHappinessUsedThisTurn = false;
  player.lotteryHappinessUsedThisTurn = false;
  player.ticketHappinessUsedThisTurn = {};
  player.turnedDownJobsThisTurn = [];
  player.zmartInventory = rollZMartInventory(state.edition);

  // Expire pawn items older than 3 weeks into For Sale
  for (const p of state.pawnShopItems) {
    if (!p.forSale && state.week - p.pawnedWeek >= 3) {
      p.forSale = true;
    }
  }

  // Check Victory at start of turn (Classic 1991 rule!)
  const goalStatus = getGoalProgress(player, state.stocks);
  if (goalStatus.allMet && !player.hasWon) {
    player.hasWon = true;
    player.wonWeek = state.week;
    if (!state.winnerIds.includes(player.id)) state.winnerIds.push(player.id);
    state.pendingModals.push({
      id: uid('victory'),
      kind: 'victory',
      title: `${player.name} Wins the Fast Lane!`,
      subtitle: `Completed all 4 life goals in Week ${state.week}`,
      body: `Net Worth: $${goalStatus.liquidAssets.toLocaleString()} • Happiness: ${goalStatus.values.happiness} • Education: ${goalStatus.values.education} • Career: ${goalStatus.values.career}. Celebrate your victory or keep playing with the other players!`,
      portrait: `/assets/portraits/${player.avatarId}.webp`,
    });
    pushLog(state, player.name, `WON THE GAME in Week ${state.week}!`);
    return;
  }

  // Skip Turn 1 penalties
  if (state.week === 1) return;

  // 1. OH WHAT A WEEKEND!
  let weekendText = '';
  let weekendTier: 'cheap' | 'medium' | 'expensive' = 'cheap';
  let weekendKey = '';
  let bonusHap = 0;

  const ticketOrder: TicketId[] = ['baseball', 'theatre', 'concert'];
  const usedTicket = ticketOrder.find((t) => (player.tickets[t] || 0) > 0);
  if (usedTicket) {
    player.tickets[usedTicket] = 0;
    weekendText = ed.ticketWeekends[usedTicket];
    weekendTier = 'medium';
    weekendKey = `ticket:${usedTicket}`;
  } else {
    const uniqueDurables = Array.from(new Set(player.durables.map((d) => d.id)));
    const triggered = uniqueDurables.find((dId) => `dur:${dId}` !== state.lastWeekendKey && Math.random() < 0.2);
    if (triggered) {
      weekendText = ed.durables[triggered].weekendText;
      weekendTier = 'cheap';
      weekendKey = `dur:${triggered}`;
    } else {
      const candidates = ed.randomWeekends.filter((w) => `rnd:${w.text}` !== state.lastWeekendKey);
      const picked = pickRandom(candidates);
      weekendText = picked.text;
      weekendTier = picked.tier === 'expensive' && state.week < 8 ? 'medium' : picked.tier;
      weekendKey = `rnd:${picked.text}`;
      if (picked.bonusHappiness) bonusHap = randInt(2, 4);
    }
  }
  state.lastWeekendKey = weekendKey;

  const rawCost =
    weekendTier === 'cheap' ? randInt(5, 20) : weekendTier === 'medium' ? randInt(15, 55) : randInt(50, 100);
  const actualWeekendCost = Math.min(player.cash, rawCost);
  player.cash -= actualWeekendCost;
  if (bonusHap > 0) player.happiness = clamp(player.happiness + bonusHap, 0, 100);

  if (!player.isAI) {
    state.pendingModals.push({
      id: uid('weekend'),
      kind: 'weekend',
      title: 'Oh, What a Weekend!',
      subtitle: `Week ${state.week} — ${player.name}`,
      body: weekendText,
      cost: actualWeekendCost,
      happinessDelta: bonusHap || undefined,
    });
  }

  // 2. Weekly Lottery Drawing
  if (player.lotteryTickets > 0) {
    const tickets = player.lotteryTickets;
    player.lotteryTickets = 0;
    const roll = randInt(0, 500);
    if (roll < tickets) {
      const prize = roll <= tickets / 20 ? 5000 : roll <= tickets / 5 ? 500 : 200;
      player.cash += prize;
      player.happiness = clamp(player.happiness + 4, 0, 100);
      pushLog(state, player.name, `WON $${prize} in the Weekly Lottery!`);
      if (!player.isAI) {
        state.pendingModals.push({
          id: uid('lotto'),
          kind: 'lottery',
          title: `Lottery Winner: $${prize.toLocaleString()}!`,
          subtitle: 'Lucky Ticket Jackpot!',
          body: `Your lucky numbers came in! You collect $${prize.toLocaleString()} cash and +4 Happiness!`,
          gain: prize,
          happinessDelta: 4,
          portrait: '/assets/portraits/clerk_market.webp',
        });
      }
    }
  }

  // 3. Computer Side-Gig Bonus (1-in-7 weekly)
  if (hasDurable(player, 'computer') && Math.random() < 1 / 7) {
    const bonus = randInt(20, 100);
    player.cash += bonus;
    player.happiness = clamp(player.happiness + 3, 0, 100);
    pushLog(state, player.name, `Earned $${bonus} freelance income on ${ed.durables.computer.name}!`);
    if (!player.isAI) {
      state.pendingModals.push({
        id: uid('comp'),
        kind: 'notice',
        title: `${ed.durables.computer.name} Side Income!`,
        body: `Your ${ed.durables.computer.name} paid off with a freelance gig — you earned $${bonus} and +3 Happiness!`,
        gain: bonus,
        happinessDelta: 3,
      });
    }
  }

  // 4. Stove or Microwave +1 weekly Happiness
  if (hasDurable(player, 'stove') || hasDurable(player, 'microwave')) {
    player.happiness = clamp(player.happiness + 1, 0, 100);
  }

  // 5. Food, Spoilage & Starvation
  let doctorRisk = 0;
  const capacity = getFoodStorageCapacity(player);
  const hadFreshFood = player.freshFood > 0;
  let ateFreshFood = false;

  if (capacity === 0 && hadFreshFood) {
    // All fresh food spoils without a fridge!
    player.freshFood = 0;
    player.happiness = clamp(player.happiness - 2, 0, 100);
    doctorRisk = Math.max(doctorRisk, 0.5);
    if (!player.isAI) {
      state.pendingModals.push({
        id: uid('spoil'),
        kind: 'notice',
        title: 'Your Groceries Spoiled!',
        body: `Without a ${ed.durables.refrigerator.name}, all your fresh food went bad (-2 Happiness).`,
        happinessDelta: -2,
      });
    }
  } else if (capacity > 0) {
    if (player.freshFood > capacity) {
      player.freshFood = capacity;
      player.happiness = clamp(player.happiness - 1, 0, 100);
      if (!player.isAI) {
        state.pendingModals.push({
          id: uid('spoil_part'),
          kind: 'notice',
          title: 'Overflow Food Spoiled',
          body: `Your fridge only holds ${capacity} weeks of fresh food — extras spoiled (-1 Happiness).`,
          happinessDelta: -1,
        });
      }
    }
    if (player.freshFood > 0) {
      player.freshFood -= 1;
      ateFreshFood = true;
    }
  }

  if (!player.ateFastFoodThisTurn && !ateFreshFood) {
    player.hoursRemaining = Math.max(0, player.hoursRemaining - 20);
    player.happiness = clamp(player.happiness - 2, 0, 100);
    doctorRisk = Math.max(doctorRisk, 0.25);
    pushLog(state, player.name, 'Starved! Lost 20 hours and -2 Happiness.');
    if (!player.isAI) {
      state.pendingModals.push({
        id: uid('starve'),
        kind: 'notice',
        title: 'Starvation Warning!',
        body: `You didn't eat last week! You feel weak and lose 20 Hours off this week's clock (-2 Happiness).`,
        hoursLost: 20,
        happinessDelta: -2,
      });
    }
  }
  player.ateFastFoodThisTurn = false;

  // 6. Clothes Decay & The Iconic Barrel!
  player.clothes.casual = Math.max(0, player.clothes.casual - 1);
  player.clothes.dress = Math.max(0, player.clothes.dress - 1);
  player.clothes.business = Math.max(0, player.clothes.business - 1);

  if (getBestClothingTier(player) === 'none') {
    const cheapestClothes = getAdjustedPrice(35, state.economyReading);
    if (player.cash < cheapestClothes && player.bankBalance < cheapestClothes) {
      player.clothes.casual = 3;
      player.charityReceived = true;
      pushLog(state, player.name, 'Received emergency charity clothes!');
      if (!player.isAI) {
        state.pendingModals.push({
          id: uid('charity'),
          kind: 'barrel',
          title: 'Charity Wardrobe Rescue!',
          body: 'Neighbors spotted you in a wooden barrel with empty pockets and donated 3 weeks of Casual Clothes!',
          portrait: '/assets/portraits/barrel_oops.webp',
        });
      }
    } else if (!player.isAI) {
      state.pendingModals.push({
        id: uid('barrel'),
        kind: 'barrel',
        title: ed.barrelTitle,
        body: ed.barrelDesc,
        portrait: '/assets/portraits/barrel_oops.webp',
      });
    }
  }

  // 7. Relaxation Decay & Doctor Visit
  if (!hasDurable(player, 'hot_tub')) {
    player.relaxation = Math.max(10, player.relaxation - 1);
  }
  if (player.relaxation <= 10) {
    doctorRisk = Math.max(doctorRisk, 0.25);
  }
  if (doctorRisk > 0 && Math.random() < doctorRisk) {
    const bill = Math.min(player.cash, randInt(40, 200));
    player.cash -= bill;
    player.hoursRemaining = Math.max(0, player.hoursRemaining - 10);
    player.happiness = clamp(player.happiness - 4, 0, 100);
    pushLog(state, player.name, `Visited the Doctor! Cost $${bill}, -10 hours, -4 Happiness.`);
    if (!player.isAI) {
      state.pendingModals.push({
        id: uid('doc'),
        kind: 'doctor',
        title: 'Emergency Doctor Visit!',
        body: `Burnout or bad food sent you to the clinic! You paid $${bill}, lost 10 Hours, and -4 Happiness.`,
        cost: bill,
        hoursLost: 10,
        happinessDelta: -4,
      });
    }
  }

  // 8. Appliance Repairs
  for (const d of player.durables) {
    const def = ed.durables[d.id];
    if (!def.canBreak) continue;
    const chance = d.boughtAt === 'socket_city' ? 1 / 50 : 1 / 36;
    if (Math.random() < chance) {
      const repairBill = Math.min(player.cash, randInt(30, 110));
      player.cash -= repairBill;
      player.happiness = clamp(player.happiness - 1, 0, 100);
      if (!player.isAI) {
        state.pendingModals.push({
          id: uid('rep'),
          kind: 'notice',
          title: `${def.name} Needed Repair!`,
          body: `Your ${def.name} sputtered out and cost $${repairBill} to fix (-1 Happiness).`,
          cost: repairBill,
          happinessDelta: -1,
        });
      }
      break; // max 1 repair pop-up per week to stay fun
    }
  }

  // 9. Wild Willy Apartment Burglary (Low-Cost Housing only!)
  if (player.apartment === 'low_cost' && player.durables.length > 0) {
    const robberyChance = 1 / (player.relaxation + 1);
    if (Math.random() < robberyChance) {
      const stealableTypes = Array.from(
        new Set(player.durables.filter((d) => ed.durables[d.id].stealable).map((d) => d.id))
      );
      const stolenTypes = stealableTypes.filter(() => Math.random() < 0.25);
      if (stolenTypes.length > 0) {
        player.durables = player.durables.filter((d) => !stolenTypes.includes(d.id));
        player.happiness = clamp(player.happiness - 4, 0, 100);
        const names = stolenTypes.map((id) => ed.durables[id].name).join(', ');
        state.lastHeadline = `${ed.banditName.toUpperCase()} BURGLARIZES ${ed.locations.low_cost_housing.name.toUpperCase()}! ${player.name} loses ${names}!`;
        pushLog(state, player.name, `Burglarized by ${ed.banditName}! Lost: ${names}.`);
        if (!player.isAI) {
          state.pendingModals.push({
            id: uid('burg'),
            kind: 'wild_willy',
            title: `${ed.banditName} Robbed Your Apartment!`,
            subtitle: ed.locations.low_cost_housing.name,
            body: `${ed.banditName} broke in while you were out and made off with your ${names}! Upgrade to ${ed.locations.security_apts.name} to stay 100% safe.`,
            happinessDelta: -4,
            portrait: '/assets/portraits/wild_willy.webp',
          });
        }
      }
    }
  }

  // 10. Dependability Decay & Possible Firing
  player.dependability = Math.max(0, player.dependability - 3);
  if (player.job) {
    const degreeRelief = Math.min(10, player.degrees.length * 2);
    if (player.dependability < player.job.reqDependability - 5 - degreeRelief) {
      const lostTitle = player.job.title;
      player.job = null;
      player.happiness = clamp(player.happiness - 4, 0, 100);
      pushLog(state, player.name, `Fired from ${lostTitle} due to low dependability!`);
      if (!player.isAI) {
        state.pendingModals.push({
          id: uid('fired'),
          kind: 'notice',
          title: 'Pink Slip — You Were Fired!',
          body: `You skipped work too long and lost your ${lostTitle} job (-4 Happiness). Head to ${ed.locations.employment_office.shortName} to find work.`,
          happinessDelta: -4,
          portrait: '/assets/portraits/clerk_employment.webp',
        });
      }
    }
  }

  // 11. Monthly Rent & Loan Deadlines
  if (state.week > 4 && (state.week - 1) % 4 === 0) {
    // End of previous month just passed
    if (player.rentPaidMonthsAhead > 0) {
      player.rentPaidMonthsAhead -= 1;
    } else if (!player.rentExtensionActive) {
      player.rentDebt += player.lockedRent;
      player.hasGarnishmentHistory = true;
      player.happiness = clamp(player.happiness - 3, 0, 100);
      pushLog(state, player.name, `Missed rent! $${player.lockedRent} added to wage garnishment debt.`);
      if (!player.isAI) {
        state.pendingModals.push({
          id: uid('garn'),
          kind: 'notice',
          title: 'Rent Overdue — Wage Garnishment!',
          body: `You missed last month's $${player.lockedRent} rent! 20% of your wages will be garnished until your $${player.rentDebt} debt is cleared.`,
          happinessDelta: -3,
          portrait: '/assets/portraits/clerk_rent.webp',
        });
      }
    }
    if (player.loanDebt > 0) {
      if (player.loanPaidMonthsAhead > 0) {
        player.loanPaidMonthsAhead -= 1;
      } else {
        player.loanDefaults += 1;
        player.happiness = clamp(player.happiness - 2, 0, 100);
        if (!player.isAI) {
          state.pendingModals.push({
            id: uid('default'),
            kind: 'notice',
            title: 'Missed Bank Loan Payment!',
            body: `You defaulted on your monthly loan payment (-2 Happiness). Visit ${ed.locations.bank.shortName} to pay it down.`,
            happinessDelta: -2,
            portrait: '/assets/portraits/clerk_bank.webp',
          });
        }
      }
    }
  } else if (player.rentExtensionActive && (state.week - 2) % 4 === 0) {
    // Extension week expired without paying
    player.rentExtensionActive = false;
    if (player.rentPaidMonthsAhead > 0) {
      player.rentPaidMonthsAhead -= 1;
    } else {
      player.rentDebt += player.lockedRent;
      player.hasGarnishmentHistory = true;
      player.happiness = clamp(player.happiness - 3, 0, 100);
    }
  }

  if (isRentDueWeek(state.week) && player.rentPaidMonthsAhead === 0 && !player.isAI) {
    state.pendingModals.push({
      id: uid('rentdue'),
      kind: 'notice',
      title: `Month ${state.week / 4} Rent Due!`,
      body: `Visit ${ed.locations.rent_office.name} before the week ends to pay $${player.lockedRent} rent (or request an extension).`,
      portrait: '/assets/portraits/clerk_rent.webp',
    });
  }
}

export function endPlayerTurn(state: GameState): ActionResult {
  const next = cloneState(state);
  const finishedPlayer = getActivePlayer(next);
  finishedPlayer.insideLocation = false;
  finishedPlayer.hoursRemaining = 0;

  // Advance to next player
  const nextIdx = (next.currentPlayerIndex + 1) % next.players.length;
  const wrappedWeek = nextIdx === 0;
  next.currentPlayerIndex = nextIdx;
  if (wrappedWeek) {
    next.week += 1;
  }

  const upcoming = getActivePlayer(next);
  if (wrappedWeek) {
    advanceEconomyAndStocks(next, upcoming);
  }
  resolveStartOfTurnEvents(next, upcoming);

  next.updatedAt = new Date().toISOString();
  return {
    state: next,
    ok: true,
    message: `Week ${next.week}: ${upcoming.name}'s turn!`,
    sfx: 'weekend',
    turnEnded: true,
  };
}

export function dismissTopModal(state: GameState): GameState {
  const next = cloneState(state);
  next.pendingModals.shift();
  return next;
}
