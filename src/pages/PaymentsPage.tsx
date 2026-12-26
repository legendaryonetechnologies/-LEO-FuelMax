import React, { useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, Search } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { formatDate, formatINR, todayISO } from '../domain/format';
import { hasPermission } from '../domain/rules';
import { PaymentMethod } from '../domain/types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';

export const PaymentsPage: React.FC = () => {
  const {
    activeRole,
    activeStationId,
    stations,
    shifts,
    creditAccounts,
    payments,
    addPaymentEntry,
    addCreditAccount,
    updateCreditAccountStatus,
    verifyPayment,
    reversePayment,
    pushToast,
  } = useFuelMaxStore();

  const canCreate = hasPermission(activeRole, 'create');
  const canApprove = hasPermission(activeRole, 'approve');
  const canReverse = hasPermission(activeRole, 'reverse');

  const [tab, setTab] = useState<'payments' | 'credit'>('payments');
  const [search, setSearch] = useState('');
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [acctModalOpen, setAcctModalOpen] = useState(false);

  const [payForm, setPayForm] = useState({
    shiftId: shifts.find((s) => s.status === 'open')?.id ?? shifts[0]?.id ?? '',
    paymentMethod: 'cash' as PaymentMethod,
    amountInr: 5000,
    creditAccountId: creditAccounts[0]?.id ?? '',
    settlementDate: todayISO(),
    receiptRef: '',
    note: '',
  });

  const [acctForm, setAcctForm] = useState({
    code: '',
    alias: '',
    contactPerson: '',
    phone: '+91 98400 00000',
    stationId: stations[0]?.id ?? '',
    creditLimitInr: 100000,
    dueDays: 15,
    status: 'active' as const,
  });

  const fPayments = useMemo(
    () =>
      payments.filter((p) => {
        if (activeStationId !== 'all' && p.stationId !== activeStationId) return false;
        const q = search.toLowerCase();
        return !q || p.refNo.toLowerCase().includes(q) || p.receiptRef.toLowerCase().includes(q) || p.paymentMethod.toLowerCase().includes(q);
      }),
    [payments, activeStationId, search]
  );

  const fCredit = useMemo(
    () => creditAccounts.filter((c) => activeStationId === 'all' || c.stationId === activeStationId),
    [creditAccounts, activeStationId]
  );

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPaymentEntry({
      ...payForm,
      creditAccountId:
        payForm.paymentMethod === 'fleet_credit' || payForm.paymentMethod === 'settlement'
          ? payForm.creditAccountId
          : undefined,
    });
    if (!res.ok) {
      pushToast(res.error ?? 'Failed to record payment.', 'error');
      return;
    }
    pushToast(`Local payment ${res.payment?.refNo} recorded.`, 'success');
    setPayModalOpen(false);
    setPayForm({ ...payForm, receiptRef: '', note: '' });
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acctForm.code.trim() || !acctForm.alias.trim()) {
      return pushToast('Account code and alias are required.', 'error');
    }
    addCreditAccount({ ...acctForm, code: acctForm.code.trim().toUpperCase() });
    pushToast(`Fleet credit account "${acctForm.alias}" added.`, 'success');
    setAcctModalOpen(false);
    setAcctForm({ ...acctForm, code: '', alias: '', contactPerson: '' });
  };

  return (
    <div className="space-y-4">
      <div className="bg-amberfuel-50 dark:bg-amberfuel-950/30 border border-amberfuel-200 dark:border-amberfuel-800/60 rounded-xl px-4 py-2.5 text-[11px] text-amberfuel-900 dark:text-amberfuel-200">
        Cash, Card, UPI, and Fleet Credit labels recorded here are <strong>local demonstration log entries only</strong> — not connected bank, gateway, or live UPI transactions.
      </div>

      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === 'payments' ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950' : 'bg-graphite-100 dark:bg-graphite-800'
            }`}
          >
            Payment Log ({fPayments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('credit')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === 'credit' ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950' : 'bg-graphite-100 dark:bg-graphite-800'
            }`}
          >
            Fleet Credit Accounts ({fCredit.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'payments' && (
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref or receipt..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
              />
            </div>
          )}
          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => setAcctModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-graphite-100 dark:bg-graphite-800 hover:bg-graphite-200 dark:hover:bg-graphite-700"
              >
                <Plus className="h-3.5 w-3.5" /> Fleet Account
              </button>
              <button
                type="button"
                onClick={() => setPayModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950"
              >
                <Plus className="h-3.5 w-3.5" /> Record Payment
              </button>
            </>
          )}
        </div>
      </div>

      {tab === 'payments' ? (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Ref No</th>
                  <th className="px-3.5 py-2.5 font-medium">Shift</th>
                  <th className="px-3.5 py-2.5 font-medium">Payment Label</th>
                  <th className="px-3.5 py-2.5 font-medium">Fleet Account</th>
                  <th className="px-3.5 py-2.5 font-medium">Receipt Ref</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Amount (INR)</th>
                  <th className="px-3.5 py-2.5 font-medium">Date</th>
                  <th className="px-3.5 py-2.5 font-medium">Status</th>
                  <th className="px-3.5 py-2.5 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fPayments.map((p) => {
                  const sh = shifts.find((s) => s.id === p.shiftId);
                  const acct = creditAccounts.find((c) => c.id === p.creditAccountId);
                  return (
                    <tr key={p.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                      <td className="px-3.5 py-2.5 font-mono font-semibold">{p.refNo}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px]">{sh?.refNo ?? '—'}</td>
                      <td className="px-3.5 py-2.5 capitalize">{p.paymentMethod.replace('_', ' ')}</td>
                      <td className="px-3.5 py-2.5 text-graphite-600 dark:text-graphite-300">{acct?.alias ?? '—'}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px]">{p.receiptRef || '—'}</td>
                      <td className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${p.paymentMethod === 'settlement' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {p.paymentMethod === 'settlement' ? `−${formatINR(p.amountInr)}` : formatINR(p.amountInr)}
                      </td>
                      <td className="px-3.5 py-2.5 text-graphite-500 whitespace-nowrap">{formatDate(p.settlementDate)}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={p.status} /></td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-1">
                          {p.status === 'recorded' && canApprove && (
                            <button
                              type="button"
                              onClick={() => {
                                verifyPayment(p.id);
                                pushToast(`${p.refNo} verified locally.`, 'success');
                              }}
                              className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              title="Verify entry"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {p.status !== 'reversed' && canReverse && (
                            <button
                              type="button"
                              onClick={() => {
                                reversePayment(p.id);
                                pushToast(`${p.refNo} reversed.`, 'warning');
                              }}
                              className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100"
                              title="Reverse entry"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {fCredit.map((c) => {
            const pct = Math.min(100, Math.round((c.outstandingInr / Math.max(1, c.creditLimitInr)) * 100));
            return (
              <div
                key={c.id}
                className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-graphite-500">{c.code}</div>
                    <h3 className="text-sm font-semibold">{c.alias}</h3>
                    <div className="text-[11px] text-graphite-500">{c.contactPerson} · {c.phone}</div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-graphite-500">Outstanding</span>
                    <span className="font-mono font-semibold">{formatINR(c.outstandingInr)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-graphite-200 dark:bg-graphite-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 85 ? 'bg-rose-500' : 'bg-amberfuel-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-graphite-500">
                    <span>Limit: {formatINR(c.creditLimitInr)}</span>
                    <span>{pct}% used · {c.dueDays}d terms</span>
                  </div>
                </div>
                {canApprove && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = c.status === 'active' ? 'on_hold' : 'active';
                      updateCreditAccountStatus(c.id, next);
                      pushToast(`${c.alias} set to ${next}.`, 'info');
                    }}
                    className="w-full py-1.5 rounded-lg text-xs font-medium border border-graphite-200 dark:border-graphite-700 hover:bg-graphite-100 dark:hover:bg-graphite-800"
                  >
                    {c.status === 'active' ? 'Place On Hold' : 'Reactivate Account'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Modal */}
      <Modal open={payModalOpen} onClose={() => setPayModalOpen(false)} title="Record Local Payment Entry" subtitle="Manual log entry only — no live payment gateway call">
        <form onSubmit={handleSavePayment} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Shift *</label>
              <select
                value={payForm.shiftId}
                onChange={(e) => setPayForm({ ...payForm, shiftId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>{s.refNo} — {s.shiftLabel}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Payment Label *</label>
              <select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value as PaymentMethod })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                <option value="cash">Cash (Local Count)</option>
                <option value="upi">UPI (Local Label)</option>
                <option value="card">Card (Local Label)</option>
                <option value="fleet_credit">Fleet Credit Charge</option>
                <option value="settlement">Credit Account Settlement</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Amount (INR) *</label>
              <input
                type="number"
                min={1}
                step="0.01"
                value={payForm.amountInr}
                onChange={(e) => setPayForm({ ...payForm, amountInr: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Date *</label>
              <input
                type="date"
                value={payForm.settlementDate}
                onChange={(e) => setPayForm({ ...payForm, settlementDate: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
          </div>
          {(payForm.paymentMethod === 'fleet_credit' || payForm.paymentMethod === 'settlement') && (
            <div>
              <label className="block font-medium mb-1">Fleet Credit Account *</label>
              <select
                value={payForm.creditAccountId}
                onChange={(e) => setPayForm({ ...payForm, creditAccountId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {creditAccounts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.alias} (Avail: {formatINR(c.creditLimitInr - c.outstandingInr)})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block font-medium mb-1">Receipt / Slip Reference</label>
            <input
              placeholder="e.g. IND-8901 or UPI-BATCH-034"
              value={payForm.receiptRef}
              onChange={(e) => setPayForm({ ...payForm, receiptRef: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Note</label>
            <textarea
              rows={2}
              value={payForm.note}
              onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Save Entry
            </button>
          </div>
        </form>
      </Modal>

      {/* Credit Account Modal */}
      <Modal open={acctModalOpen} onClose={() => setAcctModalOpen(false)} title="Create Fleet Credit Account" subtitle="Customer alias & credit limit setup">
        <form onSubmit={handleSaveAccount} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Account Code *</label>
              <input
                required
                placeholder="e.g. FLT-106"
                value={acctForm.code}
                onChange={(e) => setAcctForm({ ...acctForm, code: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Station</label>
              <select
                value={acctForm.stationId}
                onChange={(e) => setAcctForm({ ...acctForm, stationId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-medium mb-1">Customer / Fleet Alias *</label>
              <input
                required
                placeholder="e.g. Thiruvallur Cargo Movers (Demo)"
                value={acctForm.alias}
                onChange={(e) => setAcctForm({ ...acctForm, alias: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Contact Alias</label>
              <input
                value={acctForm.contactPerson}
                onChange={(e) => setAcctForm({ ...acctForm, contactPerson: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Credit Limit (INR)</label>
              <input
                type="number"
                min={1000}
                value={acctForm.creditLimitInr}
                onChange={(e) => setAcctForm({ ...acctForm, creditLimitInr: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAcctModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Create Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
