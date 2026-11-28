import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Flower2,
  GitBranch,
  Hospital,
  Layers,
  LayoutDashboard,
  Leaf,
  LogOut,
  MapPin,
  Pause,
  Phone,
  Play,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Smile,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, LANGUAGE_LABELS, t } from '../core/i18n';
import {
  REFERENCE_HOW_IT_WORKS,
  REFERENCE_PHYSIO_SERVICES,
  REFERENCE_TRUST_PILLARS,
  REFERENCE_WHY_CHOOSE,
} from '../core/referenceSections';
import { HERO_SLIDES } from '../core/seedData';
import type { LanguageCode } from '../core/types';
import { ResilientImage } from '../components/ResilientImage';
import { SandhyaBrandMark } from '../components/SandhyaLogo';

export type DesktopRoute = 'landing' | 'dashboard' | 'genealogy' | 'plan' | 'admin';

interface DesktopLandingProps {
  onNavigate: (route: DesktopRoute) => void;
  onOpenCart: () => void;
}

export const DesktopLanding: React.FC<DesktopLandingProps> = ({ onNavigate, onOpenCart }) => {
  const {
    authUser,
    profile,
    isStaffOrAdmin,
    language,
    setLanguage,
    setDeviceViewMode,
    catalog,
    heroSlides,
    cartCount,
    addToCart,
    loginWithGooglePortal,
    logout,
    incomingReferralCode,
  } = useApp();

  const activeSlides = heroSlides.filter((s) => s.active !== false);
  const slidesToDisplay = activeSlides.length > 0 ? activeSlides : HERO_SLIDES;

  const [slideIdx, setSlideIdx] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [sponsorInput, setSponsorInput] = useState(incomingReferralCode);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'service' | 'product'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (sliderPaused || slidesToDisplay.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slidesToDisplay.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [sliderPaused, slidesToDisplay.length]);

  const safeSlideIdx = slideIdx % slidesToDisplay.length;
  const activeSlide = slidesToDisplay[safeSlideIdx];
  const slideTag =
    language === 'hi' ? activeSlide.tagHi : language === 'hg' ? activeSlide.tagHg : activeSlide.tagEn;
  const slideTitle =
    language === 'hi' ? activeSlide.titleHi : language === 'hg' ? activeSlide.titleHg : activeSlide.titleEn;
  const slideDesc =
    language === 'hi' ? activeSlide.descHi : language === 'hg' ? activeSlide.descHg : activeSlide.descEn;
  const slideCta =
    language === 'hi' ? activeSlide.ctaHi : language === 'hg' ? activeSlide.ctaHg : activeSlide.ctaEn;

  const filteredCatalog = catalog.filter((item) => {
    if (catalogFilter !== 'all' && item.type !== catalogFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handlePortalSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSigningIn(true);
    try {
      await loginWithGooglePortal(sponsorInput);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const jumpToCatalog = (filter: 'all' | 'service' | 'product') => {
    setCatalogFilter(filter);
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSlideCta = () => {
    if (activeSlide.filterTarget === 'tree') {
      onNavigate('genealogy');
      return;
    }
    if (activeSlide.filterTarget === 'plan') {
      onNavigate('plan');
      return;
    }
    jumpToCatalog(activeSlide.filterTarget);
  };

  const handleBookServiceCard = (catalogId: string) => {
    const match = catalog.find((c) => c.id === catalogId);
    if (match) {
      addToCart(match);
      onOpenCart();
    } else {
      jumpToCatalog('service');
    }
  };

  const trustIcons = [Leaf, UserCheck, ShieldCheck, Flower2];
  const howItWorksIcons = [CalendarCheck, Hospital, Stethoscope, ClipboardCheck, Smile];

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#111827]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E6EBE1] bg-[#FCFDFA]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            <span className="text-[#145A1A]">Sandhya</span>{' '}
            <span className="text-[#4E2A14]">Herbs®</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#374151]">
            <button
              type="button"
              onClick={() => jumpToCatalog('service')}
              className="hover:text-[#145A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t(language, 'navClinic')}
            </button>
            <button
              type="button"
              onClick={() => jumpToCatalog('product')}
              className="hover:text-[#145A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t(language, 'navProducts')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('genealogy')}
              className="hover:text-[#145A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t(language, 'navNetwork')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="hover:text-[#145A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t(language, 'navMlmPlan')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#145A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t(language, 'navDashboard')}
            </button>
            {isStaffOrAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="hover:text-[#145A1A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t(language, 'navAdmin')}
              </button>
            )}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                if (authUser) {
                  onNavigate('dashboard');
                } else {
                  document.getElementById('hero-login-portal')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
            >
              {authUser ? t(language, 'openDashboard') : t(language, 'memberPortal')}
            </button>
          </div>
        </div>
      </header>

      {/* Contact & Appointment Sub-bar matching Reference */}
      <div className="border-b border-[#E6EBE1] bg-[#FAFBF8]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-2.5">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2.5">
              <SandhyaBrandMark className="h-8 w-8 shrink-0" />
              <div>
                <p className="font-display text-sm font-bold leading-none">
                  <span className="text-[#145A1A]">Sandhya</span>{' '}
                  <span className="text-[#4E2A14]">Herbs®</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#4B5563]">Ayurveda | Physiotherapy | Wellness</p>
              </div>
            </div>

            <div className="hidden h-7 w-px bg-[#DCE4D5] sm:block" />

            <a
              href="tel:+919876543210"
              className="flex items-center gap-2 text-xs text-[#111827] hover:text-[#145A1A]"
            >
              <Phone className="h-4 w-4 text-[#145A1A]" />
              <span>
                <strong className="font-mono">+91 98765 43210</strong>{' '}
                <span className="text-[#4B5563]">· Call / WhatsApp</span>
              </span>
            </a>

            <div className="hidden items-center gap-2 text-xs text-[#111827] lg:flex">
              <MapPin className="h-4 w-4 text-[#145A1A]" />
              <span>
                <strong>Our Center</strong>{' '}
                <span className="text-[#4B5563]">· Kanchanpur, India</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenCart}
              className="relative inline-flex items-center gap-2 rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F4F7F0] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#145A1A]" />
              Bag ({cartCount})
            </button>
            <button
              type="button"
              onClick={() => jumpToCatalog('service')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
            >
              <Calendar className="h-4 w-4" />
              Book Appointment
            </button>
          </div>
        </div>
      </div>

      <main id="top" className="mx-auto max-w-7xl px-6 py-5 space-y-8">
        {/* Hero Split: Reference Dynamic Slider (8 cols) + Member Login Portal (4 cols) */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
          <div
            onMouseEnter={() => setSliderPaused(true)}
            onMouseLeave={() => setSliderPaused(false)}
            className="relative lg:col-span-8 min-h-[340px] overflow-hidden rounded-2xl border border-[#DCE4D5] bg-[#FCFDFA]"
          >
            <ResilientImage
              src={activeSlide.imageUrl}
              alt={slideTitle}
              fallbackTitle={slideTitle}
              className="h-full w-full object-cover object-center transition-opacity duration-500"
            />
            <div
              className={`absolute inset-0 ${
                safeSlideIdx === 0
                  ? 'bg-gradient-to-r from-[#FCFDFA]/78 via-[#FCFDFA]/28 to-transparent'
                  : 'bg-gradient-to-r from-[#0A3D12]/90 via-[#145A1A]/68 to-transparent'
              }`}
            />

            <div className="absolute inset-0 flex flex-col justify-between p-6">
              <div className="flex items-center justify-between gap-4">
                <p
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-1 text-xs font-semibold ${
                    safeSlideIdx === 0
                      ? 'border border-[#DCE5D5] bg-[#FCFDFA]/95 text-[#1B4323] shadow-2xs'
                      : 'bg-[#0A3D12]/70 text-[#FACC15]'
                  }`}
                >
                  <Leaf className="h-4 w-4 shrink-0 text-[#145A1A]" />
                  <span>{slideTag}</span>
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSliderPaused((p) => !p)}
                    aria-label={sliderPaused ? 'Resume slider' : 'Pause slider'}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      safeSlideIdx === 0
                        ? 'bg-[#FCFDFA]/90 text-[#145A1A] hover:bg-[#FCFDFA]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {sliderPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIdx((prev) => (prev - 1 + slidesToDisplay.length) % slidesToDisplay.length)
                    }
                    aria-label="Previous slide"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      safeSlideIdx === 0
                        ? 'bg-[#FCFDFA]/90 text-[#145A1A] hover:bg-[#FCFDFA]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev + 1) % slidesToDisplay.length)}
                    aria-label="Next slide"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      safeSlideIdx === 0
                        ? 'bg-[#FCFDFA]/90 text-[#145A1A] hover:bg-[#FCFDFA]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-w-lg">
                {safeSlideIdx === 0 && language !== 'hi' && activeSlide.id === 'slide-clinic' ? (
                  <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-[#111827]">
                    Heal <span className="text-[#145A1A]">•</span> Move <span className="text-[#145A1A]">•</span>{' '}
                    Recover
                    <span className="block text-4xl font-bold italic leading-none text-[#145A1A]">
                      Naturally
                    </span>
                  </h1>
                ) : (
                  <h1
                    style={{ textWrap: 'balance' }}
                    className={`font-display text-3xl font-bold leading-tight tracking-tight ${
                      safeSlideIdx === 0 ? 'text-[#111827]' : 'text-white'
                    }`}
                  >
                    {slideTitle}
                  </h1>
                )}

                <p
                  className={`mt-2 text-sm leading-snug ${
                    safeSlideIdx === 0 ? 'text-[#1F2937]' : 'text-[#ECFDF5]'
                  }`}
                >
                  {slideDesc}
                </p>

                <div className="mt-3.5 flex max-w-xs flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleSlideCta}
                    className="inline-flex items-center justify-between gap-2 rounded-xl bg-[#145A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      {slideCta}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => jumpToCatalog('product')}
                    className="inline-flex items-center justify-between gap-2 rounded-xl border border-[#145A1A]/35 bg-[#FCFDFA]/95 px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F4F7F0] transition-colors whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4 text-[#145A1A]" />
                      Shop Ayurvedic Products
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#145A1A]" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2">
                {slidesToDisplay.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === safeSlideIdx
                        ? 'w-7 bg-[#145A1A]'
                        : safeSlideIdx === 0
                          ? 'w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                          : 'w-2 bg-white/40 hover:bg-white/65'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Integrated Member Login Portal (4 cols) */}
          <div
            id="hero-login-portal"
            className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-[#DCE4D5] bg-[#FCFDFA] p-5"
          >
            {authUser && profile ? (
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#145A1A]">{t(language, 'welcomeBack')}</span>
                    <button
                      type="button"
                      onClick={() => logout()}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] hover:text-[#111827]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t(language, 'signOut')}
                    </button>
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-[#111827]">{profile.displayName}</h2>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    ID: <span className="font-mono font-medium text-[#145A1A]">{profile.memberCode}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    {profile.rank}
                    <span className="mx-2" aria-hidden="true">·</span>
                    {profile.role}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] p-3.5">
                      <p className="text-xs text-[#4B5563]">{t(language, 'walletBalance')}</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-[#111827] tabular-nums">
                        {formatINR(profile.walletBalance)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#DCE4D5] bg-[#F4F7F0] p-3.5">
                      <p className="text-xs text-[#145A1A]">{t(language, 'personalSales')}</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-[#145A1A] tabular-nums">
                        {formatINR(profile.personalSales)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="flex w-full items-center justify-between rounded-xl bg-[#145A1A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0E4413] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <LayoutDashboard className="h-4 w-4" />
                      {t(language, 'openDashboard')}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('genealogy')}
                    className="flex w-full items-center justify-between rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-4 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F4F7F0] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <GitBranch className="h-4 w-4 text-[#145A1A]" />
                      {t(language, 'genealogyTitle')}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#4B5563]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('plan')}
                    className="flex w-full items-center justify-between rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-4 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F4F7F0] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[#145A1A]" />
                      {t(language, 'openMlmPlan')}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#4B5563]" />
                  </button>
                  {isStaffOrAdmin && (
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="flex w-full items-center justify-between rounded-xl border border-[#0A3D12] bg-[#0A3D12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#145A1A] transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                        {t(language, 'adminPanel')}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handlePortalSignIn} className="flex h-full flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[#145A1A]">Physiotherapy &amp; Partner Access</p>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[#111827]">
                    {t(language, 'loginTitle')}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                    {t(language, 'loginSubtitle')}
                  </p>

                  <div className="mt-5">
                    <label className="block text-xs font-medium text-[#374151]">
                      {t(language, 'sponsorLabel')}
                    </label>
                    <input
                      type="text"
                      value={sponsorInput}
                      onChange={(e) => setSponsorInput(e.target.value)}
                      placeholder={t(language, 'sponsorPlaceholder')}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                    />
                  </div>

                  {loginError && (
                    <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {loginError}
                    </p>
                  )}
                </div>

                <div className="mt-6 space-y-3">
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] px-4 py-3 text-sm font-medium text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                    {signingIn ? t(language, 'signingIn') : t(language, 'signInGoogle')}
                  </button>
                  <p className="text-center text-xs text-[#4B5563]">
                    Verified Google authentication with real-time direct ₹ commission ledger.
                  </p>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Reference 4-Column Trust Strip */}
        <section className="rounded-2xl border border-[#E4EAE0] bg-[#F4F7F0] px-4 py-5">
          <div className="grid grid-cols-2 gap-4 divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0 divide-[#DCE4D5]">
            {REFERENCE_TRUST_PILLARS.map((pillar, idx) => {
              const Icon = trustIcons[idx];
              const label =
                language === 'hi' ? pillar.labelHi : language === 'hg' ? pillar.labelHg : pillar.labelEn;
              return (
                <div key={pillar.id} className="flex flex-col items-center px-4 py-1 text-center">
                  <Icon className="h-7 w-7 text-[#145A1A]" />
                  <p className="mt-2 text-sm font-semibold text-[#111827]">{label}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Reference Section: Our Physiotherapy Services */}
        <section>
          <div className="text-center">
            <div className="inline-flex items-center justify-center gap-2.5">
              <Leaf className="h-5 w-5 text-[#145A1A] -scale-x-100" />
              <h2 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
                Our Physiotherapy Services
              </h2>
              <Leaf className="h-5 w-5 text-[#145A1A]" />
            </div>
            <p className="mt-1.5 text-sm text-[#374151]">
              Advanced Treatment for Pain Relief, Mobility &amp; Recovery
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {REFERENCE_PHYSIO_SERVICES.map((svc) => {
              const title = language === 'hi' ? svc.titleHi : svc.title;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => handleBookServiceCard(svc.catalogId)}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8DD] bg-[#F7F9F4] text-center transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#E6EDE0]">
                    <ResilientImage
                      src={svc.imageUrl}
                      alt={title}
                      fallbackTitle={title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col items-center justify-between p-4">
                    <h3 className="text-sm font-semibold text-[#111827]">{title}</h3>
                    <span className="mt-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#145A1A] text-white group-hover:bg-[#0E4413]">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Reference Banner: Authentic Ayurvedic Products for Daily Wellness */}
        <section className="relative overflow-hidden rounded-2xl border border-[#DCE4D5] bg-[#FCFDFA]">
          <div className="relative min-h-[220px] w-full">
            <ResilientImage
              src="/src/assets/images/banner_ayurveda_ref_1795795015892.jpg"
              alt="Authentic Ayurvedic Products for Daily Wellness"
              fallbackTitle="Authentic Ayurvedic Products"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="relative z-10 mx-auto flex min-h-[220px] max-w-xl flex-col items-center justify-center px-6 py-8 text-center">
              <h2 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
                Authentic Ayurvedic Products for Daily Wellness
              </h2>
              <p className="mt-2 text-sm text-[#374151]">
                Pure, Herbal &amp; Effective Formulations for Pain Relief, Joint Care, Immunity and Overall Health.
              </p>
              <button
                type="button"
                onClick={() => jumpToCatalog('product')}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#145A1A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0E4413] transition-colors"
              >
                Shop Now
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Reference Split: Why Choose Sandhya Herbs? */}
        <section className="rounded-2xl border border-[#E4EAE0] bg-[#F7F9F4] p-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-[#DCE4D5] bg-[#E6EDE0] lg:col-span-6">
              <ResilientImage
                src="/src/assets/images/clinic_reception_ref_1795795016083.jpg"
                alt="Sandhya Herbs Ayurveda & Physiotherapy Center"
                fallbackTitle="Sandhya Herbs Clinic"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0A3D12]/85 via-[#0A3D12]/35 to-transparent p-4 text-white">
                <p className="font-display text-lg font-bold text-[#FACC15]">Sandhya Herbs®</p>
                <p className="text-xs text-[#ECFDF5]">Ayurveda &amp; Physiotherapy Center</p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold text-[#111827]">
                Why Choose Sandhya Herbs?
              </h2>
              <ul className="mt-4 space-y-3">
                {REFERENCE_WHY_CHOOSE.map((point) => (
                  <li key={point} className="flex items-center gap-3 text-sm font-medium text-[#1F2937]">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#145A1A]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Reference Section: How It Works (5 Steps with Dotted Connectors) */}
        <section className="rounded-2xl border border-[#E4EAE0] bg-[#FCFDFA] px-6 py-7">
          <div className="text-center">
            <div className="inline-flex items-center justify-center gap-2.5">
              <Leaf className="h-5 w-5 text-[#145A1A] -scale-x-100" />
              <h2 className="font-display text-2xl font-bold text-[#111827]">How It Works</h2>
              <Leaf className="h-5 w-5 text-[#145A1A]" />
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute left-[10%] right-[10%] top-[28px] border-t-2 border-dotted border-[#86AE7E]"
            />
            {REFERENCE_HOW_IT_WORKS.map((item) => {
              const StepIcon = howItWorksIcons[item.step - 1];
              return (
                <div key={item.step} className="relative z-10 flex flex-col items-center text-center">
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-[#CBE0BD] bg-[#EBF4E4] text-[#145A1A]">
                    <StepIcon className="h-6 w-6" />
                    <span className="absolute -bottom-1 -left-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#145A1A] font-mono text-xs font-bold text-white">
                      {item.step}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#111827]">{item.title}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Interactive Clinic Sessions & Herbal Products Storefront */}
        <section id="catalog-section" className="pt-2">
          <div className="flex flex-col gap-4 border-b border-[#DCE4D5] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
                Book Sessions &amp; Shop Herbal Formulations
              </h2>
              <p className="mt-1 text-sm text-[#4B5563]">
                Every clinical physiotherapy session and herbal recovery unit pays direct Rupee (₹) referral commission.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-[#EBF4E4] p-1">
                {(
                  [
                    { id: 'all', label: t(language, 'filterAll') },
                    { id: 'service', label: t(language, 'filterService') },
                    { id: 'product', label: t(language, 'filterProduct') },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCatalogFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      catalogFilter === tab.id
                        ? 'bg-[#145A1A] text-white shadow-xs'
                        : 'text-[#374151] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search treatments or products..."
                className="w-52 rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] px-3 py-1.5 text-xs text-[#111827] focus:border-[#145A1A] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((item) => {
              const title = language === 'hi' && item.titleHi ? item.titleHi : item.title;
              const subtitle = language === 'hi' && item.subtitleHi ? item.subtitleHi : item.subtitle;
              return (
                <article
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#DCE4D5] bg-[#FCFDFA] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#E6EDE0]">
                    <ResilientImage
                      src={item.imageUrl}
                      alt={title}
                      fallbackTitle={title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-xs text-[#4B5563]">
                        {item.category}
                        {item.durationMin ? ` · ${item.durationMin} min` : ''}
                      </p>
                      <h3 className="mt-1.5 text-base font-semibold text-[#111827]">{title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563] line-clamp-2">
                        {subtitle}
                      </p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-[#E6EBE1] pt-4">
                      <div>
                        <span className="font-mono text-base font-semibold text-[#111827] tabular-nums">
                          {formatINR(item.price)}
                        </span>
                        <span className="ml-2 text-xs font-medium text-[#145A1A]">
                          +{formatINR(item.directCommission)} comm.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(item);
                          onOpenCart();
                        }}
                        className="rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
                      >
                        {item.type === 'service' ? t(language, 'bookSession') : t(language, 'addToCart')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {/* Deep Forest Footer with Language Switcher & Mobile App Mode Preview */}
      <footer className="mt-12 border-t border-[#145A1A] bg-[#0A3D12] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-base font-bold text-[#FACC15]">{t(language, 'brand')}</p>
            <p className="mt-1 text-xs text-[#ECFDF5]/85">
              Ayurveda &amp; Physiotherapy Wellness Clinic · Kanchanpur, India · Mon–Sat 10:00 AM – 7:00 PM
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#145A1A] p-1">
              {(['en', 'hi', 'hg'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    language === code ? 'bg-[#FACC15] text-[#0A3D12]' : 'text-[#ECFDF5] hover:text-white'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setDeviceViewMode('mobile')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#FACC15]" />
              {t(language, 'switchToMobile')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
