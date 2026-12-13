import { and, count, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  catalog,
  franchiseDistricts,
  franchiseLevels,
  genealogyNodes,
  heroSlides,
  jointCarePackages,
  mlmLevels,
  monthlyReports,
  notifications,
  rankRewards,
  systemConfig,
  users,
} from './schema.ts';
import { JOINT_CARE_PACKAGES } from '../core/jointCarePackages.ts';
import { syncUsersToGenealogyNodes } from './users.ts';

let seedPromise: Promise<void> | null = null;

const SEED_SYSTEM_CONFIG = {
  id: 'default',
  directRatePct: 12,
  clinicCashbackPct: 5,
  minPayoutAmount: 500,
  minDepositAmount: 100,
  companyUpiId: 'sandhyaherbs@sbi',
  companyBankName: 'State Bank of India',
  companyAccountName: 'Sandhya Herbs Wellness Centre',
  companyAccountNumber: '394810294810',
  companyIfsc: 'SBIN0004128',
  depositQrUrl: '',
  idActivationFeeInr: 1500,
  franchisePackageFeeInr: 500000,
  franchiseOutlookImageUrl: '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png',
  updatedBy: 'system',
};

const SEED_SANDHYAHERBS_PRODUCTS = [
  {
    id: 'prd-complete-joint-care-kit',
    type: 'product',
    title: 'SANDHYAHERBS Complete Joint Care Kit',
    titleHi: 'संध्याहर्ब्स कम्प्लीट जॉइंट केयर किट',
    subtitle:
      '2-in-1 kit: Joint Relief Oil (16 herbs) + Pure Gond Siyaah Row (100g) for inside-out joint relief and daily strength.',
    subtitleHi:
      '2-इन-1 किट: जॉइंट रिलीफ ऑयल (16 जड़ी-बूटियाँ) + शुद्ध गोंद सियाह (100g) जोड़ों के दर्द और अंदरूनी मजबूती के लिए।',
    category: 'Joint Care Kit',
    price: 1499,
    directCommission: 180,
    stock: 250,
    imageUrl: '/assets/products/complete_joint_care_kit.png',
    inStock: true,
  },
  {
    id: 'prd-joint-relief-oil',
    type: 'product',
    title: 'SANDHYAHERBS Joint Relief Oil (50ml · 16 Herbs)',
    titleHi: 'संध्याहर्ब्स जॉइंट रिलीफ ऑयल (50ml · 16 जड़ी-बूटियाँ)',
    subtitle:
      'Fast-absorbing herbal massage oil with Neelgiri, Ashwagandha, Devdaru, Jatamansi & Sesame Oil for knee, back and shoulder comfort.',
    subtitleHi:
      'नीलगिरी, अश्वगंधा, देवदारू, जटामांसी व तिल के तेल से बना मसाज ऑयल, घुटने, कमर और कंधे के दर्द में तुरंत आराम के लिए।',
    category: 'Joint Relief Oil',
    price: 799,
    directCommission: 96,
    stock: 200,
    imageUrl: '/assets/products/joint_relief_oil.jpg',
    inStock: true,
  },
  {
    id: 'prd-gond-siyaah-row',
    type: 'product',
    title: 'SANDHYAHERBS Gond Siyaah Row (100g Pure Kala Gond)',
    titleHi: 'संध्याहर्ब्स गोंद सियाह रो (100g शुद्ध काला गोंद)',
    subtitle:
      'Traditional Ayurvedic internal strength supplement (Pure Kala Gond) for long-term bone nourishment and joint flexibility.',
    subtitleHi:
      'हड्डियों के पोषण और जोड़ों के लचीलेपन के लिए शुद्ध आयुर्वेदिक काला गोंद (गोंद सियाह) 100g पैक।',
    category: 'Herbal Supplement',
    price: 899,
    directCommission: 108,
    stock: 200,
    imageUrl: '/assets/products/pure_kala_gond_powder.jpg',
    inStock: true,
  },
];

const SEED_CATALOG = [
  ...SEED_SANDHYAHERBS_PRODUCTS,
  {
    id: 'svc-spine-decompression',
    type: 'service',
    title: 'Spinal Decompression & Posture Rehab',
    titleHi: 'स्पाइनल डीकम्प्रेशन और पोस्चर रिहैब',
    subtitle: '45-min clinician-led lumbar & cervical traction protocol with posture assessment.',
    subtitleHi: '45 मिनट का लम्बर और सर्वाइकल ट्रैक्शन एवं पोस्चर मूल्यांकन सत्र।',
    category: 'Clinic Session',
    price: 1800,
    directCommission: 220,
    durationMin: 45,
    stock: 99,
    imageUrl: '/src/assets/images/hero_physio_clinic_1795497438438.jpg',
    inStock: true,
  },
  {
    id: 'svc-sports-rehab',
    type: 'service',
    title: 'Sports Injury & Joint Mobilization',
    titleHi: 'स्पोर्ट्स इंजरी और जॉइंट मोबिलाइजेशन',
    subtitle: 'Targeted knee, shoulder, and ligament recovery program with dry needling option.',
    subtitleHi: 'घुटने, कंधे और लिगामेंट रिकवरी के लिए विशेषज्ञ फिजियोथेरेपी।',
    category: 'Clinic Session',
    price: 1400,
    directCommission: 150,
    durationMin: 40,
    stock: 99,
    imageUrl: '/src/assets/images/hero_wellness_network_1795497439863.jpg',
    inStock: true,
  },
  {
    id: 'svc-laser-electro',
    type: 'service',
    title: 'Laser & Ultrasound Electrotherapy',
    titleHi: 'लेजर और अल्ट्रासाउंड इलेक्ट्रोथेरेपी',
    subtitle: 'Deep tissue inflammation reduction and nerve pain relief session.',
    subtitleHi: 'गहरे ऊतकों की सूजन और नसों के दर्द में त्वरित राहत।',
    category: 'Clinic Session',
    price: 1200,
    directCommission: 120,
    durationMin: 30,
    stock: 99,
    imageUrl: '/src/assets/images/hero_therapy_devices_1795497438826.jpg',
    inStock: true,
  },
];

const DEMO_PRODUCT_IDS = [
  'prd-tens-ems-pro',
  'prd-lumbar-traction',
  'prd-herbal-recovery',
];

const DEMO_GENEALOGY_UIDS = [
  'kc-root-director',
  'kc-node-left-1',
  'kc-node-right-1',
  'kc-node-left-1a',
  'kc-node-left-1b',
  'kc-node-right-1a',
  'kc-node-right-1b',
];

const SEED_HERO_SLIDES = [
  {
    id: 'slide-clinic',
    order: 1,
    active: true,
    imageUrl: '/src/assets/images/hero_ref_clone_1795795014928.jpg',
    tagEn: 'Physiotherapy + Ayurveda = Complete Healing',
    tagHi: 'फिजियोथेरेपी + आयुर्वेद = संपूर्ण उपचार',
    tagHg: 'Physiotherapy + Ayurveda = Complete Healing',
    titleEn: 'Heal • Move • Recover Naturally',
    titleHi: 'प्राकृतिक रूप से स्वस्थ और सक्रिय बनें',
    titleHg: 'Heal • Move • Recover Naturally',
    descEn:
      'Expert Physiotherapy Care with Authentic Ayurveda for Pain Relief, Better Mobility and a Healthier Life.',
    descHi:
      'दर्द से राहत, बेहतर गतिशीलता और स्वस्थ जीवन के लिए प्रमाणित फिजियोथेरेपी और प्रामाणिक आयुर्वेदिक देखभाल।',
    descHg:
      'Expert Physiotherapy Care with Authentic Ayurveda for Pain Relief, Better Mobility and a Healthier Life.',
    ctaEn: 'Book Physiotherapy Session',
    ctaHi: 'फिजियोथेरेपी सेशन बुक करें',
    ctaHg: 'Book Physiotherapy Session',
    filterTarget: 'service',
  },
  {
    id: 'slide-knee-pain',
    order: 2,
    active: true,
    imageUrl: '/src/assets/images/hero_knee_pain_rehab_1795938257631.jpg',
    tagEn: 'Knee Pain & Arthritis Rehab',
    tagHi: 'घुटने का दर्द व गठिया उपचार',
    tagHg: 'Knee Pain & Arthritis Rehab',
    titleEn: 'Lasting Relief from Knee Pain & Stiffness',
    titleHi: 'घुटनों के दर्द और जकड़न से प्राकृतिक राहत',
    titleHg: 'Lasting Relief from Knee Pain & Stiffness',
    descEn:
      'Targeted knee joint mobilization, herbal anti-inflammatory oil therapy, and muscle strengthening without surgery.',
    descHi:
      'बिना ऑपरेशन घुटनों के दर्द, सूजन और चलने में परेशानी का प्रमाणित फिजियोथेरेपी व आयुर्वेदिक इलाज।',
    descHg:
      'Targeted knee joint mobilization, herbal anti-inflammatory oil therapy, and muscle strengthening without surgery.',
    ctaEn: 'Book Knee Rehab Session',
    ctaHi: 'घुटने के दर्द का सेशन बुक करें',
    ctaHg: 'Book Knee Rehab Session',
    filterTarget: 'service',
  },
  {
    id: 'slide-back-pain',
    order: 3,
    active: true,
    imageUrl: '/src/assets/images/hero_back_pain_therapy_1795938258843.jpg',
    tagEn: 'Back Pain & Sciatica Care',
    tagHi: 'कमर दर्द और साइटिका उपचार',
    tagHg: 'Back Pain & Sciatica Care',
    titleEn: 'Spine Alignment & Lower Back Pain Recovery',
    titleHi: 'कमर दर्द, स्लिप डिस्क और रीढ़ की हड्डी का संपूर्ण इलाज',
    titleHg: 'Spine Alignment & Lower Back Pain Recovery',
    descEn:
      'Clinical lumbar decompression, posture correction, and deep botanical recovery balm for chronic back & nerve pain.',
    descHi:
      'लम्बर डीकम्प्रेशन, पोस्चर सुधार और हर्बल रिकवरी बाम से कमर दर्द व साइटिका से आराम।',
    descHg:
      'Clinical lumbar decompression, posture correction, and deep botanical recovery balm for chronic back & nerve pain.',
    ctaEn: 'Book Spine & Back Session',
    ctaHi: 'कमर दर्द सेशन बुक करें',
    ctaHg: 'Book Spine & Back Session',
    filterTarget: 'service',
  },
  {
    id: 'slide-neck-shoulder',
    order: 4,
    active: true,
    imageUrl: '/src/assets/images/hero_joint_shoulder_care_1795938258358.jpg',
    tagEn: 'Neck, Shoulder & Potli Therapy',
    tagHi: 'गर्दन, कंधे और पोटली थेरेपी',
    tagHg: 'Neck, Shoulder & Potli Therapy',
    titleEn: 'Cervical, Frozen Shoulder & Muscle Relief',
    titleHi: 'सर्वाइकल, फ्रोजन शोल्डर और मांसपेशियों के दर्द में राहत',
    titleHg: 'Cervical, Frozen Shoulder & Muscle Relief',
    descEn:
      'Warm Ayurvedic herbal potli massage paired with precision physiotherapy to restore pain-free neck & shoulder movement.',
    descHi:
      'आयुर्वेदिक हर्बल पोटली मसाज और विशेषज्ञ फिजियोथेरेपी द्वारा गर्दन व कंधे की जकड़न से छुटकारा।',
    descHg:
      'Warm Ayurvedic herbal potli massage paired with precision physiotherapy to restore pain-free neck & shoulder movement.',
    ctaEn: 'Explore Pain Relief Care',
    ctaHi: 'थेरेपी सेवाएं देखें',
    ctaHg: 'Explore Pain Relief Care',
    filterTarget: 'service',
  },
  {
    id: 'slide-products',
    order: 5,
    active: true,
    imageUrl: '/src/assets/images/hero_therapy_devices_1795497438826.jpg',
    tagEn: 'Authentic Ayurvedic Formulations',
    tagHi: 'प्रामाणिक आयुर्वेदिक उत्पाद',
    tagHg: 'Authentic Ayurvedic Formulations',
    titleEn: 'Natural Joint Care & Pain Relief Essentials',
    titleHi: 'प्राकृतिक जॉइंट केयर और दर्द निवारण उत्पाद',
    titleHg: 'Natural Joint Care & Pain Relief Essentials',
    descEn:
      'Complete Joint Care Kit, Joint Relief Oil (16 herbs), and Pure Gond Siyaah Row with direct Rupee commission on every order.',
    descHi:
      'कम्प्लीट जॉइंट केयर किट, जॉइंट रिलीफ ऑयल (16 जड़ी-बूटियाँ) और शुद्ध गोंद सियाह रो हर ऑर्डर पर सीधे ₹ कमीशन के साथ।',
    descHg:
      'Complete Joint Care Kit, Joint Relief Oil (16 herbs), and Pure Gond Siyaah Row with direct Rupee commission on every order.',
    ctaEn: 'Explore Products',
    ctaHi: 'उत्पाद देखें',
    ctaHg: 'Explore Products',
    filterTarget: 'product',
  },
  {
    id: 'slide-network',
    order: 6,
    active: true,
    imageUrl: '/src/assets/images/hero_wellness_network_1795497439863.jpg',
    tagEn: 'Wellness Partner Network',
    tagHi: 'वेलनेस पार्टनर नेटवर्क',
    tagHg: 'Wellness Partner Network',
    titleEn: 'Build Your Physiotherapy & Wellness Organization',
    titleHi: 'अपना फिजियोथेरेपी और वेलनेस नेटवर्क बनाएं',
    titleHg: 'Build Your Physiotherapy & Wellness Organization',
    descEn:
      'Real-time referral genealogy tree, direct Rupee commissions, clinic cashback, and monthly payout settlements.',
    descHi:
      'रियल-टाइम रेफरल जीनियोलॉजी ट्री, सीधा ₹ कमीशन, क्लिनिक कैशबैक और मासिक पेआउट ट्रैकिंग।',
    descHg:
      'Real-time referral genealogy tree, direct Rupee commissions, clinic cashback, and monthly payout settlements.',
    ctaEn: 'Open Member Tree',
    ctaHi: 'मेंबर ट्री खोलें',
    ctaHg: 'Open Member Tree',
    filterTarget: 'tree',
  },
];

const SEED_MLM_LEVELS = [
  { id: 'level-1', level: 1, tierLabel: 'Direct Sponsor Level', tierLabelHi: 'लेवल 1 (सीधा रेफरल)', commissionRatePct: 12, requiredDirects: 0, unlockRequirement: '0 Directs Required (Open)', unlockRequirementHi: '0 डायरेक्ट जरूरी (तुरंत खुला)' },
  { id: 'level-2', level: 2, tierLabel: 'Partner Network Level 2', tierLabelHi: 'लेवल 2 (टीम पार्टनर)', commissionRatePct: 6, requiredDirects: 1, unlockRequirement: '1 Direct Referral', unlockRequirementHi: '1 डायरेक्ट रेफरल' },
  { id: 'level-3', level: 3, tierLabel: 'Team Builder Level 3', tierLabelHi: 'लेवल 3 (टीम बिल्डर)', commissionRatePct: 4, requiredDirects: 2, unlockRequirement: '2 Direct Referrals', unlockRequirementHi: '2 डायरेक्ट रेफरल' },
  { id: 'level-4', level: 4, tierLabel: 'Silver Wellness Level 4', tierLabelHi: 'लेवल 4 (सिल्वर वेलनेस)', commissionRatePct: 3, requiredDirects: 3, unlockRequirement: '3 Direct Referrals', unlockRequirementHi: '3 डायरेक्ट रेफरल' },
  { id: 'level-5', level: 5, tierLabel: 'Senior Advisor Level 5', tierLabelHi: 'लेवल 5 (सीनियर एडवाइजर)', commissionRatePct: 2.5, requiredDirects: 4, unlockRequirement: '4 Direct Referrals', unlockRequirementHi: '4 डायरेक्ट रेफरल' },
  { id: 'level-6', level: 6, tierLabel: 'Gold Clinic Leader Level 6', tierLabelHi: 'लेवल 6 (गोल्ड क्लिनिक लीडर)', commissionRatePct: 2, requiredDirects: 5, unlockRequirement: '5 Direct Referrals', unlockRequirementHi: '5 डायरेक्ट रेफरल' },
  { id: 'level-7', level: 7, tierLabel: 'Regional Mentor Level 7', tierLabelHi: 'लेवल 7 (रीजनल मेंटर)', commissionRatePct: 1.75, requiredDirects: 6, unlockRequirement: '6 Direct Referrals', unlockRequirementHi: '6 डायरेक्ट रेफरल' },
  { id: 'level-8', level: 8, tierLabel: 'Platinum Director Level 8', tierLabelHi: 'लेवल 8 (प्लैटिनम डायरेक्टर)', commissionRatePct: 1.5, requiredDirects: 7, unlockRequirement: '7 Direct Referrals', unlockRequirementHi: '7 डायरेक्ट रेफरल' },
  { id: 'level-9', level: 9, tierLabel: 'Emerald Ambassador Level 9', tierLabelHi: 'लेवल 9 (एमरल्ड एंबेसडर)', commissionRatePct: 1.25, requiredDirects: 8, unlockRequirement: '8 Direct Referrals', unlockRequirementHi: '8 डायरेक्ट रेफरल' },
  { id: 'level-10', level: 10, tierLabel: 'Diamond Crown Level 10', tierLabelHi: 'लेवल 10 (डायमंड क्राउन)', commissionRatePct: 1, requiredDirects: 10, unlockRequirement: '10 Direct Referrals', unlockRequirementHi: '10 डायरेक्ट रेफरल' },
];

const SEED_RANK_REWARDS = [
  { id: 'rank-level-3', order: 1, levelLabel: 'Level 3', rankName: 'Foundation', minTeamSales: 0, minDirectReferrals: 2, rewardTitle: 'Monthly allowance ₹2,000 (for 6 months)', rewardTitleHi: 'मासिक भत्ता ₹2,000 (6 महीने तक)', rewardBonusInr: 2000, allowanceMonths: 6, royaltyPct: 0, active: true },
  { id: 'rank-level-4', order: 2, levelLabel: 'Level 4', rankName: 'Growth', minTeamSales: 0, minDirectReferrals: 3, rewardTitle: 'Monthly allowance ₹5,000 (for 6 months)', rewardTitleHi: 'मासिक भत्ता ₹5,000 (6 महीने तक)', rewardBonusInr: 5000, allowanceMonths: 6, royaltyPct: 0, active: true },
  { id: 'rank-level-5', order: 3, levelLabel: 'Level 5', rankName: 'Scale', minTeamSales: 0, minDirectReferrals: 4, rewardTitle: 'Monthly allowance ₹8,000 (for 6 months) + 0.5% Company Turnover Royalty', rewardTitleHi: 'मासिक भत्ता ₹8,000 (6 महीने) + 0.5% कंपनी टर्नओवर रॉयल्टी', rewardBonusInr: 8000, allowanceMonths: 6, royaltyPct: 0.5, active: true },
  { id: 'rank-level-6', order: 4, levelLabel: 'Level 6', rankName: 'Peak Performance', minTeamSales: 0, minDirectReferrals: 5, rewardTitle: 'Monthly allowance ₹10,000 (for 6 months) + 1% Company Turnover Royalty', rewardTitleHi: 'मासिक भत्ता ₹10,000 (6 महीने) + 1% कंपनी टर्नओवर रॉयल्टी', rewardBonusInr: 10000, allowanceMonths: 6, royaltyPct: 1, active: true },
  { id: 'rank-level-7', order: 5, levelLabel: 'Level 7', rankName: 'Achiever', minTeamSales: 0, minDirectReferrals: 6, rewardTitle: 'Monthly allowance ₹15,000 (for 6 months) + 2% Company Turnover Royalty', rewardTitleHi: 'मासिक भत्ता ₹15,000 (6 महीने) + 2% कंपनी टर्नओवर रॉयल्टी', rewardBonusInr: 15000, allowanceMonths: 6, royaltyPct: 2, active: true },
  { id: 'rank-level-8', order: 6, levelLabel: 'Level 8', rankName: 'Master', minTeamSales: 0, minDirectReferrals: 7, rewardTitle: 'Monthly allowance ₹25,000 (for 6 months) + 3% Company Turnover Royalty', rewardTitleHi: 'मासिक भत्ता ₹25,000 (6 महीने) + 3% कंपनी टर्नओवर रॉयल्टी', rewardBonusInr: 25000, allowanceMonths: 6, royaltyPct: 3, active: true },
  { id: 'rank-level-9', order: 7, levelLabel: 'Level 9', rankName: 'Mentor', minTeamSales: 0, minDirectReferrals: 8, rewardTitle: 'Monthly allowance ₹30,000 (for 6 months) + 4% Company Turnover Royalty', rewardTitleHi: 'मासिक भत्ता ₹30,000 (6 महीने) + 4% कंपनी टर्नओवर रॉयल्टी', rewardBonusInr: 30000, allowanceMonths: 6, royaltyPct: 4, active: true },
  { id: 'rank-level-10', order: 8, levelLabel: 'Level 10', rankName: 'Industry Leader', minTeamSales: 0, minDirectReferrals: 10, rewardTitle: 'Monthly allowance ₹50,000 (for 6 months) + 5% Company Turnover Royalty', rewardTitleHi: 'मासिक भत्ता ₹50,000 (6 महीने) + 5% कंपनी टर्नओवर रॉयल्टी', rewardBonusInr: 50000, allowanceMonths: 6, royaltyPct: 5, active: true },
];

// Demo monthly reports and demo genealogy seed data intentionally omitted so live analytics and the network tree reflect real members only.

const SEED_FRANCHISE_LEVELS = [
  { id: 'fr-level-1', level: 1, tierLabel: 'Direct Franchise Introducer (Level 1)', tierLabelHi: 'लेवल 1 — सीधा फ्रैंचाइज़ी रेफरल', commissionRatePct: 6, benefitSummary: 'Direct ₹ commission on approved Level 1 franchise onboarding', benefitSummaryHi: 'आपके द्वारा फ्रैंचाइज़ी दिलवाने पर सीधा ₹ कमीशन' },
  { id: 'fr-level-2', level: 2, tierLabel: '2nd Tier Franchise Sponsor (Level 2)', tierLabelHi: 'लेवल 2 — द्वितीय स्तर रेफरल', commissionRatePct: 4, benefitSummary: 'Earn ₹ when your Level 1 partner introduces a district franchise', benefitSummaryHi: 'आपके लेवल 1 पार्टनर द्वारा नई फ्रैंचाइज़ी दिलवाने पर आय' },
  { id: 'fr-level-3', level: 3, tierLabel: '3rd Tier Regional Expansion (Level 3)', tierLabelHi: 'लेवल 3 — क्षेत्रीय विस्तार लाभ', commissionRatePct: 3, benefitSummary: 'Override ₹ commission on 3rd-level franchise approvals', benefitSummaryHi: 'तीसरे लेवल पर नया सेंटर खुलने पर सीधा ₹ कमीशन' },
  { id: 'fr-level-4', level: 4, tierLabel: '4th Tier State Builder (Level 4)', tierLabelHi: 'लेवल 4 — स्टेट बिल्डर बोनस', commissionRatePct: 2, benefitSummary: 'Steady ₹ franchise setup reward from Level 4 expansions', benefitSummaryHi: 'लेवल 4 में क्लिनिक फ्रैंचाइज़ी खुलने पर नियमित ₹ बोनस' },
  { id: 'fr-level-5', level: 5, tierLabel: '5th Tier Final Franchise Cap (Level 5)', tierLabelHi: 'लेवल 5 — अंतिम फ्रैंचाइज़ी लेवल (केवल 5 लेवल तक)', commissionRatePct: 1, benefitSummary: 'Final 5th-level franchise referral cap — direct Rupee payout', benefitSummaryHi: 'फ्रैंचाइज़ी रेफरल इनकम अधिकतम 5 लेवल तक ही सीमित है' },
];

export const SEED_FRANCHISE_DISTRICTS = [
  { id: 'jh-dhanbad', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Dhanbad', status: 'open', centreName: 'SandhyaHerbs Dhanbad Physiotherapy Centre', cityAddress: 'Bank More, Dhanbad, Jharkhand', contactPhone: null, mapX: 291, mapY: 164 },
  { id: 'jh-ranchi', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Ranchi', status: 'vacant', mapX: 194, mapY: 222 },
  { id: 'jh-bokaro', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Bokaro', status: 'vacant', mapX: 257, mapY: 185 },
  { id: 'jh-purbi-singhbhum', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Purbi Singhbhum', status: 'vacant', mapX: 315, mapY: 296 },
  { id: 'jh-hazaribagh', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Hazaribagh', status: 'vacant', mapX: 207, mapY: 141 },
  { id: 'jh-giridih', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Giridih', status: 'vacant', mapX: 263, mapY: 120 },
  { id: 'jh-deoghar', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Deoghar', status: 'vacant', mapX: 325, mapY: 103 },
  { id: 'up-prayagraj', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Prayagraj', status: 'vacant', mapX: 266, mapY: 224 },
  { id: 'up-varanasi', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Varanasi', status: 'vacant', mapX: 314, mapY: 212 },
  { id: 'up-lucknow', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Lucknow', status: 'vacant', mapX: 224, mapY: 148 },
  { id: 'up-gorakhpur', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Gorakhpur', status: 'vacant', mapX: 326, mapY: 138 },
  { id: 'up-kanpur', stateCode: 'UP', stateName: 'Uttar Pradesh', districtName: 'Kanpur Nagar', status: 'vacant', mapX: 196, mapY: 194 },
  { id: 'br-patna', stateCode: 'BR', stateName: 'Bihar', districtName: 'Patna', status: 'vacant', mapX: 152, mapY: 186 },
  { id: 'br-gaya', stateCode: 'BR', stateName: 'Bihar', districtName: 'Gaya', status: 'vacant', mapX: 146, mapY: 246 },
  { id: 'wb-kolkata', stateCode: 'WB', stateName: 'West Bengal', districtName: 'Kolkata', status: 'vacant', mapX: 242, mapY: 268 },
  { id: 'dl-south', stateCode: 'DL', stateName: 'Delhi NCR', districtName: 'South Delhi', status: 'vacant', mapX: 212, mapY: 246 },
  { id: 'dl-north', stateCode: 'DL', stateName: 'Delhi NCR', districtName: 'North Delhi / Rohini', status: 'vacant', mapX: 178, mapY: 86 },
  { id: 'dl-west', stateCode: 'DL', stateName: 'Delhi NCR', districtName: 'West Delhi / Dwarka', status: 'vacant', mapX: 116, mapY: 178 },
  { id: 'dl-east', stateCode: 'DL', stateName: 'Delhi NCR', districtName: 'East Delhi', status: 'vacant', mapX: 278, mapY: 154 },
];

const SCHEMA_DDL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY,
    uid text NOT NULL UNIQUE,
    email text NOT NULL,
    phone text UNIQUE,
    password_hash text,
    display_name text NOT NULL,
    role text NOT NULL DEFAULT 'member',
    member_code text NOT NULL UNIQUE,
    sponsor_uid text,
    sponsor_code text,
    rank text NOT NULL DEFAULT 'Associate',
    wallet_balance integer NOT NULL DEFAULT 0,
    total_earned integer NOT NULL DEFAULT 0,
    direct_bonus integer NOT NULL DEFAULT 0,
    clinic_cashback integer NOT NULL DEFAULT 0,
    personal_sales integer NOT NULL DEFAULT 0,
    left_sales integer NOT NULL DEFAULT 0,
    right_sales integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'active',
    language text NOT NULL DEFAULT 'en',
    push_enabled boolean NOT NULL DEFAULT false,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS genealogy_nodes (
    uid text PRIMARY KEY,
    member_code text NOT NULL UNIQUE,
    display_name text NOT NULL,
    rank text NOT NULL DEFAULT 'Associate',
    sponsor_uid text,
    parent_node_id text,
    leg text NOT NULL DEFAULT 'left',
    left_sales integer NOT NULL DEFAULT 0,
    right_sales integer NOT NULL DEFAULT 0,
    personal_sales integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'active',
    joined_month text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS catalog (
    id text PRIMARY KEY,
    type text NOT NULL,
    title text NOT NULL,
    title_hi text,
    subtitle text,
    subtitle_hi text,
    category text NOT NULL,
    price integer NOT NULL,
    direct_commission integer NOT NULL DEFAULT 0,
    commission_pct real,
    duration_min integer,
    stock integer NOT NULL DEFAULT 0,
    image_url text NOT NULL,
    in_stock boolean NOT NULL DEFAULT true,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS hero_slides (
    id text PRIMARY KEY,
    "order" integer NOT NULL DEFAULT 0,
    image_url text NOT NULL,
    tag_en text NOT NULL,
    tag_hi text NOT NULL,
    tag_hg text NOT NULL,
    title_en text NOT NULL,
    title_hi text NOT NULL,
    title_hg text NOT NULL,
    desc_en text NOT NULL,
    desc_hi text NOT NULL,
    desc_hg text NOT NULL,
    cta_en text NOT NULL,
    cta_hi text NOT NULL,
    cta_hg text NOT NULL,
    filter_target text NOT NULL DEFAULT 'service',
    active boolean NOT NULL DEFAULT true,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS mlm_levels (
    id text PRIMARY KEY,
    level integer NOT NULL UNIQUE,
    tier_label text NOT NULL,
    tier_label_hi text NOT NULL DEFAULT '',
    commission_rate_pct real NOT NULL,
    required_directs integer NOT NULL DEFAULT 0,
    unlock_requirement text NOT NULL DEFAULT '',
    unlock_requirement_hi text NOT NULL DEFAULT '',
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS rank_rewards (
    id text PRIMARY KEY,
    "order" integer NOT NULL,
    level_label text NOT NULL DEFAULT '',
    rank_name text NOT NULL,
    min_team_sales integer NOT NULL DEFAULT 0,
    min_direct_referrals integer NOT NULL DEFAULT 0,
    reward_title text NOT NULL,
    reward_title_hi text,
    reward_bonus_inr integer NOT NULL DEFAULT 0,
    allowance_months integer NOT NULL DEFAULT 6,
    royalty_pct real NOT NULL DEFAULT 0,
    active boolean NOT NULL DEFAULT true,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    member_code text NOT NULL,
    customer_name text NOT NULL,
    item_type text NOT NULL,
    items_count integer NOT NULL,
    summary text NOT NULL,
    subtotal integer NOT NULL,
    direct_commission integer NOT NULL DEFAULT 0,
    payment_method text NOT NULL,
    payment_status text NOT NULL,
    payment_signature text NOT NULL,
    gateway_ref text NOT NULL,
    appointment_date text,
    status text NOT NULL,
    month_key text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS commissions (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    source_order_id text,
    source_member_code text,
    type text NOT NULL,
    amount integer NOT NULL,
    description text NOT NULL,
    status text NOT NULL,
    month_key text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS deposit_requests (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    member_code text NOT NULL,
    user_name text NOT NULL,
    user_email text,
    amount integer NOT NULL,
    payment_mode text NOT NULL,
    utr_number text NOT NULL,
    sender_note text,
    proof_image_url text,
    status text NOT NULL DEFAULT 'pending',
    admin_note text,
    reviewed_by text,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    member_code text NOT NULL,
    user_name text NOT NULL,
    user_email text,
    amount integer NOT NULL,
    payout_method text NOT NULL,
    upi_id text,
    account_holder text,
    bank_name text,
    account_number text,
    ifsc_code text,
    commission_id text,
    settlement_ref text,
    admin_note text,
    reviewed_by text,
    status text NOT NULL DEFAULT 'pending',
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    category text NOT NULL,
    read boolean NOT NULL DEFAULT false,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS monthly_reports (
    month_key text PRIMARY KEY,
    label text NOT NULL,
    product_revenue integer NOT NULL DEFAULT 0,
    clinic_revenue integer NOT NULL DEFAULT 0,
    total_commission_paid integer NOT NULL DEFAULT 0,
    new_members integer NOT NULL DEFAULT 0,
    orders_count integer NOT NULL DEFAULT 0,
    payouts_approved integer NOT NULL DEFAULT 0,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS franchise_districts (
    id text PRIMARY KEY,
    state_code text NOT NULL,
    state_name text NOT NULL,
    district_name text NOT NULL,
    status text NOT NULL DEFAULT 'vacant',
    centre_name text,
    city_address text,
    contact_phone text,
    map_x real NOT NULL DEFAULT 0,
    map_y real NOT NULL DEFAULT 0,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS franchise_levels (
    id text PRIMARY KEY,
    level integer NOT NULL UNIQUE,
    tier_label text NOT NULL,
    tier_label_hi text,
    commission_rate_pct real NOT NULL,
    benefit_summary text NOT NULL,
    benefit_summary_hi text,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS franchise_inquiries (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    applicant_name text NOT NULL,
    phone text NOT NULL,
    email text,
    state_code text NOT NULL,
    state_name text NOT NULL,
    district_name text NOT NULL,
    sponsor_code text,
    package_amount_inr integer NOT NULL DEFAULT 500000,
    package_label text,
    notes text,
    status text NOT NULL DEFAULT 'pending',
    admin_note text,
    reviewed_by text,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS sub_admins (
    uid text PRIMARY KEY,
    email text NOT NULL,
    display_name text NOT NULL,
    member_code text NOT NULL,
    can_approve_payments boolean NOT NULL DEFAULT false,
    can_approve_withdrawals boolean NOT NULL DEFAULT false,
    active boolean NOT NULL DEFAULT true,
    password_hash text NOT NULL,
    granted_by text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (
    id text PRIMARY KEY,
    password_hash text NOT NULL,
    updated_by text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS system_config (
    id text PRIMARY KEY,
    direct_rate_pct real NOT NULL DEFAULT 12,
    clinic_cashback_pct real NOT NULL DEFAULT 5,
    min_payout_amount integer NOT NULL DEFAULT 500,
    min_deposit_amount integer NOT NULL DEFAULT 100,
    company_upi_id text NOT NULL DEFAULT 'sandhyaherbs@sbi',
    company_bank_name text NOT NULL DEFAULT 'State Bank of India',
    company_account_name text NOT NULL DEFAULT 'Sandhya Herbs Wellness Centre',
    company_account_number text NOT NULL DEFAULT '394810294810',
    company_ifsc text NOT NULL DEFAULT 'SBIN0004128',
    deposit_qr_url text NOT NULL DEFAULT '',
    id_activation_fee_inr integer NOT NULL DEFAULT 1500,
    franchise_package_fee_inr integer NOT NULL DEFAULT 500000,
    franchise_outlook_image_url text NOT NULL DEFAULT '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png',
    updated_by text NOT NULL DEFAULT 'system',
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS joint_care_packages (
    id text PRIMARY KEY,
    "order" integer NOT NULL DEFAULT 1,
    name text NOT NULL,
    includes text NOT NULL,
    short_includes text NOT NULL,
    kits_count integer NOT NULL DEFAULT 1,
    sessions_count integer NOT NULL DEFAULT 0,
    kit_lasts text NOT NULL DEFAULT '1 month',
    price_inr integer NOT NULL,
    highlight text,
    callout_title text,
    callout_note text,
    active boolean NOT NULL DEFAULT true,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  // Backfill any columns added after initial database creation on existing VPS deployments
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS sponsor_uid text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS sponsor_code text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS rank text NOT NULL DEFAULT 'Associate'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS wallet_balance integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS total_earned integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS direct_bonus integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS clinic_cashback integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sales integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS left_sales integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS right_sales integer NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS push_enabled boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT now()`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS rank text NOT NULL DEFAULT 'Associate'`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS sponsor_uid text`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS parent_node_id text`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS leg text NOT NULL DEFAULT 'left'`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS left_sales integer NOT NULL DEFAULT 0`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS right_sales integer NOT NULL DEFAULT 0`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS personal_sales integer NOT NULL DEFAULT 0`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS joined_month text NOT NULL DEFAULT '2026-01'`,
  `ALTER TABLE genealogy_nodes ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT now()`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS title_hi text`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS subtitle text`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS subtitle_hi text`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS direct_commission integer NOT NULL DEFAULT 0`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS commission_pct real`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS duration_min integer`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS stock integer NOT NULL DEFAULT 0`,
  `ALTER TABLE catalog ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true`,
  `ALTER TABLE mlm_levels ADD COLUMN IF NOT EXISTS tier_label_hi text NOT NULL DEFAULT ''`,
  `ALTER TABLE mlm_levels ADD COLUMN IF NOT EXISTS required_directs integer NOT NULL DEFAULT 0`,
  `ALTER TABLE mlm_levels ADD COLUMN IF NOT EXISTS unlock_requirement text NOT NULL DEFAULT ''`,
  `ALTER TABLE mlm_levels ADD COLUMN IF NOT EXISTS unlock_requirement_hi text NOT NULL DEFAULT ''`,
  `ALTER TABLE rank_rewards ADD COLUMN IF NOT EXISTS level_label text NOT NULL DEFAULT ''`,
  `ALTER TABLE rank_rewards ADD COLUMN IF NOT EXISTS reward_title_hi text`,
  `ALTER TABLE rank_rewards ADD COLUMN IF NOT EXISTS reward_bonus_inr integer NOT NULL DEFAULT 0`,
  `ALTER TABLE rank_rewards ADD COLUMN IF NOT EXISTS allowance_months integer NOT NULL DEFAULT 6`,
  `ALTER TABLE rank_rewards ADD COLUMN IF NOT EXISTS royalty_pct real NOT NULL DEFAULT 0`,
  `ALTER TABLE rank_rewards ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true`,
  `ALTER TABLE deposit_requests ADD COLUMN IF NOT EXISTS user_email text`,
  `ALTER TABLE deposit_requests ADD COLUMN IF NOT EXISTS sender_note text`,
  `ALTER TABLE deposit_requests ADD COLUMN IF NOT EXISTS proof_image_url text`,
  `ALTER TABLE deposit_requests ADD COLUMN IF NOT EXISTS admin_note text`,
  `ALTER TABLE deposit_requests ADD COLUMN IF NOT EXISTS reviewed_by text`,
  `ALTER TABLE withdrawal_requests ADD COLUMN IF NOT EXISTS user_email text`,
  `ALTER TABLE withdrawal_requests ADD COLUMN IF NOT EXISTS commission_id text`,
  `ALTER TABLE withdrawal_requests ADD COLUMN IF NOT EXISTS settlement_ref text`,
  `ALTER TABLE withdrawal_requests ADD COLUMN IF NOT EXISTS admin_note text`,
  `ALTER TABLE withdrawal_requests ADD COLUMN IF NOT EXISTS reviewed_by text`,
  `ALTER TABLE franchise_levels ADD COLUMN IF NOT EXISTS tier_label_hi text`,
  `ALTER TABLE franchise_levels ADD COLUMN IF NOT EXISTS benefit_summary_hi text`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS email text`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS sponsor_code text`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS package_amount_inr integer NOT NULL DEFAULT 500000`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS package_label text`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS notes text`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS admin_note text`,
  `ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS reviewed_by text`,
  `ALTER TABLE system_config ADD COLUMN IF NOT EXISTS deposit_qr_url text NOT NULL DEFAULT ''`,
  `ALTER TABLE system_config ADD COLUMN IF NOT EXISTS id_activation_fee_inr integer NOT NULL DEFAULT 1500`,
  `ALTER TABLE system_config ADD COLUMN IF NOT EXISTS franchise_package_fee_inr integer NOT NULL DEFAULT 500000`,
  `ALTER TABLE system_config ADD COLUMN IF NOT EXISTS franchise_outlook_image_url text NOT NULL DEFAULT '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png'`,
];

async function ensureDatabaseSchema(): Promise<void> {
  const existingColumns = new Map<string, Set<string>>();
  try {
    const res = await db.execute(
      sql`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'`,
    );
    const rows = (res.rows || []) as Array<{ table_name?: string; column_name?: string }>;
    for (const row of rows) {
      const tbl = String(row.table_name || '').toLowerCase();
      const col = String(row.column_name || '').toLowerCase();
      if (!tbl || !col) continue;
      let set = existingColumns.get(tbl);
      if (!set) {
        set = new Set<string>();
        existingColumns.set(tbl, set);
      }
      set.add(col);
    }
  } catch {
    // Proceed with direct idempotent DDL if inspection query fails
  }

  for (const stmt of SCHEMA_DDL_STATEMENTS) {
    const createMatch = /^CREATE TABLE IF NOT EXISTS ([a-z_]+)\b/i.exec(stmt);
    if (createMatch && existingColumns.has(createMatch[1].toLowerCase())) {
      continue;
    }
    const alterMatch = /^ALTER TABLE ([a-z_]+) ADD COLUMN IF NOT EXISTS ([a-z_]+)\b/i.exec(stmt);
    if (alterMatch) {
      const tbl = alterMatch[1].toLowerCase();
      const col = alterMatch[2].toLowerCase();
      if (existingColumns.get(tbl)?.has(col)) {
        continue;
      }
    }
    try {
      await db.execute(sql.raw(stmt));
    } catch (migrationErr) {
      console.warn('Schema sync notice (run drizzle-kit push if non-owner):', migrationErr);
    }
  }
}

async function safeSeedStep(label: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (err) {
    console.warn(`Seed step skipped (${label}):`, err);
  }
}

async function runSeedOnce() {
  await safeSeedStep('schema', () => ensureDatabaseSchema());

  await safeSeedStep('system_config', async () => {
    const [{ value: cfgCount }] = await db.select({ value: count() }).from(systemConfig);
    if (cfgCount === 0) {
      await db.insert(systemConfig).values(SEED_SYSTEM_CONFIG).onConflictDoNothing();
    } else {
      await db
        .update(systemConfig)
        .set({
          franchiseOutlookImageUrl:
            '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png',
        })
        .where(
          inArray(systemConfig.franchiseOutlookImageUrl, [
            '/src/assets/images/franchise_clinic_outlook_1796030457695.jpg',
            '/src/assets/images/tier3_franchise_outlet_1796432317812.jpg',
            '/assets/aistudio/WhatsApp_Image_2026-12-02_at_7.50.42_AM_6a1b1b4d.jpeg',
            '/assets/sandhya_clinic_outlet_clean.jpg',
          ]),
        );
    }
  });

  await safeSeedStep('catalog', async () => {
    const [{ value: catCount }] = await db.select({ value: count() }).from(catalog);
    if (catCount === 0) {
      await db.insert(catalog).values(SEED_CATALOG).onConflictDoNothing();
    } else {
      await db.insert(catalog).values(SEED_SANDHYAHERBS_PRODUCTS).onConflictDoNothing();
    }
    await db.delete(catalog).where(inArray(catalog.id, DEMO_PRODUCT_IDS));
  });

  await safeSeedStep('joint_care_packages', async () => {
    const [{ value: pkgCount }] = await db.select({ value: count() }).from(jointCarePackages);
    if (pkgCount === 0) {
      await db
        .insert(jointCarePackages)
        .values(
          JOINT_CARE_PACKAGES.map((pkg, idx) => ({
            id: pkg.id,
            order: pkg.order ?? idx + 1,
            name: pkg.name,
            includes: pkg.includes,
            shortIncludes: pkg.shortIncludes,
            kitsCount: pkg.kitsCount,
            sessionsCount: pkg.sessionsCount,
            kitLasts: pkg.kitLasts,
            priceInr: pkg.priceInr,
            highlight: pkg.highlight ?? null,
            calloutTitle: pkg.calloutTitle ?? null,
            calloutNote: pkg.calloutNote ?? null,
            active: pkg.active,
          })),
        )
        .onConflictDoNothing();
    }
  });

  await safeSeedStep('hero_slides', async () => {
    const [{ value: slideCount }] = await db.select({ value: count() }).from(heroSlides);
    if (slideCount === 0) {
      await db.insert(heroSlides).values(SEED_HERO_SLIDES).onConflictDoNothing();
    } else {
      const productSlide = SEED_HERO_SLIDES.find((s) => s.id === 'slide-products');
      if (productSlide) {
        await db
          .update(heroSlides)
          .set({
            tagEn: productSlide.tagEn,
            tagHi: productSlide.tagHi,
            tagHg: productSlide.tagHg,
            titleEn: productSlide.titleEn,
            titleHi: productSlide.titleHi,
            titleHg: productSlide.titleHg,
            descEn: productSlide.descEn,
            descHi: productSlide.descHi,
            descHg: productSlide.descHg,
          })
          .where(
            and(
              eq(heroSlides.id, 'slide-products'),
              sql`${heroSlides.descEn} ILIKE '%TENS/EMS%'`,
            ),
          );
      }
    }
  });

  await safeSeedStep('mlm_levels', async () => {
    const colCheck = await db.execute(sql`
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'mlm_levels' AND column_name = 'required_directs'
      LIMIT 1
    `);
    if (colCheck.rows.length > 0) {
      const [{ value: lvlCount }] = await db.select({ value: count() }).from(mlmLevels);
      if (lvlCount === 0) {
        await db.insert(mlmLevels).values(SEED_MLM_LEVELS).onConflictDoNothing();
      } else {
        const existingLevels = await db.select().from(mlmLevels);
        const hasCustomFreeLevels = existingLevels.some(
          (r) => r.level >= 2 && /0\s*Direct/i.test(r.unlockRequirement || ''),
        );
        const needsInitialDirectBackfill =
          !hasCustomFreeLevels &&
          existingLevels.length > 0 &&
          existingLevels.every((r) => Number(r.requiredDirects || 0) === 0) &&
          existingLevels.some((r) => r.level >= 2 && /\b[1-9]\d*\s+Direct/i.test(r.unlockRequirement || ''));
        if (needsInitialDirectBackfill) {
          for (const seedLvl of SEED_MLM_LEVELS) {
            await db
              .update(mlmLevels)
              .set({
                requiredDirects: seedLvl.requiredDirects,
                unlockRequirement: seedLvl.unlockRequirement,
                unlockRequirementHi: seedLvl.unlockRequirementHi,
              })
              .where(eq(mlmLevels.level, seedLvl.level));
          }
        }
      }
    }
  });

  await safeSeedStep('rank_rewards', async () => {
    const existingRankRows = await db.select().from(rankRewards);
    const LEGACY_SEED_RANK_IDS = ['rank-associate', 'rank-silver', 'rank-gold', 'rank-platinum', 'rank-diamond'];
    const isUntouchedLegacySeed =
      existingRankRows.length === 5 &&
      existingRankRows.every((r) => LEGACY_SEED_RANK_IDS.includes(r.id));
    if (existingRankRows.length === 0 || isUntouchedLegacySeed) {
      if (isUntouchedLegacySeed) {
        await db.delete(rankRewards).where(inArray(rankRewards.id, LEGACY_SEED_RANK_IDS));
      }
      await db.insert(rankRewards).values(SEED_RANK_REWARDS).onConflictDoNothing();
    }
  });

  await safeSeedStep('legacy_demo_cleanup', async () => {
    await db
      .delete(monthlyReports)
      .where(
        or(
          and(eq(monthlyReports.monthKey, '2026-06'), eq(monthlyReports.productRevenue, 312000)),
          and(eq(monthlyReports.monthKey, '2026-07'), eq(monthlyReports.productRevenue, 358400)),
          and(eq(monthlyReports.monthKey, '2026-08'), eq(monthlyReports.productRevenue, 410500)),
          and(eq(monthlyReports.monthKey, '2026-09'), eq(monthlyReports.productRevenue, 462000)),
          and(eq(monthlyReports.monthKey, '2026-10'), eq(monthlyReports.productRevenue, 528000)),
          and(eq(monthlyReports.monthKey, '2026-11'), eq(monthlyReports.productRevenue, 589000)),
        ),
      );

    await db
      .update(users)
      .set({ sponsorUid: null, sponsorCode: '' })
      .where(inArray(users.sponsorUid, DEMO_GENEALOGY_UIDS));
    await db
      .update(genealogyNodes)
      .set({ sponsorUid: '', parentNodeId: '', leg: 'root' })
      .where(inArray(genealogyNodes.sponsorUid, DEMO_GENEALOGY_UIDS));
    await db
      .update(genealogyNodes)
      .set({ sponsorUid: '', parentNodeId: '', leg: 'root' })
      .where(inArray(genealogyNodes.parentNodeId, DEMO_GENEALOGY_UIDS));

    await db.delete(notifications).where(inArray(notifications.userId, DEMO_GENEALOGY_UIDS));
    await db.delete(genealogyNodes).where(inArray(genealogyNodes.uid, DEMO_GENEALOGY_UIDS));
    await db.delete(users).where(inArray(users.uid, DEMO_GENEALOGY_UIDS));
  });

  await safeSeedStep('franchise_districts', async () => {
    await db
      .update(franchiseDistricts)
      .set({ contactPhone: null })
      .where(eq(franchiseDistricts.contactPhone, '+91 98765 43210'));

    const [{ value: frDistCount }] = await db.select({ value: count() }).from(franchiseDistricts);
    if (frDistCount === 0) {
      await db.insert(franchiseDistricts).values(SEED_FRANCHISE_DISTRICTS).onConflictDoNothing();
    }
  });

  await safeSeedStep('franchise_levels', async () => {
    const existingFrLevels = await db.select().from(franchiseLevels);
    const hasLegacySixLevel = existingFrLevels.some((r) => r.level > 5);
    await db.delete(franchiseLevels).where(gt(franchiseLevels.level, 5));
    if (existingFrLevels.length === 0 || hasLegacySixLevel) {
      for (const lvl of SEED_FRANCHISE_LEVELS) {
        await db
          .insert(franchiseLevels)
          .values(lvl)
          .onConflictDoUpdate({
            target: franchiseLevels.id,
            set: {
              level: lvl.level,
              tierLabel: lvl.tierLabel,
              tierLabelHi: lvl.tierLabelHi,
              commissionRatePct: lvl.commissionRatePct,
              benefitSummary: lvl.benefitSummary,
              benefitSummaryHi: lvl.benefitSummaryHi,
              updatedAt: new Date(),
            },
          });
      }
    }
  });

  await safeSeedStep('genealogy_sync', () => syncUsersToGenealogyNodes());
}

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedOnce().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
