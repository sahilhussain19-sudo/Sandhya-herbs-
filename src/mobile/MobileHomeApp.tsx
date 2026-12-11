import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Flower2,
  GitBranch,
  Hospital,
  KeyRound,
  Layers,
  Leaf,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Smile,
  Stethoscope,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { parseSponsorInput, useApp } from '../core/AppContext';
import { computeRealLevelStats } from '../core/mlmUnlockRules';
import { formatINR, t } from '../core/i18n';
import {
  REFERENCE_HOW_IT_WORKS,
  REFERENCE_PHYSIO_SERVICES,
  REFERENCE_TRUST_PILLARS,
  REFERENCE_WHY_CHOOSE,
} from '../core/referenceSections';
import { HERO_SLIDES } from '../core/seedData';
import { ResilientImage } from '../components/ResilientImage';
import { JointCarePackagesBoard } from '../components/JointCarePackagesBoard';
import { SignupReviewBox } from '../components/SignupCredentialsCard';
import { FranchiseBadgeSection } from '../components/FranchiseBadgeSection';

export type MobileTab = 'home' | 'services' | 'shop' | 'tree' | 'wallet' | 'plan' | 'franchise';

interface MobileHomeAppProps {
  onSelectTab: (tab: MobileTab) => void;
  onOpenCart: () => void;
}

export const MobileHomeApp: React.FC<MobileHomeAppProps> = ({ onSelectTab, onOpenCart }) => {
  const {
    authUser,
    profile,
    genealogyNodes,
    mlmLevels,
    commissions,
    language,
    catalog,
    heroSlides,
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
  const touchStartXRef = useRef<number | null>(null);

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
    if (slidesToDisplay.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slidesToDisplay.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slidesToDisplay.length]);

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

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartXRef.current;
    if (diff > 45) {
      setSlideIdx((prev) => (prev - 1 + slidesToDisplay.length) % slidesToDisplay.length);
    } else if (diff < -45) {
      setSlideIdx((prev) => (prev + 1) % slidesToDisplay.length);
    }
    touchStartXRef.current = null;
  };

  const handleLogin = async (e: React.FormEvent) => {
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

  const handleConfirmMobileSignup = async () => {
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

  const handleBookService = (catalogId: string) => {
    const match = catalog.find((c) => c.id === catalogId);
    if (match) {
      addToCart(match);
      onOpenCart();
    } else {
      onSelectTab('services');
    }
  };

  const trustIcons = [Leaf, UserCheck, ShieldCheck, Flower2];
  const howItWorksIcons = [CalendarCheck, Hospital, Stethoscope, ClipboardCheck, Smile];

  return (
    <div className="bg-[#FAFBF8] pb-6">
      {/* Appointment & Center Bar */}
      <section className="border-b border-[#E6EBE1] bg-[#FAFBF8] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="h-4 w-4 shrink-0 text-[#145A1A]" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold text-[#111827]">Our Center</p>
              <p className="truncate text-[9.5px] text-[#4B5563]">Dhanbad, Jharkhand</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('services')}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#145A1A] px-2.5 text-[10.5px] font-semibold text-white active:scale-[0.98]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#FACC15]" />
            <span className="leading-tight text-left">
              Book
              <br />
              Appointment
            </span>
          </button>
        </div>
      </section>

      {/* Edge-to-Edge Full-Width Hero Section matching Reference */}
      <section
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full overflow-hidden bg-[#FCFDFA]"
      >
        <div className="relative min-h-[208px] w-full">
          <ResilientImage
            src={activeSlide.imageUrl}
            alt={slideTitle}
            fallbackTitle={slideTitle}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />

          <div
            className={`absolute inset-0 ${
              safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                ? 'bg-gradient-to-r from-[#FCFDFA]/88 via-[#FCFDFA]/42 to-transparent'
                : 'bg-gradient-to-r from-[#0A3D12]/90 via-[#145A1A]/68 to-transparent'
            }`}
          />

          <div className="relative z-10 flex min-h-[208px] flex-col justify-between px-3 pt-2.5 pb-2">
            <div className="max-w-[58%]">
              <p
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[8.5px] font-semibold leading-tight ${
                  safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                    ? 'border border-[#DCE5D5] bg-[#FCFDFA]/95 text-[#1B4323] shadow-2xs'
                    : 'bg-[#0A3D12]/70 text-[#FACC15]'
                }`}
              >
                <Leaf className="h-2.5 w-2.5 shrink-0 text-[#145A1A]" />
                <span>{slideTag}</span>
              </p>

              {safeSlideIdx === 0 && language !== 'hi' && activeSlide.id === 'slide-clinic' ? (
                <h1 className="mt-1.5 font-display text-[17px] font-bold leading-tight text-[#111827]">
                  Heal <span className="text-[#145A1A]">•</span> Move <span className="text-[#145A1A]">•</span>{' '}
                  Recover
                  <span className="block font-display text-[22px] font-bold italic leading-none text-[#145A1A]">
                    Naturally
                  </span>
                </h1>
              ) : (
                <h1
                  style={{ textWrap: 'balance' }}
                  className={`mt-1.5 font-display text-[17px] font-bold leading-tight ${
                    safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                      ? 'text-[#111827]'
                      : 'text-white'
                  }`}
                >
                  {slideTitle}
                </h1>
              )}

              <p
                className={`mt-1 text-[9.5px] leading-tight font-medium ${
                  safeSlideIdx === 0 || ['slide-knee-pain', 'slide-back-pain', 'slide-neck-shoulder'].includes(activeSlide.id)
                    ? 'text-[#1F2937]'
                    : 'text-[#ECFDF5]'
                }`}
              >
                {slideDesc}
              </p>

              <div className="mt-2 flex max-w-[188px] flex-col gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onSelectTab(
                      activeSlide.filterTarget === 'tree'
                        ? 'tree'
                        : activeSlide.filterTarget === 'plan'
                          ? 'plan'
                          : activeSlide.filterTarget === 'product'
                            ? 'shop'
                            : 'services',
                    )
                  }
                  className="inline-flex h-8 items-center justify-between gap-1.5 rounded-lg bg-[#145A1A] px-2.5 text-[10px] font-semibold text-white shadow-xs active:scale-[0.98]"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Calendar className="h-3 w-3 shrink-0" />
                    <span className="truncate">{slideCta}</span>
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab('shop')}
                  className="inline-flex h-8 items-center justify-between gap-1.5 rounded-lg border border-[#145A1A]/40 bg-[#FCFDFA]/95 px-2.5 text-[10px] font-semibold text-[#111827] active:scale-[0.98]"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <ShoppingCart className="h-3 w-3 shrink-0 text-[#145A1A]" />
                    <span className="truncate">Explore Wellness Store</span>
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-[#145A1A]" />
                </button>
              </div>
            </div>

            {/* Dynamic Slider Dots at Bottom Center */}
            <div className="mt-1.5 flex items-center justify-center gap-1.5">
              {slidesToDisplay.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === safeSlideIdx
                      ? 'w-2.5 bg-[#145A1A]'
                      : safeSlideIdx === 0
                        ? 'w-2 bg-[#CBD5E1]'
                        : 'w-2 bg-white/45'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Trust Strip matching Reference */}
      <section className="mx-2 mt-2 rounded-xl border border-[#E4EAE0] bg-[#F4F7F0] px-1 py-2.5">
        <div className="grid grid-cols-4 divide-x divide-[#DCE4D5]">
          {REFERENCE_TRUST_PILLARS.map((pillar, index) => {
            const Icon = trustIcons[index];
            const label =
              language === 'hi' ? pillar.labelHi : language === 'hg' ? pillar.labelHg : pillar.labelEn;
            return (
              <div key={pillar.id} className="flex flex-col items-center px-1 text-center">
                <Icon className="h-5 w-5 text-[#145A1A]" />
                <span className="mt-1 text-[9.5px] font-semibold leading-tight text-[#111827]">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Our Physiotherapy Services — Exact 5-Column Card Row matching Reference */}
      <section className="mt-3.5 px-2">
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-1.5">
            <Leaf className="h-4 w-4 text-[#145A1A] -scale-x-100" />
            <h2 className="font-display text-[17px] font-bold text-[#111827]">
              Our Physiotherapy Services
            </h2>
            <Leaf className="h-4 w-4 text-[#145A1A]" />
          </div>
          <p className="mt-0.5 text-[10.5px] text-[#374151]">
            Advanced Treatment for Pain Relief, Mobility &amp; Recovery
          </p>
        </div>

        <div className="mt-2.5 grid grid-cols-5 gap-1.5">
          {REFERENCE_PHYSIO_SERVICES.map((svc) => {
            const title = language === 'hi' ? svc.titleHi : svc.title;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => handleBookService(svc.catalogId)}
                className="flex min-h-[112px] flex-col overflow-hidden rounded-lg border border-[#E2E8DD] bg-[#F7F9F4] text-center shadow-2xs active:scale-[0.97]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#E6EDE0]">
                  <ResilientImage
                    src={svc.imageUrl}
                    alt={title}
                    fallbackTitle={title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col items-center justify-between px-1 py-1.5">
                  <p className="line-clamp-2 text-[9px] font-bold leading-tight text-[#111827]">
                    {title}
                  </p>
                  <span className="mt-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#145A1A] text-white">
                    <ArrowRight className="h-2.5 w-2.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Authentic Ayurvedic Products for Daily Wellness — Edge-to-Edge Banner */}
      <section className="relative mt-4 w-full overflow-hidden border-y border-[#E6EBE1] bg-[#FCFDFA]">
        <div className="relative min-h-[148px] w-full">
          <ResilientImage
            src="/src/assets/images/banner_ayurveda_ref_1795795015892.jpg"
            alt="Authentic Ayurvedic Products for Daily Wellness"
            fallbackTitle="Authentic Ayurvedic Products"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="relative z-10 mx-auto flex min-h-[148px] max-w-[54%] flex-col items-center justify-center py-3 text-center">
            <h2 className="font-display text-[13px] font-bold leading-tight text-[#111827]">
              Authentic Ayurvedic Products for Daily Wellness
            </h2>
            <p className="mt-1 text-[9.5px] leading-snug text-[#374151]">
              Pure, Herbal &amp; Effective Formulations for Pain Relief, Joint Care, Immunity and Overall Health.
            </p>
            <button
              type="button"
              onClick={() => onSelectTab('shop')}
              className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#145A1A] px-3.5 text-[10.5px] font-semibold text-white active:scale-[0.98]"
            >
              Shop Now
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </section>

      {/* Why Choose Sandhya Herbs? — Side-by-Side 2 Columns matching Reference */}
      <section className="mx-2 mt-3 rounded-xl border border-[#E4EAE0] bg-[#F7F9F4] p-2.5">
        <div className="grid grid-cols-2 items-center gap-2.5">
          <div className="relative aspect-[16/11] w-full overflow-hidden rounded-lg border border-[#DCE4D5] bg-[#E6EDE0]">
            <ResilientImage
              src="/src/assets/images/clinic_reception_ref_1795795016083.jpg"
              alt="Sandhya Herbs Ayurveda & Physiotherapy Center"
              fallbackTitle="Sandhya Herbs Center"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#254D32]/95 via-[#254D32]/55 to-transparent px-2 py-1.5 text-white">
              <p className="font-brand text-[10.5px] font-black text-[#D8A473]">SandhyaHerbs</p>
              <p className="text-[7px] font-semibold tracking-[0.22em] text-[#DCE7DD]">AYURVEDIC WELLNESS</p>
            </div>
          </div>

          <div>
            <h2 className="font-display text-[12.5px] font-bold leading-tight text-[#111827]">
              Why Choose Sandhya Herbs?
            </h2>
            <ul className="mt-1.5 space-y-1">
              {REFERENCE_WHY_CHOOSE.map((point) => (
                <li key={point} className="flex items-start gap-1 text-[9.5px] font-medium leading-tight text-[#1F2937]">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#145A1A]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How It Works — 5 Horizontal Steps with Dotted Line matching Reference */}
      <section className="mt-3.5 px-2 pb-2">
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-1.5">
            <Leaf className="h-4 w-4 text-[#145A1A] -scale-x-100" />
            <h2 className="font-display text-[16px] font-bold text-[#111827]">How It Works</h2>
            <Leaf className="h-4 w-4 text-[#145A1A]" />
          </div>
        </div>

        <div className="relative mt-2.5 grid grid-cols-5 gap-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[10%] right-[10%] top-[18px] border-t-2 border-dotted border-[#86AE7E]"
          />
          {REFERENCE_HOW_IT_WORKS.map((item) => {
            const StepIcon = howItWorksIcons[item.step - 1];
            return (
              <div key={item.step} className="relative z-10 flex flex-col items-center text-center">
                <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#CBE0BD] bg-[#EBF4E4] text-[#145A1A]">
                  <StepIcon className="h-4 w-4" />
                  <span className="absolute -bottom-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#145A1A] font-mono text-[8.5px] font-bold text-white">
                    {item.step}
                  </span>
                </div>
                <span className="mt-1.5 text-[9px] font-semibold leading-tight text-[#111827]">
                  {item.title}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Joint Care Packages Plan System (Home Page Working Model) */}
      <div className="mx-1.5 mt-3.5">
        <JointCarePackagesBoard
          compact
          onOpenCart={onOpenCart}
          onOpenDeposit={() => onSelectTab('wallet')}
        />
      </div>

      {/* Authorized Wellness Outlet Franchise Badge & Showcase */}
      <FranchiseBadgeSection compact onOpenFranchise={() => onSelectTab('franchise')} />

      {/* Member & Partner Login Portal (below reference sections for instant member access) */}
      <section className="mx-2 mt-3 rounded-xl border border-[#DCE4D5] bg-[#F7F9F4] p-3.5">
        {authUser && profile ? (
          <div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-[#145A1A]">{t(language, 'welcomeBack')}</p>
                <h2 className="text-sm font-bold text-[#111827]">{profile.displayName}</h2>
                <p className="font-mono text-[11px] text-[#4B5563]">
                  {profile.memberCode} · {profile.rank}
                </p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                aria-label={t(language, 'signOut')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] text-[#374151]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] p-2.5">
                <p className="text-[10px] text-[#4B5563]">{t(language, 'walletBalance')}</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#111827] tabular-nums">
                  {formatINR(profile.walletBalance)}
                </p>
              </div>
              <div className="rounded-lg border border-[#DCE4D5] bg-[#EBF4E4] p-2.5">
                <p className="text-[10px] text-[#145A1A]">{t(language, 'personalSales')}</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#145A1A] tabular-nums">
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
                <div className="mt-2.5 rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-[#145A1A]">My Team &amp; Referrals</span>
                    <button
                      type="button"
                      onClick={async () => {
                        setSyncingTeam(true);
                        await refreshWorkspace();
                        setSyncingTeam(false);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#DCE4D5] bg-[#F4F7F0] px-2 py-0.5 text-[10px] font-medium text-[#374151]"
                    >
                      <RefreshCw className={`h-2.5 w-2.5 ${syncingTeam ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded bg-[#F4F7F0] px-1.5 py-1">
                      <p className="text-[9px] text-[#4B5563]">Direct / Team</p>
                      <p className="font-mono text-xs font-bold text-[#111827] tabular-nums">
                        {directNodes.length} / {totalTeam}
                      </p>
                    </div>
                    <div className="rounded bg-emerald-50 px-1.5 py-1">
                      <p className="text-[9px] text-emerald-800">Active</p>
                      <p className="font-mono text-xs font-bold text-emerald-800 tabular-nums">
                        {totalActive}
                      </p>
                    </div>
                    <div className="rounded bg-amber-50 px-1.5 py-1">
                      <p className="text-[9px] text-amber-800">Non-Active</p>
                      <p className="font-mono text-xs font-bold text-amber-800 tabular-nums">
                        {totalNonActive}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSelectTab('tree')}
                className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] text-xs font-semibold text-[#111827]"
              >
                <GitBranch className="h-3.5 w-3.5 text-[#145A1A]" />
                Genealogy Tree
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('wallet')}
                className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#145A1A] text-xs font-semibold text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                Member Wallet
              </button>
            </div>

            <button
              type="button"
              onClick={() => onSelectTab('plan')}
              className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#DCE4D5] bg-[#FCFDFA] text-xs font-semibold text-[#145A1A]"
            >
              <Layers className="h-3.5 w-3.5 text-[#145A1A]" />
              {t(language, 'openMlmPlan')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#E9EFE2] p-1">
              <button
                type="button"
                onClick={() => {
                  setPortalMode('signin');
                  setSignupReviewMode(false);
                  setLoginError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                  portalMode === 'signin' ? 'bg-[#145A1A] text-white' : 'text-[#374151]'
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
                className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                  portalMode === 'signup' ? 'bg-[#145A1A] text-white' : 'text-[#374151]'
                }`}
              >
                {t(language, 'signUp')}
              </button>
            </div>

            {portalMode === 'signup' ? (
              signupReviewMode ? (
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
                  onConfirmSave={() => void handleConfirmMobileSignup()}
                />
              ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#111827]">{t(language, 'createAccount')}</h2>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup', sponsorInput)}
                    className="min-h-[36px] text-xs font-semibold text-[#145A1A] underline underline-offset-2"
                  >
                    {language === 'hi' ? 'किसी और को जोड़ें' : 'Register Team Member'}
                  </button>
                </div>
                {sponsorInput.trim() && (
                  <p
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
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
                        : `Referral Code Applied: ${parseSponsorInput(sponsorInput)}`}
                  </p>
                )}
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder={`${t(language, 'fullNameLabel')} *`}
                  className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] px-3.5 text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                />
                <div className="flex">
                  <span className="inline-flex h-11 items-center rounded-l-xl border border-r-0 border-[#DCE4D5] bg-[#EEF3E8] px-2.5 font-mono text-xs font-semibold text-[#1B4323]">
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
                    placeholder={`${t(language, 'mobileLabel')} *`}
                    className="h-11 w-full rounded-r-xl border border-[#DCE4D5] bg-[#FCFDFA] px-3 font-mono text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                  />
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={language === 'hi' ? 'पासवर्ड बनाएं (कम से कम 6 अक्षर) *' : 'Create Password (min 6 chars) *'}
                    className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] pl-3.5 pr-11 text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1 top-0.5 flex h-10 w-10 items-center justify-center text-[#5A7261]"
                    aria-label="Toggle password"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={sponsorInput}
                    onChange={(e) => setSponsorInput(parseSponsorInput(e.target.value))}
                    placeholder={language === 'hi' ? 'रेफरल कोड / मोबाइल नंबर' : 'Sponsor ID (RAHUL-482) or Mobile'}
                    className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] px-3.5 font-mono text-xs uppercase text-[#111827] focus:border-[#145A1A] focus:outline-none"
                  />
                  <input
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={language === 'hi' ? 'ईमेल (वैकल्पिक)' : 'Email (Optional)'}
                    className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] px-3.5 text-xs text-[#111827] focus:border-[#145A1A] focus:outline-none"
                  />
                </div>
              </div>
              )
            ) : (
              <div className="space-y-2.5">
                <h2 className="text-sm font-bold text-[#111827]">{t(language, 'loginTitle')}</h2>
                <p className="text-xs text-[#4B5563]">
                  {language === 'hi'
                    ? 'मोबाइल नंबर, Partner ID या ईमेल और पासवर्ड डालें।'
                    : 'Enter registered Mobile Number, Partner ID, or Email & Password.'}
                </p>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder={language === 'hi' ? 'मोबाइल नंबर, Partner ID या ईमेल *' : 'Mobile, Partner ID or Email *'}
                  className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] px-3.5 text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                />
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={language === 'hi' ? 'पासवर्ड *' : 'Password *'}
                    className="h-11 w-full rounded-xl border border-[#DCE4D5] bg-[#FCFDFA] pl-3.5 pr-11 text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute right-1 top-0.5 flex h-10 w-10 items-center justify-center text-[#5A7261]"
                    aria-label="Toggle login password"
                  >
                    {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {!(portalMode === 'signup' && signupReviewMode) && loginError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {loginError}
              </p>
            )}

            {!(portalMode === 'signup' && signupReviewMode) && (
            <button
              type="submit"
              disabled={signingIn}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white active:scale-[0.98] disabled:opacity-60"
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
            )}

            {portalMode === 'signin' && (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] text-xs font-semibold text-[#0F2417] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4 text-[#145A1A]" />
                {t(language, 'signInGoogle')}
              </button>
            )}
          </form>
        )}
      </section>
    </div>
  );
};
