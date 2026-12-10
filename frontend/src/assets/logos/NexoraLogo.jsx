import React from 'react';

export default function NexoraLogo({ light = false, size = 32 }) {
  const textColor = light ? '#FFFFFF' : '#14243A';
  return (
    <span className="d-inline-flex align-items-center gap-2 text-decoration-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="9" fill="#14243A" />
        <path
          d="M10 26V10L20 22V10"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="24" r="3.5" fill="#FF8A35" />
      </svg>
      <span
        style={{
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          fontWeight: 800,
          letterSpacing: '-0.03em',
          fontSize: '1.25rem',
          color: textColor,
          lineHeight: 1,
        }}
      >
        NEX<span style={{ color: '#FF8A35' }}>ORA</span>
      </span>
    </span>
  );
}
