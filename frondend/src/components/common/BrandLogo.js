import React from 'react';

/**
 * Architectural KD Brand Logo Emblem.
 * Geometric intertwining of 'K' & 'D' within an executive shield and circuit node motif.
 * Fully scalable vector SVG supporting custom sizing, animations, and theme-awareness.
 */
export default function BrandLogo({ size = 36, animated = false, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`kd-brand-logo-svg ${animated ? 'is-animated' : ''} ${className}`}
      style={{ overflow: 'visible' }}
    >
      <defs>
        {/* Electric Cyan Neon Gradient */}
        <linearGradient id="kdGradCyan" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>

        {/* 24K Gold / Amber Luxury Accent Gradient */}
        <linearGradient id="kdGradGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="40%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>

        {/* Brushed Titanium Dark Shield Gradient */}
        <linearGradient id="kdGradShield" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#27272a" />
          <stop offset="60%" stopColor="#09090b" />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>

        {/* Outer Glow Filter */}
        <filter id="kdGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Hexagonal Shield Base */}
      <polygon
        points="50,4 92,24 92,72 50,96 8,72 8,24"
        fill="url(#kdGradShield)"
        stroke="url(#kdGradCyan)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        className="kd-logo-shield"
      />

      {/* Subtle Inner Accent Ring */}
      <polygon
        points="50,11 85,28 85,68 50,89 15,68 15,28"
        fill="none"
        stroke="rgba(255, 255, 255, 0.08)"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Left Vertical Spine of 'K' with Circuit Break */}
      <path
        d="M 30,26 L 30,74"
        stroke="url(#kdGradCyan)"
        strokeWidth="7"
        strokeLinecap="round"
        className="kd-logo-k-spine"
      />

      {/* Upper Diagonal Arm of 'K' */}
      <path
        d="M 30,50 L 58,26"
        stroke="url(#kdGradCyan)"
        strokeWidth="6.5"
        strokeLinecap="round"
        className="kd-logo-k-arm-top"
      />

      {/* Lower Diagonal Leg of 'K' with Gold Accent Terminal */}
      <path
        d="M 33,48 L 60,74"
        stroke="url(#kdGradGold)"
        strokeWidth="6.5"
        strokeLinecap="round"
        className="kd-logo-k-arm-bot"
      />

      {/* Intertwining Geometric 'D' Arc */}
      <path
        d="M 46,26 H 58 C 76,26 78,40 78,50 C 78,60 76,74 58,74 H 46"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.95"
        className="kd-logo-d-arc"
      />

      {/* Central Cybernetic Data Node Pulse */}
      <circle
        cx="50"
        cy="50"
        r="3.5"
        fill="#38bdf8"
        filter="url(#kdGlow)"
        className="kd-logo-node"
      />
    </svg>
  );
}

