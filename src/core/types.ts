export type LanguageCode = 'en' | 'hi' | 'hg';
export type UserRole = 'member' | 'therapist' | 'sub_admin' | 'admin';
export type MemberRank = string;
export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet';
export type DeviceViewMode = 'auto' | 'desktop' | 'mobile';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  memberCode: string;
  sponsorUid?: string;
  sponsorCode?: string;
  rank: MemberRank;
  walletBalance: number;
  totalEarned: number;
  directBonus: number;
  clinicCashback: number;
  personalSales: number;
  leftSales: number;
  rightSales: number;
  status: 'active' | 'pending' | 'suspended';
  language: LanguageCode;
  pushEnabled: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface GenealogyNode {
  uid: string;
  memberCode: string;
  displayName: string;
  rank: MemberRank;
  sponsorUid?: string;
  parentNodeId?: string;
  leg: 'root' | 'direct' | 'left' | 'right';
  leftSales: number;
  rightSales: number;
  personalSales: number;
  status: 'active' | 'pending' | 'suspended';
  joinedMonth: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CatalogItem {
  id: string;
  type: 'product' | 'service';
  title: string;
  titleHi?: string;
  subtitle?: string;
  subtitleHi?: string;
  category: string;
  price: number;
  directCommission: number;
  commissionPct?: number;
  durationMin?: number;
  stock: number;
  imageUrl: string;
  inStock: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderRecord {
  id: string;
  userId: string;
  memberCode: string;
  customerName: string;
  itemType: 'product' | 'service' | 'mixed';
  itemsCount: number;
  summary: string;
  subtotal: number;
  directCommission: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'failed';
  paymentSignature: string;
  gatewayRef: string;
  appointmentDate?: string;
  status: 'processing' | 'confirmed' | 'completed' | 'cancelled';
  monthKey: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CommissionEntry {
  id: string;
  userId: string;
  sourceOrderId?: string;
  sourceMemberCode?: string;
  type: 'direct' | 'cashback' | 'withdrawal' | 'deposit' | 'id_activation' | 'wallet_order';
  amount: number;
  description: string;
  status: 'credited' | 'pending_payout' | 'paid_out' | 'rejected';
  monthKey: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface NotificationAlert {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'commission' | 'genealogy' | 'order' | 'clinic' | 'system';
  read: boolean;
  createdAt: unknown;
}

export interface MonthlyReport {
  monthKey: string;
  label: string;
  productRevenue: number;
  clinicRevenue: number;
  totalCommissionPaid: number;
  newMembers: number;
  ordersCount: number;
  payoutsApproved: number;
  updatedAt: unknown;
}

export interface SystemConfig {
  id: string;
  directRatePct: number;
  clinicCashbackPct: number;
  minPayoutAmount: number;
  minDepositAmount?: number;
  companyUpiId?: string;
  companyBankName?: string;
  companyAccountName?: string;
  companyAccountNumber?: string;
  companyIfsc?: string;
  depositQrUrl?: string;
  idActivationFeeInr?: number;
  franchisePackageFeeInr?: number;
  franchiseOutlookImageUrl?: string;
  updatedBy: string;
  updatedAt: unknown;
}

export type DepositPaymentMode = 'upi' | 'imps' | 'neft' | 'bank';

export interface DepositRequest {
  id: string;
  userId: string;
  memberCode: string;
  userName: string;
  userEmail?: string;
  amount: number;
  paymentMode: DepositPaymentMode;
  utrNumber: string;
  senderNote?: string;
  proofImageUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  reviewedBy?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  memberCode: string;
  userName: string;
  userEmail?: string;
  amount: number;
  payoutMethod: 'upi' | 'bank';
  upiId?: string;
  accountHolder?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  commissionId?: string;
  settlementRef?: string;
  adminNote?: string;
  reviewedBy?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CartItem {
  item: CatalogItem;
  quantity: number;
  appointmentDate?: string;
}

export interface MlmLevelTier {
  id?: string;
  level: number;
  tierLabel: string;
  tierLabelHi: string;
  commissionRatePct: number;
  requiredDirects?: number;
  unlockRequirement: string;
  unlockRequirementHi: string;
  updatedAt?: unknown;
}

export interface HeroSlide {
  id: string;
  order: number;
  imageUrl: string;
  tagEn: string;
  tagHi: string;
  tagHg: string;
  titleEn: string;
  titleHi: string;
  titleHg: string;
  descEn: string;
  descHi: string;
  descHg: string;
  ctaEn: string;
  ctaHi: string;
  ctaHg: string;
  filterTarget: 'service' | 'product' | 'tree' | 'plan';
  active: boolean;
  updatedAt?: unknown;
}

export interface RankReward {
  id: string;
  order: number;
  levelLabel?: string;
  rankName: string;
  minTeamSales: number;
  minDirectReferrals: number;
  rewardTitle: string;
  rewardTitleHi?: string;
  rewardBonusInr: number;
  allowanceMonths?: number;
  royaltyPct?: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface DemoReferralSample {
  id: string;
  name: string;
  memberCode: string;
  level: number;
  city: string;
  joinedLabel: string;
  itemBought: string;
  orderAmount: number;
  commissionRatePct: number;
  yourDirectCommission: number;
  status: 'credited' | 'active';
}

export interface FranchiseLevelTier {
  id: string;
  level: number;
  tierLabel: string;
  tierLabelHi?: string;
  commissionRatePct: number;
  benefitSummary: string;
  benefitSummaryHi?: string;
  updatedAt?: unknown;
}

export interface FranchisePayoutDetail {
  id: string;
  level: number;
  ratePct: number;
  earnedAmount: number;
  franchiseAmount: number;
  buyerMemberCode: string;
  buyerName: string;
  districtName: string;
  stateName: string;
  status: 'credited' | 'pending_payout' | 'paid_out' | 'rejected';
  createdAt: unknown;
}

export interface FranchiseDistrictSlot {
  id: string;
  stateCode: string;
  stateName: string;
  districtName: string;
  status: 'open' | 'vacant';
  centreName?: string;
  cityAddress?: string;
  contactPhone?: string;
  mapX: number;
  mapY: number;
  updatedAt?: unknown;
}

export interface StateMapMeta {
  stateCode: string;
  stateName: string;
  stateNameHi: string;
  capital: string;
  svgPath: string;
  centerX: number;
  centerY: number;
}

export interface FranchiseInquiry {
  id: string;
  userId: string;
  applicantName: string;
  phone: string;
  email?: string;
  stateCode: string;
  stateName: string;
  districtName: string;
  sponsorCode?: string;
  packageAmountInr?: number;
  packageLabel?: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JoiningPackage {
  id: string;
  tierName: string;
  tierNameHi: string;
  tierNameHg: string;
  priceInr: number;
  directCommissionInr: number;
  tagline: string;
  taglineHi: string;
  taglineHg: string;
  features: string[];
  active: boolean;
  badgeLabel: string;
  badgeLabelHi: string;
  catalogItemId: string;
}

export interface SubAdminRecord {
  uid: string;
  email: string;
  displayName: string;
  memberCode: string;
  canApprovePayments: boolean;
  canApproveWithdrawals: boolean;
  active: boolean;
  passwordHash: string;
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminMemberDetailsPayload {
  member: UserProfile;
  hasPassword: boolean;
  directReferrals: UserProfile[];
  genealogyNodes: GenealogyNode[];
  orders: OrderRecord[];
  commissions: CommissionEntry[];
  depositRequests: DepositRequest[];
  withdrawalRequests: WithdrawalRequest[];
}

export type DepositPurchaseLock =
  | { type: 'starter_package' }
  | { type: 'id_activation' }
  | { type: 'catalog_item'; itemId: string; quantity?: number }
  | { type: 'custom' };

