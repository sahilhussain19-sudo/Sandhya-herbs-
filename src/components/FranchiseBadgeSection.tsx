import React from 'react';
import { ArrowRight, Award, MapPin, ShieldCheck } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { OUTLET_REFERENCE_PATH } from '../core/franchisePayoutUtils';
import { ResilientImage } from './ResilientImage';
import { SandhyaBrandMark } from './SandhyaLogo';

interface FranchiseBadgeSectionProps {
  compact?: boolean;
  onOpenFranchise: () => void;
}

export const FranchiseBadgeSection: React.FC<FranchiseBadgeSectionProps> = ({
  compact = false,
  onOpenFranchise,
}) => {
  const { systemConfig, franchiseDistricts, franchiseLevels, language } = useApp();
  const isHi = language === 'hi';

  const rawOutlet = systemConfig.franchiseOutlookImageUrl;
  const outletImg =
    rawOutlet &&
    !rawOutlet.includes('WhatsApp_Image_2026-12-02_at_7.50.42_AM') &&
    !rawOutlet.includes('sandhya_clinic_outlet_clean.jpg')
      ? rawOutlet
      : OUTLET_REFERENCE_PATH;

  const openDistrictsCount = franchiseDistricts.filter((d) => d.status === 'open').length;
  const vacantDistrictsCount = franchiseDistricts.filter((d) => d.status === 'vacant').length;
  const levelsCount = franchiseLevels.length || 5;

  return (
    <section
      aria-label="SandhyaHerbs Franchise Program"
      className={compact ? 'mx-2 mt-3.5' : ''}
    >
      {/* Franchise Storefront Facade Card matching Cream + Deep Botanical Green (#254D32) + Tan Gold (#D8A473) */}
      <div className="overflow-hidden rounded-2xl border-2 border-[#254D32] bg-[#FFFBF0] shadow-sm">
        {/* Top Clinic Fascia Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#D8A473] bg-sandhya-banner px-4 py-2 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="h-4 w-4 shrink-0 text-[#D8A473]" />
            <span className="truncate font-brand text-xs font-black tracking-wide text-[#D8A473]">
              SandhyaHerbs
            </span>
            <span aria-hidden="true" className="text-[#D8A473]">·</span>
            <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#DCE7DD]">
              {isHi ? 'फिजियोथेरेपी और वेलनेस फ्रैंचाइज़ी सेंटर' : 'AYURVEDIC WELLNESS FRANCHISE'}
            </span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#D8A473] shrink-0">
            {isHi ? 'Authorized Outlet' : 'Partner Badge'}
          </span>
        </div>

        {/* Storefront Interior Body */}
        <div className={compact ? 'p-4' : 'p-5 sm:p-6'}>
          <div
            className={`flex flex-col gap-4 ${
              compact ? '' : 'lg:flex-row lg:items-center lg:justify-between'
            }`}
          >
            {/* Left Crest Emblem + Clinic Headline & Slogan */}
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[#D8A473] bg-sandhya-banner p-1.5 shadow-2xs sm:h-16 sm:w-16">
                <SandhyaBrandMark className="h-full w-full" />
              </div>

              <div className="min-w-0 flex-1">
                <h2
                  className={`font-brand font-black tracking-tight text-[#254D32] ${
                    compact ? 'text-base leading-snug' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {isHi
                    ? 'अपने शहर में SandhyaHerbs सेंटर शुरू करें'
                    : 'Open Your Own SandhyaHerbs Wellness Centre'}
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#7A5910]">
                  <span>Healthy Body, Happy Life – Your Health, Our Priority!</span>
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#2F3E31] max-w-2xl">
                  {isHi
                    ? `टियर-3 शहर मॉडल — ${levelsCount}-लेवल फ्रैंचाइज़ी इनकम, जिला-वार मैप स्लॉट, और पूरा क्लिनिक सेटअप सपोर्ट।`
                    : `Tier-3 small-town clinic & herbal outlet look with ${levelsCount}-level franchise income, district map slots, and complete clinic branding support.`}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-[#11581E]">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#D4A926]" />
                    {levelsCount}-Level Franchise Plan
                  </span>
                  <span aria-hidden="true" className="text-[#C89B22]">·</span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <MapPin className="h-3.5 w-3.5 text-[#D4A926]" />
                    {openDistrictsCount > 0 ? `${openDistrictsCount} Open` : 'Districts Active'}
                    {vacantDistrictsCount > 0 ? ` · ${vacantDistrictsCount} Vacant` : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Outlet Thumbnail + Deep Green Action CTA */}
            <div
              className={`flex items-center gap-3.5 shrink-0 ${
                compact ? 'justify-between border-t border-[#E6DEC5] pt-3' : 'sm:flex-row'
              }`}
            >
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-[#D4A926] bg-[#11581E]/10 sm:h-24 sm:w-28">
                <ResilientImage
                  src={outletImg}
                  alt="SANDHYAHERBS Franchise Outlet Center"
                  fallbackTitle="Franchise Outlet"
                  className="h-full w-full object-cover"
                />
              </div>

              <button
                type="button"
                onClick={onOpenFranchise}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#11581E] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#0B3D14] active:scale-[0.98] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{isHi ? 'फ्रैंचाइज़ी प्लान देखें' : 'View Franchise Plan'}</span>
                <ArrowRight className="h-4 w-4 text-[#FACC15]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
