import React, { useEffect, useState } from 'react';
import { BadgeCheck, Ban, CheckCircle2, Search, Shield, Sliders, Trash2 } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AdminUser, RoleName } from '../types/admin';
import { Button, Card, Modal, PageShell, StatusBadge } from '../components/ui';

const ALL_ROLES: RoleName[] = ['USER', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN'];

export function UsersPage() {
  const { hasRole } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');

  const [quotaTarget, setQuotaTarget] = useState<AdminUser | null>(null);
  const [bonusAds, setBonusAds] = useState('0');
  const [usedAds, setUsedAds] = useState('0');
  const [isVerified, setIsVerified] = useState(false);

  const [roleTarget, setRoleTarget] = useState<AdminUser | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<RoleName[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listUsers({ status, q, limit: 50 });
      setItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [status]);

  const handleStatus = async (id: string, nextStatus: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED') => {
    try {
      await adminApi.updateUserStatus(id, { status: nextStatus });
      notify(`User status set to ${nextStatus}`, 'success');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const handleSaveQuota = async () => {
    if (!quotaTarget) return;
    try {
      await adminApi.updateUserQuota(quotaTarget.id, {
        freeAdsBonus: Number(bonusAds),
        freeAdsUsed: Number(usedAds),
        isVerified,
      });
      notify('User quota & verification updated', 'success');
      setQuotaTarget(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleSaveRoles = async () => {
    if (!roleTarget || selectedRoles.length === 0) return;
    try {
      await adminApi.updateUserRoles(roleTarget.id, selectedRoles);
      notify('Staff roles updated', 'success');
      setRoleTarget(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Role update failed', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Soft-delete this user and pause their ads & shop?')) return;
    try {
      await adminApi.deleteUser(id);
      notify('User deleted', 'info');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <PageShell
      title="Users & Staff RBAC"
      subtitle="Manage accounts, grant blue verification ticks, adjust free-ad quotas, and assign staff roles."
    >
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void load()}
              placeholder="Search name, email, or phone..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#176b45]"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="BLOCKED">Blocked</option>
          </select>
          <Button onClick={() => void load()}>Search</Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="p-4">User</th>
                <th className="p-4">Roles</th>
                <th className="p-4">Ads Quota</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : (
                items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80">
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#14181c]">{u.name}</span>
                        {u.isVerified && (
                          <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {u.email || 'No email'} • {u.phone || 'No phone'}
                      </p>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span
                            key={r}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              r === 'SUPER_ADMIN'
                                ? 'bg-[#c81010] text-white'
                                : r === 'ADMIN'
                                  ? 'bg-[#176b45] text-white'
                                  : r === 'MODERATOR'
                                    ? 'bg-[#14181c] text-white'
                                    : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 text-xs text-slate-700 font-semibold">
                      Used: {u.freeAdsUsed ?? 0} • Bonus: +{u.freeAdsBonus ?? 0}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {u.status !== 'ACTIVE' ? (
                          <button
                            onClick={() => handleStatus(u.id, 'ACTIVE')}
                            title="Activate"
                            className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleStatus(u.id, 'SUSPENDED')}
                            title="Suspend"
                            className="p-1.5 rounded-lg text-[#c81010] hover:bg-red-50"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setQuotaTarget(u);
                            setBonusAds(String(u.freeAdsBonus ?? 0));
                            setUsedAds(String(u.freeAdsUsed ?? 0));
                            setIsVerified(u.isVerified);
                          }}
                          title="Quota & Verification"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Sliders className="w-4 h-4" />
                        </button>
                        {hasRole('SUPER_ADMIN') && (
                          <button
                            onClick={() => {
                              setRoleTarget(u);
                              setSelectedRoles([...u.roles]);
                            }}
                            title="Assign Roles"
                            className="p-1.5 rounded-lg text-[#176b45] hover:bg-emerald-50"
                          >
                            <Shield className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(u.id)}
                          title="Delete User"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#c81010] hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
        open={Boolean(quotaTarget)}
        onClose={() => setQuotaTarget(null)}
        title={`Quota & Verification — ${quotaTarget?.name}`}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Free Ads Used
              </label>
              <input
                type="number"
                value={usedAds}
                onChange={(e) => setUsedAds(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Bonus Free Ads
              </label>
              <input
                type="number"
                value={bonusAds}
                onChange={(e) => setBonusAds(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isVerified}
              onChange={(e) => setIsVerified(e.target.checked)}
              className="w-4 h-4 accent-[#176b45]"
            />
            <span className="text-sm font-semibold text-slate-800">
              Verified Blue Tick Badge
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setQuotaTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveQuota}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title={`Assign Staff Roles — ${roleTarget?.name}`}
      >
        <div className="space-y-2.5">
          {ALL_ROLES.map((r) => (
            <label
              key={r}
              className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedRoles.includes(r)}
                onChange={(e) =>
                  setSelectedRoles((prev) =>
                    e.target.checked ? [...prev, r] : prev.filter((x) => x !== r),
                  )
                }
                className="w-4 h-4 accent-[#176b45]"
              />
              <span className="text-sm font-bold text-[#14181c]">{r}</span>
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="outline" onClick={() => setRoleTarget(null)}>
            Cancel
          </Button>
          <Button onClick={handleSaveRoles}>Update Roles</Button>
        </div>
      </Modal>
    </PageShell>
  );
}
