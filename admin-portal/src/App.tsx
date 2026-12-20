import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './components/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ListingsPage } from './pages/ListingsPage';
import { ShopsPage } from './pages/ShopsPage';
import { UsersPage } from './pages/UsersPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { VerificationsPage } from './pages/VerificationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { PackagesPage, PromotionsPage } from './pages/PackagesAndPromotionsPages';
import {
  BannersPage,
  CategoriesPage,
  LocationsPage,
} from './pages/BannersCategoriesLocationsPages';
import {
  AuditLogsPage,
  NotificationsPage,
  ReferralsPage,
} from './pages/ReferralsNotificationsLogsPages';
import { CmsPage, SettingsPage } from './pages/SettingsAndCmsPages';

function ProtectedRoutes() {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center obsidian-gradient text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-white p-2 shadow-xl animate-pulse">
            <img src="/logo.png" alt="Lakki Market" className="w-full h-full object-contain" />
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            Loading Command Center...
          </p>
        </div>
      </div>
    );
  }

  if (!admin) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/listings" element={<ListingsPage />} />
        <Route path="/shops" element={<ShopsPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/verifications" element={<VerificationsPage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/promotions" element={<PromotionsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/banners" element={<BannersPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/locations" element={<LocationsPage />} />
        <Route path="/referrals" element={<ReferralsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/cms" element={<CmsPage />} />
        <Route path="/audit-logs" element={<AuditLogsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <ProtectedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
