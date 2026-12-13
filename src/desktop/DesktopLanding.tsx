import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  Flower2,
  GitBranch,
  Hospital,
  KeyRound,
  Layers,
  LayoutDashboard,
  Leaf,
  Lock,
  LogOut,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smile,
  Stethoscope,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { parseSponsorInput, useApp } from '../core/AppContext';
import { computeRealLevelStats } from '../core/mlmUnlockRules';
import { formatINR, LANGUAGE_LABELS, SUPPORTED_LANGUAGES, t } from '../core/i18n';
import {
  REFERENCE_HOW_IT_WORKS,
  REFERENCE_PHYSIO_SERVICES,
  REFERENCE_TRUST_PILLARS,
  REFERENCE_WHY_CHOOSE,
} from '../core/referenceSections';
import { HERO_SLIDES } from '../core/seedData';
import { ResilientImage } from '../components/ResilientImage';
import { SandhyaBrandLockup, SandhyaBrandMark } from '../components/SandhyaLogo';
import { JointCarePackagesBoard } from '../components/JointCarePackagesBoard';
import { SignupReviewBox } from '../components/SignupCredentialsCard';
import { FranchiseBadgeSection } from '../components/FranchiseBadgeSection';

export type DesktopRoute = 'landing' | 'dashboard' | 'genealogy' | 'plan' | 'franchise';

interface DesktopLandingProps {
  onNavigate: (route: DesktopRoute) => void;
  onOpenCart: () => void;
}

export const DesktopLanding: React.FC<DesktopLandingProps> = ({ onNavigate, onOpenCart }) => {
  const {
    authUser,
    profile,
    genealogyNodes,
    mlmLevels,
    commissions,
    language,
    setLanguage,
    catalog,
    heroSlides,
    cartCount,
    addToCart,
    openAuthModal,
    registerWithPassword,
    loginWithPassword,
    loginWithGooglePortal,
    logout,
    incomingReferralCode,
    resolveSponsorLookup,
    refreshWorkspace,
  } = useApp();

  const activeSlides = heroSlides.filter((s) => s.active !== false);
  const slidesToDisplay = activeSlides.length > 0 ? activeSlides : HERO_SLIDES;

  const [slideIdx, setSlideIdx] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [syncingTeam, setSyncingTeam] = useState(false);
  const [portalMode, setPortalMode] = useState<'signup' | 'signin'>(
    incomingReferralCode ? 'signup' : 'signin',
  );
  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [sponsorInput, setSponsorInput] = useState(incomingReferralCode);
  const [verifiedSponsor, setVerifiedSponsor] = useState<{
    found: boolean;
    memberCode?: string;
    displayName?: string;
    checkedCode?: string;
  } | null>(null);
  const [signupReviewMode, setSignupReviewMode] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'service' | 'product'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (incomingReferralCode) {
      setSponsorInput((prev) => prev || parseSponsorInput(incomingReferralCode));
    }
  }, [incomingReferralCode]);

  useEffect(() => {
    const clean = parseSponsorInput(sponsorInput);
    if (!clean || clean.length < 4) {
      setVerifiedSponsor(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await resolveSponsorLookup(clean);
      if (!cancelled) {
        setVerifiedSponsor({ ...res, checkedCode: clean });
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [resolveSponsorLookup, sponsorInput]);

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

  const filteredCatalog = catalog
    .filter((item) => {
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
    })
    .sort((a, b) => Number(b.inStock && b.stock > 0) - Number(a.inStock && a.stock > 0));

  const activeProductsCount = catalog.filter((c) => c.type === 'product' && c.inStock && c.stock > 0).length;

  const handlePortalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (portalMode === 'signup') {
      if (fullNameInput.trim().length < 2) {
        setLoginError(language === 'hi' ? 'कृपया पूरा नाम लिखें (कम से कम 2 अक्षर)।' : 'Please enter full name (at least 2 characters).');
        return;
      }
      if (phoneInput.replace(/\D/g, '').length < 10) {
        setLoginError(language === 'hi' ? 'कृपया सही 10 अंकों का मोबाइल नंबर डालें।' : 'Please enter a valid 10-digit mobile number.');
        return;
      }
      if (passwordInput.length < 6) {
        setLoginError(language === 'hi' ? 'पासवर्ड कम से कम 6 अक्षर का होना चाहिए।' : 'Password must be at least 6 characters.');
        return;
      }
      const cleanEmail = emailInput.trim().toLowerCase();
      if (cleanEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
        setLoginError(language === 'hi' ? 'कृपया सही ईमेल पता डालें या खाली छोड़ दें।' : 'Please enter a valid email address or leave blank.');
        return;
      }
      const cleanSponsor = parseSponsorInput(sponsorInput);
      if (cleanSponsor) {
        const check = await resolveSponsorLookup(cleanSponsor);
        if (!check.found) {
          setLoginError(
            language === 'hi'
              ? 'यह स्पॉन्सर / रेफरल कोड नहीं मिला। सही Partner ID (जैसे RAHUL-482) या अपलाइन मोबाइल नंबर डालें।'
              : 'Referral / Sponsor Code not found. Enter a valid Partner ID (e.g. RAHUL-482) or upline mobile.',
          );
          return;
        }
      }
      setSignupReviewMode(true);
      return;
    }

    setSigningIn(true);
    try {
      await loginWithPassword(loginIdentifier, loginPassword);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleConfirmDesktopSignup = async () => {
    setLoginError(null);
    setSigningIn(true);
    try {
      await registerWithPassword({
        displayName: fullNameInput,
        phone: phoneInput,
        email: emailInput,
        password: passwordInput,
        sponsorCode: sponsorInput,
        includeStarterPackage: false,
      });
      setSignupReviewMode(false);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginError(null);
    setSigningIn(true);
    try {
      await loginWithGooglePortal(sponsorInput);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to authenticate with Google.');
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

  const handleBookServiceCard = (_catalogId: string) => {
    jumpToCatalog('service');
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
            className="inline-flex items-center gap-2 font-brand text-lg font-black tracking-tight text-[#254D32] whitespace-nowrap shrink-0"
          >
            <SandhyaBrandMark className="h-7 w-7 shrink-0" />
            <span>SandhyaHerbs</span>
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
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {authUser ? (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
              >
                {t(language, 'openDashboard')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F4F7F0] transition-colors whitespace-nowrap shrink-0"
                >
                  {t(language, 'signIn')}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
                >
                  {t(language, 'signUp')}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Reference Botanical Brand Banner (#254D32) */}
      <div className="border-b border-[#346444] bg-sandhya-banner text-[#DCE7DD]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-6">
            <SandhyaBrandLockup />

            <div className="hidden h-8 w-px bg-white/15 sm:block" />

            <div className="hidden items-center gap-2 text-xs text-[#DCE7DD] lg:flex">
              <MapPin className="h-4 w-4 text-[#D8A473]" />
              <span>
                <strong className="text-white">Our Center</strong>{' '}
                <span className="text-[#C4D7C8]">· Dhanbad, Jharkhand</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenCart}
              className="relative inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#D8A473]" />
              Bag ({cartCount})
            </button>
            <button
              type="button"
              onClick={() => jumpToCatalog('service')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D8A473] px-4 py-2 text-xs font-bold text-[#173420] hover:bg-[#E2B487] transition-colors whitespace-nowrap shrink-0"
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
                safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                  ? 'bg-gradient-to-r from-[#FCFDFA]/88 via-[#FCFDFA]/42 to-transparent'
                  : 'bg-gradient-to-r from-[#0A3D12]/90 via-[#145A1A]/68 to-transparent'
              }`}
            />

            <div className="absolute inset-0 flex flex-col justify-between p-6">
              <div className="flex items-center justify-between gap-4">
                <p
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-1 text-xs font-semibold ${
                    safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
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
                      safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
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
                      safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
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
                      safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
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
                      safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                        ? 'text-[#111827]'
                        : 'text-white'
                    }`}
                  >
                    {slideTitle}
                  </h1>
                )}

                <p
                  className={`mt-2 text-sm leading-snug ${
                    safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                      ? 'text-[#1F2937]'
                      : 'text-[#ECFDF5]'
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
                      Explore Wellness Store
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
                    {profile.role === 'admin' || profile.role === 'sub_admin' ? 'partner' : profile.role}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3">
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

                  {(() => {
                    const directNodes = genealogyNodes.filter(
                      (n) => n.sponsorUid === profile.uid && n.uid !== profile.uid,
                    );
                    const levelStats = computeRealLevelStats(profile.uid, mlmLevels, genealogyNodes, commissions);
                    const totalTeam = levelStats.reduce((sum, l) => sum + l.membersCount, 0);
                    const totalActive = levelStats.reduce((sum, l) => sum + l.activeMembersCount, 0);
                    const totalNonActive = Math.max(0, totalTeam - totalActive);
                    return (
                      <div className="mt-3 rounded-xl border border-[#DCE4D5] bg-[#F6F9F2] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#145A1A]">
                            My Team &amp; Referrals
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              setSyncingTeam(true);
                              await refreshWorkspace();
                              setSyncingTeam(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#DCE4D5] bg-white px-2 py-0.5 text-[10px] font-medium text-[#374151] hover:bg-[#EEF3E8]"
                          >
                            <RefreshCw className={`h-3 w-3 ${syncingTeam ? 'animate-spin' : ''}`} />
                            Refresh
                          </button>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                          <div className="rounded-lg border border-[#DCE4D5] bg-white px-2 py-1.5">
                            <p className="text-[10px] text-[#4B5563]">Direct / Team</p>
                            <p className="font-mono text-xs font-bold text-[#111827] tabular-nums">
                              {directNodes.length} / {totalTeam}
                            </p>
                          </div>
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5">
                            <p className="text-[10px] text-emerald-800">Active</p>
                            <p className="font-mono text-xs font-bold text-emerald-800 tabular-nums">
                              {totalActive}
                            </p>
                          </div>
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5">
                            <p className="text-[10px] text-amber-800">Non-Active</p>
                            <p className="font-mono text-xs font-bold text-amber-800 tabular-nums">
                              {totalNonActive}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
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
                </div>
              </div>
            ) : (
              <form onSubmit={handlePortalSubmit} className="flex h-full flex-col justify-between">
                <div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EEF3E8] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPortalMode('signin');
                        setSignupReviewMode(false);
                        setLoginError(null);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                        portalMode === 'signin'
                          ? 'bg-[#145A1A] text-white shadow-2xs'
                          : 'text-[#374151] hover:text-[#111827]'
                      }`}
                    >
                      {t(language, 'signIn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPortalMode('signup');
                        setSignupReviewMode(false);
                        setLoginError(null);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                        portalMode === 'signup'
                          ? 'bg-[#145A1A] text-white shadow-2xs'
                          : 'text-[#374151] hover:text-[#111827]'
                      }`}
                    >
                      {t(language, 'signUp')}
                    </button>
                  </div>

                  {portalMode === 'signup' ? (
                    signupReviewMode ? (
                      <div className="mt-3.5">
                        <SignupReviewBox
                          compact
                          draft={{
                            displayName: fullNameInput,
                            phone: phoneInput,
                            email: emailInput,
                            password: passwordInput,
                            sponsorCode: sponsorInput,
                          }}
                          submitting={signingIn}
                          errorMsg={loginError}
                          onEdit={() => {
                            setSignupReviewMode(false);
                            setLoginError(null);
                          }}
                          onConfirmSave={() => void handleConfirmDesktopSignup()}
                        />
                      </div>
                    ) : (
                    <div className="mt-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold tracking-tight text-[#111827]">
                          {t(language, 'createAccount')}
                        </h2>
                        <button
                          type="button"
                          onClick={() => openAuthModal('signup', sponsorInput)}
                          className="text-xs font-semibold text-[#145A1A] underline underline-offset-2"
                        >
                          {language === 'hi' ? 'टीम सदस्य जोड़ें' : 'Register Team Member'}
                        </button>
                      </div>
                      {sponsorInput.trim() && (
                        <p
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            verifiedSponsor?.checkedCode === parseSponsorInput(sponsorInput) &&
                            !verifiedSponsor?.found
                              ? 'border-amber-300 bg-amber-50 text-amber-900'
                              : 'border-[#145A1A]/25 bg-[#EBF4E4] text-[#145A1A]'
                          }`}
                        >
                          {verifiedSponsor?.found
                            ? `Upline: ${verifiedSponsor.displayName} (${verifiedSponsor.memberCode})`
                            : verifiedSponsor?.checkedCode === parseSponsorInput(sponsorInput)
                              ? 'Referral code not found — check Partner ID or mobile'
                              : `Referral Code: ${parseSponsorInput(sponsorInput)}`}
                        </p>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[#374151]">
                          {t(language, 'fullNameLabel')} *
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          placeholder={language === 'hi' ? 'जैसे: रमेश कुमार' : 'Enter full name'}
                          className="mt-1 h-10 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-semibold text-[#374151]">
                            {t(language, 'mobileLabel')} *
                          </label>
                          <div className="mt-1 flex">
                            <span className="inline-flex h-10 items-center rounded-l-xl border border-r-0 border-[#DCE4D5] bg-[#EEF3E8] px-2 font-mono text-[11px] font-semibold text-[#1B4323]">
                              +91
                            </span>
                            <input
                              type="tel"
                              inputMode="numeric"
                              autoComplete="tel-national"
                              maxLength={14}
                              required
                              value={phoneInput}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, '');
                                const normalized =
                                  digits.length > 10 && digits.startsWith('91')
                                    ? digits.slice(2, 12)
                                    : digits.length > 10 && digits.startsWith('0')
                                      ? digits.slice(1, 11)
                                      : digits.slice(0, 10);
                                setPhoneInput(normalized);
                              }}
                              placeholder="9876543210"
                              className="h-10 w-full rounded-r-xl border border-[#DCE4D5] bg-[#FAFBF8] px-2.5 font-mono text-xs text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#374151]">
                            {t(language, 'sponsorLabel')}
                          </label>
                          <input
                            type="text"
                            value={sponsorInput}
                            onChange={(e) => setSponsorInput(parseSponsorInput(e.target.value))}
                            placeholder="RAHUL-482 or Mobile"
                            className="mt-1 h-10 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-2.5 font-mono text-xs uppercase text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#374151]">
                          {language === 'hi' ? 'पासवर्ड बनाएं *' : 'Create Password *'}
                        </label>
                        <div className="relative mt-1">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder={language === 'hi' ? 'कम से कम 6 अक्षर' : 'Min 6 characters'}
                            className="h-10 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] pl-3 pr-10 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-1 top-0.5 flex h-9 w-9 items-center justify-center text-[#5A7261]"
                            aria-label="Toggle password"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#374151]">
                          Email <span className="font-normal text-[#6B7280]">(Optional)</span>
                        </label>
                        <input
                          type="email"
                          autoComplete="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="Optional — mobile login works either way"
                          className="mt-1 h-10 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-3 text-xs text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                        />
                      </div>
                    </div>
                    )
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div>
                        <p className="text-xs font-semibold text-[#145A1A]">
                          {language === 'hi' ? 'पार्टनर और क्लिनिक लॉगिन' : 'Partner & Clinic Access'}
                        </p>
                        <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#111827]">
                          {t(language, 'loginTitle')}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                          {language === 'hi'
                            ? 'अपना मोबाइल नंबर, Partner ID या ईमेल और पासवर्ड डालें।'
                            : 'Sign in with your Mobile Number, Partner ID, or Email & Password.'}
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#374151]">
                          {language === 'hi' ? 'मोबाइल नंबर, Partner ID या ईमेल *' : 'Mobile Number, Partner ID or Email *'}
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="9876543210 or Partner ID"
                          className="mt-1 h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] px-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#374151]">
                          {language === 'hi' ? 'पासवर्ड *' : 'Password *'}
                        </label>
                        <div className="relative mt-1">
                          <input
                            type={showLoginPassword ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FAFBF8] pl-3 pr-10 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-[#FCFDFA] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center text-[#5A7261]"
                            aria-label="Toggle login password"
                          >
                            {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {!(portalMode === 'signup' && signupReviewMode) && loginError && (
                    <p role="alert" className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {loginError}
                    </p>
                  )}
                </div>

                {!(portalMode === 'signup' && signupReviewMode) && (
                <div className="mt-3.5 space-y-2">
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] px-4 text-xs font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
                  >
                    {portalMode === 'signup' ? (
                      <UserPlus className="h-4 w-4 text-[#FACC15]" />
                    ) : (
                      <KeyRound className="h-4 w-4 text-[#FACC15]" />
                    )}
                    {signingIn
                      ? t(language, 'signingIn')
                      : portalMode === 'signup'
                        ? language === 'hi'
                          ? 'विवरण जांचें और सेव करें'
                          : 'Review Details & Save'
                        : language === 'hi'
                          ? 'लॉगिन करें (Sign In)'
                          : 'Sign In'}
                  </button>
                  {portalMode === 'signin' ? (
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={handleGoogleSignIn}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] px-4 text-xs font-semibold text-[#0F2417] hover:bg-[#E9F0E4] disabled:opacity-60 transition-colors"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#145A1A]" />
                      {t(language, 'signInGoogle')}
                    </button>
                  ) : (
                    <p className="text-center text-[11px] text-[#4B5563]">
                      {language === 'hi'
                        ? 'मोबाइल नंबर और पासवर्ड से किसी भी फोन पर लॉगिन करें।'
                        : 'Log in anytime on any phone with your mobile number & password.'}
                    </p>
                  )}
                </div>
                )}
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
                    <span className="mt-3 flex h-7 w-7 items-center justify-center rounded-full border border-[#CBD5C6] bg-[#EDF1EB] text-[#4B5563]">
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
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#254D32]/95 via-[#254D32]/55 to-transparent p-4 text-white">
                <p className="font-brand text-lg font-black tracking-tight text-[#D8A473]">
                  SandhyaHerbs
                </p>
                <p className="text-[11px] font-semibold tracking-[0.22em] text-[#DCE7DD]">
                  AYURVEDIC WELLNESS · Healthy Body, Happy Life
                </p>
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

        {/* Interactive Joint Care Packages Plan System (Home Page Working Model) */}
        <JointCarePackagesBoard
          onOpenCart={onOpenCart}
          onOpenDeposit={() => onNavigate('dashboard')}
        />

        {/* Authorized Wellness Outlet Franchise Badge & Showcase */}
        <FranchiseBadgeSection onOpenFranchise={() => onNavigate('franchise')} />

        {/* Interactive Clinic Sessions & Herbal Products Storefront */}
        <section id="catalog-section" className="pt-2">
          <div className="flex flex-col gap-4 border-b border-[#DCE4D5] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
                Book Sessions &amp; Shop Herbal Formulations
              </h2>
              <p className="mt-1 text-sm text-[#4B5563]">
                {activeProductsCount === 1
                  ? '1 flagship herbal product is live for sale right now (manual QR/UPI & UTR approval). More products can be enabled anytime.'
                  : `${activeProductsCount} herbal products live for sale with manual QR/UPI & UTR Admin approval and direct ₹ commission.`}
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
              const isService = item.type === 'service';
              const isAvailable = item.inStock && item.stock > 0;
              const showActiveCard = isService || isAvailable;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border transition-transform duration-150 ${
                    showActiveCard
                      ? 'border-[#DCE4D5] bg-[#FCFDFA] hover:-translate-y-0.5'
                      : 'border-[#DCE4D5] bg-[#F2F5EE] opacity-80'
                  }`}
                >
                  <div
                    className={`relative aspect-[4/3] w-full overflow-hidden ${
                      item.imageUrl.includes('complete_joint_care_kit') ? 'bg-[#FAF6EA]' : 'bg-[#E6EDE0]'
                    }`}
                  >
                    <ResilientImage
                      src={item.imageUrl}
                      alt={title}
                      fallbackTitle={title}
                      className={`h-full w-full ${
                        item.imageUrl.includes('complete_joint_care_kit') ? 'object-contain p-2' : 'object-cover'
                      } ${showActiveCard ? '' : 'grayscale-[45%]'}`}
                    />
                    {item.type === 'product' && (
                      <span
                        className={`absolute top-3 left-3 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-bold shadow-xs ${
                          isAvailable
                            ? 'bg-[#145A1A] text-[#FACC15]'
                            : 'bg-[#1F2937]/85 text-white'
                        }`}
                      >
                        {isAvailable ? 'Available Now · Manual UTR' : 'Coming Soon'}
                      </span>
                    )}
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
                      {isService ? (
                        <button
                          type="button"
                          disabled
                          aria-disabled="true"
                          title={
                            language === 'hi'
                              ? 'क्लिनिक स्लॉट बुकिंग अभी बंद है'
                              : 'Clinic slot booking is currently paused'
                          }
                          className="cursor-not-allowed rounded-lg border border-[#D4DDD0] bg-[#EDF1EB] px-4 py-2 text-xs font-medium text-[#6B7280] whitespace-nowrap shrink-0"
                        >
                          {t(language, 'bookSession')}
                        </button>
                      ) : isAvailable ? (
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(item);
                            onOpenCart();
                          }}
                          className="rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-medium text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
                        >
                          {t(language, 'addToCart')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-[#CBD5C6] bg-[#DDE4DA] px-3 py-2 text-xs font-semibold text-[#5B665D] whitespace-nowrap shrink-0"
                        >
                          <Lock className="h-3 w-3" />
                          Coming Soon
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {/* Deep Botanical Forest Footer (#254D32) */}
      <footer className="mt-12 border-t-2 border-[#D8A473] bg-sandhya-banner text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SandhyaBrandLockup />
            <p className="mt-2.5 text-xs text-[#DCE7DD]/90">
              Healthy Body, Happy Life – Your Health, Our Priority! · Mon–Sat 10:00 AM – 7:00 PM
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#193723] p-1">
              {SUPPORTED_LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    language === code ? 'bg-[#D8A473] text-[#173420]' : 'text-[#DCE7DD] hover:text-white'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
