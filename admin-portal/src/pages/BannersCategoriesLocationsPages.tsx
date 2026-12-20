import React, { useEffect, useState } from 'react';
import { FolderTree, MapPin, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { AdminBanner, AdminCategory, AdminLocation } from '../types/admin';
import { Button, Card, Modal, PageShell, StatusBadge } from '../components/ui';

export function BannersPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminBanner[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    badgeText: 'PROMO',
    imageUrl: 'https://placehold.co/1200x480/176b45/ffffff?text=Lakki+Market',
    actionType: 'CATEGORY' as AdminBanner['actionType'],
    actionTarget: 'mobiles',
    backgroundColor: '#176B45',
    sortOrder: '1',
    isActive: true,
  });

  const load = async () => {
    try {
      setItems(await adminApi.listBanners());
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load banners', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    try {
      await adminApi.createBanner({
        ...form,
        sortOrder: Number(form.sortOrder) || 0,
      });
      notify('Promotional banner created!', 'success');
      setOpen(false);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create failed', 'error');
    }
  };

  return (
    <PageShell
      title="Promotional Banners & Sliders"
      subtitle="Design, schedule, reorder, and toggle home-screen promotional banners."
      actions={
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          New Banner
        </Button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {items.map((b) => (
          <Card key={b.id} className="overflow-hidden">
            <div
              className="p-6 text-white relative"
              style={{ backgroundColor: b.backgroundColor || '#176B45' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  {b.badgeText && (
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-white/20 backdrop-blur-xs mb-2">
                      {b.badgeText}
                    </span>
                  )}
                  <h3 className="text-xl font-extrabold">{b.title}</h3>
                  {b.subtitle && <p className="text-sm text-white/85 mt-1">{b.subtitle}</p>}
                </div>
                <StatusBadge status={b.isActive ? 'ACTIVE' : 'PAUSED'} />
              </div>
            </div>
            <div className="p-4 flex items-center justify-between text-xs text-slate-600 bg-white">
              <span>
                Order #{b.sortOrder} • Action: <strong>{b.actionType}</strong> ({b.actionTarget || '—'})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await adminApi.updateBanner(b.id, { isActive: !b.isActive });
                    notify('Banner visibility toggled', 'success');
                    void load();
                  }}
                >
                  {b.isActive ? 'Hide' : 'Show'}
                </Button>
                <Button
                  size="sm"
                  variant="crimson"
                  onClick={async () => {
                    await adminApi.deleteBanner(b.id);
                    notify('Banner deleted', 'info');
                    void load();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Promotional Banner">
        <div className="space-y-3">
          <input
            placeholder="Banner Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            placeholder="Subtitle"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            placeholder="Image URL (Cloudinary / HTTPS)"
            value={form.imageUrl}
            onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              placeholder="Badge"
              value={form.badgeText}
              onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="color"
              value={form.backgroundColor}
              onChange={(e) => setForm({ ...form, backgroundColor: e.target.value })}
              className="w-full h-10 rounded-xl border border-slate-300 p-1"
            />
            <input
              type="number"
              placeholder="Sort Order"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={form.actionType}
              onChange={(e) =>
                setForm({ ...form, actionType: e.target.value as AdminBanner['actionType'] })
              }
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="NONE">No Action</option>
              <option value="CATEGORY">Open Category</option>
              <option value="SHOP">Open Shop</option>
              <option value="LISTING">Open Listing</option>
              <option value="URL">External URL</option>
            </select>
            <input
              placeholder="Target (slug / ID / URL)"
              value={form.actionTarget}
              onChange={(e) => setForm({ ...form, actionTarget: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Save Banner</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export function CategoriesPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminCategory[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('0');

  const load = async () => {
    try {
      setItems(await adminApi.listCategories());
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load categories', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    try {
      await adminApi.createCategory({
        name,
        slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        parentId: parentId || null,
        sortOrder: Number(sortOrder) || 0,
      });
      notify('Category added!', 'success');
      setOpen(false);
      setName('');
      setSlug('');
      setParentId('');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create failed', 'error');
    }
  };

  return (
    <PageShell
      title="Categories & Subcategories"
      subtitle="Full control over marketplace category hierarchy, sort order, and active state."
      actions={
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          Add Category
        </Button>
      }
    >
      <div className="space-y-3">
        {items.map((cat) => (
          <Card key={cat.id} className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-[#176b45]/10 text-[#176b45]">
                  <FolderTree className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-[#14181c]">{cat.name}</h3>
                    <span className="font-mono text-xs text-slate-400">/{cat.slug}</span>
                    <StatusBadge status={cat.isActive ? 'ACTIVE' : 'PAUSED'} />
                  </div>
                  <p className="text-xs text-slate-500">
                    Sort Order: {cat.sortOrder} • {cat.subcategories?.length ?? 0} subcategories
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await adminApi.updateCategory(cat.id, { isActive: !cat.isActive });
                  notify('Category updated', 'success');
                  void load();
                }}
              >
                {cat.isActive ? 'Disable' : 'Enable'}
              </Button>
            </div>
            {cat.subcategories && cat.subcategories.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                {cat.subcategories.map((sub) => (
                  <span
                    key={sub.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    {sub.name}
                    <span className="text-[10px] text-slate-400">/{sub.slug}</span>
                  </span>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Category / Subcategory">
        <div className="space-y-3">
          <input
            placeholder="Category Name (e.g. Solar Panels)"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            placeholder="URL Slug (lowercase-with-hyphens)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Top-Level Category</option>
            {items.map((c) => (
              <option key={c.id} value={c.id}>
                Subcategory of: {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            placeholder="Sort Order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export function LocationsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminLocation[]>([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    province: 'KPK',
    district: 'Lakki Marwat',
    city: 'Lakki Marwat',
    area: '',
    latitude: '32.6079',
    longitude: '70.9114',
  });

  const load = async () => {
    try {
      setItems(await adminApi.listLocations({ q }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load locations', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    try {
      await adminApi.createLocation({
        province: form.province,
        district: form.district,
        city: form.city,
        area: form.area,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        isActive: true,
      });
      notify('Location added!', 'success');
      setOpen(false);
      setForm({ ...form, area: '' });
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create failed', 'error');
    }
  };

  return (
    <PageShell
      title="Pakistan Locations Directory"
      subtitle="Add, edit, or deactivate provinces, districts, cities, and areas without releasing an app update."
      actions={
        <Button onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4" />
          Add Area
        </Button>
      }
    >
      <Card className="p-4 flex gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void load()}
          placeholder="Search province, district, city, or area..."
          className="flex-1 px-4 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <Button onClick={() => void load()}>Search</Button>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="p-4">Province</th>
                <th className="p-4">District</th>
                <th className="p-4">City / Area</th>
                <th className="p-4">Coordinates</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((loc) => (
                <tr key={loc.id} className="hover:bg-slate-50">
                  <td className="p-4 font-semibold">{loc.province}</td>
                  <td className="p-4">{loc.district}</td>
                  <td className="p-4">
                    <span className="font-bold text-[#14181c]">{loc.area}</span>
                    <span className="text-xs text-slate-500 ml-1.5">({loc.city})</span>
                  </td>
                  <td className="p-4 font-mono text-xs text-slate-500">
                    {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={loc.isActive ? 'ACTIVE' : 'PAUSED'} />
                  </td>
                  <td className="p-4 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await adminApi.updateLocation(loc.id, { isActive: !loc.isActive });
                        notify('Location updated', 'success');
                        void load();
                      }}
                    >
                      {loc.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Pakistan Location">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Province"
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              placeholder="District"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              placeholder="Area / Town"
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.0001"
              placeholder="Latitude"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              step="0.0001"
              placeholder="Longitude"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>
              <MapPin className="w-4 h-4" />
              Save Location
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
