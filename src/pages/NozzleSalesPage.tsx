import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, Search, X } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { calculateNozzleSale, hasPermission } from '../domain/rules';
import { formatDateTime, formatINR, formatLitres, formatMeter } from '../domain/format';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';

export const NozzleSalesPage: React.FC = () => {
  const {
    activeRole,
    activeStationId,
    shifts,
    nozzles,
    fuelTypes,
    staff,
    nozzleReadings,
    addNozzleReading,
    reviewNozzleReading,
    pushToast,
  } = useFuelMaxStore();

  const canCreate = hasPermission(activeRole, 'create');
  const canApprove = hasPermission(activeRole, 'approve');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const openShifts = shifts.filter((s) => s.status === 'open' || s.status === 'awaiting_review');
  const defaultNozzle = nozzles[0];

  const [form, setForm] = useState({
    shiftId: openShifts[0]?.id ?? shifts[0]?.id ?? '',
    nozzleId: defaultNozzle?.id ?? '',
    attendantId: staff.find((s) => s.role === 'attendant')?.id ?? staff[0]?.id ?? '',
    openingMeter: defaultNozzle?.lastMeterReading ?? 0,
    closingMeter: (defaultNozzle?.lastMeterReading ?? 0) + 125,
    adjustmentLitres: 0,
    resetFlag: false,
    resetReason: '',
    anomalyNote: '',
  });

  const selectedNozzle = nozzles.find((n) => n.id === form.nozzleId);
  const selectedFuel = fuelTypes.find((f) => f.id === selectedNozzle?.fuelTypeId);

  const previewCalc = calculateNozzleSale(
    form.openingMeter,
    form.closingMeter,
    selectedFuel?.currentSaleRate ?? 0,
    form.adjustmentLitres,
    form.resetFlag
  );

  const filtered = useMemo(
    () =>
      nozzleReadings.filter((r) => {
        if (activeStationId !== 'all' && r.stationId !== activeStationId) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        const noz = nozzles.find((n) => n.id === r.nozzleId);
        const sh = shifts.find((s) => s.id === r.shiftId);
        const q = search.toLowerCase();
        return (
          !q ||
          r.refNo.toLowerCase().includes(q) ||
          (noz?.code.toLowerCase().includes(q) ?? false) ||
          (sh?.refNo.toLowerCase().includes(q) ?? false)
        );
      }),
    [nozzleReadings, activeStationId, statusFilter, search, nozzles, shifts]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addNozzleReading(form);
    if (!res.ok) {
      pushToast(res.error ?? 'Could not save reading.', 'error');
      return;
    }
    if (res.reading?.status === 'anomaly_review') {
      pushToast(`${res.reading.refNo} logged as anomaly awaiting review.`, 'warning');
    } else {
      pushToast(`${res.reading?.refNo} saved & shift totals updated.`, 'success');
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Nozzle &amp; Shift Sales</h2>
          <p className="text-[11px] text-graphite-500">
            Meter differences use the fuel rate snapshot at recording time. Closing &lt; Opening requires explicit reset review.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, nozzle, shift..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="recorded">Recorded</option>
            <option value="anomaly_review">Anomaly Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="draft">Draft</option>
          </select>
          {canCreate && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950"
            >
              <Plus className="h-3.5 w-3.5" /> Record Meter Reading
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Ref No</th>
                <th className="px-3.5 py-2.5 font-medium">Shift</th>
                <th className="px-3.5 py-2.5 font-medium">Nozzle / Fuel</th>
                <th className="px-3.5 py-2.5 font-medium">Attendant</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Opening</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Closing</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Litres</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Rate Snapshot</th>
                <th className="px-3.5 py-2.5 font-medium text-right">Amount (INR)</th>
                <th className="px-3.5 py-2.5 font-medium">Status</th>
                <th className="px-3.5 py-2.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
              {filtered.map((r) => {
                const noz = nozzles.find((n) => n.id === r.nozzleId);
                const sh = shifts.find((s) => s.id === r.shiftId);
                const ft = fuelTypes.find((f) => f.id === r.fuelTypeId);
                const att = staff.find((s) => s.id === r.attendantId);
                return (
                  <tr key={r.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                    <td className="px-3.5 py-2.5 font-mono font-semibold">{r.refNo}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px]">{sh?.refNo ?? '—'}</td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-mono font-medium">{noz?.code}</span>
                      <span className="text-graphite-400 ml-1">({ft?.code})</span>
                    </td>
                    <td className="px-3.5 py-2.5">{att?.name ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatMeter(r.openingMeter)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{formatMeter(r.closingMeter)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-medium">{formatLitres(r.recordedLitres)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-graphite-500">₹{r.saleRateSnapshot.toFixed(2)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(r.netAmountInr)}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge status={r.status} /></td>
                    <td className="px-3.5 py-2.5">
                      {r.status === 'anomaly_review' && canApprove ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              reviewNozzleReading(r.id, 'approved', 'Meter reset verified by supervisor');
                              pushToast(`${r.refNo} reset anomaly approved.`, 'success');
                            }}
                            className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title="Approve reset review"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              reviewNozzleReading(r.id, 'rejected', 'Rejected invalid reading');
                              pushToast(`${r.refNo} rejected.`, 'warning');
                            }}
                            className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Reject reading"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-graphite-400">{formatDateTime(r.updatedAt)}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Reading Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Nozzle Meter Reading" subtitle="Uses saved fuel rate snapshot for accurate shift reconciliation">
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Shift *</label>
              <select
                value={form.shiftId}
                onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {openShifts.length === 0 ? (
                  <option value="">No open shifts</option>
                ) : (
                  openShifts.map((s) => (
                    <option key={s.id} value={s.id}>{s.refNo} — {s.shiftLabel}</option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Nozzle *</label>
              <select
                value={form.nozzleId}
                onChange={(e) => {
                  const n = nozzles.find((x) => x.id === e.target.value);
                  setForm({
                    ...form,
                    nozzleId: e.target.value,
                    openingMeter: n?.lastMeterReading ?? 0,
                    closingMeter: (n?.lastMeterReading ?? 0) + 100,
                  });
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {nozzles.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.code} ({fuelTypes.find((f) => f.id === n.fuelTypeId)?.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Attendant *</label>
              <select
                value={form.attendantId}
                onChange={(e) => setForm({ ...form, attendantId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Adjustment Litres (Test/Return)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={form.adjustmentLitres}
                onChange={(e) => setForm({ ...form, adjustmentLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Opening Meter *</label>
              <input
                type="number"
                step="0.1"
                value={form.openingMeter}
                onChange={(e) => setForm({ ...form, openingMeter: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Closing Meter *</label>
              <input
                type="number"
                step="0.1"
                value={form.closingMeter}
                onChange={(e) => setForm({ ...form, closingMeter: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
          </div>

          {previewCalc.hasNegativeDelta && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>Closing meter is below opening meter. Tick Meter Reset / Anomaly below to route this entry for supervisor review.</span>
            </div>
          )}

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.resetFlag}
              onChange={(e) => setForm({ ...form, resetFlag: e.target.checked })}
              className="rounded border-graphite-300"
            />
            <span>Flag as Meter Reset / Anomaly Review</span>
          </label>

          {form.resetFlag && (
            <input
              required
              placeholder="Explain meter reset or rollover reason..."
              value={form.resetReason}
              onChange={(e) => setForm({ ...form, resetReason: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
            />
          )}

          <div className="p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-graphite-500">Calculated Litres</div>
              <div className="font-mono text-sm font-semibold">{formatLitres(previewCalc.recordedLitres)}</div>
            </div>
            <div>
              <div className="text-[11px] text-graphite-500">Rate Snapshot</div>
              <div className="font-mono text-sm font-medium">₹{(selectedFuel?.currentSaleRate ?? 0).toFixed(2)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-graphite-500">Net Sale Amount</div>
              <div className="font-mono text-sm font-semibold text-amberfuel-600 dark:text-amberfuel-400">
                {formatINR(previewCalc.netAmountInr)}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Save Reading
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
