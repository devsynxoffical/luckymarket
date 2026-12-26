import { auth } from './firebase';
import type {
  AdminBanner,
  AdminCategory,
  AdminListing,
  AdminListingDetail,
  AdminLocation,
  AdminLogItem,
  AdminPackage,
  AdminPayment,
  AdminPromotion,
  AdminReferral,
  AdminReport,
  AdminReview,
  AdminShop,
  AdminUser,
  AdminVerificationItem,
  AppSettingRow,
  DashboardStats,
  PaginatedResponse,
} from '../types/admin';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function emitCountsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('admin:counts-changed'));
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  if (method !== 'GET') {
    emitCountsChanged();
  }
  return json.data as T;
}

function qs(
  params: Record<string, string | number | boolean | undefined>,
): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const adminApi = {
  // Health & Auth
  async checkAdminHealth() {
    return request<{ authorized: boolean; adminId: string; roles: string[] }>(
      'GET',
      '/api/v1/admin/health',
    );
  },

  // Dashboard
  async getDashboard(): Promise<DashboardStats> {
    return request<DashboardStats>('GET', '/api/v1/admin/dashboard');
  },

  async runExpiryChecks() {
    return request<Record<string, number>>(
      'POST',
      '/api/v1/admin/subscriptions/check-expiry',
    );
  },

  // Listings
  async listListings(
    params: {
      page?: number;
      limit?: number;
      status?: string;
      visibility?: string;
      q?: string;
    } = {},
  ) {
    return request<PaginatedResponse<AdminListing>>(
      'GET',
      `/api/v1/admin/listings${qs(params)}`,
    );
  },

  async getListingDetail(id: string): Promise<AdminListingDetail> {
    return request<AdminListingDetail>('GET', `/api/v1/admin/listings/${id}`);
  },

  async deleteListingImage(listingId: string, imageId: string) {
    return request(
      'DELETE',
      `/api/v1/admin/listings/${listingId}/images/${imageId}`,
    );
  },

  async deleteListingVideo(listingId: string) {
    return request('DELETE', `/api/v1/admin/listings/${listingId}/video`);
  },

  async moderateListing(
    id: string,
    payload: { status: string; reason?: string },
  ) {
    return request('PATCH', `/api/v1/admin/listings/${id}/moderate`, payload);
  },

  async bulkModerateListings(payload: {
    listingIds: string[];
    status: string;
    reason?: string;
  }) {
    return request('POST', '/api/v1/admin/listings/bulk-moderate', payload);
  },

  async updateListing(
    id: string,
    payload: { title?: string; price?: number; isFeatured?: boolean },
  ) {
    return request('PATCH', `/api/v1/admin/listings/${id}`, payload);
  },

  async deleteListing(id: string) {
    return request('DELETE', `/api/v1/admin/listings/${id}`);
  },

  // Users
  async listUsers(
    params: { page?: number; limit?: number; status?: string; q?: string } = {},
  ) {
    return request<PaginatedResponse<AdminUser>>(
      'GET',
      `/api/v1/admin/users${qs(params)}`,
    );
  },

  async updateUserStatus(
    id: string,
    payload: { status: string; reason?: string },
  ) {
    return request('PATCH', `/api/v1/admin/users/${id}/status`, payload);
  },

  async updateUserQuota(
    id: string,
    payload: {
      freeAdsBonus?: number;
      freeAdsUsed?: number;
      isVerified?: boolean;
      reason?: string;
    },
  ) {
    return request('PATCH', `/api/v1/admin/users/${id}/quota`, payload);
  },

  async updateUserRoles(id: string, roles: string[]) {
    return request('PATCH', `/api/v1/admin/users/${id}/roles`, { roles });
  },

  async deleteUser(id: string) {
    return request('DELETE', `/api/v1/admin/users/${id}`);
  },

  // Shops
  async listShops(
    params: {
      page?: number;
      limit?: number;
      approvalStatus?: string;
      subscriptionStatus?: string;
      q?: string;
    } = {},
  ) {
    return request<PaginatedResponse<AdminShop>>(
      'GET',
      `/api/v1/admin/shops${qs(params)}`,
    );
  },

  async reviewShop(
    id: string,
    payload: {
      approvalStatus: string;
      isVerified: boolean;
      rejectionReason?: string;
    },
  ) {
    return request('PATCH', `/api/v1/shops/${id}/review`, payload);
  },

  async updateShopSubscription(
    id: string,
    payload: { action: string; durationDays?: number; reason?: string },
  ) {
    return request('PATCH', `/api/v1/admin/shops/${id}/subscription`, payload);
  },

  // ID Verifications
  async listShopVerifications(
    params: { status?: string; page?: number; limit?: number } = {},
  ) {
    return request<PaginatedResponse<AdminVerificationItem>>(
      'GET',
      `/api/v1/admin/verifications/shops${qs(params)}`,
    );
  },

  async listUserVerifications(
    params: { status?: string; page?: number; limit?: number } = {},
  ) {
    return request<PaginatedResponse<AdminVerificationItem>>(
      'GET',
      `/api/v1/admin/verifications/users${qs(params)}`,
    );
  },

  async reviewShopVerification(
    shopId: string,
    payload: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string },
  ) {
    return request(
      'PATCH',
      `/api/v1/admin/shops/${shopId}/verification`,
      payload,
    );
  },

  async reviewUserVerification(
    userId: string,
    payload: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string },
  ) {
    return request(
      'PATCH',
      `/api/v1/admin/users/${userId}/verification`,
      payload,
    );
  },

  // Payments
  async listPayments(
    params: {
      status?: string;
      purpose?: string;
      q?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    return request<PaginatedResponse<AdminPayment>>(
      'GET',
      `/api/v1/admin/payments${qs(params)}`,
    );
  },

  async verifyPayment(
    id: string,
    payload: { status: 'VERIFIED' | 'REJECTED' | 'REFUNDED'; note?: string },
  ) {
    return request('PATCH', `/api/v1/admin/payments/${id}`, payload);
  },

  // Packages & Promotions
  async listPackages(): Promise<AdminPackage[]> {
    return request<AdminPackage[]>('GET', '/api/v1/packages/admin');
  },

  async createPackage(payload: Omit<AdminPackage, 'id'>) {
    return request<AdminPackage>('POST', '/api/v1/packages', payload);
  },

  async updatePackage(id: string, payload: Partial<AdminPackage>) {
    return request<AdminPackage>('PATCH', `/api/v1/packages/${id}`, payload);
  },

  async deactivatePackage(id: string) {
    return request('DELETE', `/api/v1/packages/${id}`);
  },

  async listPromotions(
    params: { status?: string; page?: number; limit?: number } = {},
  ) {
    return request<PaginatedResponse<AdminPromotion>>(
      'GET',
      `/api/v1/admin/promotions${qs(params)}`,
    );
  },

  async updatePromotion(
    id: string,
    payload: { status: string; durationDays?: number },
  ) {
    return request('PATCH', `/api/v1/admin/promotions/${id}`, payload);
  },

  // Banners
  async listBanners(): Promise<AdminBanner[]> {
    const res = await request<{ banners: AdminBanner[] }>(
      'GET',
      '/api/v1/banners/admin',
    );
    return res.banners;
  },

  async createBanner(payload: Partial<AdminBanner>) {
    return request('POST', '/api/v1/banners', payload);
  },

  async updateBanner(id: string, payload: Partial<AdminBanner>) {
    return request('PATCH', `/api/v1/banners/${id}`, payload);
  },

  async deleteBanner(id: string) {
    return request('DELETE', `/api/v1/banners/${id}`);
  },

  // Categories
  async listCategories(): Promise<AdminCategory[]> {
    return request<AdminCategory[]>('GET', '/api/v1/categories/admin');
  },

  async createCategory(payload: {
    name: string;
    slug: string;
    parentId?: string | null;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    return request('POST', '/api/v1/categories', payload);
  },

  async updateCategory(id: string, payload: Partial<AdminCategory>) {
    return request('PATCH', `/api/v1/categories/${id}`, payload);
  },

  async deactivateCategory(id: string) {
    return request('DELETE', `/api/v1/categories/${id}`);
  },

  // Locations
  async listLocations(params: { q?: string } = {}): Promise<AdminLocation[]> {
    return request<AdminLocation[]>(
      'GET',
      `/api/v1/locations/admin${qs(params)}`,
    );
  },

  async createLocation(payload: Omit<AdminLocation, 'id'>) {
    return request<AdminLocation>('POST', '/api/v1/locations', payload);
  },

  async updateLocation(id: string, payload: Partial<AdminLocation>) {
    return request<AdminLocation>('PATCH', `/api/v1/locations/${id}`, payload);
  },

  async deactivateLocation(id: string) {
    return request('DELETE', `/api/v1/locations/${id}`);
  },

  // Reports & Reviews
  async listReports(
    type: 'listings' | 'users' | 'shops',
    params: { status?: string; page?: number; limit?: number } = {},
  ) {
    return request<PaginatedResponse<AdminReport>>(
      'GET',
      `/api/v1/admin/reports/${type}${qs(params)}`,
    );
  },

  async resolveReport(
    type: 'listings' | 'users' | 'shops',
    id: string,
    payload: { status: string; resolutionNote?: string },
  ) {
    return request('PATCH', `/api/v1/admin/reports/${type}/${id}`, payload);
  },

  async listReviews(params: { q?: string; page?: number; limit?: number } = {}) {
    return request<PaginatedResponse<AdminReview>>(
      'GET',
      `/api/v1/admin/reviews${qs(params)}`,
    );
  },

  async deleteReview(id: string) {
    return request('DELETE', `/api/v1/admin/reviews/${id}`);
  },

  // Referrals
  async listReferrals(
    params: { status?: string; page?: number; limit?: number } = {},
  ) {
    return request<PaginatedResponse<AdminReferral>>(
      'GET',
      `/api/v1/admin/referrals${qs(params)}`,
    );
  },

  async updateReferral(id: string, status: 'REWARDED' | 'REJECTED') {
    return request('PATCH', `/api/v1/admin/referrals/${id}`, { status });
  },

  // Notifications Broadcast
  async broadcastNotification(payload: {
    audience: string;
    title: string;
    body: string;
    userIds?: string[];
  }) {
    return request<{ audience: string; recipientCount: number }>(
      'POST',
      '/api/v1/admin/notifications/broadcast',
      payload,
    );
  },

  // Settings & CMS
  async listSettings(): Promise<AppSettingRow[]> {
    return request<AppSettingRow[]>('GET', '/api/v1/settings');
  },

  async upsertSetting(
    key: string,
    value: Record<string, unknown>,
    description?: string,
  ) {
    return request('PUT', `/api/v1/settings/${key}`, { value, description });
  },

  // Audit Logs
  async listLogs(
    params: {
      action?: string;
      targetType?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    return request<PaginatedResponse<AdminLogItem>>(
      'GET',
      `/api/v1/admin/logs${qs(params)}`,
    );
  },
};
