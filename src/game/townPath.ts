import { getShortestRingPath } from './engine.ts';
import type { LocationId, PlayerState } from './types';

export interface TownPoint {
  x: number; // 0..100 (% of board-grid width)
  y: number; // 0..100 (% of board-grid height)
}

/**
 * Exact continuous sidewalk curb coordinates around the sunlit Town Square Park.
 * Because the 4 corners (low_cost_housing, qt_clothing, employment_office, security_apts)
 * match the exact 4 corners of the perimeter street loop, every consecutive hop is strictly
 * horizontal or vertical along the paved town sidewalk — characters never cut across the park!
 */
export const SIDEWALK_COORDS: Record<LocationId, TownPoint> = {
  low_cost_housing: { x: 18.5, y: 24.2 },
  pawn_shop:        { x: 30.0, y: 24.2 },
  zmart:            { x: 50.0, y: 24.2 },
  monolith_burgers: { x: 70.0, y: 24.2 },
  qt_clothing:      { x: 81.5, y: 24.2 },
  socket_city:      { x: 81.5, y: 39.0 },
  hitech_u:         { x: 81.5, y: 61.5 },
  employment_office:{ x: 81.5, y: 75.8 },
  factory:          { x: 70.0, y: 75.8 },
  bank:             { x: 50.0, y: 75.8 },
  blacks_market:    { x: 30.0, y: 75.8 },
  security_apts:    { x: 18.5, y: 75.8 },
  rent_office:      { x: 18.5, y: 50.0 },
};

export interface WalkSample {
  x: number;
  y: number;
  facingLeft: boolean;
  locId: LocationId;
}

/**
 * Returns the full ordered list of LocationIds along the shortest sidewalk path
 * from `from` (inclusive) to `to` (inclusive).
 */
export function buildWalkWaypoints(from: LocationId, to: LocationId): LocationId[] {
  if (from === to) return [from];
  const hops = getShortestRingPath(from, to);
  return [from, ...hops];
}

/**
 * Interpolates a smooth continuous (x%, y%) position along the sidewalk polyline
 * for progress `t` in [0, 1].
 */
export function sampleWalkPolyline(waypoints: LocationId[], t: number): WalkSample {
  if (waypoints.length <= 1) {
    const pt = SIDEWALK_COORDS[waypoints[0]];
    return { x: pt.x, y: pt.y, facingLeft: false, locId: waypoints[0] };
  }

  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = SIDEWALK_COORDS[waypoints[i]];
    const b = SIDEWALK_COORDS[waypoints[i + 1]];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    segLengths.push(d);
    totalLen += d;
  }

  const clamped = Math.max(0, Math.min(1, t));
  let targetDist = clamped * totalLen;

  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (targetDist <= segLen || i === segLengths.length - 1) {
      const localT = segLen > 0 ? Math.max(0, Math.min(1, targetDist / segLen)) : 1;
      const a = SIDEWALK_COORDS[waypoints[i]];
      const b = SIDEWALK_COORDS[waypoints[i + 1]];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      // Face left when walking west along bottom street, or walking north on left lane if returning west
      const facingLeft = dx < -0.1 || (Math.abs(dx) < 0.1 && dy < -0.1 && a.x < 50);
      return {
        x: a.x + dx * localT,
        y: a.y + dy * localT,
        facingLeft,
        locId: localT > 0.5 ? waypoints[i + 1] : waypoints[i],
      };
    }
    targetDist -= segLen;
  }

  const last = waypoints[waypoints.length - 1];
  const pt = SIDEWALK_COORDS[last];
  return { x: pt.x, y: pt.y, facingLeft: false, locId: last };
}

/**
 * Picks the exact full-body transparent walking sprite for any player.
 */
export function getPlayerSpriteUrl(player: PlayerState, wearingBarrel: boolean): string {
  if (wearingBarrel) return '/assets/sprites/barrel.webp';
  if (player.isAI || player.avatarId === 'jones_rival') return '/assets/sprites/jones.webp';
  if (player.avatarId === 'avatar_player1') return '/assets/sprites/player_coral.webp';
  return '/assets/sprites/player_teal.webp';
}

/**
 * Slight clean sidewalk offset when 2+ characters stand at the same building
 * so neither figurine ever hides the other!
 */
export function getStandingOffset(locId: LocationId, indexInGroup: number, groupSize: number): TownPoint {
  if (groupSize <= 1) return { x: 0, y: 0 };
  const spread = (indexInGroup - (groupSize - 1) / 2) * 3.4;
  // Offset horizontally along top/bottom streets, vertically along left/right avenues
  if (locId === 'socket_city' || locId === 'hitech_u' || locId === 'rent_office') {
    return { x: 0, y: spread };
  }
  return { x: spread, y: 0 };
}
