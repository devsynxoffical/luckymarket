import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Eye, Search, XCircle } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { AdminPayment } from '../types/admin';
import { Button, Card, Modal, PageShell, StatusBadge } from '../components/ui';

export function PaymentsPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<AdminPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [purpose, setPurpose] = useState('');
  const [q, setQ] = useState('');
  const [proofTarget, setProofTarget] = useState<AdminPayment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminPayment | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listPayments({ status, purpose, q, limit: 50 });
      setItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load payments', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [status, purpose]);

  const handleVerify = async (
    id: string,
    nextStatus: 'VERIFIED' | 'REJECTED' | 'REFUNDED',
    note?: string,
  ) => {
    try {
      await adminApi.verifyPayment(id, { status: nextStatus, note });
      notify(`Payment marked ${nextStatus}`, 'success');
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Payment update failed', 'error');
    }
  };

  const exportCsv = () => {
    const header = 'ID,User,Purpose,Amount_PKR,Status,Reference,Date\n';
    const rows = items
      .map(
        (p) =>
          `"${p.id}","${p.user?.name ?? ''}","${p.purpose}",${p.amount},"${p.status}","${p.referenceCode ?? ''}","${p.createdAt}"`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lakki-market-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PageShell
      title="Payments & Receipt Verification"
      subtitle="Verify EasyPaisa, Raast & JazzCash receipts to auto-activate shops, renewals, paid ads, and featured boosts."
      actions={
        <Button variant="outline" onClick={exportCsv}>
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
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
              placeholder="Search reference code or user..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#176b45]"
            />
          </div>
          <select
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Purposes</option>
            <option value="PAID_AD">Paid Ad</option>
            <option value="SHOP_APPLICATION">Shop Application</option>
            <option value="SHOP_RENEWAL">Shop Renewal</option>
            <option value="LISTING_PROMOTION">Listing Promotion</option>
            <option value="PACKAGE">Package</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <Button onClick={() => void load()}>Filter</Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="p-4">Payer & Target</th>
                <th className="p-4">Purpose</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Reference</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Loading payments...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    No payments found.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="p-4">
                      <p className="font-bold text-[#14181c]">{p.user?.name}</p>
                      <p className="text-xs text-slate-500 truncate max-w-xs">
                        {p.shop?.name || p.listing?.title || p.package?.name || p.user?.email}
                      </p>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {p.purpose.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="p-4 font-extrabold text-[#176b45]">
                      PKR {p.amount.toLocaleString('en-US')}
                    </td>
                    <td className="p-4 font-mono text-xs text-slate-700">
                      {p.referenceCode || '—'}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.proofUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setProofTarget(p)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Receipt
                          </Button>
                        )}
                        {p.status === 'PENDING' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleVerify(p.id, 'VERIFIED')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="crimson"
                              onClick={() => {
                                setRejectTarget(p);
                                setRejectNote('');
                              }}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(proofTarget)}
        onClose={() => setProofTarget(null)}
        title={`Payment Receipt — ${proofTarget?.referenceCode || ''}`}
      >
        {proofTarget?.proofUrl && (
          <img
            src={proofTarget.proofUrl}
            alt="Payment receipt"
            className="w-full max-h-[60vh] object-contain rounded-2xl border border-slate-200 bg-slate-50"
          />
        )}
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Payment Receipt"
      >
        <p className="text-sm text-slate-600 mb-3">
          Enter rejection reason for reference{' '}
          <strong>{rejectTarget?.referenceCode}</strong>:
        </p>
        <textarea
          rows={3}
          value={rejectNote}
          onChange={(e) => setRejectNote(e.target.value)}
          placeholder="e.g. Transaction ID not found in EasyPaisa statement..."
          className="w-full p-3 rounded-xl border border-slate-300 text-sm"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => setRejectTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="crimson"
            onClick={() => {
              if (rejectTarget) {
                void handleVerify(rejectTarget.id, 'REJECTED', rejectNote);
                setRejectTarget(null);
              }
            }}
          >
            Confirm Reject
          </Button>
        </div>
      </Modal>
    </PageShell>
  );
}
