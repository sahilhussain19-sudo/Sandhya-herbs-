import React, { useId } from 'react';

/**
 * SandhyaHerbs Circular Emblem
 * Matches the reference emblem exactly:
 * - Warm rose-gold outer rim (#D29F6F)
 * - Radial cream-ivory disc (#FFF9E7 -> #EAD09C)
 * - 3-petal golden-bronze crown at top
 * - Dual concentric golden arcs flanking left & right
 * - Metallic amber striped rising sun tapering to a subtle V base
 * - Twin deep emerald sweeping lower leaves with curved ivory stem & golden sprout seed
 */
export const SandhyaBrandMark: React.FC<{ className?: string }> = ({ className = 'h-10 w-10' }) => {
  const uid = useId().replace(/:/g, '');
  const rimGrad = `sh-rim-${uid}`;
  const discGrad = `sh-disc-${uid}`;
  const sunGrad = `sh-sun-${uid}`;
  const leafGradL = `sh-leafl-${uid}`;
  const leafGradR = `sh-leafr-${uid}`;
  const innerClip = `sh-clip-${uid}`;
  const sunMask = `sh-sunmask-${uid}`;

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={rimGrad} x1="16" y1="12" x2="104" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6BC90" />
          <stop offset="50%" stopColor="#C9925D" />
          <stop offset="100%" stopColor="#DFAD7D" />
        </linearGradient>

        <radialGradient id={discGrad} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor="#FFFBEF" />
          <stop offset="68%" stopColor="#F6E5BE" />
          <stop offset="100%" stopColor="#E4C78F" />
        </radialGradient>

        <linearGradient id={sunGrad} x1="60" y1="34" x2="60" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B86E0D" />
          <stop offset="35%" stopColor="#E4A832" />
          <stop offset="70%" stopColor="#C88016" />
          <stop offset="100%" stopColor="#9C5B09" />
        </linearGradient>

        <linearGradient id={leafGradL} x1="12" y1="54" x2="60" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#085326" />
          <stop offset="55%" stopColor="#0E6933" />
          <stop offset="100%" stopColor="#074921" />
        </linearGradient>

        <linearGradient id={leafGradR} x1="106" y1="48" x2="58" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E6B34" />
          <stop offset="60%" stopColor="#095627" />
          <stop offset="100%" stopColor="#06451E" />
        </linearGradient>

        <clipPath id={innerClip}>
          <circle cx="60" cy="60" r="52.5" />
        </clipPath>

        {/* Horizontal stripe cutouts inside lower half of rising sun */}
        <mask id={sunMask}>
          <rect x="0" y="0" width="120" height="120" fill="white" />
          <rect x="28" y="61.5" width="64" height="2.4" fill="black" />
          <rect x="28" y="66.6" width="64" height="2.4" fill="black" />
          <rect x="28" y="71.6" width="64" height="2.4" fill="black" />
          <rect x="28" y="76.5" width="64" height="2.4" fill="black" />
        </mask>
      </defs>

      {/* Outer warm champagne-tan circle rim */}
      <circle cx="60" cy="60" r="57.5" fill={`url(#${rimGrad})`} />
      {/* Subtle dark inner border hairline */}
      <circle cx="60" cy="60" r="53.4" fill="#9E6A36" />
      {/* Warm ivory-cream inner disc */}
      <circle cx="60" cy="60" r="52.5" fill={`url(#${discGrad})`} />

      <g clipPath={`url(#${innerClip})`}>
        {/* Dual concentric golden-amber flanking arcs */}
        <path
          d="M 11.5 64 A 49 49 0 0 1 39 15.5"
          stroke="#BA7C25"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M 16.5 67 A 43.5 43.5 0 0 1 41.5 21.5"
          stroke="#C98E38"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M 81 15.5 A 49 49 0 0 1 108.5 64"
          stroke="#BA7C25"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M 78.5 21.5 A 43.5 43.5 0 0 1 103.5 67"
          stroke="#C98E38"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Top 3-petal golden lotus crown */}
        <path
          d="M60 10.5 C55.2 17 55 24.5 60 31.2 C65 24.5 64.8 17 60 10.5 Z"
          fill={`url(#${sunGrad})`}
        />
        <path
          d="M42.8 17.5 C44.6 24.8 49.6 29.8 57.5 32.2 C54.2 24.2 49.4 19.4 42.8 17.5 Z"
          fill={`url(#${sunGrad})`}
        />
        <path
          d="M77.2 17.5 C75.4 24.8 70.4 29.8 62.5 32.2 C65.8 24.2 70.6 19.4 77.2 17.5 Z"
          fill={`url(#${sunGrad})`}
        />

        {/* Central metallic amber striped rising sun with V-taper base */}
        <path
          d="M36.5 58 A23.5 23.5 0 1 1 83.5 58 C83.5 69 73 78.5 60 87.2 C47 78.5 36.5 69 36.5 58 Z"
          fill={`url(#${sunGrad})`}
          mask={`url(#${sunMask})`}
        />

        {/* Left sweeping emerald-green leaf */}
        <path
          d="M7.5 49.5 C26.5 58.5 47 74.5 58.5 109.5 C34.5 106 11.5 84.5 7.5 49.5 Z"
          fill={`url(#${leafGradL})`}
          stroke="#F6E5BE"
          strokeWidth="1.4"
        />

        {/* Right outer sweeping emerald-green leaf */}
        <path
          d="M111.5 46.5 C92.5 58.5 72.5 77 62.5 110.5 C88 106.5 108.5 82 111.5 46.5 Z"
          fill={`url(#${leafGradR})`}
          stroke="#F6E5BE"
          strokeWidth="1.4"
        />

        {/* Flowing cream S-curve channel + inner curled right leaf + golden sprout seed */}
        <path
          d="M60.5 112 C62.5 96.5 67.5 88.5 71.5 85 C74.5 82.5 74.5 87.5 72.8 92 C70.5 98 67.5 105.5 67 112 Z"
          fill="#F6E5BE"
        />
        <path
          d="M67 111.5 C69.5 99 75.5 87.5 88.5 77.5 C83.5 91.5 75.5 104 67 111.5 Z"
          fill={`url(#${leafGradR})`}
        />
        <circle cx="65.2" cy="87.8" r="3.7" fill={`url(#${sunGrad})`} stroke="#F6E5BE" strokeWidth="0.9" />
      </g>
    </svg>
  );
};

interface SandhyaBrandLockupProps {
  compact?: boolean;
  inverted?: boolean;
  variant?: 'banner' | 'light';
  slogan?: string;
}

export const SandhyaBrandLockup: React.FC<SandhyaBrandLockupProps> = ({
  compact = false,
  inverted,
  variant = 'banner',
  slogan = 'AYURVEDIC WELLNESS',
}) => {
  const isBanner = inverted !== undefined ? true : variant === 'banner';
  const brandColor = isBanner ? 'text-[#D8A473]' : 'text-[#254D32]';
  const sloganColor = isBanner ? 'text-[#DCE7DD]' : 'text-[#3F6349]';

  return (
    <div className={`inline-flex items-center ${compact ? 'gap-2' : 'gap-3.5'} min-w-0`}>
      <SandhyaBrandMark className={compact ? 'h-9 w-9 shrink-0' : 'h-12 w-12 shrink-0 sm:h-14 sm:w-14'} />
      <div className="min-w-0 leading-none">
        <p
          className={`truncate font-brand font-black tracking-[-0.01em] ${brandColor} ${
            compact ? 'text-[17px]' : 'text-2xl sm:text-[28px]'
          }`}
        >
          SandhyaHerbs
        </p>
        <p
          className={`mt-1 truncate uppercase font-semibold ${sloganColor} ${
            compact ? 'text-[8px] tracking-[0.26em]' : 'text-[10px] sm:text-[11px] tracking-[0.34em]'
          }`}
        >
          {slogan}
        </p>
      </div>
    </div>
  );
};
