import React from 'react';

export const SandhyaBrandMark: React.FC<{ className?: string }> = ({ className = 'h-8 w-8' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Left & right botanical leaves emerging from mortar */}
    <path
      d="M23 23C16.5 22 11.5 16.5 11.5 10C17.8 10.2 22.8 15 23 23Z"
      fill="#166534"
    />
    <path
      d="M25 22C25.5 14 31 8.5 38 8.5C37.8 15.2 32.5 21 25 22Z"
      fill="#4D7C0F"
    />
    {/* Pestle */}
    <path
      d="M26 24L33.5 11.5C34.3 10.2 36.1 9.9 37.2 10.8C38.2 11.6 38.3 13.2 37.3 14.3L28.5 24.5H26V24Z"
      fill="#14532D"
    />
    {/* Mortar bowl */}
    <path
      d="M8.5 25C8.5 24.17 9.17 23.5 10 23.5H38C38.83 23.5 39.5 24.17 39.5 25C39.5 32.8 33.4 38.5 24 38.5C14.6 38.5 8.5 32.8 8.5 25Z"
      fill="#14532D"
    />
    {/* Rim highlight & base */}
    <rect x="7.5" y="22.5" width="33" height="3" rx="1.5" fill="#166534" />
    <rect x="16" y="38.5" width="16" height="3.2" rx="1.6" fill="#0D361E" />
  </svg>
);
