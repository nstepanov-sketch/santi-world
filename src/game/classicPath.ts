import { getShortestRingPath } from './engine.ts';
import type { LocationId } from './types';

export interface ClassicPoint {
  x: number; // 0..100 (% of 16:9 board width)
  y: number; // 0..100 (% of 16:9 board height)
}

export interface ClassicBuildingHotspot {
  id: LocationId;
  left: number;   // %
  top: number;    // %
  width: number;  // %
  height: number; // %
  zIndex?: number;
}

/**
 * Exact measured pixel-aligned coordinates of the 5K HD remastered Classic board
 * (`public/assets/classic/board_5k.webp`, 2688x1512, 16:9).
 */
export const CLASSIC_CENTER_FRAME = {
  left: 22.84,
  top: 23.61,
  width: 54.09,
  height: 47.22,
};

export const CLASSIC_CLOCK_DIAL = {
  cx: 49.98,
  cy: 87.2,
  width: 5.95,
  height: 10.15,
};

export const CLASSIC_CALCULATOR_BOX = {
  left: 79.1,
  top: 79.2,
  width: 19.6,
  height: 19.2,
};

export const CLASSIC_HOTSPOTS: ClassicBuildingHotspot[] = [
  // Top Row (Left -> Right)
  { id: 'security_apts',    left: 2.0,  top: 1.4,  width: 18.8, height: 21.0, zIndex: 5 },
  { id: 'rent_office',      left: 21.2, top: 1.4,  width: 19.0, height: 19.6, zIndex: 5 },
  { id: 'low_cost_housing', left: 40.5, top: 1.4,  width: 19.0, height: 19.6, zIndex: 5 },
  { id: 'pawn_shop',        left: 59.8, top: 1.4,  width: 19.2, height: 19.6, zIndex: 5 },
  { id: 'zmart',            left: 79.4, top: 1.4,  width: 18.8, height: 17.6, zIndex: 5 },
  // Right Column (Top -> Bottom)
  { id: 'monolith_burgers', left: 79.2, top: 19.0, width: 19.0, height: 21.4, zIndex: 5 },
  { id: 'qt_clothing',      left: 79.2, top: 40.5, width: 19.0, height: 19.5, zIndex: 5 },
  { id: 'socket_city',      left: 79.0, top: 65.5, width: 19.2, height: 28.8, zIndex: 5 },
  // Bottom Row (Right -> Left, flanking Stone Town Clock at bottom-center — 100% unobstructed!)
  { id: 'hitech_u',         left: 59.4, top: 71.4, width: 19.2, height: 23.0, zIndex: 5 },
  { id: 'employment_office',left: 22.0, top: 72.6, width: 18.0, height: 21.8, zIndex: 5 },
  // Left Column (Bottom -> Top)
  { id: 'factory',          left: 2.0,  top: 70.0, width: 18.6, height: 26.8, zIndex: 6 },
  { id: 'bank',             left: 2.0,  top: 46.5, width: 14.5, height: 23.5, zIndex: 7 },
  { id: 'blacks_market',    left: 7.4,  top: 34.4, width: 13.8, height: 18.8, zIndex: 5 },
];

/**
 * Exact doorstep resting position of each player's glossy smiley marble on the winding road.
 */
export const CLASSIC_STOP_COORDS: Record<LocationId, ClassicPoint> = {
  low_cost_housing:  { x: 48.0, y: 19.3 },
  pawn_shop:         { x: 69.2, y: 19.4 },
  zmart:             { x: 88.2, y: 18.6 },
  monolith_burgers:  { x: 88.2, y: 38.8 },
  qt_clothing:       { x: 87.2, y: 58.6 },
  socket_city:       { x: 87.2, y: 94.0 },
  hitech_u:          { x: 69.2, y: 94.2 },
  employment_office: { x: 30.6, y: 94.2 },
  factory:           { x: 13.5, y: 93.2 },
  bank:              { x: 11.4, y: 54.6 },
  blacks_market:     { x: 14.2, y: 52.8 },
  security_apts:     { x: 10.2, y: 21.6 },
  rent_office:       { x: 33.0, y: 18.7 },
};

/**
 * Intermediate curved-road control points between each clockwise neighbor pair
 * so the glossy smiley marbles smoothly hug EVERY painted curve on `board_5k.webp`!
 */
const CLOCKWISE_CURVES: Record<string, ClassicPoint[]> = {
  'low_cost_housing->pawn_shop':         [{ x: 58.5, y: 19.4 }],
  'pawn_shop->zmart':                    [{ x: 79.2, y: 18.8 }],
  'zmart->monolith_burgers':             [{ x: 82.0, y: 24.5 }, { x: 80.9, y: 33.4 }, { x: 83.2, y: 38.4 }],
  'monolith_burgers->qt_clothing':       [{ x: 94.8, y: 45.0 }, { x: 95.6, y: 52.8 }, { x: 92.0, y: 57.6 }],
  'qt_clothing->socket_city':            [{ x: 86.4, y: 62.5 }, { x: 94.6, y: 69.0 }, { x: 95.8, y: 81.5 }, { x: 94.6, y: 92.6 }],
  'socket_city->hitech_u':               [{ x: 78.6, y: 94.0 }],
  'hitech_u->employment_office':         [{ x: 59.8, y: 94.0 }, { x: 55.6, y: 89.2 }, { x: 49.8, y: 81.4 }, { x: 43.0, y: 87.2 }, { x: 37.2, y: 93.6 }],
  'employment_office->factory':          [{ x: 21.8, y: 93.6 }],
  'factory->bank':                       [{ x: 4.4, y: 87.6 }, { x: 6.2, y: 80.4 }, { x: 17.6, y: 74.2 }, { x: 19.6, y: 66.8 }, { x: 18.0, y: 58.2 }],
  'bank->blacks_market':                 [{ x: 12.8, y: 53.6 }],
  'blacks_market->security_apts':        [{ x: 5.8, y: 48.2 }, { x: 6.2, y: 39.4 }, { x: 12.6, y: 30.8 }, { x: 11.2, y: 24.8 }],
  'security_apts->rent_office':          [{ x: 19.8, y: 19.8 }],
  'rent_office->low_cost_housing':       [{ x: 40.6, y: 19.0 }],
};

/**
 * Builds the dense curved-road polyline from `from` to `to` along the shortest clockwise
 * or counter-clockwise path around the 13-building Classic ring!
 */
export function buildClassicCurvedPolyline(from: LocationId, to: LocationId): { points: ClassicPoint[]; locAtIndex: LocationId[] } {
  if (from === to) {
    return { points: [CLASSIC_STOP_COORDS[from]], locAtIndex: [from] };
  }
  const hops = getShortestRingPath(from, to);
  const fullStops: LocationId[] = [from, ...hops];
  const points: ClassicPoint[] = [CLASSIC_STOP_COORDS[from]];
  const locAtIndex: LocationId[] = [from];

  for (let i = 0; i < fullStops.length - 1; i++) {
    const a = fullStops[i];
    const b = fullStops[i + 1];
    const fwdKey = `${a}->${b}`;
    const revKey = `${b}->${a}`;
    let mids: ClassicPoint[] = [];
    if (CLOCKWISE_CURVES[fwdKey]) {
      mids = CLOCKWISE_CURVES[fwdKey];
    } else if (CLOCKWISE_CURVES[revKey]) {
      mids = [...CLOCKWISE_CURVES[revKey]].reverse();
    }
    for (const m of mids) {
      points.push(m);
      locAtIndex.push(b);
    }
    points.push(CLASSIC_STOP_COORDS[b]);
    locAtIndex.push(b);
  }

  return { points, locAtIndex };
}

export function sampleClassicCurve(
  from: LocationId,
  to: LocationId,
  t: number
): { x: number; y: number; facingLeft: boolean; locId: LocationId } {
  const { points, locAtIndex } = buildClassicCurvedPolyline(from, to);
  if (points.length <= 1) {
    return { x: points[0].x, y: points[0].y, facingLeft: false, locId: from };
  }

  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const d = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLengths.push(d);
    total += d;
  }

  let dist = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < segLengths.length; i++) {
    const seg = segLengths[i];
    if (dist <= seg || i === segLengths.length - 1) {
      const lt = seg > 0 ? Math.max(0, Math.min(1, dist / seg)) : 1;
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      return {
        x: a.x + dx * lt,
        y: a.y + (b.y - a.y) * lt,
        facingLeft: dx < -0.1,
        locId: lt > 0.5 ? locAtIndex[i + 1] : locAtIndex[i],
      };
    }
    dist -= seg;
  }

  const last = points[points.length - 1];
  return { x: last.x, y: last.y, facingLeft: false, locId: to };
}

export function getClassicMarbleColor(playerIndex: number, isAI: boolean): {
  bg: string;
  rim: string;
  badgeBg: string;
} {
  if (isAI) {
    return {
      bg: 'radial-gradient(circle at 34% 28%, #ffffff 0%, #d4dce6 48%, #738294 100%)',
      rim: '#334155',
      badgeBg: '#475569',
    };
  }
  const palette = [
    { bg: 'radial-gradient(circle at 34% 28%, #a7f3a0 0%, #22c55e 52%, #15803d 100%)', rim: '#052e16', badgeBg: '#2e8b46' }, // P1 Green
    { bg: 'radial-gradient(circle at 34% 28%, #fca5a5 0%, #ef4444 52%, #991b1b 100%)', rim: '#450a0a', badgeBg: '#b91c1c' }, // P2 Red
    { bg: 'radial-gradient(circle at 34% 28%, #93c5fd 0%, #3b82f6 52%, #1d4ed8 100%)', rim: '#172554', badgeBg: '#2563eb' }, // P3 Blue
    { bg: 'radial-gradient(circle at 34% 28%, #fde68a 0%, #f59e0b 52%, #b45309 100%)', rim: '#451a03', badgeBg: '#d97706' }, // P4 Gold
  ];
  return palette[playerIndex % palette.length];
}
