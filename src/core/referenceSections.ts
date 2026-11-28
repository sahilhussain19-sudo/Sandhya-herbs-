export interface ReferenceServiceCard {
  id: string;
  catalogId: string;
  title: string;
  titleHi: string;
  imageUrl: string;
}

export const REFERENCE_TRUST_PILLARS = [
  {
    id: 'ayurvedic',
    labelEn: 'Natural & Safe Ayurvedic Care',
    labelHi: 'प्राकृतिक एवं सुरक्षित आयुर्वेदिक देखभाल',
    labelHg: 'Natural & Safe Ayurvedic Care',
  },
  {
    id: 'experts',
    labelEn: 'Expert Physiotherapists',
    labelHi: 'अनुभवी फिजियोथेरेपिस्ट',
    labelHg: 'Expert Physiotherapists',
  },
  {
    id: 'personalized',
    labelEn: 'Personalized Treatment Plan',
    labelHi: 'व्यक्तिगत उपचार योजना',
    labelHg: 'Personalized Treatment Plan',
  },
  {
    id: 'holistic',
    labelEn: 'Holistic Wellness',
    labelHi: 'संपूर्ण स्वास्थ्य देखभाल',
    labelHg: 'Holistic Wellness',
  },
] as const;

export const REFERENCE_PHYSIO_SERVICES: ReferenceServiceCard[] = [
  {
    id: 'back-neck',
    catalogId: 'svc-spine-decompression',
    title: 'Back & Neck Pain',
    titleHi: 'कमर और गर्दन दर्द',
    imageUrl: '/src/assets/images/service_pain_neck_glow_1795795017070.jpg',
  },
  {
    id: 'joint-arthritis',
    catalogId: 'svc-laser-electro',
    title: 'Joint & Arthritis',
    titleHi: 'जोड़ों का दर्द और गठिया',
    imageUrl: '/src/assets/images/service_joint_knee_glow_1795795018357.jpg',
  },
  {
    id: 'sports-rehab',
    catalogId: 'svc-sports-rehab',
    title: 'Sports Injury Rehab',
    titleHi: 'स्पोर्ट्स इंजरी रिहैब',
    imageUrl: '/src/assets/images/hero_wellness_network_1795497439863.jpg',
  },
  {
    id: 'post-surgery',
    catalogId: 'prd-lumbar-traction',
    title: 'Post-Surgery Rehabilitation',
    titleHi: 'सर्जरी के बाद रिहैब',
    imageUrl: '/src/assets/images/service_knee_brace_1795795016339.jpg',
  },
  {
    id: 'paralysis',
    catalogId: 'svc-spine-decompression',
    title: 'Paralysis Physiotherapy',
    titleHi: 'लकवा फिजियोथेरेपी',
    imageUrl: '/src/assets/images/service_paralysis_rehab_1795794441128.jpg',
  },
];

export const REFERENCE_WHY_CHOOSE = [
  'Integrated Care (Physiotherapy + Ayurveda)',
  'Experienced & Certified Professionals',
  'Authentic & High-Quality Herbal Products',
  'Personalized Treatment & Guidance',
  'Safe, Natural & Side-Effect Free Solutions',
] as const;

export const REFERENCE_HOW_IT_WORKS = [
  { step: 1, title: 'Book Appointment' },
  { step: 2, title: 'Visit Our Center' },
  { step: 3, title: 'Get Treatment' },
  { step: 4, title: 'Follow Care Plan' },
  { step: 5, title: 'Recover & Stay Healthy' },
] as const;
