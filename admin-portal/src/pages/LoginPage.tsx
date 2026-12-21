import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, Mail } from 'lucide-react';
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
      notify('Signed in to Lakki Market Admin', 'success');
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F6F6F4]">
      {/* Left Editorial Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#111315] text-white flex-col justify-between p-10 xl:p-14 border-r border-white/10">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white p-1.5">
              <img
                src="/logo.png"
                alt="Lakki Market"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-bold text-base tracking-tight leading-none">
                <span className="text-[#22C55E]">LAKKI</span> MARKET
              </p>
              <p className="text-xs text-[#8E95A0] mt-1">
                Marketplace Administration
              </p>
            </div>
          </div>

          <div className="mt-16 max-w-sm">
            <div className="flex items-center gap-1.5 mb-5">
              <span className="h-1 w-8 rounded-full bg-[#176B45]" />
              <span className="h-1 w-3 rounded-full bg-[#B91C1C]" />
              <span className="h-1 w-3 rounded-full bg-white/30" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight leading-snug text-white">
              One workspace to operate Lakki Market across Pakistan.
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-4 leading-relaxed">
              Moderate listings, verify EasyPaisa &amp; Raast receipts, review ID
              verifications, manage digital shops, and push live app updates
              without releasing a new mobile build.
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex items-center justify-between text-xs text-[#7C838E]">
          <span>Lakki Marwat • KPK • Pakistan</span>
          <span className="font-mono">v1.0</span>
        </div>
      </div>

      {/* Right Sign-In Workspace */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="w-full max-w-md bg-white rounded-2xl border border-[#E5E6E1] p-7 sm:p-9"
        >
          {/* Mobile Logo */}
          <div className="flex lg:hidden items-center gap-3 mb-7">
            <div className="w-10 h-10 rounded-lg bg-[#F6F6F4] border border-[#E5E6E1] p-1">
              <img
                src="/logo.png"
                alt="Lakki Market"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-bold text-sm text-[#111315]">
                <span className="text-[#176B45]">LAKKI</span> MARKET
              </p>
              <p className="text-[11px] text-[#6B7280]">Admin Console</p>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-[#111315] tracking-tight">
            Sign in
          </h1>
          <p className="text-[13px] text-[#5B616A] mt-1 mb-6">
            Enter your administrator credentials to continue.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#272B30] mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@lakkimarket.pk"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#D4D7D0] text-sm focus:outline-none focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/12"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#272B30] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8E95A0] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[#D4D7D0] text-sm focus:outline-none focus:border-[#176B45] focus:ring-2 focus:ring-[#176B45]/12"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !firebaseReady}
              className="w-full py-2.5 rounded-lg bg-[#176B45] hover:bg-[#115234] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {firebaseReady && (
            <button
              onClick={handleGoogle}
              disabled={busy}
              className="mt-3 w-full py-2.5 rounded-lg bg-white border border-[#D4D7D0] text-[#111315] font-semibold text-sm hover:bg-[#F6F6F4] transition-colors cursor-pointer"
            >
              Continue with Google
            </button>
          )}

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E5E6E1]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-white text-[#8E95A0]">
                Offline preview
              </span>
            </div>
          </div>

          <button
            onClick={() => {
              enterDemoMode();
              notify('Opened Admin Console', 'info');
            }}
            className="w-full py-2.5 rounded-lg bg-[#111315] hover:bg-[#23272B] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Open Admin Workspace
          </button>

          {!firebaseReady && (
            <p className="text-[11px] text-center text-[#6B7280] mt-4">
              Add <code className="font-mono text-[#176B45]">VITE_FIREBASE_*</code> in{' '}
              <code className="font-mono">.env</code> to connect live Firebase Auth.
            </p>
          )}
        </motion.div>
      </div>
    </div>
  );
}
