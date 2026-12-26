import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Database,
  Droplets,
  Fuel,
  Gauge,
  IndianRupee,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { formatDateTime, formatINR, formatLitres, formatMeter } from '../domain/format';
import { StatusBadge } from '../components/ui/StatusBadge';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeStationId,
    stations,
    fuelTypes,
    tanks,
    nozzles,
    tankJournal,
    deliveries,
    shifts,
    nozzleReadings,
    payments,
    creditAccounts,
    activityLog,
  } = useFuelMaxStore();

  const matchesStation = (stationId: string) =>
    activeStationId === 'all' || stationId === activeStationId;

  const fTanks = useMemo(() => tanks.filter((t) => matchesStation(t.stationId)), [tanks, activeStationId]);
  const fNozzles = useMemo(() => nozzles.filter((n) => matchesStation(n.stationId)), [nozzles, activeStationId]);
  const fDeliveries = useMemo(() => deliveries.filter((d) => matchesStation(d.stationId)), [deliveries, activeStationId]);
  const fShifts = useMemo(() => shifts.filter((s) => matchesStation(s.stationId)), [shifts, activeStationId]);
  const fReadings = useMemo(() => nozzleReadings.filter((r) => matchesStation(r.stationId)), [nozzleReadings, activeStationId]);
  const fPayments = useMemo(() => payments.filter((p) => matchesStation(p.stationId)), [payments, activeStationId]);
  const fJournal = useMemo(() => tankJournal.filter((j) => matchesStation(j.stationId)), [tankJournal, activeStationId]);
  const fCredit = useMemo(() => creditAccounts.filter((c) => matchesStation(c.stationId)), [creditAccounts, activeStationId]);

  const kpis = useMemo(() => {
    const validReadings = fReadings.filter((r) => r.status !== 'rejected' && r.status !== 'reversed');
    const totalLitresSold = validReadings.reduce((s, r) => s + r.recordedLitres, 0);
    const totalTankBalance = fTanks.reduce((s, t) => s + t.currentBalanceLitres, 0);
    const totalTankCapacity = fTanks.reduce((s, t) => s + t.capacityLitres, 0);
    const activeShifts = fShifts.filter((s) => s.status !== 'reversed');
    const totalShiftSales = activeShifts.reduce((s, sh) => s + sh.expectedSalesInr, 0);
    const totalShiftVariance = activeShifts.reduce((s, sh) => s + sh.differenceInr, 0);
    const unreconciledCount = fShifts.filter((s) => s.status === 'open' || s.status === 'awaiting_review').length;
    const totalPurchaseReceipts = fDeliveries
      .filter((d) => d.status !== 'rejected' && d.status !== 'reversed')
      .reduce((s, d) => s + d.totalAmountInr, 0);

    return {
      totalLitresSold,
      totalTankBalance,
      totalTankCapacity,
      fillPct: totalTankCapacity > 0 ? Math.round((totalTankBalance / totalTankCapacity) * 100) : 0,
      totalShiftSales,
      totalShiftVariance,
      unreconciledCount,
      totalPurchaseReceipts,
    };
  }, [fReadings, fTanks, fShifts, fDeliveries]);

  const tankChartData = useMemo(
    () =>
      fTanks.map((t) => {
        const ft = fuelTypes.find((f) => f.id === t.fuelTypeId);
        return {
          name: t.code,
          balance: Math.round(t.currentBalanceLitres),
          capacity: Math.round(t.capacityLitres),
          pct: Math.round((t.currentBalanceLitres / Math.max(1, t.capacityLitres)) * 100),
          color: ft?.colorHex ?? '#D97706',
          low: t.currentBalanceLitres <= t.reorderThresholdLitres,
        };
      }),
    [fTanks, fuelTypes]
  );

  const paymentMixData = useMemo(() => {
    const active = fPayments.filter((p) => p.status !== 'reversed' && p.paymentMethod !== 'settlement');
    const groups = [
      { key: 'cash', name: 'Cash', color: '#334155' },
      { key: 'upi', name: 'UPI (Local)', color: '#D97706' },
      { key: 'card', name: 'Card (Local)', color: '#0284C7' },
      { key: 'fleet_credit', name: 'Fleet Credit', color: '#0F766E' },
    ];
    return groups
      .map((g) => ({
        name: g.name,
        value: Math.round(
          active.filter((p) => p.paymentMethod === g.key).reduce((sum, p) => sum + p.amountInr, 0)
        ),
        color: g.color,
      }))
      .filter((x) => x.value > 0);
  }, [fPayments]);

  const exceptions = useMemo(() => {
    const items: { id: string; title: string; detail: string; severity: 'high' | 'medium'; to: string }[] = [];
    fReadings
      .filter((r) => r.status === 'anomaly_review')
      .forEach((r) => {
        const noz = nozzles.find((n) => n.id === r.nozzleId);
        items.push({
          id: r.id,
          title: `Meter Anomaly · ${noz?.code ?? r.refNo}`,
          detail: r.resetReason || r.anomalyNote || 'Closing meter below opening meter',
          severity: 'high',
          to: '/sales',
        });
      });
    fTanks
      .filter((t) => t.currentBalanceLitres <= t.reorderThresholdLitres)
      .forEach((t) => {
        items.push({
          id: t.id,
          title: `Low Tank Balance · ${t.code}`,
          detail: `${formatLitres(t.currentBalanceLitres)} remaining (threshold ${formatLitres(t.reorderThresholdLitres)})`,
          severity: 'high',
          to: '/tanks',
        });
      });
    fJournal
      .filter((j) => j.status === 'pending_review')
      .forEach((j) => {
        items.push({
          id: j.id,
          title: `Dip Variance Flag · ${j.refNo}`,
          detail: `Variance ${j.varianceLitres > 0 ? '+' : ''}${j.varianceLitres} L awaits review`,
          severity: 'medium',
          to: '/tanks',
        });
      });
    fShifts
      .filter((s) => s.status === 'awaiting_review')
      .forEach((s) => {
        items.push({
          id: s.id,
          title: `Shift Awaiting Close · ${s.refNo}`,
          detail: `${s.shiftLabel} · Variance ${formatINR(s.differenceInr)}`,
          severity: Math.abs(s.differenceInr) > 250 ? 'high' : 'medium',
          to: '/shifts',
        });
      });
    fCredit
      .filter((c) => c.status === 'on_hold')
      .forEach((c) => {
        items.push({
          id: c.id,
          title: `Credit On Hold · ${c.alias}`,
          detail: `${formatINR(c.outstandingInr)} / ${formatINR(c.creditLimitInr)}`,
          severity: 'medium',
          to: '/payments',
        });
      });
    return items.slice(0, 6);
  }, [fReadings, fTanks, fJournal, fShifts, fCredit, nozzles]);

  const activeStationLabel =
    activeStationId === 'all'
      ? `All Stations (${stations.length})`
      : stations.find((s) => s.id === activeStationId)?.name ?? 'Selected Station';

  return (
    <div className="space-y-4">
      {/* Operational Header Bar */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-amberfuel-600 dark:text-amberfuel-400">
            Command Center · {activeStationLabel}
          </div>
          <p className="text-xs text-graphite-500 dark:text-graphite-400 mt-0.5">
            Live metrics derived from local persisted station records. Dip entries and payments are manually recorded demo logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/deliveries"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-graphite-100 dark:bg-graphite-800 hover:bg-graphite-200 dark:hover:bg-graphite-700 transition-colors"
          >
            <Truck className="h-3.5 w-3.5" /> Log Delivery
          </Link>
          <Link
            to="/sales"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-graphite-100 dark:bg-graphite-800 hover:bg-graphite-200 dark:hover:bg-graphite-700 transition-colors"
          >
            <Gauge className="h-3.5 w-3.5" /> Record Meter
          </Link>
          <Link
            to="/shifts"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950 transition-colors"
          >
            <ClipboardCheck className="h-3.5 w-3.5" /> Reconcile Shift
          </Link>
        </div>
      </div>

      {/* KPI Strip (6 required metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          {
            label: 'Recorded Litres Sold',
            value: formatLitres(kpis.totalLitresSold),
            sub: `${fReadings.length} meter entries`,
            icon: Droplets,
            to: '/sales',
            accent: 'text-amberfuel-600 dark:text-amberfuel-400',
          },
          {
            label: 'Tank Balances',
            value: formatLitres(kpis.totalTankBalance),
            sub: `${kpis.fillPct}% of ${Math.round(kpis.totalTankCapacity / 1000)}k L cap.`,
            icon: Database,
            to: '/tanks',
            accent: 'text-sky-600 dark:text-sky-400',
          },
          {
            label: 'Shift Sales Value',
            value: formatINR(kpis.totalShiftSales),
            sub: `${fShifts.length} total shifts`,
            icon: IndianRupee,
            to: '/shifts',
            accent: 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Shift Variance',
            value: formatINR(kpis.totalShiftVariance),
            sub: kpis.totalShiftVariance === 0 ? 'Balanced' : 'Review difference',
            icon: Wallet,
            to: '/shifts',
            accent: kpis.totalShiftVariance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Purchase Receipts',
            value: formatINR(kpis.totalPurchaseReceipts),
            sub: `${fDeliveries.length} deliveries`,
            icon: Truck,
            to: '/deliveries',
            accent: 'text-graphite-700 dark:text-graphite-300',
          },
          {
            label: 'Unreconciled Shifts',
            value: String(kpis.unreconciledCount),
            sub: 'Open or awaiting review',
            icon: ClipboardCheck,
            to: '/shifts',
            accent: kpis.unreconciledCount > 0 ? 'text-amberfuel-600 dark:text-amberfuel-400' : 'text-emerald-600 dark:text-emerald-400',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => navigate(card.to)}
              className="text-left bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 hover:border-amberfuel-400 dark:hover:border-amberfuel-600 rounded-xl p-3.5 transition-all group"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-medium text-graphite-500 dark:text-graphite-400 leading-tight">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
              </div>
              <div className="text-base font-semibold font-mono tabular-nums text-graphite-900 dark:text-white truncate">
                {card.value}
              </div>
              <div className="text-[11px] text-graphite-500 mt-1 flex items-center justify-between">
                <span className="truncate">{card.sub}</span>
                <ArrowRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 text-amberfuel-500" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Bento Row: Exception Queue + Nozzle Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Tank Balances Bar Chart */}
        <div className="lg:col-span-7 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold">Tank Book Balances</h2>
              <p className="text-[11px] text-graphite-500">Theoretical book balance (L) by tank code — click to inspect journal</p>
            </div>
            <Link to="/tanks" className="text-xs font-medium text-amberfuel-600 dark:text-amberfuel-400 hover:underline">
              Open Journal
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tankChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.18} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip
                  formatter={(v: number) => [`${v.toLocaleString('en-IN')} L`, 'Balance']}
                  contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#cbd5e1' }}
                />
                <Bar dataKey="balance" radius={[5, 5, 0, 0]} cursor="pointer" onClick={() => navigate('/tanks')}>
                  {tankChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.low ? '#E11D48' : entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Exception Queue */}
        <div className="lg:col-span-5 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amberfuel-500" />
              <h2 className="text-sm font-semibold">Exception &amp; Approval Queue</h2>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amberfuel-50 dark:bg-amberfuel-950/50 text-amberfuel-700 dark:text-amberfuel-300">
              {exceptions.length} active
            </span>
          </div>
          {exceptions.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-graphite-500 py-8">
              All shifts, dips, and meters are reconciled.
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-56 pr-1">
              {exceptions.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => navigate(ex.to)}
                  className="w-full text-left p-2.5 rounded-lg border border-graphite-200 dark:border-graphite-800 hover:border-amberfuel-400 dark:hover:border-amberfuel-600 bg-graphite-50/70 dark:bg-graphite-800/40 transition-colors flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{ex.title}</div>
                    <div className="text-[11px] text-graphite-500 dark:text-graphite-400 mt-0.5 truncate">
                      {ex.detail}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      ex.severity === 'high'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-amberfuel-100 text-amberfuel-800 dark:bg-amberfuel-950/60 dark:text-amberfuel-300'
                    }`}
                  >
                    {ex.severity === 'high' ? 'Action' : 'Review'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Nozzle Matrix + Payment Mix + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Nozzle Matrix Preview */}
        <div className="lg:col-span-5 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Fuel className="h-4 w-4 text-amberfuel-500" />
              <h2 className="text-sm font-semibold">Live Nozzle Matrix</h2>
            </div>
            <Link to="/equipment" className="text-xs font-medium text-amberfuel-600 dark:text-amberfuel-400 hover:underline">
              Full Registry
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {fNozzles.slice(0, 9).map((n) => {
              const ft = fuelTypes.find((f) => f.id === n.fuelTypeId);
              const tnk = tanks.find((t) => t.id === n.tankId);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => navigate('/equipment')}
                  className="text-left p-2.5 rounded-lg border border-graphite-200 dark:border-graphite-800 hover:border-amberfuel-400 transition-colors bg-graphite-50/60 dark:bg-graphite-800/40"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-mono text-xs font-semibold">{n.code}</span>
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          n.status === 'active' ? '#10B981' : n.status === 'maintenance' ? '#F59E0B' : '#94A3B8',
                      }}
                    />
                  </div>
                  <div className="text-[10px] font-medium text-graphite-500 truncate">
                    {ft?.code} · {tnk?.code}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-graphite-800 dark:text-graphite-200 mt-1">
                    {formatMeter(n.lastMeterReading)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Payment Mix Donut */}
        <div className="lg:col-span-3 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold">Payment Mix</h2>
            <span className="text-[10px] text-graphite-500">Local Logs</span>
          </div>
          <div className="h-44">
            {paymentMixData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-graphite-500">No entries</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentMixData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={66}
                    paddingAngle={2}
                  >
                    {paymentMixData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-1">
            {paymentMixData.map((p) => (
              <div key={p.name} className="flex items-center gap-1.5 text-[11px] truncate">
                <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: p.color }} />
                <span className="truncate text-graphite-600 dark:text-graphite-300">{p.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-4 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent Activity</h2>
            <Link to="/settings" className="text-xs font-medium text-amberfuel-600 dark:text-amberfuel-400 hover:underline">
              Full Log
            </Link>
          </div>
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {activityLog.slice(0, 6).map((act) => (
              <div key={act.id} className="border-l-2 border-amberfuel-500/70 pl-2.5 py-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{act.action}</span>
                  <span className="font-mono text-[10px] text-graphite-500 shrink-0">{act.entityRef}</span>
                </div>
                <p className="text-[11px] text-graphite-500 dark:text-graphite-400 leading-snug mt-0.5">
                  {act.detail}
                </p>
                <div className="text-[10px] text-graphite-400 mt-0.5">
                  {act.actorName} · {formatDateTime(act.timestamp)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shifts Quick Summary Table */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-graphite-200 dark:border-graphite-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Shifts</h2>
          <Link to="/shifts" className="text-xs font-medium text-amberfuel-600 dark:text-amberfuel-400 hover:underline">
            View All Shifts
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
              <tr>
                <th className="px-4 py-2.5 font-medium">Shift Ref</th>
                <th className="px-4 py-2.5 font-medium">Station</th>
                <th className="px-4 py-2.5 font-medium">Label</th>
                <th className="px-4 py-2.5 font-medium text-right">Expected Sales</th>
                <th className="px-4 py-2.5 font-medium text-right">Variance</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
              {fShifts.slice(0, 5).map((sh) => {
                const st = stations.find((s) => s.id === sh.stationId);
                return (
                  <tr
                    key={sh.id}
                    onClick={() => navigate('/shifts')}
                    className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-2.5 font-mono font-medium">{sh.refNo}</td>
                    <td className="px-4 py-2.5 text-graphite-600 dark:text-graphite-300">{st?.code ?? '—'}</td>
                    <td className="px-4 py-2.5">{sh.shiftLabel} ({sh.shiftDate})</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(sh.expectedSalesInr)}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-medium ${
                        sh.differenceInr < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatINR(sh.differenceInr)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={sh.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
