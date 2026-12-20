export type RoleName = 'USER' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'BLOCKED' | 'DELETED';
export type ListingStatus =
  | 'PENDING'
  | 'PENDING_PAYMENT'
  | 'APPROVED'
  | 'REJECTED'
  | 'SOLD'
  | 'PAUSED'
  | 'EXPIRED';
export type ListingVisibility = 'MARKETPLACE' | 'SHOP_ONLY';
export type ShopApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ShopSubscriptionStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'REJECTED';
export type ShopVerificationStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED';
export type PaymentPurpose =
  | 'PACKAGE'
  | 'SHOP_APPLICATION'
  | 'SHOP_RENEWAL'
  | 'PAID_AD'
  | 'LISTING_PROMOTION';
export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REFUNDED';
export type ReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
export type PromotionStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'REJECTED';
export type ReferralStatus = 'PENDING' | 'REWARDED' | 'REJECTED';

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: Pagination;
}

export interface DashboardStats {
  users: {
    total: number;
    active: number;
    suspended: number;
    blocked: number;
    verified: number;
  };
  listings: {
    total: number;
    pending: number;
    pendingPayment: number;
    approved: number;
    rejected: number;
    sold: number;
    expired: number;
    featured: number;
  };
  shops: {
    total: number;
    pending: number;
    approved: number;
    active: number;
    expiringSoon: number;
  };
  verifications: {
    pendingShops: number;
    pendingUsers: number;
    totalPending: number;
  };
  reports: {
    openListingReports: number;
    openUserReports: number;
    openShopReports: number;
  };
  payments: {
    pending: number;
    verified: number;
    totalVerifiedRevenuePkr: number;
  };
  promotions: {
    active: number;
  };
}

export interface AdminUser {
  id: string;
  firebaseUid: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  isVerified: boolean;
  verificationStatus?: ShopVerificationStatus;
  freeAdsUsed?: number;
  freeAdsBonus?: number;
  roles: RoleName[];
  createdAt: string;
}

export interface AdminListingImage {
  id: string;
  url: string;
  isMain?: boolean;
  sortOrder?: number;
}

export interface AdminListing {
  id: string;
  title: string;
  description: string;
  titleUr?: string | null;
  descriptionUr?: string | null;
  price: number;
  condition: string;
  brand?: string | null;
  isNegotiable?: boolean;
  status: ListingStatus;
  visibility: ListingVisibility;
  isFeatured: boolean;
  province: string;
  district: string;
  area: string;
  contactPhone?: string | null;
  whatsappPhone?: string | null;
  videoUrl?: string | null;
  viewsCount: number;
  expiresAt: string | null;
  createdAt: string;
  images?: AdminListingImage[];
  seller: {
    id: string;
    name: string;
    email: string | null;
    phone?: string | null;
    isVerified?: boolean;
    status?: UserStatus;
  };
  category: { id: string; name: string; slug: string };
  subcategory?: { id: string; name: string; slug: string } | null;
  shop?: { id: string; name: string; city?: string } | null;
}

export interface AdminListingDetail extends AdminListing {
  attributes?: Array<{ id?: string; attributeKey: string; attributeValue: string }>;
  reports?: Array<{
    id: string;
    reason: string;
    details: string | null;
    status: ReportStatus;
    createdAt: string;
    reporter?: { id: string; name: string };
  }>;
  moderationHistory?: Array<{
    id: string;
    previousStatus: string;
    newStatus: string;
    reason: string | null;
    createdAt: string;
    moderator?: { id: string; name: string; email: string | null };
  }>;
}

export interface AdminShop {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  city: string;
  address: string | null;
  description: string;
  contactPhone: string;
  logoUrl: string | null;
  coverUrl: string | null;
  approvalStatus: ShopApprovalStatus;
  isVerified: boolean;
  verificationStatus: ShopVerificationStatus;
  subscriptionStatus: ShopSubscriptionStatus;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  isTemporarilyDeactivated: boolean;
  rejectionReason: string | null;
  createdAt: string;
  owner?: { id: string; name: string; email: string | null; phone: string | null };
  _count?: { listings: number; followers: number; reports: number };
}

export interface AdminPayment {
  id: string;
  userId: string;
  purpose: PaymentPurpose;
  amount: number;
  currency: string;
  status: PaymentStatus;
  referenceCode: string | null;
  proofUrl: string | null;
  rejectionReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string | null };
  package?: { id: string; name: string; durationDays: number; isFeatured: boolean } | null;
  listing?: { id: string; title: string } | null;
  shop?: { id: string; name: string; city: string } | null;
}

export interface AdminVerificationItem {
  id: string;
  shopId?: string;
  userId?: string;
  cnicFrontKey: string;
  cnicBackKey: string;
  selfieKey: string;
  status: ShopVerificationStatus;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  shop?: {
    id: string;
    name: string;
    city: string;
    category: string;
    owner?: { id: string; name: string; email: string | null; phone: string | null };
  };
  user?: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    isVerified: boolean;
  };
}

export interface AdminReport {
  id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  resolutionNote?: string | null;
  conversationId?: string | null;
  createdAt: string;
  reporter: { id: string; name: string };
  listing?: { id: string; title: string; status: string };
  reportedUser?: { id: string; name: string; status: string };
  shop?: { id: string; name: string; city: string; approvalStatus: string };
}

export interface AdminBanner {
  id: string;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  imageUrl: string;
  actionType: 'CATEGORY' | 'LISTING' | 'SHOP' | 'URL' | 'NONE';
  actionTarget: string | null;
  backgroundColor: string;
  sortOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export interface AdminCategory {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  iconName: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  subcategories?: AdminCategory[];
}

export interface AdminPackage {
  id: string;
  name: string;
  description: string | null;
  price: number;
  durationDays: number;
  maxListings: number;
  isFeatured: boolean;
  isActive: boolean;
}

export interface AdminPromotion {
  id: string;
  listingId: string;
  userId: string;
  packageId: string;
  status: PromotionStatus;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  listing: { id: string; title: string; isFeatured: boolean; status: string };
  user: { id: string; name: string; email: string | null };
}

export interface AdminLocation {
  id: string;
  province: string;
  district: string;
  city: string;
  area: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string | null;
  ownerReply: string | null;
  createdAt: string;
  reviewer: { id: string; name: string };
  reviewee: { id: string; name: string };
  listing?: { id: string; title: string } | null;
}

export interface AdminReferral {
  id: string;
  referralCode: string;
  status: ReferralStatus;
  rewardGrantedAt: string | null;
  createdAt: string;
  inviter: { id: string; name: string; email: string | null; freeAdsBonus: number };
  referredUser: { id: string; name: string; email: string | null; isVerified: boolean };
}

export interface AdminLogItem {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  admin: { id: string; name: string; email: string | null };
}

export interface AppSettingRow {
  id: string;
  key: string;
  value: Record<string, unknown>;
  description: string | null;
  updatedAt: string;
}
