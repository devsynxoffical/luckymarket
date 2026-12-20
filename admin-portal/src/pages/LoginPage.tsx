import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { loginWithEmail, loginWithGoogle, enterDemoMode, firebaseReady } = useAuth();
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await loginWithEmail(email, password);
      notify('Welcome back to Lakki Market Admin!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await loginWithGoogle();
      notify('Signed in with Google', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google sign-in failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 obsidian-gradient">
      {/* Animated Brand Orbs */}
      <motion.div
        animate={{ scale: [1, 1.15, 1], x: [0, 30, 0], y: [0, -20, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#176b45]/35 blur-3xl pointer-events-none"
      />
      <motion.div
        animate={{ scale: [1, 1.2, 1], x: [0, -25, 0], y: [0, 25, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#c81010]/25 blur-3xl pointer-events-none"
      />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 overflow-hidden"
      >
        {/* Top Brand Accent Strip */}
        <div className="h-2 w-full flex">
          <div className="flex-1 bg-[#0d8a3e]" />
          <div className="w-20 bg-[#c81010]" />
          <div className="flex-1 bg-[#14181c]" />
        </div>

        <div className="p-8">
          <div className="flex flex-col items-center text-center mb-7">
            <motion.div
              whileHover={{ rotate: [-2, 2, 0], scale: 1.04 }}
              className="w-20 h-20 rounded-2xl bg-white p-2 shadow-lg ring-2 ring-[#176b45]/25 mb-4"
            >
              <img
                src="/logo.png"
                alt="Lakki Market"
                className="w-full h-full object-contain"
              />
            </motion.div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#14181c]">
              <span className="text-[#176b45]">LAKKI</span> MARKET
            </h1>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 mt-1">
              Super Admin Command Portal
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@lakkimarket.pk"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#176b45] focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#176b45] focus:border-transparent"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !firebaseReady}
              className="w-full py-3 rounded-xl brand-gradient text-white font-bold text-sm flex items-center justify-center gap-2 green-glow hover:opacity-95 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {busy ? 'Authenticating...' : 'Sign In to Live Backend'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {firebaseReady && (
            <button
              onClick={handleGoogle}
              disabled={busy}
              className="mt-3 w-full py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-semibold text-sm hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Continue with Google Admin
            </button>
          )}

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-white text-slate-400 font-medium">
                or explore immediately
              </span>
            </div>
          </div>

          <button
            onClick={() => {
              enterDemoMode();
              notify('Entered Interactive Preview Mode (All 14 Modules Active)', 'info');
            }}
            className="w-full py-3 rounded-xl bg-[#14181c] hover:bg-[#232a30] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#d99a35]" />
            Launch Interactive Demo Dashboard
          </button>

          {!firebaseReady && (
            <p className="text-[11px] text-center text-slate-500 mt-4 leading-relaxed">
              Configure <code className="text-[#176b45] font-semibold">VITE_FIREBASE_*</code> in{' '}
              <code>.env</code> to connect live Firebase Auth.
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
