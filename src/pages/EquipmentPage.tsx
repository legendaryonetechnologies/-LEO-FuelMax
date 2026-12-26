import React, { useMemo, useState } from 'react';
import { Fuel, LayoutGrid, List, Plus, Search, Wrench } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { formatDate, formatLitres, formatMeter } from '../domain/format';
import { hasPermission } from '../domain/rules';
import { EquipmentStatus } from '../domain/types';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';

export const EquipmentPage: React.FC = () => {
  const {
    activeRole,
    activeStationId,
    stations,
    fuelTypes,
    tanks,
    dispensers,
    nozzles,
    addTank,
    addNozzle,
    updateNozzle,
    updateTank,
    pushToast,
  } = useFuelMaxStore();

  const canCreate = hasPermission(activeRole, 'create');
  const canUpdate = hasPermission(activeRole, 'update');

  const [tab, setTab] = useState<'matrix' | 'nozzles' | 'tanks' | 'dispensers'>('matrix');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [tankModalOpen, setTankModalOpen] = useState(false);
  const [nozzleModalOpen, setNozzleModalOpen] = useState(false);
  const [selectedNozzleId, setSelectedNozzleId] = useState<string | null>(null);

  const [tankForm, setTankForm] = useState({
    stationId: stations[0]?.id ?? '',
    code: '',
    fuelTypeId: fuelTypes[0]?.id ?? '',
    capacityLitres: 20000,
    currentBalanceLitres: 0,
    reorderThresholdLitres: 5000,
    status: 'active' as EquipmentStatus,
    maintenanceNote: '',
  });

  const [nozzleForm, setNozzleForm] = useState({
    stationId: stations[0]?.id ?? '',
    dispenserId: dispensers[0]?.id ?? '',
    tankId: tanks[0]?.id ?? '',
    code: '',
    fuelTypeId: fuelTypes[0]?.id ?? '',
    lastMeterReading: 0,
    status: 'active' as EquipmentStatus,
    maintenanceNote: '',
  });

  const matchesStation = (sid: string) => activeStationId === 'all' || sid === activeStationId;

  const fTanks = useMemo(
    () =>
      tanks.filter((t) => {
        if (!matchesStation(t.stationId)) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        const q = search.toLowerCase();
        return !q || t.code.toLowerCase().includes(q) || t.maintenanceNote.toLowerCase().includes(q);
      }),
    [tanks, activeStationId, statusFilter, search]
  );

  const fNozzles = useMemo(
    () =>
      nozzles.filter((n) => {
        if (!matchesStation(n.stationId)) return false;
        if (statusFilter !== 'all' && n.status !== statusFilter) return false;
        const q = search.toLowerCase();
        return !q || n.code.toLowerCase().includes(q) || n.maintenanceNote.toLowerCase().includes(q);
      }),
    [nozzles, activeStationId, statusFilter, search]
  );

  const fDispensers = useMemo(
    () =>
      dispensers.filter((d) => {
        if (!matchesStation(d.stationId)) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        const q = search.toLowerCase();
        return !q || d.code.toLowerCase().includes(q) || d.label.toLowerCase().includes(q);
      }),
    [dispensers, activeStationId, statusFilter, search]
  );

  const selectedNozzle = nozzles.find((n) => n.id === selectedNozzleId) ?? null;

  const handleSaveTank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tankForm.code.trim()) return pushToast('Tank code is required.', 'error');
    if (tanks.some((t) => t.code.toLowerCase() === tankForm.code.trim().toLowerCase())) {
      return pushToast('Tank code must be unique.', 'error');
    }
    if (tankForm.capacityLitres <= 0) return pushToast('Capacity must be greater than zero.', 'error');
    if (tankForm.currentBalanceLitres > tankForm.capacityLitres) {
      return pushToast('Initial balance cannot exceed tank capacity.', 'error');
    }
    addTank({ ...tankForm, code: tankForm.code.trim().toUpperCase() });
    pushToast(`Tank ${tankForm.code.toUpperCase()} added to registry.`, 'success');
    setTankModalOpen(false);
    setTankForm({ ...tankForm, code: '', maintenanceNote: '' });
  };

  const handleSaveNozzle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nozzleForm.code.trim()) return pushToast('Nozzle ID is required.', 'error');
    if (nozzles.some((n) => n.code.toLowerCase() === nozzleForm.code.trim().toLowerCase())) {
      return pushToast('Nozzle ID must be unique.', 'error');
    }
    const tank = tanks.find((t) => t.id === nozzleForm.tankId);
    addNozzle({
      ...nozzleForm,
      code: nozzleForm.code.trim().toUpperCase(),
      fuelTypeId: tank?.fuelTypeId ?? nozzleForm.fuelTypeId,
    });
    pushToast(`Nozzle ${nozzleForm.code.toUpperCase()} mapped successfully.`, 'success');
    setNozzleModalOpen(false);
    setNozzleForm({ ...nozzleForm, code: '', maintenanceNote: '' });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'matrix', label: 'Nozzle Matrix', icon: LayoutGrid },
            { id: 'nozzles', label: `Nozzles (${fNozzles.length})`, icon: List },
            { id: 'tanks', label: `Tanks (${fTanks.length})`, icon: Fuel },
            { id: 'dispensers', label: `Dispensers (${fDispensers.length})`, icon: Wrench },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === t.id
                    ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950'
                    : 'bg-graphite-100 dark:bg-graphite-800 text-graphite-600 dark:text-graphite-300 hover:bg-graphite-200 dark:hover:bg-graphite-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code or note..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none focus:ring-1 focus:ring-amberfuel-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-graphite-100 dark:bg-graphite-800 outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => setTankModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-graphite-100 dark:bg-graphite-800 hover:bg-graphite-200 dark:hover:bg-graphite-700"
              >
                <Plus className="h-3.5 w-3.5" /> Tank
              </button>
              <button
                type="button"
                onClick={() => setNozzleModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amberfuel-500 hover:bg-amberfuel-600 text-graphite-950"
              >
                <Plus className="h-3.5 w-3.5" /> Nozzle
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notice */}
      <p className="text-[11px] text-graphite-500 px-1">
        Maps logical station, tank, dispenser, and nozzle relationships for meter and inventory logging only (no equipment operating or fuel handling instructions).
      </p>

      {/* Nozzle Matrix View */}
      {tab === 'matrix' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {fDispensers.map((dsp) => {
            const st = stations.find((s) => s.id === dsp.stationId);
            const dspNozzles = fNozzles.filter((n) => n.dispenserId === dsp.id);
            return (
              <div
                key={dsp.id}
                className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="px-4 py-3 bg-graphite-50 dark:bg-graphite-800/50 border-b border-graphite-200 dark:border-graphite-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold">{dsp.code}</span>
                      <span className="text-xs font-medium text-graphite-600 dark:text-graphite-300">{dsp.bayNumber}</span>
                    </div>
                    <div className="text-[11px] text-graphite-500">{st?.name ?? '—'}</div>
                  </div>
                  <StatusBadge status={dsp.status} />
                </div>
                <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
                  {dspNozzles.length === 0 ? (
                    <div className="col-span-2 text-xs text-graphite-500 py-4 text-center">No nozzles mapped.</div>
                  ) : (
                    dspNozzles.map((n) => {
                      const ft = fuelTypes.find((f) => f.id === n.fuelTypeId);
                      const tnk = tanks.find((t) => t.id === n.tankId);
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => setSelectedNozzleId(n.id)}
                          className="text-left p-3 rounded-lg border border-graphite-200 dark:border-graphite-700/80 hover:border-amberfuel-500 bg-white dark:bg-graphite-900 transition-all"
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-mono text-xs font-bold">{n.code}</span>
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-white"
                              style={{ backgroundColor: ft?.colorHex ?? '#D97706' }}
                            >
                              {ft?.code}
                            </span>
                          </div>
                          <div className="text-[11px] text-graphite-500">Tank: {tnk?.code ?? '—'}</div>
                          <div className="mt-1.5 pt-1.5 border-t border-graphite-100 dark:border-graphite-800 flex items-center justify-between">
                            <span className="text-[10px] text-graphite-400">Meter</span>
                            <span className="font-mono text-xs tabular-nums font-medium">
                              {formatMeter(n.lastMeterReading)}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Nozzles Table */}
      {tab === 'nozzles' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Nozzle ID</th>
                  <th className="px-4 py-2.5 font-medium">Station</th>
                  <th className="px-4 py-2.5 font-medium">Dispenser</th>
                  <th className="px-4 py-2.5 font-medium">Assigned Tank</th>
                  <th className="px-4 py-2.5 font-medium">Fuel Type</th>
                  <th className="px-4 py-2.5 font-medium text-right">Last Meter</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fNozzles.map((n) => (
                  <tr
                    key={n.id}
                    onClick={() => setSelectedNozzleId(n.id)}
                    className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40 cursor-pointer"
                  >
                    <td className="px-4 py-2.5 font-mono font-semibold">{n.code}</td>
                    <td className="px-4 py-2.5">{stations.find((s) => s.id === n.stationId)?.code}</td>
                    <td className="px-4 py-2.5 font-mono">{dispensers.find((d) => d.id === n.dispenserId)?.code}</td>
                    <td className="px-4 py-2.5 font-mono">{tanks.find((t) => t.id === n.tankId)?.code}</td>
                    <td className="px-4 py-2.5">{fuelTypes.find((f) => f.id === n.fuelTypeId)?.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatMeter(n.lastMeterReading)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={n.status} /></td>
                    <td className="px-4 py-2.5 text-graphite-500">{formatDate(n.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tanks Table */}
      {tab === 'tanks' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Tank Code</th>
                  <th className="px-4 py-2.5 font-medium">Station</th>
                  <th className="px-4 py-2.5 font-medium">Fuel Type</th>
                  <th className="px-4 py-2.5 font-medium text-right">Capacity</th>
                  <th className="px-4 py-2.5 font-medium text-right">Book Balance</th>
                  <th className="px-4 py-2.5 font-medium">Fill Level</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fTanks.map((t) => {
                  const pct = Math.min(100, Math.round((t.currentBalanceLitres / Math.max(1, t.capacityLitres)) * 100));
                  const low = t.currentBalanceLitres <= t.reorderThresholdLitres;
                  return (
                    <tr key={t.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                      <td className="px-4 py-2.5 font-mono font-semibold">{t.code}</td>
                      <td className="px-4 py-2.5">{stations.find((s) => s.id === t.stationId)?.code}</td>
                      <td className="px-4 py-2.5">{fuelTypes.find((f) => f.id === t.fuelTypeId)?.label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatLitres(t.capacityLitres)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">{formatLitres(t.currentBalanceLitres)}</td>
                      <td className="px-4 py-2.5 w-36">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-graphite-200 dark:bg-graphite-700 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${low ? 'bg-rose-500' : 'bg-amberfuel-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] w-8 text-right">{pct}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5"><StatusBadge status={t.status} /></td>
                      <td className="px-4 py-2.5">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => {
                              const next: EquipmentStatus = t.status === 'active' ? 'maintenance' : 'active';
                              updateTank(t.id, { status: next });
                              pushToast(`${t.code} marked ${next}.`, 'info');
                            }}
                            className="text-[11px] font-medium text-amberfuel-600 hover:underline"
                          >
                            Toggle Status
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dispensers Table */}
      {tab === 'dispensers' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-graphite-500 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Dispenser ID</th>
                  <th className="px-4 py-2.5 font-medium">Station</th>
                  <th className="px-4 py-2.5 font-medium">Label</th>
                  <th className="px-4 py-2.5 font-medium">Bay</th>
                  <th className="px-4 py-2.5 font-medium">Nozzles</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {fDispensers.map((d) => (
                  <tr key={d.id} className="hover:bg-graphite-50 dark:hover:bg-graphite-800/40">
                    <td className="px-4 py-2.5 font-mono font-semibold">{d.code}</td>
                    <td className="px-4 py-2.5">{stations.find((s) => s.id === d.stationId)?.code}</td>
                    <td className="px-4 py-2.5">{d.label}</td>
                    <td className="px-4 py-2.5">{d.bayNumber}</td>
                    <td className="px-4 py-2.5 font-mono">{nozzles.filter((n) => n.dispenserId === d.id).length}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={d.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Nozzle Detail Modal */}
      <Modal
        open={Boolean(selectedNozzle)}
        onClose={() => setSelectedNozzleId(null)}
        title={selectedNozzle ? `Nozzle ${selectedNozzle.code}` : ''}
        subtitle="Equipment configuration & maintenance note"
      >
        {selectedNozzle && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-graphite-50 dark:bg-graphite-800/50 p-3.5 rounded-lg">
              <div>
                <div className="text-graphite-500">Station</div>
                <div className="font-medium mt-0.5">{stations.find((s) => s.id === selectedNozzle.stationId)?.name}</div>
              </div>
              <div>
                <div className="text-graphite-500">Dispenser</div>
                <div className="font-mono font-medium mt-0.5">{dispensers.find((d) => d.id === selectedNozzle.dispenserId)?.code}</div>
              </div>
              <div>
                <div className="text-graphite-500">Assigned Tank</div>
                <div className="font-mono font-medium mt-0.5">{tanks.find((t) => t.id === selectedNozzle.tankId)?.code}</div>
              </div>
              <div>
                <div className="text-graphite-500">Last Meter Reading</div>
                <div className="font-mono font-semibold mt-0.5">{formatMeter(selectedNozzle.lastMeterReading)}</div>
              </div>
            </div>
            <div>
              <label className="text-graphite-500 block mb-1">Maintenance Note</label>
              <div className="p-2.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
                {selectedNozzle.maintenanceNote || 'No notes recorded.'}
              </div>
            </div>
            {canUpdate && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-graphite-200 dark:border-graphite-800">
                {(['active', 'maintenance', 'inactive'] as EquipmentStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      updateNozzle(selectedNozzle.id, { status: st });
                      pushToast(`${selectedNozzle.code} set to ${st}.`, 'info');
                    }}
                    className={`px-3 py-1.5 rounded-lg font-medium border ${
                      selectedNozzle.status === st
                        ? 'bg-amberfuel-500 text-graphite-950 border-amberfuel-500'
                        : 'border-graphite-200 dark:border-graphite-700 hover:bg-graphite-100 dark:hover:bg-graphite-800'
                    }`}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add Tank Modal */}
      <Modal open={tankModalOpen} onClose={() => setTankModalOpen(false)} title="Register New Tank" subtitle="Add a tank record to the station inventory">
        <form onSubmit={handleSaveTank} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Station *</label>
              <select
                value={tankForm.stationId}
                onChange={(e) => setTankForm({ ...tankForm, stationId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Tank Code *</label>
              <input
                required
                placeholder="e.g. TNK-V04"
                value={tankForm.code}
                onChange={(e) => setTankForm({ ...tankForm, code: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Fuel Type *</label>
              <select
                value={tankForm.fuelTypeId}
                onChange={(e) => setTankForm({ ...tankForm, fuelTypeId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {fuelTypes.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Capacity (L) *</label>
              <input
                type="number"
                min={1}
                value={tankForm.capacityLitres}
                onChange={(e) => setTankForm({ ...tankForm, capacityLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Initial Balance (L)</label>
              <input
                type="number"
                min={0}
                value={tankForm.currentBalanceLitres}
                onChange={(e) => setTankForm({ ...tankForm, currentBalanceLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Reorder Threshold (L)</label>
              <input
                type="number"
                min={0}
                value={tankForm.reorderThresholdLitres}
                onChange={(e) => setTankForm({ ...tankForm, reorderThresholdLitres: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Maintenance Note</label>
            <textarea
              rows={2}
              value={tankForm.maintenanceNote}
              onChange={(e) => setTankForm({ ...tankForm, maintenanceNote: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTankModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Save Tank
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Nozzle Modal */}
      <Modal open={nozzleModalOpen} onClose={() => setNozzleModalOpen(false)} title="Register New Nozzle" subtitle="Map a nozzle to its dispenser and source tank">
        <form onSubmit={handleSaveNozzle} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Nozzle ID *</label>
              <input
                required
                placeholder="e.g. NZ-V3A"
                value={nozzleForm.code}
                onChange={(e) => setNozzleForm({ ...nozzleForm, code: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Station *</label>
              <select
                value={nozzleForm.stationId}
                onChange={(e) => setNozzleForm({ ...nozzleForm, stationId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Dispenser *</label>
              <select
                value={nozzleForm.dispenserId}
                onChange={(e) => setNozzleForm({ ...nozzleForm, dispenserId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {dispensers.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.bayNumber}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Assigned Tank *</label>
              <select
                value={nozzleForm.tankId}
                onChange={(e) => setNozzleForm({ ...nozzleForm, tankId: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              >
                {tanks.map((t) => (
                  <option key={t.id} value={t.id}>{t.code} ({fuelTypes.find((f) => f.id === t.fuelTypeId)?.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Initial Meter Reading</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={nozzleForm.lastMeterReading}
                onChange={(e) => setNozzleForm({ ...nozzleForm, lastMeterReading: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Maintenance Note</label>
            <textarea
              rows={2}
              value={nozzleForm.maintenanceNote}
              onChange={(e) => setNozzleForm({ ...nozzleForm, maintenanceNote: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNozzleModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-graphite-200 dark:border-graphite-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold">
              Save Nozzle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
