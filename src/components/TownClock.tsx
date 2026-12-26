import React from 'react';
import { MAX_WEEK_HOURS } from '../game/engine';

interface TownClockProps {
  hoursRemaining: number;
  previewCost?: number;
  size?: number;
  className?: string;
}

export const TownClock: React.FC<TownClockProps> = ({
  hoursRemaining,
  previewCost = 0,
  size = 64,
  className = '',
}) => {
  const spent = Math.max(0, MAX_WEEK_HOURS - hoursRemaining);
  const spentPct = Math.min(1, spent / MAX_WEEK_HOURS);
  const previewPct = Math.min(1 - spentPct, Math.max(0, previewCost) / MAX_WEEK_HOURS);

  const r = 24;
  const cx = 32;
  const cy = 32;
  const circumference = 2 * Math.PI * r;

  const spentDash = spentPct * circumference;
  const previewDash = previewPct * circumference;
  const handAngle = spentPct * 360;

  return (
    <div className={`town-clock ${className}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        className="town-clock-svg"
        width={size}
        height={size}
        viewBox="0 0 64 64"
        aria-label={`${hoursRemaining} hours remaining of 60`}
      >
        {/* Brass Bezel */}
        <circle cx={cx} cy={cy} r="30" fill="#d9a441" stroke="#6b4e31" strokeWidth="2.5" />
        {/* Warm sunlit face (remaining time = bright warm gold) */}
        <circle cx={cx} cy={cy} r="25" fill="#fde68a" stroke="#855a20" strokeWidth="1.2" />

        {/* Spent time wedge (classic crimson fill) */}
        <circle
          cx={cx}
          cy={cy}
          r={r / 2}
          fill="transparent"
          stroke="#c2410c"
          strokeWidth={r}
          strokeDasharray={`${spentDash / 2} ${circumference}`}
          transform={`rotate(-90 ${cx} ${cy})`}
          opacity="0.88"
        />

        {/* Hover preview cost arc */}
        {previewCost > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r / 2}
            fill="transparent"
            stroke="#0f6b64"
            strokeWidth={r}
            strokeDasharray={`${previewDash / 2} ${circumference}`}
            strokeDashoffset={-spentDash / 2}
            transform={`rotate(-90 ${cx} ${cy})`}
            opacity="0.55"
          />
        )}

        {/* Hour tick marks */}
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
          <line
            key={deg}
            x1={cx}
            y1="9"
            x2={cx}
            y2={deg % 90 === 0 ? '13.5' : '11.5'}
            stroke="#3f2d1b"
            strokeWidth={deg % 90 === 0 ? '2' : '1.1'}
            transform={`rotate(${deg} ${cx} ${cy})`}
          />
        ))}

        {/* Clock Hand */}
        <line
          x1={cx}
          y1={cy}
          x2={cx}
          y2="13"
          stroke="#241b13"
          strokeWidth="2.4"
          strokeLinecap="round"
          transform={`rotate(${handAngle} ${cx} ${cy})`}
        />
        <circle cx={cx} cy={cy} r="3.4" fill="#241b13" />
      </svg>

      <div style={{ lineHeight: 1.15 }}>
        <div
          className="mono town-clock-hours"
          style={{ fontWeight: 800, fontSize: '1.05rem', color: hoursRemaining <= 8 ? '#b91c1c' : '#241b13' }}
        >
          {hoursRemaining}h
        </div>
        <div className="town-clock-sub" style={{ fontSize: '0.7rem', fontWeight: 700, color: '#5c4b3c' }}>
          {previewCost > 0 ? `-${previewCost}h next` : 'of 60h left'}
        </div>
      </div>
    </div>
  );
};
