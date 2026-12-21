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
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-1 border-b border-[#E5E6E1]">
        <div className="pb-3">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111315]">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[13px] text-[#5B616A] mt-0.5">{subtitle}</p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 pb-3">{actions}</div>
        )}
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
    const duration = 420;
    const startTime = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span className="tabular-nums">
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
  const accentColor = {
    green: 'text-[#176B45]',
    crimson: 'text-[#B91C1C]',
    obsidian: 'text-[#111315]',
    amber: 'text-[#B45309]',
  }[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: 'easeOut' }}
      className="bg-white rounded-xl p-5 border border-[#E5E6E1] hover:border-[#CFD2CA] transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#5B616A]">{label}</span>
        <Icon className={`w-4 h-4 ${accentColor} opacity-80`} />
      </div>
      <p className="text-2xl font-bold text-[#111315] mt-2 tracking-tight tabular-nums">
        <AnimatedNumber value={value} prefix={prefix} />
      </p>
      {subtext && (
        <p className="text-[12px] text-[#6B7280] mt-1.5 leading-snug">{subtext}</p>
      )}
    </motion.div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  const dotMap: Record<string, string> = {
    ACTIVE: 'bg-[#176B45]',
    APPROVED: 'bg-[#176B45]',
    VERIFIED: 'bg-[#176B45]',
    REWARDED: 'bg-[#176B45]',
    RESOLVED: 'bg-[#176B45]',
    PENDING: 'bg-[#D97706]',
    PENDING_PAYMENT: 'bg-[#EA580C]',
    UNDER_REVIEW: 'bg-[#2563EB]',
    OPEN: 'bg-[#B91C1C]',
    REJECTED: 'bg-[#B91C1C]',
    SUSPENDED: 'bg-[#B91C1C]',
    BLOCKED: 'bg-[#991B1B]',
    EXPIRED: 'bg-[#9CA3AF]',
    PAUSED: 'bg-[#6B7280]',
    DISMISSED: 'bg-[#9CA3AF]',
    SOLD: 'bg-[#4F46E5]',
    REFUNDED: 'bg-[#7C3AED]',
    MARKETPLACE: 'bg-[#176B45]',
    SHOP_ONLY: 'bg-[#111315]',
  };

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#F4F5F2] text-[#272B30] border border-[#E5E6E1] whitespace-nowrap">
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotMap[upper] || 'bg-slate-400'}`}
      />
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
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#111315]/50 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={`relative z-10 w-full ${maxWidth} bg-white rounded-2xl shadow-2xl border border-[#E5E6E1] overflow-hidden`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E6E1] bg-[#FAFAF8]">
              <h3 className="text-[15px] font-bold text-[#111315]">{title}</h3>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#5B616A] hover:bg-[#ECEEE9] hover:text-[#111315] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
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
      className={`bg-white rounded-xl border border-[#E5E6E1] ${className}`}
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
      'bg-[#176B45] hover:bg-[#115234] text-white border border-[#115234]',
    crimson:
      'bg-[#B91C1C] hover:bg-[#991B1B] text-white border border-[#991B1B]',
    dark: 'bg-[#111315] hover:bg-[#23272B] text-white border border-[#111315]',
    outline:
      'bg-white hover:bg-[#F6F6F4] text-[#111315] border border-[#D4D7D0]',
    ghost: 'bg-transparent hover:bg-[#EFEFED] text-[#3F454D] border border-transparent',
  }[variant];

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs rounded-lg',
    md: 'px-3.5 py-2 text-[13px] rounded-lg',
  }[size];

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition-colors active:translate-y-[0.5px] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variants} ${sizes} ${className}`}
    >
      {children}
    </button>
  );
}
