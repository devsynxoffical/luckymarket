import React, { useEffect, useState } from 'react';
import { Save, ShieldAlert, Sliders } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button, Card, PageShell } from '../components/ui';

type JsonMap = Record<string, unknown>;

export function SettingsPage() {
  const { notify } = useToast();
  const [settings, setSettings] = useState<Record<string, JsonMap>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = async () => {
    try {
      const rows = await adminApi.listSettings();
      const map: Record<string, JsonMap> = {};
      for (const r of rows) map[r.key] = r.value;
      setSettings(map);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load settings', 'error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateField = (key: string, field: string, value: unknown) => {
    setSettings((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || {}), [field]: value },
    }));
  };

  const saveSection = async (key: string, label: string) => {
    setSavingKey(key);
    try {
      await adminApi.upsertSetting(key, settings[key] || {}, label);
      notify(`${label} saved and synced live!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const mon = settings.monetization_config || {};
  const mod = settings.listing_moderation || {};
  const pay = settings.payment_config || {};
  const sup = settings.owner_support || {};
  const med = settings.media_config || {};
  const ctrl = settings.app_control || {};

  return (
    <PageShell
      title="Global App Controls & Settings"
      subtitle="Control every fee, quota, payment account, support link, media limit, and feature kill-switch in real time."
    >
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Monetization & Quotas */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-[#14181c] flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#176b45]" />
              Monetization, Fees & Quotas
            </h2>
            <Button
              size="sm"
              disabled={savingKey === 'monetization_config'}
              onClick={() => saveSection('monetization_config', 'Monetization Config')}
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              { f: 'freeAdsQuota', label: 'Free Marketplace Ads' },
              { f: 'paidAdFeePkr', label: 'Paid Ad Fee (PKR)' },
              { f: 'shopSubscriptionFeePkr', label: 'Shop Monthly Fee (PKR)' },
              { f: 'shopSubscriptionDurationDays', label: 'Shop Duration (Days)' },
              { f: 'freeShopProductsLimit', label: 'Free Shop Starter Ads' },
              { f: 'shopDailyPostLimit', label: 'Daily Shop Post Limit' },
              { f: 'referralBonusAds', label: 'Referral Bonus Ads' },
            ].map((item) => (
              <div key={item.f}>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {item.label}
                </label>
                <input
                  type="number"
                  value={Number(mon[item.f] ?? 0)}
                  onChange={(e) => updateField('monetization_config', item.f, Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 pt-2">
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(mon.referralEnabled ?? true)}
                onChange={(e) => updateField('monetization_config', 'referralEnabled', e.target.checked)}
                className="accent-[#176b45] w-4 h-4"
              />
              Referral Program Enabled
            </label>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(mon.requireShopPaymentOnApply ?? false)}
                onChange={(e) => updateField('monetization_config', 'requireShopPaymentOnApply', e.target.checked)}
                className="accent-[#c81010] w-4 h-4"
              />
              Require Payment Receipt on Shop Apply
            </label>
          </div>
        </Card>

        {/* 2. Payment Accounts */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-[#14181c]">
              Payment Accounts (EasyPaisa / Raast)
            </h2>
            <Button
              size="sm"
              disabled={savingKey === 'payment_config'}
              onClick={() => saveSection('payment_config', 'Payment Accounts')}
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              { f: 'accountHolderName', label: 'Account Holder Name' },
              { f: 'easyPaisaNumber', label: 'EasyPaisa Number' },
              { f: 'raastId', label: 'Raast ID' },
              { f: 'adminWhatsapp', label: 'Admin Receipt WhatsApp' },
            ].map((item) => (
              <div key={item.f}>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {item.label}
                </label>
                <input
                  value={String(pay[item.f] ?? '')}
                  onChange={(e) => updateField('payment_config', item.f, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Payment Instructions (English)
            </label>
            <input
              value={String(pay.instructionsEn ?? '')}
              onChange={(e) => updateField('payment_config', 'instructionsEn', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </Card>

        {/* 3. Owner Support & Social Links */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-[#14181c]">
              Owner Support & Official Social Links
            </h2>
            <Button
              size="sm"
              disabled={savingKey === 'owner_support'}
              onClick={() => saveSection('owner_support', 'Owner Support & Socials')}
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              { f: 'whatsappNumber', label: 'Support WhatsApp' },
              { f: 'callNumber', label: 'Support Call Number' },
              { f: 'supportEmail', label: 'Support Email' },
              { f: 'shareBaseUrl', label: 'Public Share Domain' },
              { f: 'facebookUrl', label: 'Facebook URL' },
              { f: 'whatsappChannelUrl', label: 'WhatsApp Channel URL' },
              { f: 'youtubeUrl', label: 'YouTube URL' },
              { f: 'tiktokUrl', label: 'TikTok URL' },
            ].map((item) => (
              <div key={item.f}>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {item.label}
                </label>
                <input
                  value={String(sup[item.f] ?? '')}
                  onChange={(e) => updateField('owner_support', item.f, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            ))}
          </div>
        </Card>

        {/* 4. Moderation & Media Limits */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-[#14181c]">
              Listing Moderation & Media Limits
            </h2>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  await saveSection('listing_moderation', 'Moderation Rules');
                  await saveSection('media_config', 'Media Limits');
                }}
              >
                <Save className="w-3.5 h-3.5" />
                Save All
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Default Listing Expiry (Days)
              </label>
              <input
                type="number"
                value={Number(mod.defaultExpiryDays ?? 30)}
                onChange={(e) => updateField('listing_moderation', 'defaultExpiryDays', Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Max Photos Per Post
              </label>
              <input
                type="number"
                value={Number(med.maxImagesPerPost ?? 15)}
                onChange={(e) => updateField('media_config', 'maxImagesPerPost', Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Max Video Duration (Sec)
              </label>
              <input
                type="number"
                value={Number(med.maxVideoDurationSeconds ?? 120)}
                onChange={(e) => updateField('media_config', 'maxVideoDurationSeconds', Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex flex-col justify-center gap-2 pt-3">
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(mod.autoApprove ?? false)}
                  onChange={(e) => updateField('listing_moderation', 'autoApprove', e.target.checked)}
                  className="accent-[#176b45] w-4 h-4"
                />
                Auto-Approve Free Listings
              </label>
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(med.watermarkEnabled ?? true)}
                  onChange={(e) => updateField('media_config', 'watermarkEnabled', e.target.checked)}
                  className="accent-[#176b45] w-4 h-4"
                />
                Apply Lakki Market Watermark
              </label>
            </div>
          </div>
        </Card>

        {/* 5. Master Feature Flags & Maintenance Kill-Switch */}
        <Card className="p-6 xl:col-span-2 border-[#c81010]/25 bg-gradient-to-br from-white to-red-50/30 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-[#14181c] flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#c81010]" />
              Master App Kill-Switches, Maintenance Mode & Force Update
            </h2>
            <Button
              size="sm"
              variant="crimson"
              disabled={savingKey === 'app_control'}
              onClick={() => saveSection('app_control', 'App Master Control')}
            >
              <Save className="w-3.5 h-3.5" />
              Deploy App Control
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Minimum App Version (Force Update)
              </label>
              <input
                value={String(ctrl.minAppVersion ?? '1.0.0')}
                onChange={(e) => updateField('app_control', 'minAppVersion', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Maintenance Banner Message
              </label>
              <input
                value={String(ctrl.maintenanceMessage ?? '')}
                onChange={(e) => updateField('app_control', 'maintenanceMessage', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
            {[
              { f: 'maintenanceMode', label: 'MAINTENANCE MODE (LOCK APP)', danger: true },
              { f: 'enableGuestBrowsing', label: 'Guest Browsing' },
              { f: 'enableGoogleSignIn', label: 'Google Sign-In' },
              { f: 'enableVideoUploads', label: 'Video Uploads' },
              { f: 'enableAnnouncements', label: 'Text Announcements' },
              { f: 'enableShopCreation', label: 'Shop Creation' },
              { f: 'enableTranslation', label: 'Auto Translation' },
            ].map((flag) => (
              <label
                key={flag.f}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                  flag.danger && ctrl[flag.f]
                    ? 'bg-[#c81010] text-white border-[#c81010]'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(ctrl[flag.f])}
                  onChange={(e) => updateField('app_control', flag.f, e.target.checked)}
                  className="w-4 h-4 accent-[#176b45]"
                />
                {flag.label}
              </label>
            ))}
          </div>
        </Card>
      </div>
    </PageShell>
  );
}

export function CmsPage() {
  const { notify } = useToast();
  const [legal, setLegal] = useState<JsonMap>({});
  const [tutorials, setTutorials] = useState<
    Array<{ id: string; titleEn: string; titleUr: string; videoUrl: string; stepsEn: string }>
  >([]);

  useEffect(() => {
    void (async () => {
      try {
        const rows = await adminApi.listSettings();
        const legalRow = rows.find((r) => r.key === 'legal_content');
        const tutRow = rows.find((r) => r.key === 'tutorials_content');
        if (legalRow) setLegal(legalRow.value);
        if (tutRow && Array.isArray(tutRow.value.items)) {
          setTutorials(tutRow.value.items as typeof tutorials);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load CMS', 'error');
      }
    })();
  }, []);

  const saveLegal = async () => {
    try {
      await adminApi.upsertSetting('legal_content', legal, 'Bilingual legal policies');
      notify('Legal policies published live!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const saveTutorials = async () => {
    try {
      await adminApi.upsertSetting(
        'tutorials_content',
        { items: tutorials },
        'In-app tutorial guides & videos',
      );
      notify('Tutorials & video links published!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  return (
    <PageShell
      title="Legal Pages & Tutorials CMS"
      subtitle="Edit bilingual (English & Urdu) Privacy Policy, Terms of Service, Community Guidelines, and Tutorial Videos."
    >
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg text-[#14181c]">
            Legal & Safety Content (English & اردو)
          </h2>
          <Button size="sm" onClick={saveLegal}>
            <Save className="w-3.5 h-3.5" />
            Publish Legal Pages
          </Button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[
            { f: 'privacyPolicyEn', label: 'Privacy Policy (English)', rtl: false },
            { f: 'privacyPolicyUr', label: 'Privacy Policy (اردو)', rtl: true },
            { f: 'termsOfServiceEn', label: 'Terms of Service (English)', rtl: false },
            { f: 'termsOfServiceUr', label: 'Terms of Service (اردو)', rtl: true },
            { f: 'communityGuidelinesEn', label: 'Community Guidelines (English)', rtl: false },
            { f: 'communityGuidelinesUr', label: 'Community Guidelines (اردو)', rtl: true },
          ].map((item) => (
            <div key={item.f}>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {item.label}
              </label>
              <textarea
                rows={3}
                dir={item.rtl ? 'rtl' : 'ltr'}
                value={String(legal[item.f] ?? '')}
                onChange={(e) => setLegal({ ...legal, [item.f]: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg text-[#14181c]">
            App Tutorials & Video Clips
          </h2>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setTutorials((prev) => [
                  ...prev,
                  { id: `tut-${Date.now()}`, titleEn: '', titleUr: '', videoUrl: '', stepsEn: '' },
                ])
              }
            >
              Add Tutorial
            </Button>
            <Button size="sm" onClick={saveTutorials}>
              <Save className="w-3.5 h-3.5" />
              Publish Tutorials
            </Button>
          </div>
        </div>
        <div className="space-y-4">
          {tutorials.map((tut, idx) => (
            <div key={tut.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  placeholder="Title (English)"
                  value={tut.titleEn}
                  onChange={(e) => {
                    const next = [...tutorials];
                    next[idx] = { ...tut, titleEn: e.target.value };
                    setTutorials(next);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                />
                <input
                  dir="rtl"
                  placeholder="عنوان (اردو)"
                  value={tut.titleUr}
                  onChange={(e) => {
                    const next = [...tutorials];
                    next[idx] = { ...tut, titleUr: e.target.value };
                    setTutorials(next);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                />
              </div>
              <input
                placeholder="Tutorial Video URL (Cloudinary MP4 / YouTube)"
                value={tut.videoUrl}
                onChange={(e) => {
                  const next = [...tutorials];
                  next[idx] = { ...tut, videoUrl: e.target.value };
                  setTutorials(next);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              />
              <textarea
                rows={2}
                placeholder="Step-by-step instructions..."
                value={tut.stepsEn}
                onChange={(e) => {
                  const next = [...tutorials];
                  next[idx] = { ...tut, stepsEn: e.target.value };
                  setTutorials(next);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              />
            </div>
          ))}
        </div>
      </Card>
    </PageShell>
  );
}
