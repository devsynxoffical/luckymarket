import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BadgeCheck,
  Clock,
  CreditCard,
  Flag,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { DashboardStats } from '../types/admin';
import { Button, Card, PageShell, StatCard } from '../components/ui';

const revenueTrend = [
  { day: 'Mon', revenue: 1450, ads: 34 },
  { day: 'Tue', revenue: 2100, ads: 48 },
  { day: 'Wed', revenue: 1850, ads: 41 },
  { day: 'Thu', revenue: 3200, ads: 62 },
  { day: 'Fri', revenue: 4100, ads: 78 },
  { day: 'Sat', revenue: 3750, ads: 71 },
  { day: 'Sun', revenue: 4950, ads: 89 },
];

export function DashboardPage() {
  const { notify } = useToast();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningJob, setRunningJob] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminApi.getDashboard();
      setStats(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleRunExpiry = async () => {
    setRunningJob(true);
    try {
      const res = await adminApi.runExpiryChecks();
      notify(
        `Expiry job done: ${res.expiredCount ?? 0} shops, ${res.expiredListingsCount ?? 0} listings, ${res.expiredPromotionsCount ?? 0} promotions expired.`,
        'success',
      );
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Expiry check failed', 'error');
    } finally {
      setRunningJob(false);
    }
  };

  const listingBreakdown = stats
    ? [
        { name: 'Approved', count: stats.listings.approved },
        { name: 'Pending', count: stats.listings.pending },
        { name: 'Paid Wait', count: stats.listings.pendingPayment },
        { name: 'Featured', count: stats.listings.featured },
        { name: 'Sold', count: stats.listings.sold },
      ]
    : [];

  return (
    <PageShell
      title="Executive Command Center"
      subtitle="Real-time overview of Lakki Market users, listings, shops, KYC, and PKR revenue."
      actions={
        <>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="dark" onClick={handleRunExpiry} disabled={runningJob}>
            <Clock className="w-4 h-4 text-[#d99a35]" />
            {runningJob ? 'Running Checks...' : 'Run Expiry Scheduler'}
          </Button>
        </>
      }
    >
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Verified Revenue"
          value={stats?.payments.totalVerifiedRevenuePkr ?? 0}
          prefix="PKR "
          subtext={`${stats?.payments.verified ?? 0} verified • ${stats?.payments.pending ?? 0} pending receipts`}
          icon={CreditCard}
          accent="green"
          delay={0.02}
        />
        <StatCard
          label="Total Users"
          value={stats?.users.total ?? 0}
          subtext={`${stats?.users.verified ?? 0} verified • ${stats?.users.suspended ?? 0} suspended`}
          icon={Users}
          accent="obsidian"
          delay={0.07}
        />
        <StatCard
          label="Total Listings"
          value={stats?.listings.total ?? 0}
          subtext={`${stats?.listings.approved ?? 0} live • ${stats?.listings.pending ?? 0} pending moderation`}
          icon={ShoppingBag}
          accent="amber"
          delay={0.12}
        />
        <StatCard
          label="Active Digital Shops"
          value={stats?.shops.active ?? 0}
          subtext={`${stats?.shops.pending ?? 0} pending approval • ${stats?.shops.expiringSoon ?? 0} expiring soon`}
          icon={Store}
          accent="crimson"
          delay={0.17}
        />
      </div>

      {/* Action Queues Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            to: '/listings',
            label: 'Pending Ads Moderation',
            count: (stats?.listings.pending ?? 0) + (stats?.listings.pendingPayment ?? 0),
            icon: ShoppingBag,
            urgent: (stats?.listings.pending ?? 0) > 0,
          },
          {
            to: '/payments',
            label: 'Pending Payment Receipts',
            count: stats?.payments.pending ?? 0,
            icon: CreditCard,
            urgent: (stats?.payments.pending ?? 0) > 0,
          },
          {
            to: '/verifications',
            label: 'Pending KYC Reviews',
            count: stats?.verifications.totalPending ?? 0,
            icon: BadgeCheck,
            urgent: (stats?.verifications.totalPending ?? 0) > 0,
          },
          {
            to: '/reports',
            label: 'Open Abuse Reports',
            count:
              (stats?.reports.openListingReports ?? 0) +
              (stats?.reports.openUserReports ?? 0) +
              (stats?.reports.openShopReports ?? 0),
            icon: Flag,
            urgent:
              (stats?.reports.openListingReports ?? 0) +
                (stats?.reports.openUserReports ?? 0) +
                (stats?.reports.openShopReports ?? 0) >
              0,
          },
        ].map((q, idx) => {
          const Icon = q.icon;
          return (
            <motion.div
              key={q.to}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + idx * 0.05 }}
            >
              <Link
                to={q.to}
                className="group flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#176b45] shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2.5 rounded-xl ${
                      q.urgent
                        ? 'bg-[#c81010]/10 text-[#c81010]'
                        : 'bg-[#176b45]/10 text-[#176b45]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      {q.label}
                    </p>
                    <p className="text-xl font-extrabold text-[#14181c]">
                      {q.count}
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#176b45] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-[#14181c]">
                Weekly Revenue & Ad Velocity
              </h2>
              <p className="text-xs text-slate-500">
                PKR collections across paid ads, featured boosts & shop subscriptions
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#176b45]/10 text-[#176b45]">
              <Sparkles className="w-3.5 h-3.5" />
              {stats?.promotions.active ?? 0} Active Boosts
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueTrend}>
                <defs>
                  <linearGradient id="brandGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#176b45" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#176b45" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue (PKR)"
                  stroke="#176b45"
                  strokeWidth={3}
                  fill="url(#brandGreenFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-base font-bold text-[#14181c]">
            Listings Status Distribution
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Live breakdown of marketplace inventory
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={listingBreakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" stroke="#64748b" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="#14181c" fontSize={12} width={76} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                  }}
                />
                <Bar dataKey="count" fill="#176b45" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
