import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search, XCircle } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { formatDate, formatINR, formatLitres, todayISO } from '../domain/format';
import { hasPermission } from '../domain/rules';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';

export const DeliveriesPage: React.FC = () => {
  const {
    activeRole,
    activeStationId,
    stations,
    suppliers,
    fuelTypes,
    tanks,
    deliveries,
    addDelivery,
    approveDelivery,
    rejectDelivery,
    pushToast,
  } = useFuelMaxStore();

  const canCreate = hasPermission(activeRole, 'create');
  const canApprove = hasPermission(activeRole, 'approve');

  const [tab, setTab] = useState<'deliveries' | 'suppliers'>('deliveries');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    stationId: stations[0]?.id ?? '',
    supplierId: suppliers[0]?.id ?? '',
    deliveryReference: '',
    invoiceNo: '',
    fuelTypeId: fuelTypes[0]?.id ?? '',
    tankId: tanks[0]?.id ?? '',
    orderedLitres: 8000,
    receivedLitres: 8000,
    purchasePricePerLitre: fuelTypes[0]?.defaultPurchaseRate ?? 90,
    receiptDate: todayISO(),
    status: 'pending_review' as const,
    note: '',
  });

  const filtered = useMemo(
    () =>
      deliveries.filter((d) => {
        if (activeStationId !== 'all' && d.stationId !== activeStationId) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        const sup = suppliers.find((s) => s.id === d.supplierId);
        const q = search.toLowerCase();
        return (
          !q ||
          d.refNo.toLowerCase().includes(q) ||
          d.invoiceNo.toLowerCase().includes(q) ||
          d.deliveryReference.toLowerCase().includes(q) ||
          (sup?.name.toLowerCase().includes(q) ?? false)
        );
      }),
    [deliveries, activeStationId, statusFilter, search, suppliers]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.deliveryReference.trim() || !form.invoiceNo.trim()) {
      return pushToast('Delivery reference and invoice number are required.', 'error');
    }
    if (form.receivedLitres < 0 || form.orderedLitres <= 0) {
      return pushToast('Ordered litres must be positive and received litres non-negative.', 'error');
    }
    const tank = tanks.find((t) => t.id === form.tankId);
    const d = addDelivery({
      ...form,
      stationId: tank?.stationId ?? form.stationId,
      fuelTypeId: tank?.fuelTypeId ?? form.fuelTypeId,
    });
    pushToast(`Delivery ${d.refNo} logged (awaiting approval to post stock).`, 'success');
    setModalOpen(false);
    setForm({ ...form, deliveryReference: '', invoiceNo: '', note: '' });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('deliveries')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === 'deliveries'
                ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950'
                : 'bg-graphite-100 dark:bg-graphite-800'
            }`}
          >
            Delivery Receipts ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('suppliers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === 'suppliers'
                ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950'
                : 'bg-graphite-100 dark:bg-graphite-800'
            }`}
          >
            Supplier Ledger ({suppliers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'deliveries' && (
            <>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ref, invoice, supplier..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="partial">Partial</option>
                <option value="rejected">Rejected</option>
              </select>
            </>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950"
            >
              <Plus className="h-3.5 w-3.5" /> Log Delivery
            </button>
          )}
        </div>
      </div>

      {tab === 'deliveries' ? (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Ref No</th>
                  <th className="px-3.5 py-2.5 font-medium">Supplier</th>
                  <th className="px-3.5 py-2.5 font-medium">DC / Invoice</th>
                  <th className="px-3.5 py-2.5 font-medium">Tank / Fuel</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Ordered</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Received</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Total (INR)</th>
                  <th className="px-3.5 py-2.5 font-medium">Receipt Date</th>
                  <th className="px-3.5 py-2.5 font-medium">Status</th>
                  <th className="px-3.5 py-2.5 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {filtered.map((d) => {
                  const sup = suppliers.find((s) => s.id === d.supplierId);
                  const tank = tanks.find((t) => t.id === d.tankId);
                  const ft = fuelTypes.find((f) => f.id === d.fuelTypeId);
                  return (
                    <tr key={d.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                      <td className="px-3.5 py-2.5 font-mono font-semibold">{d.refNo}</td>
                      <td className="px-3.5 py-2.5 max-w-[180px] truncate">{sup?.name ?? '—'}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px]">
                        <div>{d.deliveryReference}</div>
                        <div className="text-graphite-400">{d.invoiceNo}</div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="font-mono">{tank?.code}</span>
                        <span className="text-graphite-400 ml-1">({ft?.code})</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatLitres(d.orderedLitres)}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-medium">{formatLitres(d.receivedLitres)}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatINR(d.totalAmountInr)}</td>
                      <td className="px-3.5 py-2.5 text-graphite-500 whitespace-nowrap">{formatDate(d.receiptDate)}</td>
                      <td className="px-3.5 py-2.5">
                        <StatusBadge status={d.status} />
                        {d.stockPosted && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">Stock posted</div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {!d.stockPosted && (d.status === 'pending_review' || d.status === 'draft') && canApprove ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const res = approveDelivery(d.id);
                                if (!res.ok) pushToast(res.error ?? 'Approval failed', 'error');
                                else pushToast(`${d.refNo} approved! Tank balance & supplier ledger updated.`, 'success');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-medium"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Post
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                rejectDelivery(d.id, 'Rejected during review');
                                pushToast(`${d.refNo} rejected.`, 'warning');
                              }}
                              className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100"
                              title="Reject delivery"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-graphite-400">{d.reviewedBy ?? '—'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Supplier Code</th>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">City</th>
                  <th className="px-4 py-2.5 font-medium">Contact</th>
                  <th className="px-4 py-2.5 font-medium text-right">Ledger Balance (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                    <td className="px-4 py-2.5 font-mono font-semibold">{s.code}</td>
                    <td className="px-4 py-2.5 font-medium">{s.name}</td>
                    <td className="px-4 py-2.5">{s.city}</td>
                    <td className="px-4 py-2.5 text-graphite-500">{s.contactAlias} · {s.phone}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(s.ledgerBalanceInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Log Delivery Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Fuel Delivery Receipt" subtitle="Stock is added to the selected tank only when approved">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Supplier *</label>
              <select
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Target Tank *</label>
              <select
                value={form.tankId}
                onChange={(e) => {
                  const t = tanks.find((x) => x.id === e.target.value);
                  const ft = fuelTypes.find((f) => f.id === t?.fuelTypeId);
                  setForm({
                    ...form,
                    tankId: e.target.value,
                    fuelTypeId: t?.fuelTypeId ?? form.fuelTypeId,
                    purchasePricePerLitre: ft?.defaultPurchaseRate ?? form.purchasePricePerLitre,
                  });
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {tanks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} ({fuelTypes.find((f) => f.id === t.fuelTypeId)?.code}) · Avail {Math.round(t.capacityLitres - t.currentBalanceLitres)} L
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Delivery Reference (DC) *</label>
              <input
                required
                placeholder="e.g. DC-88601"
                value={form.deliveryReference}
                onChange={(e) => setForm({ ...form, deliveryReference: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Invoice Number *</label>
              <input
                required
                placeholder="e.g. INV-SBF-2120"
                value={form.invoiceNo}
                onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Ordered Litres *</label>
              <input
                type="number"
                min={1}
                value={form.orderedLitres}
                onChange={(e) => setForm({ ...form, orderedLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Received Litres *</label>
              <input
                type="number"
                min={0}
                value={form.receivedLitres}
                onChange={(e) => setForm({ ...form, receivedLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Purchase Price (₹/L) *</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.purchasePricePerLitre}
                onChange={(e) => setForm({ ...form, purchasePricePerLitre: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Receipt Date *</label>
              <input
                type="date"
                value={form.receiptDate}
                onChange={(e) => setForm({ ...form, receiptDate: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-graphite-50 dark:bg-graphite-800/60 flex justify-between items-center">
            <span className="text-graphite-500">Projected Invoice Amount</span>
            <span className="font-mono font-semibold text-sm">{formatINR(form.receivedLitres * form.purchasePricePerLitre)}</span>
          </div>
          <div>
            <label className="block font-medium mb-1">Note</label>
            <textarea
              rows={2}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Save Delivery
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
