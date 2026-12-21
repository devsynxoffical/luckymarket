import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BadgeCheck,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  Flag,
  FolderTree,
  Gift,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { adminApi } from '../lib/api';
import type { DashboardStats } from '../types/admin';

const navGroups = [
  {
    label: 'Operations',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Overview' },
      { to: '/listings', icon: ShoppingBag, label: 'Listings' },
      { to: '/shops', icon: Store, label: 'Shops & Subs' },
      { to: '/users', icon: Users, label: 'Users & Roles' },
    ],
  },
  {
    label: 'Billing & Trust',
    items: [
      { to: '/payments', icon: CreditCard, label: 'Payments' },
      { to: '/verifications', icon: BadgeCheck, label: 'ID Verification' },
      { to: '/packages', icon: Package, label: 'Packages' },
      { to: '/promotions', icon: Sparkles, label: 'Promotions' },
      { to: '/reports', icon: Flag, label: 'Reports & Reviews' },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { to: '/banners', icon: ImageIcon, label: 'Banners' },
      { to: '/categories', icon: FolderTree, label: 'Categories' },
      { to: '/locations', icon: MapPin, label: 'Locations' },
      { to: '/referrals', icon: Gift, label: 'Referrals' },
      { to: '/notifications', icon: Bell, label: 'Broadcasts' },
      { to: '/settings', icon: Settings, label: 'App Controls' },
      { to: '/cms', icon: FileText, label: 'Legal & Tutorials' },
      { to: '/audit-logs', icon: Activity, label: 'Audit Logs' },
    ],
  },
];

export function AdminLayout() {
  const { admin, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const fetchCounts = async () => {
      try {
        const data = await adminApi.getDashboard();
        if (active) setStats(data);
      } catch {
        // Silent background badge refresh
      }
    };
    void fetchCounts();
    const interval = setInterval(() => void fetchCounts(), 30000);
    const onChanged = () => void fetchCounts();
    window.addEventListener('admin:counts-changed', onChanged);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('admin:counts-changed', onChanged);
    };
  }, [location.pathname]);

  const badgeCounts = useMemo<Record<string, number>>(() => {
    if (!stats) return {} as Record<string, number>;
    return {
      '/listings':
        (stats.listings.pending ?? 0) + (stats.listings.pendingPayment ?? 0),
      '/shops': stats.shops.pending ?? 0,
      '/payments': stats.payments.pending ?? 0,
      '/verifications': stats.verifications.totalPending ?? 0,
      '/reports':
        (stats.reports.openListingReports ?? 0) +
        (stats.reports.openUserReports ?? 0) +
        (stats.reports.openShopReports ?? 0),
    };
  }, [stats]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const allNavItems = useMemo(() => navGroups.flatMap((g) => g.items), []);

  const currentNav = useMemo(
    () =>
      allNavItems.find((item) =>
        item.to === '/'
          ? location.pathname === '/'
          : location.pathname.startsWith(item.to),
      ) ?? allNavItems[0],
    [allNavItems, location.pathname],
  );

  const quickMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return allNavItems
      .filter((i) => i.label.toLowerCase().includes(q))
      .slice(0, 6);
  }, [allNavItems, quickQuery]);

  const renderNav = (isMobile = false) => {
    const isMini = collapsed && !isMobile;
    return (
      <div className="relative flex flex-col h-full bg-[#111315] text-white select-none border-r border-white/10">
        {/* Floating Edge Collapse/Expand Toggle (Desktop) */}
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3.5 top-4.5 z-50 w-7 h-7 rounded-full bg-white text-[#111315] border border-[#D4D7D0] shadow-xs hover:bg-[#176B45] hover:text-white hover:border-[#176B45] flex items-center justify-center transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        {/* Brand Header */}
        <div
          className={`flex items-center border-b border-white/[0.08] h-16 ${
            isMini ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <div className={`flex items-center gap-2.5 ${isMini ? 'justify-center' : 'min-w-0'}`}>
            <div className="w-9 h-9 rounded-lg bg-white p-1 shrink-0">
              <img
                src="/logo.png"
                alt="Lakki Market"
                className="w-full h-full object-contain"
              />
            </div>
            {!isMini && (
              <div className="min-w-0">
                <div className="flex items-center gap-1 font-bold text-[14px] tracking-tight leading-none">
                  <span className="text-[#22C55E]">LAKKI</span>
                  <span className="text-white">MARKET</span>
                </div>
                <p className="text-[11px] text-[#8E95A0] mt-0.5">
                  Admin Console
                </p>
              </div>
            )}
          </div>
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className={`flex-1 overflow-y-auto py-3.5 space-y-5 ${isMini ? 'px-2' : 'px-2.5'}`}>
          {navGroups.map((group) => (
            <div key={group.label}>
              {!isMini && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6D7480]">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const count = badgeCounts[item.to] ?? 0;
                  const active =
                    item.to === '/'
                      ? location.pathname === '/'
                      : location.pathname.startsWith(item.to);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={
                        isMini
                          ? `${item.label}${count > 0 ? ` (${count})` : ''}`
                          : undefined
                      }
                      onClick={() => setMobileOpen(false)}
                      className={`relative flex items-center rounded-lg text-[13px] font-medium transition-colors ${
                        isMini
                          ? 'justify-center px-0 py-2'
                          : 'gap-2.5 px-2.5 py-2'
                      } ${
                        active
                          ? 'bg-white/[0.1] text-white'
                          : 'text-[#A0A7B2] hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {active && !isMini && (
                        <motion.span
                          layoutId={isMobile ? 'mobileActiveBar' : 'desktopActiveBar'}
                          transition={{ duration: 0.2, ease: 'easeOut' }}
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#22C55E]"
                        />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#22C55E]' : 'text-[#848C98]'
                        }`}
                      />
                      {!isMini && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                      {count > 0 && !isMini && (
                        <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#B91C1C] text-white font-mono text-[10px] font-semibold tabular-nums">
                          {count > 99 ? '99+' : count}
                        </span>
                      )}
                      {count > 0 && isMini && (
                        <span className="absolute top-0.5 right-1 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#B91C1C] text-white font-mono text-[9px] font-bold tabular-nums">
                          {count > 9 ? '9+' : count}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer Admin Profile */}
        <div className="p-2.5 border-t border-white/[0.08]">
          <div
            className={`flex items-center rounded-lg bg-white/[0.04] ${
              isMini ? 'flex-col gap-2 py-2 px-1' : 'gap-2.5 p-2'
            }`}
          >
            <div className="w-8 h-8 rounded-md bg-[#176B45] flex items-center justify-center font-bold text-xs shrink-0 text-white">
              {(admin?.name || 'A').slice(0, 2).toUpperCase()}
            </div>
            {!isMini && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {admin?.name}
                </p>
                <p className="text-[10px] text-[#8E95A0] truncate">
                  {admin?.roles.includes('SUPER_ADMIN')
                    ? 'Super Admin'
                    : admin?.roles.includes('ADMIN')
                      ? 'Administrator'
                      : 'Moderator'}
                </p>
              </div>
            )}
            <button
              onClick={() => void logout()}
              title="Sign out"
              className="p-1.5 rounded-md text-[#8E95A0] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F6F6F4]">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 244 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="hidden lg:block sticky top-0 h-screen shrink-0 z-40"
      >
        {renderNav(false)}
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/50"
            />
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative z-10 w-64 max-w-[82vw] h-full"
            >
              {renderNav(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E6E1] px-4 sm:px-7 flex items-center justify-between gap-4 overflow-visible">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#F3F4F1] text-[#111315]"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb */}
            <div className="hidden sm:flex items-center gap-1.5 text-[13px]">
              <span className="font-semibold text-[#5B616A] whitespace-nowrap">
                Lakki Market
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[#B4B9C1] shrink-0" />
              <span className="font-semibold text-[#111315] whitespace-nowrap">
                {currentNav.label}
              </span>
            </div>

            {/* Global Navigation Search */}
            <div className="relative ml-0 sm:ml-4 w-56 sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                value={quickQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 120)}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setQuickQuery('');
                    setSearchFocused(false);
                    searchInputRef.current?.blur();
                  } else if (e.key === 'Enter' && quickMatches.length > 0) {
                    navigate(quickMatches[0].to);
                    setQuickQuery('');
                    setSearchFocused(false);
                  }
                }}
                placeholder="Search sections, settings..."
                className="w-full pl-8 pr-14 py-1.5 rounded-lg bg-[#F6F6F4] border border-[#E5E6E1] focus:bg-white focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/10 text-xs text-[#111315] placeholder:text-[#8E95A0] outline-none transition-all"
              />
              {quickQuery ? (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuickQuery('');
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E95A0] hover:text-[#111315] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-block absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white border border-[#E5E6E1] text-[10px] font-mono text-[#7C838E] pointer-events-none">
                  Ctrl K
                </kbd>
              )}
              {searchFocused && quickQuery.trim().length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-lg border border-[#E5E6E1] overflow-hidden z-50">
                  {quickMatches.length > 0 ? (
                    quickMatches.map((m) => {
                      const MIcon = m.icon;
                      return (
                        <button
                          key={m.to}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            navigate(m.to);
                            setQuickQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-medium text-[#272B30] hover:bg-[#F6F6F4] hover:text-[#176B45] flex items-center gap-2.5 cursor-pointer"
                        >
                          <MIcon className="w-3.5 h-3.5 text-[#176B45] shrink-0" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-3 py-2.5 text-xs text-[#8E95A0] text-center">
                      No matching sections
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              title="Broadcast Notifications"
              className="p-2 rounded-lg border border-[#E5E6E1] bg-white hover:bg-[#F6F6F4] text-[#4B525B] hover:text-[#111315] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
            </button>
            <div className="text-right hidden sm:block pl-1">
              <p className="text-xs font-semibold text-[#111315] leading-tight">
                {admin?.name}
              </p>
              <p className="text-[11px] text-[#6B7280] tabular-nums">
                {new Date().toLocaleDateString('en-PK', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1520px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <Outlet key={location.pathname} />
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
