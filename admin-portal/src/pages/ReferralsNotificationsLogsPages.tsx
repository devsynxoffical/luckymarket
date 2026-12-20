import React, { useEffect, useState } from 'react';
import { Activity, Bell, CheckCircle2, Gift, Send, XCircle } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { AdminLogItem, AdminReferral } from '../types/admin';
import { Button, Card, PageShell, StatusBadge } from '../components/ui';

export function ReferralsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminReferral[]>([]);

  const load = async () => {
    try {
      const res = await adminApi.listReferrals({ limit: 50 });
      setItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load referrals', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <PageShell
      title="Referrals Program Control"
      subtitle="Audit referral invitations, manually approve bonus free ads, or reject abusive signups."
    >
      <div className="space-y-3">
        {items.length === 0 ? (
          <Card className="p-8 text-center text-slate-500">No referrals recorded.</Card>
        ) : (
          items.map((ref) => (
            <Card key={ref.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Gift className="w-4 h-4 text-[#176b45]" />
                  <span className="font-bold text-[#14181c]">{ref.inviter?.name}</span>
                  <span className="text-xs text-slate-400">invited</span>
                  <span className="font-bold text-[#176b45]">{ref.referredUser?.name}</span>
                  <StatusBadge status={ref.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Code: <strong className="font-mono">{ref.referralCode}</strong> • Inviter Bonus Pool: +{ref.inviter?.freeAdsBonus ?? 0} ads
                </p>
              </div>
              {ref.status === 'PENDING' && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await adminApi.updateReferral(ref.id, 'REWARDED');
                      notify('Referral rewarded & bonus ads granted!', 'success');
                      void load();
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Grant Reward
                  </Button>
                  <Button
                    size="sm"
                    variant="crimson"
                    onClick={async () => {
                      await adminApi.updateReferral(ref.id, 'REJECTED');
                      notify('Referral rejected', 'info');
                      void load();
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </Button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </PageShell>
  );
}

export function NotificationsPage() {
  const { notify } = useToast();
  const [audience, setAudience] = useState<'ALL' | 'SHOP_OWNERS' | 'VERIFIED_USERS'>('ALL');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await adminApi.broadcastNotification({ audience, title, body });
      notify(`Broadcast delivered to ${res.recipientCount} users!`, 'success');
      setTitle('');
      setBody('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Broadcast failed', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <PageShell
      title="Push & In-App Broadcast Center"
      subtitle="Send instant announcements via Firebase Cloud Messaging (FCM) and in-app notification feeds."
    >
      <Card className="p-6 max-w-2xl">
        <form onSubmit={handleSend} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Target Audience
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'ALL', label: 'All Active Users' },
                { id: 'SHOP_OWNERS', label: 'Digital Shop Owners' },
                { id: 'VERIFIED_USERS', label: 'Verified Users' },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setAudience(opt.id as typeof audience)}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    audience === opt.id
                      ? 'brand-gradient text-white border-transparent shadow'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Notification Title
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Eid Special: 50% Off Featured Boosts!"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#176b45] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Message Body
            </label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your announcement message..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#176b45] focus:outline-none"
            />
          </div>

          <Button type="submit" disabled={sending} className="w-full sm:w-auto">
            <Send className="w-4 h-4" />
            {sending ? 'Dispatching Push...' : 'Send Broadcast Now'}
          </Button>
        </form>
      </Card>
    </PageShell>
  );
}

export function AuditLogsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminLogItem[]>([]);
  const [targetType, setTargetType] = useState('');

  const load = async () => {
    try {
      const res = await adminApi.listLogs({ targetType: targetType || undefined, limit: 50 });
      setItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load logs', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, [targetType]);

  return (
    <PageShell
      title="Immutable Admin Audit Logs"
      subtitle="Every moderation, payment verification, role change, and settings update is tracked here."
      actions={
        <select
          value={targetType}
          onChange={(e) => setTargetType(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="">All Target Types</option>
          <option value="LISTING">Listing</option>
          <option value="USER">User</option>
          <option value="SHOP">Shop</option>
          <option value="PAYMENT">Payment</option>
          <option value="APP_SETTING">App Setting</option>
          <option value="BANNER">Banner</option>
          <option value="NOTIFICATION">Broadcast</option>
        </select>
      }
    >
      <Card className="overflow-hidden">
        <div className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No audit logs found.</div>
          ) : (
            items.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-[#14181c]/5 text-[#176b45] mt-0.5">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#14181c]">
                        {log.action}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-bold text-slate-600">
                        {log.targetType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      By <strong>{log.admin?.name}</strong> • Target: <code>{log.targetId}</code>
                    </p>
                  </div>
                </div>
                <span className="text-xs text-slate-400 font-mono">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </PageShell>
  );
}
