import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

const SAFE_IMAGE_SRC_RE = /^(\/(?!\/)|https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i;

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmedSrc = typeof src === 'string' ? src.trim() : '';
  const isSafe = Boolean(trimmedSrc && SAFE_IMAGE_SRC_RE.test(trimmedSrc));

  if (failed || !isSafe) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F1F7ED] to-[#E2EFE0] text-[#14532D] ${className}`}
      >
        <Activity className="h-7 w-7 opacity-75" />
        {fallbackTitle && (
          <span className="mt-2 px-3 text-center text-xs font-medium text-[#2E4B38] line-clamp-2">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={trimmedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
