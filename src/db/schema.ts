import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  phone: text('phone').unique(),
  passwordHash: text('password_hash'),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('member'),
  memberCode: text('member_code').notNull().unique(),
  sponsorUid: text('sponsor_uid'),
  sponsorCode: text('sponsor_code'),
  rank: text('rank').notNull().default('Associate'),
  walletBalance: integer('wallet_balance').notNull().default(0),
  totalEarned: integer('total_earned').notNull().default(0),
  directBonus: integer('direct_bonus').notNull().default(0),
  clinicCashback: integer('clinic_cashback').notNull().default(0),
  personalSales: integer('personal_sales').notNull().default(0),
  leftSales: integer('left_sales').notNull().default(0),
  rightSales: integer('right_sales').notNull().default(0),
  status: text('status').notNull().default('active'),
  language: text('language').notNull().default('en'),
  pushEnabled: boolean('push_enabled').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genealogyNodes = pgTable('genealogy_nodes', {
  uid: text('uid').primaryKey(),
  memberCode: text('member_code').notNull().unique(),
  displayName: text('display_name').notNull(),
  rank: text('rank').notNull().default('Associate'),
  sponsorUid: text('sponsor_uid'),
  parentNodeId: text('parent_node_id'),
  leg: text('leg').notNull().default('left'),
  leftSales: integer('left_sales').notNull().default(0),
  rightSales: integer('right_sales').notNull().default(0),
  personalSales: integer('personal_sales').notNull().default(0),
  status: text('status').notNull().default('active'),
  joinedMonth: text('joined_month').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const catalog = pgTable('catalog', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  titleHi: text('title_hi'),
  subtitle: text('subtitle'),
  subtitleHi: text('subtitle_hi'),
  category: text('category').notNull(),
  price: integer('price').notNull(),
  directCommission: integer('direct_commission').notNull().default(0),
  commissionPct: real('commission_pct'),
  durationMin: integer('duration_min'),
  stock: integer('stock').notNull().default(0),
  imageUrl: text('image_url').notNull(),
  inStock: boolean('in_stock').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const jointCarePackages = pgTable('joint_care_packages', {
  id: text('id').primaryKey(),
  order: integer('order').notNull().default(1),
  name: text('name').notNull(),
  includes: text('includes').notNull(),
  shortIncludes: text('short_includes').notNull(),
  kitsCount: integer('kits_count').notNull().default(1),
  sessionsCount: integer('sessions_count').notNull().default(0),
  kitLasts: text('kit_lasts').notNull().default('1 month'),
  priceInr: integer('price_inr').notNull(),
  highlight: text('highlight'),
  calloutTitle: text('callout_title'),
  calloutNote: text('callout_note'),
  active: boolean('active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const heroSlides = pgTable('hero_slides', {
  id: text('id').primaryKey(),
  order: integer('order').notNull().default(0),
  imageUrl: text('image_url').notNull(),
  tagEn: text('tag_en').notNull(),
  tagHi: text('tag_hi').notNull(),
  tagHg: text('tag_hg').notNull(),
  titleEn: text('title_en').notNull(),
  titleHi: text('title_hi').notNull(),
  titleHg: text('title_hg').notNull(),
  descEn: text('desc_en').notNull(),
  descHi: text('desc_hi').notNull(),
  descHg: text('desc_hg').notNull(),
  ctaEn: text('cta_en').notNull(),
  ctaHi: text('cta_hi').notNull(),
  ctaHg: text('cta_hg').notNull(),
  filterTarget: text('filter_target').notNull().default('service'),
  active: boolean('active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mlmLevels = pgTable('mlm_levels', {
  id: text('id').primaryKey(),
  level: integer('level').notNull().unique(),
  tierLabel: text('tier_label').notNull(),
  tierLabelHi: text('tier_label_hi').notNull(),
  commissionRatePct: real('commission_rate_pct').notNull(),
  requiredDirects: integer('required_directs').notNull().default(0),
  unlockRequirement: text('unlock_requirement').notNull(),
  unlockRequirementHi: text('unlock_requirement_hi').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const rankRewards = pgTable('rank_rewards', {
  id: text('id').primaryKey(),
  order: integer('order').notNull(),
  levelLabel: text('level_label').notNull().default(''),
  rankName: text('rank_name').notNull(),
  minTeamSales: integer('min_team_sales').notNull().default(0),
  minDirectReferrals: integer('min_direct_referrals').notNull().default(0),
  rewardTitle: text('reward_title').notNull(),
  rewardTitleHi: text('reward_title_hi'),
  rewardBonusInr: integer('reward_bonus_inr').notNull().default(0),
  allowanceMonths: integer('allowance_months').notNull().default(6),
  royaltyPct: real('royalty_pct').notNull().default(0),
  active: boolean('active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .references(() => users.uid)
    .notNull(),
  memberCode: text('member_code').notNull(),
  customerName: text('customer_name').notNull(),
  itemType: text('item_type').notNull(),
  itemsCount: integer('items_count').notNull(),
  summary: text('summary').notNull(),
  subtotal: integer('subtotal').notNull(),
  directCommission: integer('direct_commission').notNull().default(0),
  paymentMethod: text('payment_method').notNull(),
  paymentStatus: text('payment_status').notNull(),
  paymentSignature: text('payment_signature').notNull(),
  gatewayRef: text('gateway_ref').notNull(),
  appointmentDate: text('appointment_date'),
  status: text('status').notNull(),
  monthKey: text('month_key').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const commissions = pgTable('commissions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .references(() => users.uid)
    .notNull(),
  sourceOrderId: text('source_order_id'),
  sourceMemberCode: text('source_member_code'),
  type: text('type').notNull(),
  amount: integer('amount').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull(),
  monthKey: text('month_key').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const depositRequests = pgTable('deposit_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .references(() => users.uid)
    .notNull(),
  memberCode: text('member_code').notNull(),
  userName: text('user_name').notNull(),
  userEmail: text('user_email'),
  amount: integer('amount').notNull(),
  paymentMode: text('payment_mode').notNull(),
  utrNumber: text('utr_number').notNull(),
  senderNote: text('sender_note'),
  proofImageUrl: text('proof_image_url'),
  status: text('status').notNull().default('pending'),
  adminNote: text('admin_note'),
  reviewedBy: text('reviewed_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const withdrawalRequests = pgTable('withdrawal_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .references(() => users.uid)
    .notNull(),
  memberCode: text('member_code').notNull(),
  userName: text('user_name').notNull(),
  userEmail: text('user_email'),
  amount: integer('amount').notNull(),
  payoutMethod: text('payout_method').notNull(),
  upiId: text('upi_id'),
  accountHolder: text('account_holder'),
  bankName: text('bank_name'),
  accountNumber: text('account_number'),
  ifscCode: text('ifsc_code'),
  commissionId: text('commission_id'),
  settlementRef: text('settlement_ref'),
  adminNote: text('admin_note'),
  reviewedBy: text('reviewed_by'),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  category: text('category').notNull(),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const monthlyReports = pgTable('monthly_reports', {
  monthKey: text('month_key').primaryKey(),
  label: text('label').notNull(),
  productRevenue: integer('product_revenue').notNull().default(0),
  clinicRevenue: integer('clinic_revenue').notNull().default(0),
  totalCommissionPaid: integer('total_commission_paid').notNull().default(0),
  newMembers: integer('new_members').notNull().default(0),
  ordersCount: integer('orders_count').notNull().default(0),
  payoutsApproved: integer('payouts_approved').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const franchiseDistricts = pgTable('franchise_districts', {
  id: text('id').primaryKey(),
  stateCode: text('state_code').notNull(),
  stateName: text('state_name').notNull(),
  districtName: text('district_name').notNull(),
  status: text('status').notNull().default('vacant'),
  centreName: text('centre_name'),
  cityAddress: text('city_address'),
  contactPhone: text('contact_phone'),
  mapX: real('map_x').notNull().default(0),
  mapY: real('map_y').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const franchiseLevels = pgTable('franchise_levels', {
  id: text('id').primaryKey(),
  level: integer('level').notNull().unique(),
  tierLabel: text('tier_label').notNull(),
  tierLabelHi: text('tier_label_hi'),
  commissionRatePct: real('commission_rate_pct').notNull(),
  benefitSummary: text('benefit_summary').notNull(),
  benefitSummaryHi: text('benefit_summary_hi'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const franchiseInquiries = pgTable('franchise_inquiries', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .references(() => users.uid)
    .notNull(),
  applicantName: text('applicant_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  stateCode: text('state_code').notNull(),
  stateName: text('state_name').notNull(),
  districtName: text('district_name').notNull(),
  sponsorCode: text('sponsor_code'),
  packageAmountInr: integer('package_amount_inr').notNull().default(500000),
  packageLabel: text('package_label'),
  notes: text('notes'),
  status: text('status').notNull().default('pending'),
  adminNote: text('admin_note'),
  reviewedBy: text('reviewed_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const subAdmins = pgTable('sub_admins', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  memberCode: text('member_code').notNull(),
  canApprovePayments: boolean('can_approve_payments').notNull().default(false),
  canApproveWithdrawals: boolean('can_approve_withdrawals').notNull().default(false),
  active: boolean('active').notNull().default(true),
  passwordHash: text('password_hash').notNull(),
  grantedBy: text('granted_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminCredentials = pgTable('admin_credentials', {
  id: text('id').primaryKey(),
  passwordHash: text('password_hash').notNull(),
  updatedBy: text('updated_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const systemConfig = pgTable('system_config', {
  id: text('id').primaryKey(),
  directRatePct: real('direct_rate_pct').notNull().default(12),
  clinicCashbackPct: real('clinic_cashback_pct').notNull().default(5),
  minPayoutAmount: integer('min_payout_amount').notNull().default(500),
  minDepositAmount: integer('min_deposit_amount').notNull().default(100),
  companyUpiId: text('company_upi_id').notNull().default('sandhyaherbs@sbi'),
  companyBankName: text('company_bank_name').notNull().default('State Bank of India'),
  companyAccountName: text('company_account_name').notNull().default('Sandhya Herbs Wellness Centre'),
  companyAccountNumber: text('company_account_number').notNull().default('394810294810'),
  companyIfsc: text('company_ifsc').notNull().default('SBIN0004128'),
  depositQrUrl: text('deposit_qr_url').notNull().default(''),
  idActivationFeeInr: integer('id_activation_fee_inr').notNull().default(1500),
  franchisePackageFeeInr: integer('franchise_package_fee_inr').notNull().default(500000),
  franchiseOutlookImageUrl: text('franchise_outlook_image_url')
    .notNull()
    .default('/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png'),
  updatedBy: text('updated_by').notNull().default('system'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  commissions: many(commissions),
  depositRequests: many(depositRequests),
  withdrawalRequests: many(withdrawalRequests),
  franchiseInquiries: many(franchiseInquiries),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.uid],
  }),
}));

export const commissionsRelations = relations(commissions, ({ one }) => ({
  user: one(users, {
    fields: [commissions.userId],
    references: [users.uid],
  }),
}));

export const depositRequestsRelations = relations(depositRequests, ({ one }) => ({
  user: one(users, {
    fields: [depositRequests.userId],
    references: [users.uid],
  }),
}));

export const withdrawalRequestsRelations = relations(withdrawalRequests, ({ one }) => ({
  user: one(users, {
    fields: [withdrawalRequests.userId],
    references: [users.uid],
  }),
}));

export const franchiseInquiriesRelations = relations(franchiseInquiries, ({ one }) => ({
  user: one(users, {
    fields: [franchiseInquiries.userId],
    references: [users.uid],
  }),
}));
