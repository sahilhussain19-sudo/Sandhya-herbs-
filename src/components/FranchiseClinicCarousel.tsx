import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getFranchiseCarouselSlides } from '../core/franchisePayoutUtils';
import { ResilientImage } from './ResilientImage';

interface FranchiseClinicCarouselProps {
  primaryOutletUrl?: string | null;
  compact?: boolean;
}

export const FranchiseClinicCarousel: React.FC<FranchiseClinicCarouselProps> = ({
  primaryOutletUrl,
  compact = false,
}) => {
  const slides = useMemo(() => getFranchiseCarouselSlides(primaryOutletUrl), [primaryOutletUrl]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = activeIndex % slides.length;
  const activeSlide = slides[safeIndex];

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="space-y-3"
    >
      {/* Main Carousel Viewport */}
      <div className="relative overflow-hidden rounded-2xl border border-[#DCE5D5] bg-[#E8EFE3]">
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              aria-hidden={idx !== safeIndex}
              className={`absolute inset-0 transition-opacity duration-500 ${
                idx === safeIndex ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
              }`}
            >
              <ResilientImage
                src={slide.imageUrl}
                alt={slide.title}
                fallbackTitle={slide.title}
                className="h-full w-full object-cover"
              />
            </div>
          ))}

          {/* Carousel Prev / Next Controls */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous clinic photo"
            className="absolute left-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-white transition-colors sm:h-11 sm:w-11"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next clinic photo"
            className="absolute right-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-white transition-colors sm:h-11 sm:w-11"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Bottom Caption Strip */}
        <div className="border-t border-[#DCE5D5] bg-[#0A3D12] px-4 py-2.5 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#FACC15]">
              {activeSlide.title}
            </p>
            {!compact && (
              <p className="truncate text-[11px] text-[#ECFDF5]/90">
                {activeSlide.subtitle}
              </p>
            )}
          </div>
          <span className="font-mono text-[11px] font-bold tabular-nums text-[#A7F3D0] shrink-0">
            {safeIndex + 1} / {slides.length}
          </span>
        </div>
      </div>

      {/* Thumbnail Strip */}
      <div
        role="tablist"
        aria-label="Clinic and physiotherapy gallery"
        className={`grid grid-cols-4 ${compact ? 'gap-1.5' : 'gap-2.5'}`}
      >
        {slides.map((slide, idx) => {
          const isActive = idx === safeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={slide.title}
              onClick={() => {
                setPaused(true);
                setActiveIndex(idx);
              }}
              className={`group overflow-hidden rounded-xl border-2 text-left transition-colors ${
                isActive
                  ? 'border-[#145A1A] bg-[#ECFDF5]'
                  : 'border-[#DCE5D5] bg-[#FCFDFA] opacity-80 hover:opacity-100'
              }`}
            >
              <ResilientImage
                src={slide.imageUrl}
                alt={slide.title}
                fallbackTitle={slide.title}
                className="aspect-[4/3] w-full object-cover"
              />
              <p
                className={`truncate px-2 py-1 text-[10px] font-semibold ${
                  isActive ? 'text-[#145A1A]' : 'text-[#374151]'
                }`}
              >
                {idx === 0
                  ? 'Clinic Outlet'
                  : idx === 1
                    ? 'Knee Rehab'
                    : idx === 2
                      ? 'Back Therapy'
                      : 'Shoulder Care'}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
