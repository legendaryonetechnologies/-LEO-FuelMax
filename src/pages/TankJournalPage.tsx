import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { calculateClosingEstimate, calculateTankVariance, hasPermission } from '../domain/rules';
import { formatDateTime, formatLitres } from '../domain/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';

export const TankJournalPage: React.FC = () => {
  const {
    activeRole,
    activeStationId,
    tanks,
    fuelTypes,
    tankJournal,
    settings,
    addTankJournalEntry,
    reviewTankJournalEntry,
    pushToast,
  } = useFuelMaxStore();

  const canCreate = hasPermission(activeRole, 'create');
  const canApprove = hasPermission(activeRole, 'approve');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    tankId: tanks[0]?.id ?? '',
    entryDateTime: new Date().toISOString().slice(0, 16),
    openingBalanceLitres: tanks[0]?.currentBalanceLitres ?? 0,
    receiptLitres: 0,
    dispensingLitres: 0,
    adjustmentLitres: 0,
    recordedDipLitres: tanks[0]?.currentBalanceLitres ?? 0,
    reviewerName: 'Lakshmi Narayanan',
    note: '',
  });

  const closingPreview = calculateClosingEstimate(
    form.openingBalanceLitres,
    form.receiptLitres,
    form.dispensingLitres,
    form.adjustmentLitres
  );
  const variancePreview = calculateTankVariance(form.recordedDipLitres, closingPreview);

  const filteredEntries = useMemo(
    () =>
      tankJournal.filter((e) => {
        if (activeStationId !== 'all' && e.stationId !== activeStationId) return false;
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        const tank = tanks.find((t) => t.id === e.tankId);
        const q = search.toLowerCase();
        return (
          !q ||
          e.refNo.toLowerCase().includes(q) ||
          (tank?.code.toLowerCase().includes(q) ?? false) ||
          e.note.toLowerCase().includes(q)
        );
      }),
    [tankJournal, activeStationId, statusFilter, search, tanks]
  );

  const handleTankSelect = (tankId: string) => {
    const t = tanks.find((x) => x.id === tankId);
    setForm((f) => ({
      ...f,
      tankId,
      openingBalanceLitres: t?.currentBalanceLitres ?? 0,
      recordedDipLitres: t?.currentBalanceLitres ?? 0,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.tankId) return pushToast('Select a tank.', 'error');
    const created = addTankJournalEntry({
      ...form,
      entryDateTime: form.entryDateTime.length === 16 ? `${form.entryDateTime}:00` : form.entryDateTime,
    });
    if (created.status === 'pending_review') {
      pushToast(`Entry ${created.refNo} logged & flagged for review (variance ${created.varianceLitres} L).`, 'warning');
    } else {
      pushToast(`Entry ${created.refNo} saved and book balance updated.`, 'success');
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Tank Stock Journal</h2>
          <p className="text-[11px] text-graphite-500">
            Theoretical closing balance = Opening + Receipts − Dispensing + Adjustment. Variance tolerance: ±{settings.varianceToleranceLitres} L (manual dip entries only; no live sensors).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref or tank..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending_review">Pending Review</option>
            <option value="rejected">Rejected</option>
          </select>
          {canCreate && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950"
            >
              <Plus className="h-3.5 w-3.5" /> Record Dip Entry
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Ref No</th>
                <th className="px-3.5 py-2.5 font-medium">Tank</th>
                <th className="px-3.5 py-2.5 font-medium">Date / Time</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Opening</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Receipt</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Dispensing</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Closing Est.</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Manual Dip</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Variance</th>
                <th className="px-3.5 py-2.5 font-medium">Status</th>
                <th className="px-3.5 py-2.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
              {filteredEntries.map((entry) => {
                const tank = tanks.find((t) => t.id === entry.tankId);
                const ft = fuelTypes.find((f) => f.id === tank?.fuelTypeId);
                const badVar = Math.abs(entry.varianceLitres) > settings.varianceToleranceLitres;
                return (
                  <tr key={entry.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                    <td className="px-3.5 py-2.5 font-mono font-semibold">{entry.refNo}</td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-mono font-medium">{tank?.code ?? '—'}</span>
                      <span className="text-graphite-400 ml-1">({ft?.code})</span>
                    </td>
                    <td className="px-3.5 py-2.5 text-graphite-500 whitespace-nowrap">{formatDateTime(entry.entryDateTime)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatLitres(entry.openingBalanceLitres)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {entry.receiptLitres > 0 ? `+${formatLitres(entry.receiptLitres)}` : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatLitres(entry.dispensingLitres)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-medium">{formatLitres(entry.closingEstimateLitres)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatLitres(entry.recordedDipLitres)}</td>
                    <td className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${badVar ? 'text-rose-600 dark:text-rose-400' : 'text-graphite-700 dark:text-graphite-300'}`}>
                      {entry.varianceLitres > 0 ? '+' : ''}{entry.varianceLitres} L
                    </td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={entry.status} /></td>
                    <td className="px-3.5 py-2.5">
                      {entry.status === 'pending_review' && canApprove ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              reviewTankJournalEntry(entry.id, 'approved');
                              pushToast(`${entry.refNo} approved.`, 'success');
                            }}
                            className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title="Approve variance"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              reviewTankJournalEntry(entry.id, 'rejected', 'Variance rejected for re-check');
                              pushToast(`${entry.refNo} rejected.`, 'warning');
                            }}
                            className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Reject variance"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-graphite-400">{entry.reviewerName}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Dip Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Manual Tank Dip & Balance" subtitle="Manual entry — never claims live sensor accuracy">
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Tank *</label>
              <select
                value={form.tankId}
                onChange={(e) => handleTankSelect(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {tanks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} ({fuelTypes.find((f) => f.id === t.fuelTypeId)?.code}) — Bal {t.currentBalanceLitres} L
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Date / Time *</label>
              <input
                type="datetime-local"
                value={form.entryDateTime}
                onChange={(e) => setForm({ ...form, entryDateTime: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Opening Balance (L)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.openingBalanceLitres}
                onChange={(e) => setForm({ ...form, openingBalanceLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Receipt Litres (+)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.receiptLitres}
                onChange={(e) => setForm({ ...form, receiptLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Dispensing Volume (−)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.dispensingLitres}
                onChange={(e) => setForm({ ...form, dispensingLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Adjustment (± L)</label>
              <input
                type="number"
                step="0.1"
                value={form.adjustmentLitres}
                onChange={(e) => setForm({ ...form, adjustmentLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Recorded Dip Value (L) *</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.recordedDipLitres}
                onChange={(e) => setForm({ ...form, recordedDipLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Reviewer Name</label>
              <input
                value={form.reviewerName}
                onChange={(e) => setForm({ ...form, reviewerName: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-graphite-500">Closing Estimate (Calculated)</div>
              <div className="font-mono text-sm font-semibold">{formatLitres(closingPreview)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-graphite-500">Variance (Dip − Book)</div>
              <div className={`font-mono text-sm font-semibold ${Math.abs(variancePreview) > settings.varianceToleranceLitres ? 'text-rose-600' : 'text-emerald-600'}`}>
                {variancePreview > 0 ? '+' : ''}{variancePreview} L
              </div>
            </div>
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
              Save Entry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
