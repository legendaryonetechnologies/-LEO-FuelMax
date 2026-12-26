import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Printer, RotateCcw, Send } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { formatDate, formatDateTime, formatINR, formatLitres, todayISO } from '../domain/format';
import { hasPermission } from '../domain/rules';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';

export const ShiftsPage: React.FC = () => {
  const {
    activeRole,
    activeStationId,
    stations,
    staff,
    shifts,
    nozzleReadings,
    payments,
    settings,
    createShift,
    updateShiftCashCount,
    submitShiftForReview,
    approveAndCloseShift,
    reverseShift,
    pushToast,
  } = useFuelMaxStore();

  const canCreate = hasPermission(activeRole, 'create');
  const canApprove = hasPermission(activeRole, 'approve');
  const canReverse = hasPermission(activeRole, 'reverse');

  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(shifts[0]?.id ?? null);
  const [createOpen, setCreateOpen] = useState(false);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseModalOpen, setReverseModalOpen] = useState(false);

  const [newForm, setNewForm] = useState({
    stationId: stations[0]?.id ?? '',
    shiftLabel: 'Evening Shift B',
    shiftDate: todayISO(),
    startTime: '14:00',
    endTime: '22:00',
    supervisorId: staff.find((s) => s.role === 'shift_supervisor')?.id ?? staff[0]?.id ?? '',
    note: '',
  });

  const filteredShifts = useMemo(
    () =>
      shifts.filter((s) => {
        if (activeStationId !== 'all' && s.stationId !== activeStationId) return false;
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        return true;
      }),
    [shifts, activeStationId, statusFilter]
  );

  const selectedShift = shifts.find((s) => s.id === selectedShiftId) ?? filteredShifts[0] ?? null;
  const shiftReadings = useMemo(
    () => nozzleReadings.filter((r) => r.shiftId === selectedShift?.id),
    [nozzleReadings, selectedShift]
  );
  const shiftPayments = useMemo(
    () => payments.filter((p) => p.shiftId === selectedShift?.id),
    [payments, selectedShift]
  );

  const handleCreateShift = (e: React.FormEvent) => {
    e.preventDefault();
    const sh = createShift(newForm);
    setSelectedShiftId(sh.id);
    pushToast(`Shift ${sh.refNo} opened.`, 'success');
    setCreateOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="no-print bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'open', 'awaiting_review', 'closed', 'reversed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                statusFilter === st
                  ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950'
                  : 'bg-graphite-100 dark:bg-graphite-800 text-graphite-600 dark:text-graphite-300'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950"
          >
            <Plus className="h-3.5 w-3.5" /> Open New Shift
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Shift List */}
        <div className="no-print lg:col-span-5 space-y-2">
          {filteredShifts.map((sh) => {
            const st = stations.find((s) => s.id === sh.stationId);
            const active = selectedShift?.id === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                onClick={() => setSelectedShiftId(sh.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                  active
                    ? 'bg-white dark:bg-graphite-900 border-amberfuel-500 ring-1 ring-amberfuel-500/30'
                    : 'bg-white dark:bg-graphite-900 border-graphite-200 dark:border-graphite-800 hover:border-graphite-300 dark:hover:border-graphite-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-xs font-bold">{sh.refNo}</span>
                  <StatusBadge status={sh.status} />
                </div>
                <div className="text-xs font-medium">{sh.shiftLabel} · {st?.code}</div>
                <div className="text-[11px] text-graphite-500 mt-0.5">
                  {formatDate(sh.shiftDate)} · {sh.startTime}–{sh.endTime}
                </div>
                <div className="mt-2 pt-2 border-t border-graphite-100 dark:border-graphite-800 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-graphite-500">Sales: {formatINR(sh.expectedSalesInr)}</span>
                  <span className={sh.differenceInr < 0 ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                    Var: {formatINR(sh.differenceInr)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Reconciliation Detail Panel */}
        <div className="lg:col-span-7">
          {!selectedShift ? (
            <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-10 text-center text-xs text-graphite-500">
              Select a shift to view its itemized reconciliation ledger.
            </div>
          ) : (
            <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-graphite-200 dark:border-graphite-800 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-base font-bold">{selectedShift.refNo}</h2>
                    <StatusBadge status={selectedShift.status} />
                  </div>
                  <p className="text-xs text-graphite-500 mt-0.5">
                    {selectedShift.shiftLabel} · {stations.find((s) => s.id === selectedShift.stationId)?.name} · {formatDate(selectedShift.shiftDate)}
                  </p>
                </div>
                <div className="no-print flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-graphite-200 dark:border-graphite-700 hover:bg-graphite-100 dark:hover:bg-graphite-800"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                  {selectedShift.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => {
                        submitShiftForReview(selectedShift.id);
                        pushToast(`${selectedShift.refNo} submitted for review.`, 'info');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-700"
                    >
                      <Send className="h-3.5 w-3.5" /> Submit Review
                    </button>
                  )}
                  {(selectedShift.status === 'open' || selectedShift.status === 'awaiting_review') && canApprove && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = approveAndCloseShift(selectedShift.id);
                        if (!res.ok) pushToast(res.error ?? 'Cannot close shift', 'error');
                        else pushToast(`${selectedShift.refNo} closed and reconciled!`, 'success');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Close
                    </button>
                  )}
                  {selectedShift.status === 'closed' && canReverse && (
                    <button
                      type="button"
                      onClick={() => setReverseModalOpen(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reverse
                    </button>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-5 text-xs">
                {/* Summary Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/50">
                    <div className="text-[11px] text-graphite-500">Expected Sales</div>
                    <div className="font-mono text-sm font-bold mt-0.5">{formatINR(selectedShift.expectedSalesInr)}</div>
                    <div className="text-[10px] text-graphite-400">{formatLitres(selectedShift.expectedLitres)}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/50">
                    <div className="text-[11px] text-graphite-500">Cash Counted</div>
                    <div className="font-mono text-sm font-bold mt-0.5">{formatINR(selectedShift.cashCountedInr)}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/50">
                    <div className="text-[11px] text-graphite-500">Non-Cash + Credit</div>
                    <div className="font-mono text-sm font-bold mt-0.5">
                      {formatINR(selectedShift.nonCashTotalInr + selectedShift.creditTotalInr)}
                    </div>
                  </div>
                  <div className={`p-3 rounded-lg ${selectedShift.differenceInr < 0 ? 'bg-rose-50 dark:bg-rose-950/40' : 'bg-emerald-50 dark:bg-emerald-950/40'}`}>
                    <div className="text-[11px] text-graphite-500">Variance</div>
                    <div className={`font-mono text-sm font-bold mt-0.5 ${selectedShift.differenceInr < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {formatINR(selectedShift.differenceInr)}
                    </div>
                  </div>
                </div>

                {/* Cash Count Input when open/review */}
                {(selectedShift.status === 'open' || selectedShift.status === 'awaiting_review') && (
                  <div className="no-print p-3.5 rounded-lg border border-graphite-200 dark:border-graphite-700 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold">Update Drawer Cash Count (INR)</div>
                      <div className="text-[11px] text-graphite-500">Recalculates shift variance live</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={selectedShift.cashCountedInr}
                        onChange={(e) => updateShiftCashCount(selectedShift.id, Number(e.target.value))}
                        className="w-36 px-2.5 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono text-right"
                      />
                    </div>
                  </div>
                )}

                {/* Linked Meter Readings */}
                <div>
                  <h3 className="font-semibold mb-2">Linked Nozzle Readings ({shiftReadings.length})</h3>
                  {shiftReadings.length === 0 ? (
                    <div className="text-graphite-500 p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/40">No meter readings linked to this shift yet.</div>
                  ) : (
                    <div className="border border-graphite-200 dark:border-graphite-800 rounded-lg overflow-hidden">
                      <table className="w-full text-[11px]">
                        <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                          <tr>
                            <th className="px-3 py-2 font-medium">Ref</th>
                            <th className="px-3 py-2 font-medium text-right">Litres</th>
                            <th className="px-3 py-2 font-medium text-right">Amount</th>
                            <th className="px-3 py-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                          {shiftReadings.map((r) => (
                            <tr key={r.id}>
                              <td className="px-3 py-2 font-mono">{r.refNo}</td>
                              <td className="px-3 py-2 text-right font-mono">{formatLitres(r.recordedLitres)}</td>
                              <td className="px-3 py-2 text-right font-mono">{formatINR(r.netAmountInr)}</td>
                              <td className="px-3 py-2"><StatusBadge status={r.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Linked Payments */}
                <div>
                  <h3 className="font-semibold mb-2">Linked Local Payment Logs ({shiftPayments.length})</h3>
                  {shiftPayments.length === 0 ? (
                    <div className="text-graphite-500 p-3 rounded-lg bg-graphite-50 dark:bg-graphite-800/40">No local payments recorded for this shift yet.</div>
                  ) : (
                    <div className="border border-graphite-200 dark:border-graphite-800 rounded-lg overflow-hidden">
                      <table className="w-full text-[11px]">
                        <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                          <tr>
                            <th className="px-3 py-2 font-medium">Ref</th>
                            <th className="px-3 py-2 font-medium">Label</th>
                            <th className="px-3 py-2 font-medium text-right">Amount</th>
                            <th className="px-3 py-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                          {shiftPayments.map((p) => (
                            <tr key={p.id}>
                              <td className="px-3 py-2 font-mono">{p.refNo}</td>
                              <td className="px-3 py-2 capitalize">{p.paymentMethod.replace('_', ' ')}</td>
                              <td className="px-3 py-2 text-right font-mono">{formatINR(p.amountInr)}</td>
                              <td className="px-3 py-2"><StatusBadge status={p.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Audit Metadata */}
                <div className="pt-3 border-t border-graphite-200 dark:border-graphite-800 text-[11px] text-graphite-500 space-y-1">
                  {selectedShift.note && <div><strong>Note:</strong> {selectedShift.note}</div>}
                  {selectedShift.closedAt && (
                    <div>Closed by {selectedShift.approvedBy} at {formatDateTime(selectedShift.closedAt)}</div>
                  )}
                  {selectedShift.reversedAt && (
                    <div className="text-rose-600 dark:text-rose-400">
                      Reversed by {selectedShift.reversedBy} ({formatDateTime(selectedShift.reversedAt)}): {selectedShift.reversalReason}
                    </div>
                  )}
                  <div className="print-only hidden pt-2 text-[10px] text-graphite-600">
                    {settings.printFooterNote}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Shift Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Open New Shift" subtitle="Start a new operational shift for meter & payment logging">
        <form onSubmit={handleCreateShift} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Station *</label>
              <select
                value={newForm.stationId}
                onChange={(e) => setNewForm({ ...newForm, stationId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Shift Label *</label>
              <input
                required
                value={newForm.shiftLabel}
                onChange={(e) => setNewForm({ ...newForm, shiftLabel: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Date *</label>
              <input
                type="date"
                value={newForm.shiftDate}
                onChange={(e) => setNewForm({ ...newForm, shiftDate: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Supervisor *</label>
              <select
                value={newForm.supervisorId}
                onChange={(e) => setNewForm({ ...newForm, supervisorId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Start Time</label>
              <input
                type="time"
                value={newForm.startTime}
                onChange={(e) => setNewForm({ ...newForm, startTime: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">End Time</label>
              <input
                type="time"
                value={newForm.endTime}
                onChange={(e) => setNewForm({ ...newForm, endTime: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Opening Note</label>
            <textarea
              rows={2}
              value={newForm.note}
              onChange={(e) => setNewForm({ ...newForm, note: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Open Shift
            </button>
          </div>
        </form>
      </Modal>

      {/* Reverse Shift Modal */}
      <Modal open={reverseModalOpen} onClose={() => setReverseModalOpen(false)} title="Reverse Closed Shift" subtitle="Preserves posted historical records with explicit reversal audit trail">
        <div className="space-y-3 text-xs">
          <p className="text-graphite-600 dark:text-graphite-300">
            Provide a reason for reversing <strong>{selectedShift?.refNo}</strong>. No historical meter readings or payment logs are deleted.
          </p>
          <textarea
            rows={3}
            required
            placeholder="Reason for reversal..."
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReverseModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!selectedShift || !reverseReason.trim()) {
                  return pushToast('Reversal reason is required.', 'error');
                }
                reverseShift(selectedShift.id, reverseReason.trim());
                pushToast(`${selectedShift.refNo} reversed.`, 'warning');
                setReverseReason('');
                setReverseModalOpen(false);
              }}
              className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
            >
              Confirm Reversal
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
