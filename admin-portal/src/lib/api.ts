import { auth } from './firebase';
import { computeDemoStats, demoStore } from './demoData';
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

let demoMode = false;
export function setApiDemoMode(enabled: boolean) {
  demoMode = enabled;
}
export function isApiDemoMode(): boolean {
  return demoMode;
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

function emitCountsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('admin:counts-changed'));
  }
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

function paginate<T>(items: T[], page = 1, limit = 20): PaginatedResponse<T> {
  const start = (page - 1) * limit;
  return {
    items: items.slice(start, start + limit),
    pagination: {
      page,
      limit,
      total: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / limit)),
    },
  };
}

function qs(params: Record<string, string | number | boolean | undefined>): string {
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
    if (demoMode) {
      return { authorized: true, adminId: demoStore.users[0].id, roles: ['ADMIN', 'SUPER_ADMIN'] };
    }
    return request<{ authorized: boolean; adminId: string; roles: string[] }>('GET', '/api/v1/admin/health');
  },

  // Dashboard
  async getDashboard(): Promise<DashboardStats> {
    if (demoMode) return computeDemoStats();
    return request<DashboardStats>('GET', '/api/v1/admin/dashboard');
  },

  async runExpiryChecks() {
    if (demoMode) {
      return { reminders7DaySent: 1, reminders1DaySent: 0, expiredCount: 0, expiredPromotionsCount: 0, expiredListingsCount: 0 };
    }
    return request<Record<string, number>>('POST', '/api/v1/admin/subscriptions/check-expiry');
  },

  // Listings
  async listListings(params: { page?: number; limit?: number; status?: string; visibility?: string; q?: string } = {}) {
    if (demoMode) {
      let list = [...demoStore.listings];
      if (params.status) list = list.filter((l) => l.status === params.status);
      if (params.visibility) list = list.filter((l) => l.visibility === params.visibility);
      if (params.q) {
        const q = params.q.toLowerCase();
        list = list.filter((l) => l.title.toLowerCase().includes(q) || l.district.toLowerCase().includes(q));
      }
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminListing>>('GET', `/api/v1/admin/listings${qs(params)}`);
  },

  async getListingDetail(id: string): Promise<AdminListingDetail> {
    if (demoMode) {
      const item = demoStore.listings.find((l) => l.id === id);
      if (!item) throw new Error('Listing not found');
      return {
        ...item,
        attributes: [
          { attributeKey: 'Condition', attributeValue: item.condition },
          { attributeKey: 'Location', attributeValue: `${item.area}, ${item.district}` },
          { attributeKey: 'Visibility', attributeValue: item.visibility },
        ],
        reports: demoStore.listingReports
          .filter((r) => r.listing?.id === id)
          .map((r) => ({
            id: r.id,
            reason: r.reason,
            details: r.details,
            status: r.status,
            createdAt: r.createdAt,
            reporter: r.reporter,
          })),
        moderationHistory: [
          {
            id: 'mh-1',
            previousStatus: 'PENDING',
            newStatus: item.status,
            reason: 'Initial submission',
            createdAt: item.createdAt,
            moderator: { id: demoStore.users[0].id, name: 'Guldar Shah', email: 'admin@lakkimarket.pk' },
          },
        ],
      };
    }
    return request<AdminListingDetail>('GET', `/api/v1/admin/listings/${id}`);
  },

  async deleteListingImage(listingId: string, imageId: string) {
    if (demoMode) {
      const item = demoStore.listings.find((l) => l.id === listingId);
      if (item && item.images) {
        item.images = item.images.filter((img) => img.id !== imageId);
      }
      return { deleted: true, imageId };
    }
    return request('DELETE', `/api/v1/admin/listings/${listingId}/images/${imageId}`);
  },

  async deleteListingVideo(listingId: string) {
    if (demoMode) {
      const item = demoStore.listings.find((l) => l.id === listingId);
      if (item) item.videoUrl = null;
      return { deleted: true, listingId };
    }
    return request('DELETE', `/api/v1/admin/listings/${listingId}/video`);
  },

  async moderateListing(id: string, payload: { status: string; reason?: string }) {
    if (demoMode) {
      const item = demoStore.listings.find((l) => l.id === id);
      if (item) item.status = payload.status as AdminListing['status'];
      emitCountsChanged();
      return item;
    }
    return request('PATCH', `/api/v1/admin/listings/${id}/moderate`, payload);
  },

  async bulkModerateListings(payload: { listingIds: string[]; status: string; reason?: string }) {
    if (demoMode) {
      for (const id of payload.listingIds) {
        const item = demoStore.listings.find((l) => l.id === id);
        if (item) item.status = payload.status as AdminListing['status'];
      }
      emitCountsChanged();
      return { processed: payload.listingIds.length, succeeded: payload.listingIds.length, failed: 0 };
    }
    return request('POST', '/api/v1/admin/listings/bulk-moderate', payload);
  },

  async updateListing(id: string, payload: { title?: string; price?: number; isFeatured?: boolean }) {
    if (demoMode) {
      const item = demoStore.listings.find((l) => l.id === id);
      if (item) Object.assign(item, payload);
      return item;
    }
    return request('PATCH', `/api/v1/admin/listings/${id}`, payload);
  },

  async deleteListing(id: string) {
    if (demoMode) {
      demoStore.listings = demoStore.listings.filter((l) => l.id !== id);
      return { deleted: true };
    }
    return request('DELETE', `/api/v1/admin/listings/${id}`);
  },

  // Users
  async listUsers(params: { page?: number; limit?: number; status?: string; q?: string } = {}) {
    if (demoMode) {
      let list = [...demoStore.users];
      if (params.status) list = list.filter((u) => u.status === params.status);
      if (params.q) {
        const q = params.q.toLowerCase();
        list = list.filter((u) => u.name.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q));
      }
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminUser>>('GET', `/api/v1/admin/users${qs(params)}`);
  },

  async updateUserStatus(id: string, payload: { status: string; reason?: string }) {
    if (demoMode) {
      const u = demoStore.users.find((x) => x.id === id);
      if (u) u.status = payload.status as AdminUser['status'];
      return u;
    }
    return request('PATCH', `/api/v1/admin/users/${id}/status`, payload);
  },

  async updateUserQuota(id: string, payload: { freeAdsBonus?: number; freeAdsUsed?: number; isVerified?: boolean; reason?: string }) {
    if (demoMode) {
      const u = demoStore.users.find((x) => x.id === id);
      if (u) Object.assign(u, payload);
      return u;
    }
    return request('PATCH', `/api/v1/admin/users/${id}/quota`, payload);
  },

  async updateUserRoles(id: string, roles: string[]) {
    if (demoMode) {
      const u = demoStore.users.find((x) => x.id === id);
      if (u) u.roles = roles as AdminUser['roles'];
      return { userId: id, roles };
    }
    return request('PATCH', `/api/v1/admin/users/${id}/roles`, { roles });
  },

  async deleteUser(id: string) {
    if (demoMode) {
      demoStore.users = demoStore.users.filter((x) => x.id !== id);
      return { deleted: true };
    }
    return request('DELETE', `/api/v1/admin/users/${id}`);
  },

  // Shops
  async listShops(params: { page?: number; limit?: number; approvalStatus?: string; subscriptionStatus?: string; q?: string } = {}) {
    if (demoMode) {
      let list = [...demoStore.shops];
      if (params.approvalStatus) list = list.filter((s) => s.approvalStatus === params.approvalStatus);
      if (params.subscriptionStatus) list = list.filter((s) => s.subscriptionStatus === params.subscriptionStatus);
      if (params.q) {
        const q = params.q.toLowerCase();
        list = list.filter((s) => s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q));
      }
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminShop>>('GET', `/api/v1/admin/shops${qs(params)}`);
  },

  async reviewShop(id: string, payload: { approvalStatus: string; isVerified: boolean; rejectionReason?: string }) {
    if (demoMode) {
      const s = demoStore.shops.find((x) => x.id === id);
      if (s) {
        s.approvalStatus = payload.approvalStatus as AdminShop['approvalStatus'];
        s.isVerified = payload.isVerified;
        if (payload.approvalStatus === 'APPROVED') {
          s.subscriptionStatus = 'ACTIVE';
          s.subscriptionExpiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
        }
      }
      emitCountsChanged();
      return s;
    }
    return request('PATCH', `/api/v1/shops/${id}/review`, payload);
  },

  async updateShopSubscription(id: string, payload: { action: string; durationDays?: number; reason?: string }) {
    if (demoMode) {
      const s = demoStore.shops.find((x) => x.id === id);
      if (s) {
        if (payload.action === 'ACTIVATE' || payload.action === 'EXTEND') {
          s.approvalStatus = 'APPROVED';
          s.subscriptionStatus = 'ACTIVE';
          s.isTemporarilyDeactivated = false;
          s.subscriptionExpiresAt = new Date(Date.now() + (payload.durationDays || 30) * 86400000).toISOString();
        } else if (payload.action === 'SUSPEND' || payload.action === 'DEACTIVATE') {
          s.subscriptionStatus = 'SUSPENDED';
          s.isTemporarilyDeactivated = true;
        } else if (payload.action === 'REACTIVATE') {
          s.subscriptionStatus = 'ACTIVE';
          s.isTemporarilyDeactivated = false;
        }
      }
      return s;
    }
    return request('PATCH', `/api/v1/admin/shops/${id}/subscription`, payload);
  },

  // KYC Verifications
  async listShopVerifications(params: { status?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      const list = params.status
        ? demoStore.shopVerifications.filter((v) => v.status === params.status)
        : demoStore.shopVerifications;
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminVerificationItem>>('GET', `/api/v1/admin/verifications/shops${qs(params)}`);
  },

  async listUserVerifications(params: { status?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      const list = params.status
        ? demoStore.userVerifications.filter((v) => v.status === params.status)
        : demoStore.userVerifications;
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminVerificationItem>>('GET', `/api/v1/admin/verifications/users${qs(params)}`);
  },

  async reviewShopVerification(shopId: string, payload: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string }) {
    if (demoMode) {
      const v = demoStore.shopVerifications.find((x) => x.shopId === shopId);
      if (v) v.status = payload.status;
      emitCountsChanged();
      return v;
    }
    return request('PATCH', `/api/v1/admin/shops/${shopId}/verification`, payload);
  },

  async reviewUserVerification(userId: string, payload: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string }) {
    if (demoMode) {
      const v = demoStore.userVerifications.find((x) => x.userId === userId);
      if (v) v.status = payload.status;
      emitCountsChanged();
      return v;
    }
    return request('PATCH', `/api/v1/admin/users/${userId}/verification`, payload);
  },

  // Payments
  async listPayments(params: { status?: string; purpose?: string; q?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      let list = [...demoStore.payments];
      if (params.status) list = list.filter((p) => p.status === params.status);
      if (params.purpose) list = list.filter((p) => p.purpose === params.purpose);
      if (params.q) {
        const q = params.q.toLowerCase();
        list = list.filter((p) => (p.referenceCode || '').toLowerCase().includes(q) || p.user.name.toLowerCase().includes(q));
      }
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminPayment>>('GET', `/api/v1/admin/payments${qs(params)}`);
  },

  async verifyPayment(id: string, payload: { status: 'VERIFIED' | 'REJECTED' | 'REFUNDED'; note?: string }) {
    if (demoMode) {
      const p = demoStore.payments.find((x) => x.id === id);
      if (p) {
        p.status = payload.status;
        p.rejectionReason = payload.status === 'REJECTED' ? (payload.note || null) : null;
        p.verifiedAt = new Date().toISOString();
      }
      emitCountsChanged();
      return p;
    }
    return request('PATCH', `/api/v1/admin/payments/${id}`, payload);
  },

  // Packages & Promotions
  async listPackages(): Promise<AdminPackage[]> {
    if (demoMode) return [...demoStore.packages];
    return request<AdminPackage[]>('GET', '/api/v1/packages/admin');
  },

  async createPackage(payload: Omit<AdminPackage, 'id'>) {
    if (demoMode) {
      const created = { id: `pkg-${Date.now()}`, ...payload };
      demoStore.packages.push(created);
      return created;
    }
    return request<AdminPackage>('POST', '/api/v1/packages', payload);
  },

  async updatePackage(id: string, payload: Partial<AdminPackage>) {
    if (demoMode) {
      const p = demoStore.packages.find((x) => x.id === id);
      if (p) Object.assign(p, payload);
      return p;
    }
    return request<AdminPackage>('PATCH', `/api/v1/packages/${id}`, payload);
  },

  async deactivatePackage(id: string) {
    if (demoMode) {
      const p = demoStore.packages.find((x) => x.id === id);
      if (p) p.isActive = false;
      return p;
    }
    return request('DELETE', `/api/v1/packages/${id}`);
  },

  async listPromotions(params: { status?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      const list = params.status
        ? demoStore.promotions.filter((p) => p.status === params.status)
        : demoStore.promotions;
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminPromotion>>('GET', `/api/v1/admin/promotions${qs(params)}`);
  },

  async updatePromotion(id: string, payload: { status: string; durationDays?: number }) {
    if (demoMode) {
      const p = demoStore.promotions.find((x) => x.id === id);
      if (p) p.status = payload.status as AdminPromotion['status'];
      return p;
    }
    return request('PATCH', `/api/v1/admin/promotions/${id}`, payload);
  },

  // Banners
  async listBanners(): Promise<AdminBanner[]> {
    if (demoMode) return [...demoStore.banners];
    const res = await request<{ banners: AdminBanner[] }>('GET', '/api/v1/banners/admin');
    return res.banners;
  },

  async createBanner(payload: Partial<AdminBanner>) {
    if (demoMode) {
      const b = { id: `ban-${Date.now()}`, ...payload } as AdminBanner;
      demoStore.banners.push(b);
      return b;
    }
    return request('POST', '/api/v1/banners', payload);
  },

  async updateBanner(id: string, payload: Partial<AdminBanner>) {
    if (demoMode) {
      const b = demoStore.banners.find((x) => x.id === id);
      if (b) Object.assign(b, payload);
      return b;
    }
    return request('PATCH', `/api/v1/banners/${id}`, payload);
  },

  async deleteBanner(id: string) {
    if (demoMode) {
      demoStore.banners = demoStore.banners.filter((x) => x.id !== id);
      return { deleted: true };
    }
    return request('DELETE', `/api/v1/banners/${id}`);
  },

  // Categories
  async listCategories(): Promise<AdminCategory[]> {
    if (demoMode) return [...demoStore.categories];
    return request<AdminCategory[]>('GET', '/api/v1/categories/admin');
  },

  async createCategory(payload: { name: string; slug: string; parentId?: string | null; sortOrder?: number; isActive?: boolean }) {
    if (demoMode) {
      const created: AdminCategory = {
        id: `cat-${Date.now()}`,
        parentId: payload.parentId || null,
        name: payload.name,
        slug: payload.slug,
        iconName: null,
        imageUrl: null,
        sortOrder: payload.sortOrder ?? 0,
        isActive: payload.isActive ?? true,
        subcategories: [],
      };
      if (created.parentId) {
        const parent = demoStore.categories.find((c) => c.id === created.parentId);
        parent?.subcategories?.push(created);
      } else {
        demoStore.categories.push(created);
      }
      return created;
    }
    return request('POST', '/api/v1/categories', payload);
  },

  async updateCategory(id: string, payload: Partial<AdminCategory>) {
    if (demoMode) {
      const c = demoStore.categories.find((x) => x.id === id);
      if (c) Object.assign(c, payload);
      return c;
    }
    return request('PATCH', `/api/v1/categories/${id}`, payload);
  },

  async deactivateCategory(id: string) {
    if (demoMode) {
      const c = demoStore.categories.find((x) => x.id === id);
      if (c) c.isActive = false;
      return c;
    }
    return request('DELETE', `/api/v1/categories/${id}`);
  },

  // Locations
  async listLocations(params: { q?: string } = {}): Promise<AdminLocation[]> {
    if (demoMode) {
      if (!params.q) return [...demoStore.locations];
      const q = params.q.toLowerCase();
      return demoStore.locations.filter((l) =>
        `${l.province} ${l.district} ${l.city} ${l.area}`.toLowerCase().includes(q),
      );
    }
    return request<AdminLocation[]>('GET', `/api/v1/locations/admin${qs(params)}`);
  },

  async createLocation(payload: Omit<AdminLocation, 'id'>) {
    if (demoMode) {
      const created = { id: `loc-${Date.now()}`, ...payload };
      demoStore.locations.push(created);
      return created;
    }
    return request<AdminLocation>('POST', '/api/v1/locations', payload);
  },

  async updateLocation(id: string, payload: Partial<AdminLocation>) {
    if (demoMode) {
      const l = demoStore.locations.find((x) => x.id === id);
      if (l) Object.assign(l, payload);
      return l;
    }
    return request<AdminLocation>('PATCH', `/api/v1/locations/${id}`, payload);
  },

  async deactivateLocation(id: string) {
    if (demoMode) {
      const l = demoStore.locations.find((x) => x.id === id);
      if (l) l.isActive = false;
      return l;
    }
    return request('DELETE', `/api/v1/locations/${id}`);
  },

  // Reports, Chat Evidence & Reviews
  async listReports(type: 'listings' | 'users' | 'shops', params: { status?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      const src =
        type === 'listings'
          ? demoStore.listingReports
          : type === 'users'
            ? demoStore.userReports
            : demoStore.shopReports;
      const list = params.status ? src.filter((r) => r.status === params.status) : src;
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminReport>>('GET', `/api/v1/admin/reports/${type}${qs(params)}`);
  },

  async resolveReport(type: 'listings' | 'users' | 'shops', id: string, payload: { status: string; resolutionNote?: string }) {
    if (demoMode) {
      const src =
        type === 'listings'
          ? demoStore.listingReports
          : type === 'users'
            ? demoStore.userReports
            : demoStore.shopReports;
      const r = src.find((x) => x.id === id);
      if (r) {
        r.status = payload.status as AdminReport['status'];
        r.resolutionNote = payload.resolutionNote;
      }
      emitCountsChanged();
      return r;
    }
    return request('PATCH', `/api/v1/admin/reports/${type}/${id}`, payload);
  },

  async listReviews(params: { q?: string; page?: number; limit?: number } = {}) {
    if (demoMode) return paginate(demoStore.reviews, params.page, params.limit);
    return request<PaginatedResponse<AdminReview>>('GET', `/api/v1/admin/reviews${qs(params)}`);
  },

  async deleteReview(id: string) {
    if (demoMode) {
      demoStore.reviews = demoStore.reviews.filter((r) => r.id !== id);
      return { deleted: true };
    }
    return request('DELETE', `/api/v1/admin/reviews/${id}`);
  },

  // Referrals
  async listReferrals(params: { status?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      const list = params.status
        ? demoStore.referrals.filter((r) => r.status === params.status)
        : demoStore.referrals;
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminReferral>>('GET', `/api/v1/admin/referrals${qs(params)}`);
  },

  async updateReferral(id: string, status: 'REWARDED' | 'REJECTED') {
    if (demoMode) {
      const r = demoStore.referrals.find((x) => x.id === id);
      if (r) r.status = status;
      return r;
    }
    return request('PATCH', `/api/v1/admin/referrals/${id}`, { status });
  },

  // Notifications Broadcast
  async broadcastNotification(payload: { audience: string; title: string; body: string; userIds?: string[] }) {
    if (demoMode) {
      return { audience: payload.audience, recipientCount: demoStore.users.length };
    }
    return request<{ audience: string; recipientCount: number }>('POST', '/api/v1/admin/notifications/broadcast', payload);
  },

  // Settings & CMS
  async listSettings(): Promise<AppSettingRow[]> {
    if (demoMode) return [...demoStore.settings];
    return request<AppSettingRow[]>('GET', '/api/v1/settings');
  },

  async upsertSetting(key: string, value: Record<string, unknown>, description?: string) {
    if (demoMode) {
      const existing = demoStore.settings.find((s) => s.key === key);
      if (existing) {
        existing.value = value;
        existing.updatedAt = new Date().toISOString();
      } else {
        demoStore.settings.push({
          id: `set-${Date.now()}`,
          key,
          value,
          description: description ?? null,
          updatedAt: new Date().toISOString(),
        });
      }
      return { key, value };
    }
    return request('PUT', `/api/v1/settings/${key}`, { value, description });
  },

  // Audit Logs
  async listLogs(params: { action?: string; targetType?: string; page?: number; limit?: number } = {}) {
    if (demoMode) {
      let list = [...demoStore.logs];
      if (params.action) list = list.filter((l) => l.action.includes(params.action!));
      if (params.targetType) list = list.filter((l) => l.targetType === params.targetType);
      return paginate(list, params.page, params.limit);
    }
    return request<PaginatedResponse<AdminLogItem>>('GET', `/api/v1/admin/logs${qs(params)}`);
  },
};
