export type EditionId = 'classic' | 'modern';
export type GameMode = 'solo' | 'hotseat' | 'online';
export type ClothingTier = 'none' | 'casual' | 'dress' | 'business';
export type ApartmentType = 'low_cost' | 'security';

export type LocationId =
  | 'low_cost_housing'
  | 'pawn_shop'
  | 'zmart'
  | 'monolith_burgers'
  | 'qt_clothing'
  | 'socket_city'
  | 'hitech_u'
  | 'employment_office'
  | 'factory'
  | 'bank'
  | 'blacks_market'
  | 'security_apts'
  | 'rent_office';

export type DegreeId =
  | 'junior_college'
  | 'trade_school'
  | 'business_admin'
  | 'academic'
  | 'electronics'
  | 'pre_engineering'
  | 'graduate_school'
  | 'engineering'
  | 'post_doctoral'
  | 'research'
  | 'publishing';

export type DurableId =
  | 'refrigerator'
  | 'freezer'
  | 'stove'
  | 'color_tv'
  | 'vcr'
  | 'bw_tv'
  | 'stereo'
  | 'microwave'
  | 'hot_tub'
  | 'computer'
  | 'encyclopedia'
  | 'dictionary'
  | 'atlas';

export type StockId = 'tbills' | 'gold' | 'silver' | 'pork_bellies' | 'blue_chip' | 'penny';

export type TicketId = 'baseball' | 'theatre' | 'concert';

export interface PlayerGoals {
  wealth: number;     // 10..100 (liquidAssets / 100)
  happiness: number;  // 10..100
  education: number;  // 10..100 (1 + 9 * degrees)
  career: number;     // 10..100 (1.25 * dependability)
}

export interface OwnedDurable {
  id: DurableId;
  boughtAt: 'socket_city' | 'zmart' | 'pawn_shop';
  purchasePrice: number;
}

export interface PawnedItem {
  id: string;
  durableId: DurableId;
  ownerPlayerId: string;
  purchasePrice: number;
  pawnedWeek: number;
  forSale: boolean;
}

export interface PlayerJob {
  id: string;
  locationId: LocationId;
  title: string;
  wage: number;
  baseWage: number;
  reqExperience: number;
  reqDependability: number;
  reqDegrees: DegreeId[];
  uniform: Exclude<ClothingTier, 'none'>;
  raisesTaken: number;
}

export interface PlayerState {
  id: string;
  name: string;
  email?: string;
  avatarId: 'avatar_player1' | 'avatar_player2' | 'jones_rival';
  classicCharacterId?: 1 | 2 | 3 | 4;
  accentColor: string;
  isAI: boolean;
  aiDifficulty?: 'easy' | 'fair' | 'hard';
  goals: PlayerGoals;
  hasWon: boolean;
  wonWeek?: number;

  // Position & Turn Clock
  location: LocationId;
  insideLocation: boolean;
  hoursRemaining: number; // starts 60 each turn

  // Finances
  cash: number;
  bankBalance: number;
  loanDebt: number;
  loanDefaults: number;
  loanPaidMonthsAhead: number;
  stocks: Record<StockId, number>;

  // Housing & Rent
  apartment: ApartmentType;
  lockedRent: number;
  rentDebt: number;
  rentPaidMonthsAhead: number;
  rentExtensionActive: boolean;
  rentExtensionsUsed: number;
  hasGarnishmentHistory: boolean;

  // Career & Education
  job: PlayerJob | null;
  experience: number;
  dependability: number;
  degrees: DegreeId[];
  enrolledCredits: number;
  courseProgress: Partial<Record<DegreeId, number>>; // lessons completed
  turnedDownJobsThisTurn: string[];

  // Well-being, Food, Clothes, Durables
  happiness: number;
  relaxation: number; // 10..50
  relaxedThisTurn: boolean;
  freshFood: number; // weeks of fresh food
  ateFastFoodThisTurn: boolean;
  fastFoodHappinessUsedThisTurn: boolean;
  softDrinkHappinessUsedThisTurn: boolean;
  freshFoodHappinessUsedThisTurn: boolean;
  lotteryHappinessUsedThisTurn: boolean;
  lotteryTickets: number;
  clothes: {
    casual: number;
    dress: number;
    business: number;
  };
  durables: OwnedDurable[];
  tickets: Record<TicketId, number>;
  ticketHappinessUsedThisTurn: Partial<Record<TicketId, boolean>>;
  zmartInventory: string[];
  charityReceived: boolean;
}

export interface TurnEventModal {
  id: string;
  kind:
    | 'weekend'
    | 'newspaper'
    | 'wild_willy'
    | 'lottery'
    | 'notice'
    | 'barrel'
    | 'diploma'
    | 'doctor'
    | 'crash'
    | 'ai_summary'
    | 'victory';
  title: string;
  subtitle?: string;
  body: string;
  cost?: number;
  gain?: number;
  happinessDelta?: number;
  hoursLost?: number;
  portrait?: string;
}

export interface StockState {
  id: StockId;
  price: number;
  history: number[]; // last 12 weeks
  trend: number;
}

export interface GameRulesConfig {
  fastLanePlus: boolean; // QoL toggles: hour badges, smart alerts, bulk stock trade, working newspaper tips
  showTravelPreview: boolean;
}

export interface GameState {
  id: string;
  edition: EditionId;
  mode: GameMode;
  rules: GameRulesConfig;
  week: number; // 1-indexed (weeks 4, 8, 12... are rent/loan weeks)
  currentPlayerIndex: number;
  players: PlayerState[];

  // Economy
  economyIndex: number;   // -3..+3
  economyReading: number; // -30..+90 -> multiplier = 1 + reading/60 (0.5..2.5)
  economyHistory: number[];
  lastHeadline: string;
  stockTip: string;

  // Shared market & pawn
  stocks: Record<StockId, StockState>;
  pawnShopItems: PawnedItem[];
  lastWeekendKey: string;

  // UI event queue for current turn
  pendingModals: TurnEventModal[];
  activityLog: { week: number; playerName: string; text: string }[];
  winnerIds: string[];
  gameEnded: boolean;
  updatedAt: string;
}

export interface JobDefinition {
  id: string;
  locationId: LocationId;
  title: string;
  baseWage: number;
  reqExperience: number;
  reqDependability: number;
  reqDegrees: DegreeId[];
  uniform: Exclude<ClothingTier, 'none'>;
  alwaysAccept?: boolean;
}

export interface DegreeDefinition {
  id: DegreeId;
  name: string;
  shortName: string;
  prerequisite: DegreeId | null;
  description: string;
}

export interface DurableDefinition {
  id: DurableId;
  name: string;
  socketPrice?: number;
  socketHappiness?: number;
  zmartPrice?: number;
  zmartHappiness?: number;
  stealable: boolean;
  canBreak: boolean;
  description: string;
  weekendText: string;
}

export interface StoreItemDefinition {
  id: string;
  name: string;
  category: 'fast_food' | 'soft_drink' | 'fresh_food' | 'clothes' | 'ticket' | 'junk' | 'lottery' | 'newspaper';
  basePrice: number;
  fixedPrice?: boolean;
  happiness: number;
  units?: number;
  clothingTier?: Exclude<ClothingTier, 'none'>;
  ticketId?: TicketId;
  description: string;
}

export interface LocationDefinition {
  id: LocationId;
  ringIndex: number;
  name: string;
  shortName: string;
  tagline: string;
  image: string;
  clerkPortrait: string;
  clerkName: string;
  clerkVoice: import('../audio/soundEngine').ClerkVoiceId;
  accent: string;
  isWorkplace: boolean;
  greetings: string[];
  buyQuotes?: string[];
  gridArea: string;
}

export interface EditionDefinition {
  id: EditionId;
  title: string;
  subtitle: string;
  badge: string;
  boardCenterImage: string;
  rivalName: string;
  banditName: string;
  barrelTitle: string;
  barrelDesc: string;
  newspaperName: string;
  locations: Record<LocationId, LocationDefinition>;
  locationOrder: LocationId[];
  degrees: Record<DegreeId, DegreeDefinition>;
  degreeOrder: DegreeId[];
  jobs: JobDefinition[];
  durables: Record<DurableId, DurableDefinition>;
  fastFoodItems: StoreItemDefinition[];
  freshFoodItems: StoreItemDefinition[];
  qtClothingItems: StoreItemDefinition[];
  zmartExtraItems: StoreItemDefinition[];
  stocks: Record<StockId, { id: StockId; name: string; ticker: string; basePrice: number; minPrice: number; maxPrice: number; fixed?: boolean; sellFee?: number }>;
  stockOrder: StockId[];
  ticketWeekends: Record<TicketId, string>;
  randomWeekends: { text: string; tier: 'cheap' | 'medium' | 'expensive'; bonusHappiness?: boolean }[];
}
