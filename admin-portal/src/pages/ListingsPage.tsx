import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Flag,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  Search,
  Star,
  Store,
  Trash2,
  Video,
  XCircle,
} from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { AdminListing, AdminListingDetail } from '../types/admin';
import { Button, Card, Modal, PageShell, StatusBadge } from '../components/ui';

export function ListingsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [visibility, setVisibility] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<string[]>([]);

  const [rejectTarget, setRejectTarget] = useState<AdminListing | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editTarget, setEditTarget] = useState<AdminListing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');

  // Full Ad Preview Modal State
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<AdminListingDetail | null>(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listListings({ status, visibility, q, limit: 50 });
      setItems(res.items);
      setSelected([]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load listings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [status, visibility]);

  const openFullDetail = async (listing: AdminListing) => {
    setActiveImgIdx(0);
    setDetail(listing);
    setDetailLoading(true);
    try {
      const full = await adminApi.getListingDetail(listing.id);
      setDetail(full);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load full details', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleModerate = async (id: string, nextStatus: string, reason?: string) => {
    try {
      await adminApi.moderateListing(id, { status: nextStatus, reason });
      notify(`Listing marked ${nextStatus}`, 'success');
      if (detail?.id === id) {
        setDetail((prev) =>
          prev ? { ...prev, status: nextStatus as AdminListing['status'] } : null,
        );
      }
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Moderation failed', 'error');
    }
  };

  const handleBulk = async (nextStatus: string) => {
    if (selected.length === 0) return;
    try {
      await adminApi.bulkModerateListings({ listingIds: selected, status: nextStatus });
      notify(`${selected.length} listings marked ${nextStatus}`, 'success');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Bulk action failed', 'error');
    }
  };

  const handleToggleFeatured = async (item: AdminListing) => {
    try {
      await adminApi.updateListing(item.id, { isFeatured: !item.isFeatured });
      notify(item.isFeatured ? 'Removed Featured badge' : 'Marked as Featured!', 'success');
      if (detail?.id === item.id) {
        setDetail((prev) => (prev ? { ...prev, isFeatured: !prev.isFeatured } : null));
      }
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    try {
      await adminApi.updateListing(editTarget.id, {
        title: editTitle,
        price: Number(editPrice),
      });
      notify('Listing updated', 'success');
      setEditTarget(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Soft-delete this listing?')) return;
    try {
      await adminApi.deleteListing(id);
      notify('Listing deleted', 'info');
      if (detail?.id === id) setDetail(null);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleRemoveImage = async (listingId: string, imageId: string) => {
    if (!confirm('Remove this image from the listing?')) return;
    try {
      await adminApi.deleteListingImage(listingId, imageId);
      notify('Image removed from listing', 'info');
      setDetail((prev) => {
        if (!prev) return null;
        const nextImages = (prev.images ?? []).filter((img) => img.id !== imageId);
        return { ...prev, images: nextImages };
      });
      setActiveImgIdx(0);
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove image', 'error');
    }
  };

  const handleRemoveVideo = async (listingId: string) => {
    if (!confirm('Remove the video from this listing?')) return;
    try {
      await adminApi.deleteListingVideo(listingId);
      notify('Video removed from listing', 'info');
      setDetail((prev) => (prev ? { ...prev, videoUrl: null } : null));
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove video', 'error');
    }
  };

  const toggleSelect = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const detailImages = detail?.images ?? [];
  const currentImg = detailImages[activeImgIdx] ?? detailImages[0];

  return (
    <PageShell
      title="Listings & Ad Moderation"
      subtitle="View listing photos, inspect complete user-style ad details, and moderate every marketplace or shop ad."
      actions={
        selected.length > 0 && (
          <div className="flex items-center gap-2 bg-[#14181c] text-white px-3 py-1.5 rounded-2xl">
            <span className="text-xs font-bold px-2">{selected.length} selected</span>
            <Button size="sm" onClick={() => handleBulk('APPROVED')}>
              Approve All
            </Button>
            <Button size="sm" variant="crimson" onClick={() => handleBulk('REJECTED')}>
              Reject All
            </Button>
          </div>
        )
      }
    >
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void load()}
              placeholder="Search listing title or description..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#176b45]"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending Approval</option>
            <option value="PENDING_PAYMENT">Pending Payment</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="PAUSED">Paused</option>
            <option value="SOLD">Sold</option>
            <option value="EXPIRED">Expired</option>
          </select>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Visibility</option>
            <option value="MARKETPLACE">Marketplace</option>
            <option value="SHOP_ONLY">Shop Only</option>
          </select>
          <Button onClick={() => void load()}>Search</Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="p-4 w-10">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selected.length === items.length}
                    onChange={(e) =>
                      setSelected(e.target.checked ? items.map((i) => i.id) : [])
                    }
                  />
                </th>
                <th className="p-4">Photo & Listing</th>
                <th className="p-4">Seller</th>
                <th className="p-4">Price (PKR)</th>
                <th className="p-4">Visibility</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    Loading listings...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No listings match your filters.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const thumb = item.images?.[0]?.url;
                  const imgCount = item.images?.length ?? 0;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-4">
                        <input
                          type="checkbox"
                          checked={selected.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                        />
                      </td>
                      <td className="p-4 max-w-sm">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => void openFullDetail(item)}
                            className="relative w-16 h-14 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 group cursor-pointer"
                            title="View Complete Ad"
                          >
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={item.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <ImageIcon className="w-5 h-5" />
                              </div>
                            )}
                            {imgCount > 1 && (
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                                +{imgCount - 1}
                              </span>
                            )}
                          </button>

                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => void openFullDetail(item)}
                              className="text-left font-bold text-[#14181c] hover:text-[#176b45] transition-colors line-clamp-1 cursor-pointer"
                            >
                              {item.title}
                            </button>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="text-xs text-slate-500">
                                {item.category?.name} • {item.area}, {item.district}
                              </span>
                              {item.isFeatured && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#d99a35]/20 text-[#9a6700]">
                                  FEATURED
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{item.seller?.name}</p>
                        <p className="text-xs text-slate-500">{item.seller?.email}</p>
                      </td>
                      <td className="p-4 font-bold text-[#176b45] whitespace-nowrap">
                        PKR {item.price.toLocaleString('en-US')}
                      </td>
                      <td className="p-4">
                        <StatusBadge status={item.visibility} />
                      </td>
                      <td className="p-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => void openFullDetail(item)}
                            title="View Full Ad Detail"
                            className="p-1.5 rounded-lg text-[#176b45] hover:bg-emerald-50 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {item.status !== 'APPROVED' && item.status !== 'PENDING_PAYMENT' && (
                            <button
                              onClick={() => handleModerate(item.id, 'APPROVED')}
                              title="Approve"
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setRejectTarget(item);
                              setRejectReason('');
                            }}
                            title="Reject"
                            className="p-1.5 rounded-lg text-[#c81010] hover:bg-red-50 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleModerate(item.id, 'PAUSED')}
                            title="Pause"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <PauseCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleToggleFeatured(item)}
                            title="Toggle Featured"
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              item.isFeatured
                                ? 'text-[#d99a35] bg-amber-50'
                                : 'text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            <Star className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setEditTarget(item);
                              setEditTitle(item.title);
                              setEditPrice(String(item.price));
                            }}
                            title="Edit"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#c81010] hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Complete User-Style Listing Detail Preview Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Complete Listing Preview"
        maxWidth="max-w-4xl"
      >
        {detail && (
          <div className="space-y-6">
            {/* Gallery + Key Pricing & Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Left: Photo Carousel & Video */}
              <div className="lg:col-span-3 space-y-3">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#14181c] border border-slate-200">
                  {currentImg ? (
                    <>
                      <img
                        src={currentImg.url}
                        alt={detail.title}
                        className="w-full h-full object-contain"
                      />
                      {detailImages.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveImgIdx(
                                (i) => (i - 1 + detailImages.length) % detailImages.length,
                              )
                            }
                            className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveImgIdx((i) => (i + 1) % detailImages.length)
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </>
                      )}
                      <div className="absolute top-3 left-3 flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-black/70 text-white text-xs font-bold">
                          {activeImgIdx + 1} / {detailImages.length}
                        </span>
                        {currentImg.isMain && (
                          <span className="px-2.5 py-1 rounded-full bg-[#176b45] text-white text-[10px] font-bold">
                            MAIN PHOTO
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(detail.id, currentImg.id)}
                        className="absolute top-3 right-3 px-2.5 py-1.5 rounded-xl bg-[#c81010]/90 hover:bg-[#c81010] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Photo
                      </button>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                      <ImageIcon className="w-10 h-10" />
                      <span className="text-xs font-medium">No photos uploaded</span>
                    </div>
                  )}
                </div>

                {/* Thumbnail Strip */}
                {detailImages.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {detailImages.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setActiveImgIdx(idx)}
                        className={`w-16 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                          idx === activeImgIdx
                            ? 'border-[#176b45] scale-105'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={img.url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Video Preview if attached */}
                {detail.videoUrl && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#14181c] flex items-center gap-1.5">
                        <Video className="w-4 h-4 text-[#176b45]" />
                        Attached Video
                      </span>
                      <Button
                        size="sm"
                        variant="crimson"
                        onClick={() => handleRemoveVideo(detail.id)}
                      >
                        Remove Video
                      </Button>
                    </div>
                    <video
                      src={detail.videoUrl}
                      controls
                      className="w-full max-h-56 rounded-xl bg-black"
                    />
                  </div>
                )}
              </div>

              {/* Right: Ad Summary, Price, Location, Seller */}
              <div className="lg:col-span-2 space-y-4">
                <div className="p-4 rounded-2xl bg-[#ECEFE9]/70 border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge status={detail.status} />
                    <StatusBadge status={detail.visibility} />
                    {detail.isFeatured && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#d99a35]/20 text-[#9a6700]">
                        FEATURED
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-extrabold text-[#176b45]">
                    PKR {detail.price.toLocaleString('en-US')}
                    {detail.isNegotiable && (
                      <span className="ml-2 text-xs font-semibold text-slate-500">
                        (Negotiable)
                      </span>
                    )}
                  </p>
                  <h4 className="text-base font-bold text-[#14181c] leading-snug">
                    {detail.title}
                  </h4>
                  {detail.titleUr && (
                    <p dir="rtl" className="text-sm font-semibold text-slate-700">
                      {detail.titleUr}
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-700">
                    <MapPin className="w-4 h-4 text-[#176b45] shrink-0" />
                    <span className="font-semibold">
                      {detail.area}, {detail.district}, {detail.province}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      Posted {new Date(detail.createdAt).toLocaleDateString()} •{' '}
                      {detail.viewsCount} views
                    </span>
                  </div>
                  {detail.contactPhone && (
                    <div className="flex items-center gap-2 text-slate-700">
                      <Phone className="w-4 h-4 text-[#176b45] shrink-0" />
                      <span>Call: {detail.contactPhone}</span>
                    </div>
                  )}
                  {detail.whatsappPhone && (
                    <div className="flex items-center gap-2 text-slate-700">
                      <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>WhatsApp: {detail.whatsappPhone}</span>
                    </div>
                  )}
                </div>

                {/* Seller Card */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Seller Information
                  </p>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-[#14181c]">
                      {detail.seller?.name}
                    </span>
                    {detail.seller?.isVerified && (
                      <BadgeCheck className="w-4 h-4 text-blue-600" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {detail.seller?.email || 'No email'}
                    {detail.seller?.phone ? ` • ${detail.seller.phone}` : ''}
                  </p>
                  {detail.shop && (
                    <p className="text-xs font-semibold text-[#176b45] flex items-center gap-1 pt-1">
                      <Store className="w-3.5 h-3.5" />
                      Shop: {detail.shop.name}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Description & Attributes */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Description
                </h5>
                <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {detail.description}
                </p>
                {detail.descriptionUr && (
                  <p
                    dir="rtl"
                    className="text-sm text-slate-700 pt-2 border-t border-slate-200 leading-relaxed"
                  >
                    {detail.descriptionUr}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Specifications
                </h5>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category</span>
                    <span className="font-bold text-[#14181c]">
                      {detail.category?.name}
                      {detail.subcategory ? ` / ${detail.subcategory.name}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Condition</span>
                    <span className="font-bold text-[#14181c]">{detail.condition}</span>
                  </div>
                  {detail.brand && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Brand</span>
                      <span className="font-bold text-[#14181c]">{detail.brand}</span>
                    </div>
                  )}
                  {(detail.attributes ?? []).map((attr, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="text-slate-500">{attr.attributeKey}</span>
                      <span className="font-bold text-[#14181c]">
                        {attr.attributeValue}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Reports & Moderation History */}
            {!detailLoading &&
              ((detail.reports && detail.reports.length > 0) ||
                (detail.moderationHistory && detail.moderationHistory.length > 0)) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {detail.reports && detail.reports.length > 0 && (
                    <div className="p-4 rounded-2xl bg-red-50/60 border border-red-200 space-y-2">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-[#c81010] flex items-center gap-1.5">
                        <Flag className="w-3.5 h-3.5" />
                        Filed Reports ({detail.reports.length})
                      </h5>
                      {detail.reports.map((r) => (
                        <div key={r.id} className="text-xs bg-white p-2.5 rounded-xl border border-red-100">
                          <span className="font-bold text-[#c81010]">{r.reason}</span>:{' '}
                          {r.details || 'No details'}
                        </div>
                      ))}
                    </div>
                  )}
                  {detail.moderationHistory && detail.moderationHistory.length > 0 && (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Moderation History
                      </h5>
                      {detail.moderationHistory.map((m) => (
                        <div key={m.id} className="text-xs flex justify-between gap-2">
                          <span>
                            <strong>{m.previousStatus}</strong> →{' '}
                            <strong className="text-[#176b45]">{m.newStatus}</strong>
                            {m.reason ? ` (${m.reason})` : ''}
                          </span>
                          <span className="text-slate-400">
                            {new Date(m.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            {/* Direct Admin Control Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap gap-2">
                {detail.status !== 'APPROVED' && detail.status !== 'PENDING_PAYMENT' && (
                  <Button onClick={() => handleModerate(detail.id, 'APPROVED')}>
                    <CheckCircle2 className="w-4 h-4" />
                    Approve Ad
                  </Button>
                )}
                <Button
                  variant="crimson"
                  onClick={() => {
                    setRejectTarget(detail);
                    setRejectReason('');
                  }}
                >
                  <XCircle className="w-4 h-4" />
                  Reject Ad
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleToggleFeatured(detail)}
                >
                  <Star className="w-4 h-4 text-[#d99a35]" />
                  {detail.isFeatured ? 'Unfeature' : 'Mark Featured'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleModerate(detail.id, 'PAUSED')}
                >
                  <PauseCircle className="w-4 h-4" />
                  Pause
                </Button>
              </div>
              <Button variant="ghost" onClick={() => handleDelete(detail.id)}>
                <Trash2 className="w-4 h-4 text-[#c81010]" />
                Delete Ad
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Listing"
      >
        <p className="text-sm text-slate-600 mb-3">
          Provide a reason for rejecting <strong>{rejectTarget?.title}</strong>:
        </p>
        <textarea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="e.g. Prohibited item, blurry photos, or fake pricing..."
          className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#c81010]"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => setRejectTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="crimson"
            onClick={() => {
              if (rejectTarget) {
                void handleModerate(rejectTarget.id, 'REJECTED', rejectReason);
                setRejectTarget(null);
              }
            }}
          >
            Confirm Rejection
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Admin Quick Edit Listing"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Title</label>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Price (PKR)</label>
            <input
              type="number"
              value={editPrice}
              onChange={(e) => setEditPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit}>Save Changes</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
