import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export function PageShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14181c]">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
}: {
  value: number;
  prefix?: string;
  suffix?: string;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 650;
    const startTime = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      start = Math.round(eased * value);
      setDisplay(start);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span>
      {prefix}
      {display.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

export function StatCard({
  label,
  value,
  prefix,
  subtext,
  icon: Icon,
  accent = 'green',
  delay = 0,
}: {
  label: string;
  value: number;
  prefix?: string;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'green' | 'crimson' | 'obsidian' | 'amber';
  delay?: number;
}) {
  const styles = {
    green: 'bg-[#176b45]/10 text-[#176b45] ring-[#176b45]/20',
    crimson: 'bg-[#c81010]/10 text-[#c81010] ring-[#c81010]/20',
    obsidian: 'bg-[#14181c]/10 text-[#14181c] ring-[#14181c]/15',
    amber: 'bg-[#d99a35]/15 text-[#9a6700] ring-[#d99a35]/25',
  }[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3, transition: { duration: 0.18 } }}
      className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#14181c] mt-2">
            <AnimatedNumber value={value} prefix={prefix} />
          </p>
          {subtext && (
            <p className="text-xs text-slate-500 mt-1.5">{subtext}</p>
          )}
        </div>
        <div className={`p-3 rounded-xl ring-1 ${styles}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </motion.div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  const map: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REWARDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_PAYMENT: 'bg-orange-50 text-orange-800 border-orange-200',
    UNDER_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
    OPEN: 'bg-red-50 text-[#c81010] border-red-200',
    REJECTED: 'bg-red-50 text-[#c81010] border-red-200',
    SUSPENDED: 'bg-red-50 text-[#c81010] border-red-200',
    BLOCKED: 'bg-rose-100 text-rose-900 border-rose-300',
    EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
    PAUSED: 'bg-slate-100 text-slate-700 border-slate-200',
    DISMISSED: 'bg-slate-100 text-slate-600 border-slate-200',
    SOLD: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    REFUNDED: 'bg-purple-50 text-purple-700 border-purple-200',
    MARKETPLACE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    SHOP_ONLY: 'bg-slate-900 text-white border-slate-800',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tracking-wide ${
        map[upper] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {upper.replace(/_/g, ' ')}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#14181c]/60 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className={`relative z-10 w-full ${maxWidth} bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden`}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <h3 className="text-lg font-bold text-[#14181c]">{title}</h3>
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-[#14181c] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[78vh] overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/80 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'crimson' | 'dark' | 'outline' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const variants = {
    primary:
      'bg-[#176b45] hover:bg-[#0f4d31] text-white shadow-sm hover:shadow',
    crimson:
      'bg-[#c81010] hover:bg-[#9c0a0a] text-white shadow-sm hover:shadow',
    dark: 'bg-[#14181c] hover:bg-[#232a30] text-white shadow-sm',
    outline:
      'bg-white hover:bg-slate-50 text-[#14181c] border border-slate-300',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-700',
  }[variant];

  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-xl',
    md: 'px-4 py-2.5 text-sm rounded-xl',
  }[size];

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variants} ${sizes} ${className}`}
    >
      {children}
    </button>
  );
}
