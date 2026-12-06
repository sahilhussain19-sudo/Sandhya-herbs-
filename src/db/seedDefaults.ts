import { count, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  catalog,
  franchiseDistricts,
  franchiseLevels,
  genealogyNodes,
  heroSlides,
  mlmLevels,
  monthlyReports,
  rankRewards,
  systemConfig,
  users,
} from './schema.ts';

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
  franchiseOutlookImageUrl: '/src/assets/images/tier3_franchise_outlet_1796432317812.jpg',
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
  {
    id: 'prd-tens-ems-pro',
    type: 'product',
    title: 'Sandhya Herbs Dual TENS / EMS Pro Unit',
    titleHi: 'संध्या हर्ब्स डुअल TENS / EMS प्रो यूनिट',
    subtitle: '16 clinical waveforms, rechargeable lithium core, and 4 reusable hydrogel pads.',
    subtitleHi: '16 क्लिनिकल मोड, रिचार्जेबल बैटरी और 4 रियूजेबल इलेक्ट्रोड पैड।',
    category: 'Electrotherapy Device',
    price: 4200,
    directCommission: 630,
    stock: 42,
    imageUrl: '/src/assets/images/product_tens_unit_1795497439720.jpg',
    inStock: false,
  },
  {
    id: 'prd-lumbar-traction',
    type: 'product',
    title: 'OrthoCore Dynamic Lumbar Traction Belt',
    titleHi: 'ऑर्थोकोर डायनामिक लम्बर ट्रैक्शन बेल्ट',
    subtitle: 'Dual-pulley spinal decompression brace in breathable medical-grade knit.',
    subtitleHi: 'डुअल-पुली स्पाइनल सपोर्ट बेल्ट ब्रीदेबल मेडिकल फैब्रिक के साथ।',
    category: 'Orthopedic Support',
    price: 2950,
    directCommission: 420,
    stock: 64,
    imageUrl: '/src/assets/images/product_lumbar_brace_1795497439947.jpg',
    inStock: false,
  },
  {
    id: 'prd-herbal-recovery',
    type: 'product',
    title: 'Sandhya Herbs Deep Joint & Muscle Recovery Balm',
    titleHi: 'संध्या हर्ब्स डीप जॉइंट एवं मसल रिकवरी बाम',
    subtitle: 'Ashwagandha, Boswellia, and Eucalyptus botanical formulation (100g amber jar).',
    subtitleHi: 'अश्वगंधा, शल्लकी और नीलगिरी से निर्मित 100g हर्बल रिकवरी बाम।',
    category: 'Botanical Recovery',
    price: 890,
    directCommission: 110,
    stock: 150,
    imageUrl: '/src/assets/images/product_herbal_balm_1795497440273.jpg',
    inStock: true,
  },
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
    tagEn: 'Therapeutic Devices & Formulations',
    tagHi: 'थेरेप्यूटिक उपकरण एवं हर्बल उत्पाद',
    tagHg: 'Therapeutic Devices & Formulations',
    titleEn: 'Home Electrotherapy & Ayurvedic Pain Relief',
    titleHi: 'होम इलेक्ट्रोथेरेपी और आयुर्वेदिक दर्द निवारण',
    titleHg: 'Home Electrotherapy & Ayurvedic Pain Relief',
    descEn:
      'Medical-grade TENS/EMS units, lumbar decompression belts, and botanical recovery balms with direct Rupee commission on every order.',
    descHi:
      'मेडिकल-ग्रेड TENS/EMS यूनिट, लम्बर सपोर्ट बेल्ट और आयुर्वेदिक रिकवरी बाम हर ऑर्डर पर सीधे ₹ कमीशन के साथ।',
    descHg:
      'Medical-grade TENS/EMS units, lumbar decompression belts, and botanical recovery balms with direct Rupee commission on every order.',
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
  { id: 'rank-associate', order: 1, rankName: 'Associate', minTeamSales: 0, minDirectReferrals: 0, rewardTitle: 'Welcome Partner Kit + Free Clinic Consultation', rewardTitleHi: 'वेलकम पार्टनर किट + निःशुल्क क्लिनिक परामर्श', rewardBonusInr: 0, active: true },
  { id: 'rank-silver', order: 2, rankName: 'Silver', minTeamSales: 25000, minDirectReferrals: 3, rewardTitle: '₹2,500 Cash Bonus + Herbal Wellness Pack', rewardTitleHi: '₹2,500 नकद बोनस + हर्बल वेलनेस पैक', rewardBonusInr: 2500, active: true },
  { id: 'rank-gold', order: 3, rankName: 'Gold', minTeamSales: 75000, minDirectReferrals: 6, rewardTitle: '₹8,000 Cash Bonus + TENS Therapy Pro Kit', rewardTitleHi: '₹8,000 नकद बोनस + TENS थेरेपी प्रो किट', rewardBonusInr: 8000, active: true },
  { id: 'rank-platinum', order: 4, rankName: 'Platinum', minTeamSales: 250000, minDirectReferrals: 10, rewardTitle: '₹25,000 Cash Reward + Family Health Retreat', rewardTitleHi: '₹25,000 नकद इनाम + फैमिली वेलनेस रिट्रीट', rewardBonusInr: 25000, active: true },
  { id: 'rank-diamond', order: 5, rankName: 'Diamond', minTeamSales: 1000000, minDirectReferrals: 15, rewardTitle: '₹1,00,000 Clinic & Car Fund Reward', rewardTitleHi: '₹1,00,000 क्लिनिक एवं कार फंड इनाम', rewardBonusInr: 100000, active: true },
];

const SEED_MONTHLY_REPORTS = [
  { monthKey: '2026-06', label: 'Jun 2026', productRevenue: 312000, clinicRevenue: 198000, totalCommissionPaid: 94200, newMembers: 28, ordersCount: 162, payoutsApproved: 22 },
  { monthKey: '2026-07', label: 'Jul 2026', productRevenue: 358400, clinicRevenue: 224600, totalCommissionPaid: 109800, newMembers: 34, ordersCount: 189, payoutsApproved: 27 },
  { monthKey: '2026-08', label: 'Aug 2026', productRevenue: 410500, clinicRevenue: 249000, totalCommissionPaid: 125400, newMembers: 41, ordersCount: 215, payoutsApproved: 31 },
  { monthKey: '2026-09', label: 'Sep 2026', productRevenue: 462000, clinicRevenue: 276500, totalCommissionPaid: 141200, newMembers: 49, ordersCount: 244, payoutsApproved: 38 },
  { monthKey: '2026-10', label: 'Oct 2026', productRevenue: 528000, clinicRevenue: 312000, totalCommissionPaid: 162500, newMembers: 56, ordersCount: 279, payoutsApproved: 44 },
  { monthKey: '2026-11', label: 'Nov 2026', productRevenue: 589000, clinicRevenue: 348000, totalCommissionPaid: 181400, newMembers: 63, ordersCount: 312, payoutsApproved: 49 },
];

const SEED_GENEALOGY_NODES = [
  { uid: 'kc-root-director', memberCode: 'KC-1001', displayName: 'Dr. Aarav Sharma', rank: 'Diamond', sponsorUid: 'kc-root-director', parentNodeId: '', leg: 'root', leftSales: 148500, rightSales: 132300, personalSales: 26400, status: 'active', joinedMonth: '2026-06' },
  { uid: 'kc-node-left-1', memberCode: 'KC-1002', displayName: 'Priya Deshmukh', rank: 'Platinum', sponsorUid: 'kc-root-director', parentNodeId: 'kc-root-director', leg: 'left', leftSales: 74200, rightSales: 59800, personalSales: 14100, status: 'active', joinedMonth: '2026-07' },
  { uid: 'kc-node-right-1', memberCode: 'KC-1003', displayName: 'Rohan Malhotra', rank: 'Gold', sponsorUid: 'kc-root-director', parentNodeId: 'kc-root-director', leg: 'right', leftSales: 61100, rightSales: 58400, personalSales: 13250, status: 'active', joinedMonth: '2026-07' },
  { uid: 'kc-node-left-1a', memberCode: 'KC-1004', displayName: 'Dr. Neha Verma', rank: 'Silver', sponsorUid: 'kc-node-left-1', parentNodeId: 'kc-node-left-1', leg: 'left', leftSales: 28900, rightSales: 24600, personalSales: 9450, status: 'active', joinedMonth: '2026-08' },
  { uid: 'kc-node-left-1b', memberCode: 'KC-1005', displayName: 'Vikram Singh', rank: 'Associate', sponsorUid: 'kc-node-left-1', parentNodeId: 'kc-node-left-1', leg: 'right', leftSales: 14200, rightSales: 11800, personalSales: 6550, status: 'active', joinedMonth: '2026-09' },
  { uid: 'kc-node-right-1a', memberCode: 'KC-1006', displayName: 'Ananya Nair', rank: 'Silver', sponsorUid: 'kc-node-right-1', parentNodeId: 'kc-node-right-1', leg: 'left', leftSales: 22800, rightSales: 18900, personalSales: 7900, status: 'active', joinedMonth: '2026-10' },
  { uid: 'kc-node-right-1b', memberCode: 'KC-1007', displayName: 'Kabir Patel', rank: 'Associate', sponsorUid: 'kc-node-right-1', parentNodeId: 'kc-node-right-1', leg: 'right', leftSales: 11400, rightSales: 9900, personalSales: 4100, status: 'active', joinedMonth: '2026-11' },
];

const SEED_FRANCHISE_LEVELS = [
  { id: 'fr-level-1', level: 1, tierLabel: 'Direct Franchise Introducer (Level 1)', tierLabelHi: 'लेवल 1 — सीधा फ्रैंचाइज़ी रेफरल', commissionRatePct: 10, benefitSummary: 'Instant ₹ Direct Commission when someone opens a centre through your link', benefitSummaryHi: 'आपके द्वारा फ्रैंचाइज़ी दिलवाने पर तुरंत सीधा ₹ कमीशन' },
  { id: 'fr-level-2', level: 2, tierLabel: '2nd Tier Franchise Sponsor (Level 2)', tierLabelHi: 'लेवल 2 — द्वितीय स्तर रेफरल', commissionRatePct: 5, benefitSummary: 'Earn ₹ when your Level 1 partner brings a new district franchise', benefitSummaryHi: 'आपके लेवल 1 पार्टनर द्वारा नई फ्रैंचाइज़ी दिलवाने पर आय' },
  { id: 'fr-level-3', level: 3, tierLabel: '3rd Tier Regional Expansion (Level 3)', tierLabelHi: 'लेवल 3 — क्षेत्रीय विस्तार लाभ', commissionRatePct: 3, benefitSummary: 'Override ₹ commission on 3rd-generation franchise launches', benefitSummaryHi: 'तीसरे लेवल पर नया सेंटर खुलने पर सीधा ₹ कमीशन' },
  { id: 'fr-level-4', level: 4, tierLabel: '4th Tier State Builder (Level 4)', tierLabelHi: 'लेवल 4 — स्टेट बिल्डर बोनस', commissionRatePct: 2, benefitSummary: 'Steady ₹ franchise setup reward from Level 4 expansions', benefitSummaryHi: 'लेवल 4 में क्लिनिक फ्रैंचाइज़ी खुलने पर नियमित ₹ बोनस' },
  { id: 'fr-level-5', level: 5, tierLabel: '5th Tier Zonal Network (Level 5)', tierLabelHi: 'लेवल 5 — ज़ोनल नेटवर्क लाभ', commissionRatePct: 1.5, benefitSummary: 'Earned automatically on verified Level 5 centre onboarding', benefitSummaryHi: 'लेवल 5 पर सत्यापित फ्रैंचाइज़ी जुड़ने पर सीधा ₹ लाभ' },
  { id: 'fr-level-6', level: 6, tierLabel: '6th Tier Final Franchise Cap (Level 6)', tierLabelHi: 'लेवल 6 — अंतिम फ्रैंचाइज़ी लेवल (केवल 6 लेवल तक)', commissionRatePct: 1, benefitSummary: 'Maximum 6th-level franchise referral cap — fast, sustainable Rupee payouts', benefitSummaryHi: 'फ्रैंचाइज़ी रेफरल इनकम अधिकतम 6 लेवल तक ही सीमित है' },
];

export const SEED_FRANCHISE_DISTRICTS = [
  { id: 'jh-dhanbad', stateCode: 'JH', stateName: 'Jharkhand', districtName: 'Dhanbad', status: 'open', centreName: 'Sandhya Herbs Dhanbad Physiotherapy Centre', cityAddress: 'Bank More, Dhanbad, Jharkhand', contactPhone: '+91 98765 43210', mapX: 291, mapY: 164 },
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

async function runSeedOnce() {
  try {
    const colActivation = await db.execute(sql`
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'system_config' AND column_name = 'id_activation_fee_inr'
      LIMIT 1
    `);
    if (colActivation.rows.length === 0) {
      await db.execute(
        sql`ALTER TABLE system_config ADD COLUMN IF NOT EXISTS id_activation_fee_inr integer NOT NULL DEFAULT 1500`,
      );
    }
  } catch (migrationErr) {
    console.warn('Skipping runtime ALTER TABLE system_config (run drizzle-kit push as owner):', migrationErr);
  }

  const [{ value: cfgCount }] = await db.select({ value: count() }).from(systemConfig);
  if (cfgCount === 0) {
    await db.insert(systemConfig).values(SEED_SYSTEM_CONFIG).onConflictDoNothing();
  } else {
    await db
      .update(systemConfig)
      .set({ franchiseOutlookImageUrl: '/src/assets/images/tier3_franchise_outlet_1796432317812.jpg' })
      .where(
        eq(
          systemConfig.franchiseOutlookImageUrl,
          '/src/assets/images/franchise_clinic_outlook_1796030457695.jpg',
        ),
      );
  }

  const [{ value: catCount }] = await db.select({ value: count() }).from(catalog);
  if (catCount === 0) {
    await db.insert(catalog).values(SEED_CATALOG).onConflictDoNothing();
  } else {
    await db.insert(catalog).values(SEED_SANDHYAHERBS_PRODUCTS).onConflictDoNothing();
  }

  const [{ value: slideCount }] = await db.select({ value: count() }).from(heroSlides);
  if (slideCount === 0) {
    await db.insert(heroSlides).values(SEED_HERO_SLIDES).onConflictDoNothing();
  }

  let hasRequiredDirectsCol = false;
  try {
    const colCheck = await db.execute(sql`
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'mlm_levels' AND column_name = 'required_directs'
      LIMIT 1
    `);
    hasRequiredDirectsCol = colCheck.rows.length > 0;
  } catch {
    hasRequiredDirectsCol = false;
  }

  if (!hasRequiredDirectsCol) {
    try {
      await db.execute(
        sql`ALTER TABLE mlm_levels ADD COLUMN IF NOT EXISTS required_directs integer NOT NULL DEFAULT 0`,
      );
      hasRequiredDirectsCol = true;
    } catch (migrationErr) {
      console.warn('Skipping runtime ALTER TABLE mlm_levels (run drizzle-kit push or ALTER TABLE as table owner):', migrationErr);
    }
  }

  if (hasRequiredDirectsCol) {
    const [{ value: lvlCount }] = await db.select({ value: count() }).from(mlmLevels);
    if (lvlCount === 0) {
      await db.insert(mlmLevels).values(SEED_MLM_LEVELS).onConflictDoNothing();
    } else {
      const existingLevels = await db.select().from(mlmLevels);
      const needsInitialDirectBackfill =
        existingLevels.length > 0 &&
        existingLevels.every((r) => Number(r.requiredDirects || 0) === 0) &&
        existingLevels.some((r) => /\b[1-9]\d*\s+Direct/i.test(r.unlockRequirement || ''));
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

  const [{ value: rankCount }] = await db.select({ value: count() }).from(rankRewards);
  if (rankCount === 0) {
    await db.insert(rankRewards).values(SEED_RANK_REWARDS).onConflictDoNothing();
  }

  const [{ value: repCount }] = await db.select({ value: count() }).from(monthlyReports);
  if (repCount === 0) {
    await db.insert(monthlyReports).values(SEED_MONTHLY_REPORTS).onConflictDoNothing();
  }

  const [{ value: nodeCount }] = await db.select({ value: count() }).from(genealogyNodes);
  if (nodeCount === 0) {
    await db.insert(genealogyNodes).values(SEED_GENEALOGY_NODES).onConflictDoNothing();
    await db
      .insert(users)
      .values(
        SEED_GENEALOGY_NODES.map((node) => ({
          uid: node.uid,
          email: `${node.memberCode.toLowerCase()}@member.sandhyaherbs.in`,
          displayName: node.displayName,
          role: 'member',
          memberCode: node.memberCode,
          sponsorUid: node.sponsorUid,
          sponsorCode: node.sponsorUid === 'kc-root-director' ? 'KC-1001' : 'KC-1002',
          rank: node.rank,
          leftSales: node.leftSales,
          rightSales: node.rightSales,
          personalSales: node.personalSales,
          status: node.status,
          language: 'en',
          pushEnabled: false,
        })),
      )
      .onConflictDoNothing();
  }

  const [{ value: frDistCount }] = await db.select({ value: count() }).from(franchiseDistricts);
  if (frDistCount === 0) {
    await db.insert(franchiseDistricts).values(SEED_FRANCHISE_DISTRICTS).onConflictDoNothing();
  }

  const [{ value: frLvlCount }] = await db.select({ value: count() }).from(franchiseLevels);
  if (frLvlCount === 0) {
    await db.insert(franchiseLevels).values(SEED_FRANCHISE_LEVELS).onConflictDoNothing();
  }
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
