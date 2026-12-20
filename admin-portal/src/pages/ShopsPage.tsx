import React, { useEffect, useState } from 'react';
import { BadgeCheck, CalendarPlus, CheckCircle2, Pause, Search, XCircle } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { AdminShop } from '../types/admin';
import { Button, Card, Modal, PageShell, StatusBadge } from '../components/ui';

export function ShopsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvalStatus, setApprovalStatus] = useState('');
  const [subscriptionStatus, setSubscriptionStatus] = useState('');
  const [q, setQ] = useState('');
  const [subTarget, setSubTarget] = useState<AdminShop | null>(null);
  const [subAction, setSubAction] = useState('EXTEND');
  const [subDays, setSubDays] = useState('30');
  const [subReason, setSubReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listShops({ approvalStatus, subscriptionStatus, q, limit: 50 });
      setItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load shops', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [approvalStatus, subscriptionStatus]);

  const handleReview = async (shop: AdminShop, nextStatus: 'APPROVED' | 'REJECTED') => {
    try {
      await adminApi.reviewShop(shop.id, {
        approvalStatus: nextStatus,
        isVerified: shop.isVerified,
      });
      notify(`Shop ${nextStatus.toLowerCase()}`, 'success');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Review failed', 'error');
    }
  };

  const handleSubscriptionSave = async () => {
    if (!subTarget) return;
    try {
      await adminApi.updateShopSubscription(subTarget.id, {
        action: subAction,
        durationDays: Number(subDays) || 30,
        reason: subReason || undefined,
      });
      notify(`Shop subscription updated (${subAction})`, 'success');
      setSubTarget(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <PageShell
      title="Digital Shops & Subscriptions"
      subtitle="Approve shop applications, extend monthly subscriptions, or suspend non-compliant shops."
    >
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void load()}
              placeholder="Search shop name, city, or category..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#176b45]"
            />
          </div>
          <select
            value={approvalStatus}
            onChange={(e) => setApprovalStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Approval</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <select
            value={subscriptionStatus}
            onChange={(e) => setSubscriptionStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Subscriptions</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="EXPIRED">Expired</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
          <Button onClick={() => void load()}>Filter</Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="p-4">Shop</th>
                <th className="p-4">Owner</th>
                <th className="p-4">Approval</th>
                <th className="p-4">Subscription</th>
                <th className="p-4">Products / Followers</th>
                <th className="p-4 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Loading shops...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    No shops found.
                  </td>
                </tr>
              ) : (
                items.map((shop) => (
                  <tr key={shop.id} className="hover:bg-slate-50/80">
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#14181c]">{shop.name}</span>
                        {shop.isVerified && (
                          <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {shop.category} • {shop.city}
                      </p>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-slate-800">{shop.owner?.name}</p>
                      <p className="text-xs text-slate-500">{shop.contactPhone}</p>
                    </td>
                    <td className="p-4">
                      <StatusBadge status={shop.approvalStatus} />
                    </td>
                    <td className="p-4">
                      <StatusBadge status={shop.subscriptionStatus} />
                      {shop.subscriptionExpiresAt && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Expires {shop.subscriptionExpiresAt.slice(0, 10)}
                        </p>
                      )}
                    </td>
                    <td className="p-4 text-xs font-semibold text-slate-700">
                      {shop._count?.listings ?? 0} ads • {shop._count?.followers ?? 0} followers
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {shop.approvalStatus !== 'APPROVED' && (
                          <Button
                            size="sm"
                            onClick={() => handleReview(shop, 'APPROVED')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </Button>
                        )}
                        {shop.approvalStatus === 'PENDING' && (
                          <Button
                            size="sm"
                            variant="crimson"
                            onClick={() => handleReview(shop, 'REJECTED')}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSubTarget(shop);
                            setSubAction('EXTEND');
                            setSubDays('30');
                            setSubReason('');
                          }}
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Subscription
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(subTarget)}
        onClose={() => setSubTarget(null)}
        title={`Manage Subscription — ${subTarget?.name}`}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Action
            </label>
            <select
              value={subAction}
              onChange={(e) => setSubAction(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="ACTIVATE">Activate Fresh Subscription</option>
              <option value="EXTEND">Extend Existing Subscription</option>
              <option value="REACTIVATE">Reactivate Hidden Shop</option>
              <option value="DEACTIVATE">Temporarily Deactivate</option>
              <option value="SUSPEND">Suspend Shop</option>
            </select>
          </div>
          {(subAction === 'ACTIVATE' || subAction === 'EXTEND') && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Duration (Days)
              </label>
              <input
                type="number"
                value={subDays}
                onChange={(e) => setSubDays(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Admin Note / Reason
            </label>
            <input
              value={subReason}
              onChange={(e) => setSubReason(e.target.value)}
              placeholder="Optional note for audit log..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSubTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSubscriptionSave}>Apply Action</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
