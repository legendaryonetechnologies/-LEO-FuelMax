import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { downloadCSV, downloadExcel, formatDate, formatINR, formatLitres } from '../domain/format';
import { StatusBadge } from '../components/ui/StatusBadge';

export const ReportsPage: React.FC = () => {
  const {
    activeStationId,
    stations,
    fuelTypes,
    suppliers,
    tanks,
    shifts,
    deliveries,
    nozzleReadings,
    tankJournal,
    settings,
  } = useFuelMaxStore();

  const [reportType, setReportType] = useState<'shifts' | 'deliveries' | 'tanks' | 'readings'>('shifts');

  const matchesStation = (sid: string) => activeStationId === 'all' || sid === activeStationId;

  const fShifts = useMemo(() => shifts.filter((s) => matchesStation(s.stationId)), [shifts, activeStationId]);
  const fDeliveries = useMemo(() => deliveries.filter((d) => matchesStation(d.stationId)), [deliveries, activeStationId]);
  const fJournal = useMemo(() => tankJournal.filter((j) => matchesStation(j.stationId)), [tankJournal, activeStationId]);
  const fReadings = useMemo(() => nozzleReadings.filter((r) => matchesStation(r.stationId)), [nozzleReadings, activeStationId]);

  const fuelSalesChart = useMemo(() => {
    return fuelTypes.map((ft) => {
      const matching = fReadings.filter(
        (r) => r.fuelTypeId === ft.id && r.status !== 'rejected' && r.status !== 'reversed'
      );
      return {
        name: ft.code,
        litres: Math.round(matching.reduce((s, r) => s + r.recordedLitres, 0)),
        sales: Math.round(matching.reduce((s, r) => s + r.netAmountInr, 0)),
      };
    });
  }, [fuelTypes, fReadings]);

  const exportCurrent = (format: 'csv' | 'xlsx') => {
    if (reportType === 'shifts') {
      const headers = ['Shift Ref', 'Station', 'Label', 'Date', 'Litres', 'Expected Sales (INR)', 'Cash Counted', 'Non-Cash', 'Credit', 'Variance (INR)', 'Status'];
      const rows = fShifts.map((s) => [
        s.refNo,
        stations.find((x) => x.id === s.stationId)?.name ?? '',
        s.shiftLabel,
        s.shiftDate,
        s.expectedLitres,
        s.expectedSalesInr,
        s.cashCountedInr,
        s.nonCashTotalInr,
        s.creditTotalInr,
        s.differenceInr,
        s.status,
      ]);
      if (format === 'csv') downloadCSV('leo-fuelmax-shifts', headers, rows);
      else downloadExcel('leo-fuelmax-shifts', 'Shifts', headers, rows);
    } else if (reportType === 'deliveries') {
      const headers = ['Ref No', 'Supplier', 'Invoice', 'Fuel', 'Ordered (L)', 'Received (L)', 'Total (INR)', 'Date', 'Status'];
      const rows = fDeliveries.map((d) => [
        d.refNo,
        suppliers.find((x) => x.id === d.supplierId)?.name ?? '',
        d.invoiceNo,
        fuelTypes.find((x) => x.id === d.fuelTypeId)?.label ?? '',
        d.orderedLitres,
        d.receivedLitres,
        d.totalAmountInr,
        d.receiptDate,
        d.status,
      ]);
      if (format === 'csv') downloadCSV('leo-fuelmax-deliveries', headers, rows);
      else downloadExcel('leo-fuelmax-deliveries', 'Deliveries', headers, rows);
    } else if (reportType === 'tanks') {
      const headers = ['Ref No', 'Tank', 'Opening (L)', 'Receipt (L)', 'Dispensing (L)', 'Closing Est (L)', 'Manual Dip (L)', 'Variance (L)', 'Status'];
      const rows = fJournal.map((j) => [
        j.refNo,
        tanks.find((x) => x.id === j.tankId)?.code ?? '',
        j.openingBalanceLitres,
        j.receiptLitres,
        j.dispensingLitres,
        j.closingEstimateLitres,
        j.recordedDipLitres,
        j.varianceLitres,
        j.status,
      ]);
      if (format === 'csv') downloadCSV('leo-fuelmax-tank-journal', headers, rows);
      else downloadExcel('leo-fuelmax-tank-journal', 'TankJournal', headers, rows);
    } else {
      const headers = ['Ref No', 'Shift', 'Fuel', 'Opening Meter', 'Closing Meter', 'Litres', 'Rate Snapshot', 'Net Amount (INR)', 'Status'];
      const rows = fReadings.map((r) => [
        r.refNo,
        shifts.find((x) => x.id === r.shiftId)?.refNo ?? '',
        fuelTypes.find((x) => x.id === r.fuelTypeId)?.code ?? '',
        r.openingMeter,
        r.closingMeter,
        r.recordedLitres,
        r.saleRateSnapshot,
        r.netAmountInr,
        r.status,
      ]);
      if (format === 'csv') downloadCSV('leo-fuelmax-readings', headers, rows);
      else downloadExcel('leo-fuelmax-readings', 'Readings', headers, rows);
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'shifts', label: 'Shift Reconciliation' },
            { id: 'deliveries', label: 'Fuel Deliveries' },
            { id: 'tanks', label: 'Tank Variance Journal' },
            { id: 'readings', label: 'Nozzle Meter Sales' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportType(t.id as typeof reportType)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                reportType === t.id
                  ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950'
                  : 'bg-graphite-100 dark:bg-graphite-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportCurrent('csv')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-graphite-200 dark:border-graphite-700 hover:bg-graphite-100 dark:hover:bg-graphite-800"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => exportCurrent('xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-graphite-200 dark:border-graphite-700 hover:bg-graphite-100 dark:hover:bg-graphite-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 text-graphite-950 hover:bg-amberfuel-600"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Fuel Sales Summary Chart */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold">Sales Volume by Fuel Type</h2>
            <p className="text-[11px] text-graphite-500">Derived from recorded nozzle meter readings (INR &amp; Litres)</p>
          </div>
          <div className="text-[11px] text-graphite-500 font-mono">
            Total: {formatINR(fuelSalesChart.reduce((s, x) => s + x.sales, 0))}
          </div>
        </div>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={fuelSalesChart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.18} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip formatter={(v: number, name: string) => [name === 'sales' ? formatINR(v) : `${v} L`, name === 'sales' ? 'Sales' : 'Volume']} />
              <Bar dataKey="sales" fill="#D97706" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          {reportType === 'shifts' && (
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Shift Ref</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Label</th>
                  <th className="px-4 py-2.5 font-medium text-right">Expected Sales</th>
                  <th className="px-4 py-2.5 font-medium text-right">Cash</th>
                  <th className="px-4 py-2.5 font-medium text-right">Non-Cash</th>
                  <th className="px-4 py-2.5 font-medium text-right">Credit</th>
                  <th className="px-4 py-2.5 font-medium text-right">Variance</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fShifts.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{s.refNo}</td>
                    <td className="px-4 py-2.5">{formatDate(s.shiftDate)}</td>
                    <td className="px-4 py-2.5">{s.shiftLabel}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatINR(s.expectedSalesInr)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatINR(s.cashCountedInr)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatINR(s.nonCashTotalInr)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatINR(s.creditTotalInr)}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold ${s.differenceInr < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatINR(s.differenceInr)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'deliveries' && (
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Ref</th>
                  <th className="px-4 py-2.5 font-medium">Supplier</th>
                  <th className="px-4 py-2.5 font-medium">Invoice</th>
                  <th className="px-4 py-2.5 font-medium text-right">Received</th>
                  <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fDeliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{d.refNo}</td>
                    <td className="px-4 py-2.5">{suppliers.find((x) => x.id === d.supplierId)?.name}</td>
                    <td className="px-4 py-2.5 font-mono">{d.invoiceNo}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatLitres(d.receivedLitres)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatINR(d.totalAmountInr)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={d.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'tanks' && (
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Ref</th>
                  <th className="px-4 py-2.5 font-medium">Tank</th>
                  <th className="px-4 py-2.5 font-medium text-right">Closing Est.</th>
                  <th className="px-4 py-2.5 font-medium text-right">Manual Dip</th>
                  <th className="px-4 py-2.5 font-medium text-right">Variance</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fJournal.map((j) => (
                  <tr key={j.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{j.refNo}</td>
                    <td className="px-4 py-2.5 font-mono">{tanks.find((x) => x.id === j.tankId)?.code}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatLitres(j.closingEstimateLitres)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatLitres(j.recordedDipLitres)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold">{j.varianceLitres} L</td>
                    <td className="px-4 py-2.5"><StatusBadge status={j.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {reportType === 'readings' && (
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Ref</th>
                  <th className="px-4 py-2.5 font-medium">Shift</th>
                  <th className="px-4 py-2.5 font-medium text-right">Litres</th>
                  <th className="px-4 py-2.5 font-medium text-right">Rate</th>
                  <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fReadings.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{r.refNo}</td>
                    <td className="px-4 py-2.5 font-mono">{shifts.find((x) => x.id === r.shiftId)?.refNo}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatLitres(r.recordedLitres)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">₹{r.saleRateSnapshot.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatINR(r.netAmountInr)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="print-only hidden text-[10px] text-graphite-600 pt-2">
        {settings.printFooterNote}
      </div>
    </div>
  );
};
