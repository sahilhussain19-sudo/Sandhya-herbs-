import React from 'react';

export const SandhyaBrandMark: React.FC<{ className?: string }> = ({ className = 'h-8 w-8' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sh-gold-arc" x1="22" y1="6" x2="58" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#D8AE28" />
        <stop offset="55%" stopColor="#8DB82B" />
        <stop offset="100%" stopColor="#266D24" />
      </linearGradient>
      <linearGradient id="sh-right-leaf" x1="32" y1="48" x2="50" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1B6622" />
        <stop offset="100%" stopColor="#77B12B" />
      </linearGradient>
    </defs>

    {/* Upper-right golden-olive sweeping crescent */}
    <path
      d="M21 10.5C32.5 5 47.5 8.5 54 20.5C60 31.5 56 46 45 53.5C39.5 57.2 32.5 58.2 26 57C36.8 55.2 46.8 47.5 49.5 36.2C52.3 24.4 45.2 12.6 33 10.6C28.7 9.9 24.6 10.1 21 10.5Z"
      fill="url(#sh-gold-arc)"
    />

    {/* Left-bottom deep forest green sweeping crescent */}
    <path
      d="M19.5 11.2C10.5 17 6.5 29.5 10.5 40.8C14.8 52.8 27.6 59.5 40.5 56.2C43.2 55.5 45.8 54.4 48 52.8C37 56 24.2 52.2 18.2 42.5C12.1 32.6 14 19.6 22.8 12.2C21.6 11.7 20.5 11.4 19.5 11.2Z"
      fill="#11581E"
    />

    {/* Wellness figure head */}
    <circle cx="32" cy="19.2" r="4.4" fill="#11581E" />

    {/* Left raised arm / botanical leaf */}
    <path
      d="M15.8 18.8C16.8 29.5 22.2 38.8 31.4 44.8C30.2 36.6 25.4 26.8 15.8 18.8Z"
      fill="#11581E"
    />

    {/* Right raised arm / botanical leaf */}
    <path
      d="M48.2 18.8C38.6 26.8 33.8 36.6 32.6 44.8C41.8 38.8 47.2 29.5 48.2 18.8Z"
      fill="url(#sh-right-leaf)"
    />
  </svg>
);

interface SandhyaBrandLockupProps {
  compact?: boolean;
  inverted?: boolean;
  slogan?: string;
}

export const SandhyaBrandLockup: React.FC<SandhyaBrandLockupProps> = ({
  compact = false,
  inverted = false,
  slogan = 'Health & Wellness Centre',
}) => {
  const brandColor = inverted ? 'text-white' : 'text-[#11581E]';
  const sloganColor = inverted ? 'text-[#E3F1DF]' : 'text-[#11581E]';
  const lineColor = inverted ? 'bg-[#FACC15]' : 'bg-[#D4A926]';

  return (
    <div className={`inline-flex items-center ${compact ? 'gap-1.5' : 'gap-2.5'} min-w-0`}>
      <SandhyaBrandMark className={compact ? 'h-8 w-8 shrink-0' : 'h-10 w-10 shrink-0'} />
      <div className="min-w-0 leading-none">
        <p
          className={`truncate font-display font-extrabold tracking-tight ${brandColor} ${
            compact ? 'text-[15px]' : 'text-lg sm:text-xl'
          }`}
        >
          SANDHYAHERBS
        </p>
        <div className={`mt-0.5 flex items-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
          <span aria-hidden="true" className={`h-[1.5px] shrink-0 ${lineColor} ${compact ? 'w-2.5' : 'w-4'}`} />
          <p
            className={`truncate font-semibold ${sloganColor} ${
              compact ? 'text-[8.5px]' : 'text-[11px]'
            }`}
          >
            {slogan}
          </p>
          <span aria-hidden="true" className={`h-[1.5px] shrink-0 ${lineColor} ${compact ? 'w-2.5' : 'w-4'}`} />
        </div>
      </div>
    </div>
  );
};
