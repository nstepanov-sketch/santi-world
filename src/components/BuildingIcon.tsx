import React from 'react';
import type { LocationId } from '../game/types';

interface BuildingIconProps {
  locationId: LocationId;
  size?: number;
}

/**
 * Crisp, bold, stylized mid-century graphic icons for each of the 13 Fast Lane
 * buildings — designed to be instantly readable at a glance on an iPhone screen.
 */
export const BuildingIcon: React.FC<BuildingIconProps> = ({ locationId, size = 34 }) => {
  const props = { width: size, height: size, viewBox: '0 0 48 48', fill: 'none', 'aria-hidden': true as const };

  switch (locationId) {
    case 'low_cost_housing':
      return (
        <svg {...props}>
          <rect x="8" y="10" width="32" height="32" rx="3" fill="#d97757" stroke="#241b13" strokeWidth="2.4" />
          <rect x="13" y="15" width="7" height="7" rx="1" fill="#fef3c7" stroke="#241b13" strokeWidth="1.8" />
          <rect x="28" y="15" width="7" height="7" rx="1" fill="#fef3c7" stroke="#241b13" strokeWidth="1.8" />
          <rect x="13" y="26" width="7" height="7" rx="1" fill="#fef3c7" stroke="#241b13" strokeWidth="1.8" />
          <rect x="28" y="26" width="7" height="7" rx="1" fill="#fef3c7" stroke="#241b13" strokeWidth="1.8" />
          <rect x="21" y="31" width="6" height="11" fill="#3f6212" stroke="#241b13" strokeWidth="2" />
          <path d="M16 10V5M24 10V4M20 6h8" stroke="#241b13" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'pawn_shop':
      return (
        <svg {...props}>
          <path d="M24 7v11M14 18h20" stroke="#241b13" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="14" cy="25" r="6.5" fill="#f59e0b" stroke="#241b13" strokeWidth="2.4" />
          <circle cx="34" cy="25" r="6.5" fill="#f59e0b" stroke="#241b13" strokeWidth="2.4" />
          <circle cx="24" cy="34" r="6.5" fill="#fbbf24" stroke="#241b13" strokeWidth="2.4" />
          <circle cx="12" cy="23" r="1.6" fill="#fffbeb" />
          <circle cx="32" cy="23" r="1.6" fill="#fffbeb" />
          <circle cx="22" cy="32" r="1.6" fill="#fffbeb" />
        </svg>
      );
    case 'zmart':
      return (
        <svg {...props}>
          <path d="M8 22L24 8l16 14v18H8V22z" fill="#fb923c" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M14 23h20l-2 11H16l-2-11z" fill="#fff7ed" stroke="#241b13" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M20 15h8l-8 8h8" stroke="#241b13" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18" cy="38" r="2.2" fill="#241b13" />
          <circle cx="30" cy="38" r="2.2" fill="#241b13" />
        </svg>
      );
    case 'monolith_burgers':
      return (
        <svg {...props}>
          <path d="M8 22c0-8 7-13 16-13s16 5 16 13H8z" fill="#f59e0b" stroke="#241b13" strokeWidth="2.4" />
          <circle cx="17" cy="15" r="1.3" fill="#fef3c7" />
          <circle cx="24" cy="13" r="1.3" fill="#fef3c7" />
          <circle cx="31" cy="15" r="1.3" fill="#fef3c7" />
          <path d="M7 25c4-2 8 2 12 0s8 2 12 0 6 1 10 0" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="7" y="27" width="34" height="6" rx="3" fill="#7c2d12" stroke="#241b13" strokeWidth="2.2" />
          <path d="M9 33h30v4a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4v-4z" fill="#f59e0b" stroke="#241b13" strokeWidth="2.4" />
        </svg>
      );
    case 'qt_clothing':
      return (
        <svg {...props}>
          <path d="M24 9a3.5 3.5 0 1 1 3.5 3.5V15" stroke="#241b13" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M24 15L8 25h32L24 15z" fill="#14b8a6" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M14 25h20v14a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V25z" fill="#0f766e" stroke="#241b13" strokeWidth="2.4" />
          <path d="M24 25v16M20 25l4 5 4-5" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'socket_city':
      return (
        <svg {...props}>
          <rect x="7" y="9" width="34" height="30" rx="6" fill="#2563eb" stroke="#241b13" strokeWidth="2.4" />
          <path d="M26 12L15 26h8l-2 10 12-14h-8l1-10z" fill="#facc15" stroke="#241b13" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 'hitech_u':
      return (
        <svg {...props}>
          <path d="M24 9L5 18l19 9 19-9-19-9z" fill="#1e3a8a" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M12 22v10c0 3 5.5 6 12 6s12-3 12-6V22" fill="#3b82f6" stroke="#241b13" strokeWidth="2.4" />
          <path d="M40 19v12" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="40" cy="33" r="2.6" fill="#f59e0b" stroke="#241b13" strokeWidth="1.6" />
        </svg>
      );
    case 'employment_office':
      return (
        <svg {...props}>
          <path d="M18 14v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" stroke="#241b13" strokeWidth="2.4" />
          <rect x="7" y="14" width="34" height="25" rx="4" fill="#d97706" stroke="#241b13" strokeWidth="2.4" />
          <path d="M7 24h34" stroke="#241b13" strokeWidth="2.2" />
          <rect x="20" y="21" width="8" height="6" rx="1.5" fill="#fef3c7" stroke="#241b13" strokeWidth="2" />
        </svg>
      );
    case 'factory':
      return (
        <svg {...props}>
          <path d="M8 40V22l10 6v-6l10 6V12h12v28H8z" fill="#b91c1c" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="13" y="31" width="5" height="5" fill="#fef3c7" stroke="#241b13" strokeWidth="1.6" />
          <rect x="22" y="31" width="5" height="5" fill="#fef3c7" stroke="#241b13" strokeWidth="1.6" />
          <rect x="31" y="31" width="5" height="5" fill="#fef3c7" stroke="#241b13" strokeWidth="1.6" />
          <circle cx="34" cy="7" r="3" fill="#e7e5e4" stroke="#241b13" strokeWidth="1.6" />
          <circle cx="40" cy="5" r="2.3" fill="#f5f5f4" stroke="#241b13" strokeWidth="1.4" />
        </svg>
      );
    case 'bank':
      return (
        <svg {...props}>
          <path d="M6 18L24 7l18 11H6z" fill="#059669" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="8" y="35" width="32" height="5" rx="1" fill="#047857" stroke="#241b13" strokeWidth="2.2" />
          <rect x="11" y="18" width="5" height="17" fill="#fef3c7" stroke="#241b13" strokeWidth="2" />
          <rect x="21.5" y="18" width="5" height="17" fill="#fef3c7" stroke="#241b13" strokeWidth="2" />
          <rect x="32" y="18" width="5" height="17" fill="#fef3c7" stroke="#241b13" strokeWidth="2" />
          <circle cx="24" cy="13.5" r="2.5" fill="#facc15" stroke="#241b13" strokeWidth="1.4" />
        </svg>
      );
    case 'blacks_market':
      return (
        <svg {...props}>
          <path d="M8 21h32l-3 18H11L8 21z" fill="#16a34a" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M15 21c0-6 4-10 9-10s9 4 9 10" stroke="#241b13" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="18" cy="18" r="4" fill="#ef4444" stroke="#241b13" strokeWidth="1.8" />
          <circle cx="29" cy="18" r="4" fill="#f59e0b" stroke="#241b13" strokeWidth="1.8" />
          <path d="M15 28h18M17 34h14" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'security_apts':
      return (
        <svg {...props}>
          <path d="M24 6l15 6v12c0 9-6.5 15-15 18-8.5-3-15-9-15-18V12l15-6z" fill="#0284c7" stroke="#241b13" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M18 24l4 4 9-9" stroke="#fef3c7" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'rent_office':
      return (
        <svg {...props}>
          <circle cx="17" cy="24" r="9" fill="#eab308" stroke="#241b13" strokeWidth="2.4" />
          <circle cx="15" cy="24" r="3" fill="#fffdf8" stroke="#241b13" strokeWidth="2" />
          <path d="M26 24h16v6h-4v-3h-4v4h-4v-4" fill="#eab308" stroke="#241b13" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};
