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

const navGroups = [
  {
    label: 'Command Center',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/listings', icon: ShoppingBag, label: 'Listings' },
      { to: '/shops', icon: Store, label: 'Shops & Subs' },
      { to: '/users', icon: Users, label: 'Users & Roles' },
    ],
  },
  {
    label: 'Trust & Revenue',
    items: [
      { to: '/payments', icon: CreditCard, label: 'Payments' },
      { to: '/verifications', icon: BadgeCheck, label: 'KYC Queue' },
      { to: '/packages', icon: Package, label: 'Packages' },
      { to: '/promotions', icon: Sparkles, label: 'Promotions' },
      { to: '/reports', icon: Flag, label: 'Reports & Reviews' },
    ],
  },
  {
    label: 'App Control & CMS',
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
  const searchInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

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

  const allNavItems = useMemo(
    () => navGroups.flatMap((g) => g.items),
    [],
  );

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
    <div className="relative flex flex-col h-full obsidian-gradient text-white select-none">
      {/* Floating Edge Collapse/Expand Toggle (Desktop) */}
      {!isMobile && (
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-5 z-40 w-7 h-7 rounded-full bg-white text-[#14181c] border border-slate-200 shadow-md hover:bg-[#176b45] hover:text-white hover:border-[#176b45] flex items-center justify-center transition-all cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      )}

      {/* Brand Header */}
      <div
        className={`flex items-center border-b border-white/10 h-16 ${
          isMini ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <div className={`flex items-center gap-3 ${isMini ? 'justify-center' : 'min-w-0'}`}>
          <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 shadow-md ring-2 ring-[#176b45]/60">
            <img
              src="/logo.png"
              alt="Lakki Market"
              className="w-full h-full object-contain"
            />
          </div>
          {!isMini && (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              className="min-w-0"
            >
              <div className="flex items-center gap-1 font-extrabold text-sm tracking-wide">
                <span className="text-[#19b368]">LAKKI</span>
                <span className="text-white">MARKET</span>
              </div>
              <p className="text-[10px] uppercase tracking-widest text-slate-400">
                Admin Control
              </p>
            </motion.div>
          )}
        </div>
        {isMobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className={`flex-1 overflow-y-auto py-4 space-y-5 ${isMini ? 'px-2' : 'px-3'}`}>
        {navGroups.map((group) => (
          <div key={group.label}>
            {!isMini && (
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={isMini ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`relative flex items-center rounded-xl text-sm font-medium transition-colors ${
                      isMini
                        ? 'justify-center px-0 py-2.5'
                        : 'gap-3 px-3 py-2.5'
                    } ${
                      active
                        ? 'text-white'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobile ? 'mobileActiveNav' : 'activeNavPill'}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl brand-gradient shadow-lg"
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10 shrink-0" />
                    {!isMini && (
                      <span className="relative z-10 truncate">{item.label}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Admin Profile */}
      <div className="p-3 border-t border-white/10">
        <div
          className={`flex items-center rounded-xl bg-white/5 ${
            isMini ? 'flex-col gap-2 py-2.5 px-1' : 'gap-3 p-2.5'
          }`}
        >
          <div className="w-9 h-9 rounded-full bg-[#176b45] flex items-center justify-center font-bold text-xs shrink-0 ring-2 ring-[#c81010]/60">
            {(admin?.name || 'A').slice(0, 2).toUpperCase()}
          </div>
          {!isMini && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {admin?.name}
              </p>
              <p className="text-[10px] text-emerald-400 font-semibold truncate">
                {admin?.roles.includes('SUPER_ADMIN')
                  ? 'SUPER ADMIN'
                  : admin?.roles.includes('ADMIN')
                    ? 'ADMIN'
                    : 'MODERATOR'}
              </p>
            </div>
          )}
          <button
            onClick={() => void logout()}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#ff6b6b] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#ECEFE9]">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 80 : 264 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="hidden lg:block sticky top-0 h-screen shrink-0 shadow-xl z-40"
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
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl"
            >
              {renderNav(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 overflow-visible">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-[#14181c]"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Clean Executive Breadcrumb */}
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <span className="font-bold text-[#176b45] whitespace-nowrap">
                Lakki Market
              </span>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              <span className="font-semibold text-[#14181c] whitespace-nowrap">
                {currentNav.label}
              </span>
            </div>

            {/* Instant Global Navigation Search */}
            <div className="relative ml-0 sm:ml-4 w-56 sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                className="w-full pl-9 pr-14 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 focus:bg-white focus:border-[#176b45]/50 focus:ring-2 focus:ring-[#176b45]/15 text-xs text-[#14181c] placeholder:text-slate-400 outline-none transition-all"
              />
              {quickQuery ? (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuickQuery('');
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-400 pointer-events-none">
                  Ctrl K
                </kbd>
              )}
              {searchFocused && quickQuery.trim().length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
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
                          className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-[#ECEFE9] hover:text-[#176b45] flex items-center gap-2.5 cursor-pointer"
                        >
                          <MIcon className="w-3.5 h-3.5 text-[#176b45] shrink-0" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-3.5 py-3 text-xs text-slate-400 text-center">
                      No matching sections
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              title="Send Broadcast Notification"
              className="p-2 rounded-xl bg-slate-100 hover:bg-[#176b45]/10 text-slate-600 hover:text-[#176b45] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
            </button>
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-[#14181c]">{admin?.name}</p>
              <p className="text-[11px] text-[#176b45] font-medium">
                {new Date().toLocaleDateString('en-PK', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <Outlet key={location.pathname} />
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
