import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Sparkles, Trash2, XCircle } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { AdminPackage, AdminPromotion } from '../types/admin';
import { Button, Card, Modal, PageShell, StatusBadge } from '../components/ui';

export function PackagesPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminPackage[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '150',
    durationDays: '15',
    maxListings: '1',
    isFeatured: true,
    isActive: true,
  });

  const load = async () => {
    try {
      setItems(await adminApi.listPackages());
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load packages', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    try {
      await adminApi.createPackage({
        name: form.name,
        description: form.description || null,
        price: Number(form.price),
        durationDays: Number(form.durationDays),
        maxListings: Number(form.maxListings),
        isFeatured: form.isFeatured,
        isActive: form.isActive,
      });
      notify('Package created!', 'success');
      setOpen(false);
      setForm({ name: '', description: '', price: '150', durationDays: '15', maxListings: '1', isFeatured: true, isActive: true });
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create failed', 'error');
    }
  };

  return (
    <PageShell
      title="Boost & Dealer Packages"
      subtitle="Control Featured Ad tiers (7d/15d/30d) and B2B Dealer Monthly Bundles."
      actions={
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          New Package
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((pkg) => (
          <Card key={pkg.id} className="p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-lg text-[#14181c]">{pkg.name}</h3>
                <StatusBadge status={pkg.isActive ? 'ACTIVE' : 'PAUSED'} />
              </div>
              <p className="text-2xl font-extrabold text-[#176b45] mt-2">
                PKR {pkg.price.toLocaleString('en-US')}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {pkg.durationDays} days • Up to {pkg.maxListings} listings •{' '}
                {pkg.isFeatured ? 'Featured Boost' : 'Standard'}
              </p>
              {pkg.description && (
                <p className="text-sm text-slate-600 mt-2">{pkg.description}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await adminApi.updatePackage(pkg.id, { isActive: !pkg.isActive });
                  notify('Package status toggled', 'success');
                  void load();
                }}
              >
                {pkg.isActive ? 'Disable' : 'Enable'}
              </Button>
              {pkg.isActive && (
                <Button
                  size="sm"
                  variant="crimson"
                  onClick={async () => {
                    await adminApi.deactivatePackage(pkg.id);
                    notify('Package deactivated', 'info');
                    void load();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Monetization Package">
        <div className="space-y-3">
          <input
            placeholder="Package Name (e.g. Pro Showroom Monthly)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            placeholder="Short description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              placeholder="Price PKR"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              placeholder="Days"
              value={form.durationDays}
              onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              placeholder="Max Ads"
              value={form.maxListings}
              onChange={(e) => setForm({ ...form, maxListings: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              className="accent-[#176b45]"
            />
            Grants Featured Badge & Top Placement
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Package</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export function PromotionsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminPromotion[]>([]);

  const load = async () => {
    try {
      const res = await adminApi.listPromotions({ limit: 50 });
      setItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load promotions', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleUpdate = async (id: string, status: string) => {
    try {
      await adminApi.updatePromotion(id, { status, durationDays: 7 });
      notify(`Promotion set to ${status}`, 'success');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <PageShell
      title="Active Listing Promotions"
      subtitle="Monitor, manually activate, extend, or expire featured listing promotions."
    >
      <div className="space-y-3">
        {items.length === 0 ? (
          <Card className="p-8 text-center text-slate-500">No promotions yet.</Card>
        ) : (
          items.map((p) => (
            <Card key={p.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#d99a35]" />
                  <span className="font-bold text-[#14181c]">{p.listing?.title}</span>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Seller: {p.user?.name} • Expires: {p.expiresAt ? p.expiresAt.slice(0, 10) : 'Not started'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {p.status !== 'ACTIVE' && (
                  <Button size="sm" onClick={() => handleUpdate(p.id, 'ACTIVE')}>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Activate
                  </Button>
                )}
                {p.status === 'ACTIVE' && (
                  <Button size="sm" variant="crimson" onClick={() => handleUpdate(p.id, 'EXPIRED')}>
                    <XCircle className="w-3.5 h-3.5" />
                    Expire Now
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </PageShell>
  );
}
