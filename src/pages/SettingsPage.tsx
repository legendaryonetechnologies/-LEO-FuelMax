import React, { useRef, useState } from 'react';
import { Download, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { useFuelMaxStore } from '../store/useFuelMaxStore';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, ROLE_PERMISSIONS } from '../domain/rules';
import { RoleKey } from '../domain/types';
import { downloadJSON, formatDateTime } from '../domain/format';
import { validateBackupJSON } from '../domain/validation';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    fuelTypes,
    activityLog,
    updateSettings,
    updateFuelTypeRate,
    getExportSnapshot,
    importSnapshot,
    resetDemoData,
    pushToast,
  } = useFuelMaxStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'profile' | 'rates' | 'roles' | 'data' | 'activity'>('profile');
  const [profileForm, setProfileForm] = useState(settings);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(profileForm);
    pushToast('Business profile & rules saved locally.', 'success');
  };

  const handleBackup = () => {
    downloadJSON(`leo-fuelmax-backup-${new Date().toISOString().slice(0, 10)}`, getExportSnapshot());
    pushToast('JSON backup downloaded.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupJSON(parsed);
      if (!check.valid || !check.snapshot) {
        setImportErrors(check.errors);
        pushToast('Backup validation failed. Existing data was not modified.', 'error');
        return;
      }
      setImportErrors([]);
      importSnapshot(check.snapshot);
      pushToast('Backup validated and restored successfully!', 'success');
    } catch {
      setImportErrors(['Invalid JSON file format.']);
      pushToast('Could not parse JSON backup.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset all demo data back to initial seeded records? This clears your local changes.')) {
      resetDemoData();
      setProfileForm(useFuelMaxStore.getState().settings);
      pushToast('Demo data restored to initial state.', 'info');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-2 flex flex-wrap gap-1.5">
        {[
          { id: 'profile', label: 'Business Profile & Rules' },
          { id: 'rates', label: 'Fuel Types & Rates' },
          { id: 'roles', label: 'Roles & Permissions' },
          { id: 'data', label: 'Backup & Restore' },
          { id: 'activity', label: `Activity Log (${activityLog.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              tab === t.id
                ? 'bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950'
                : 'text-graphite-600 dark:text-graphite-300 hover:bg-graphite-100 dark:hover:bg-graphite-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-5 space-y-4 text-xs max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Company Name</label>
              <input
                value={profileForm.companyName}
                onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Phone (Demo Label)</label>
              <input
                value={profileForm.businessPhone}
                onChange={(e) => setProfileForm({ ...profileForm, businessPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Tank Variance Tolerance (± L)</label>
              <input
                type="number"
                min={0}
                value={profileForm.varianceToleranceLitres}
                onChange={(e) => setProfileForm({ ...profileForm, varianceToleranceLitres: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Cash Variance Tolerance (± INR)</label>
              <input
                type="number"
                min={0}
                value={profileForm.cashVarianceToleranceInr}
                onChange={(e) => setProfileForm({ ...profileForm, cashVarianceToleranceInr: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Address</label>
              <input
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={profileForm.requireApprovalForReset}
              onChange={(e) => setProfileForm({ ...profileForm, requireApprovalForReset: e.target.checked })}
            />
            <span>Block shift close until meter reset anomalies are reviewed</span>
          </label>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-amberfuel-500 text-graphite-950 font-semibold hover:bg-amberfuel-600">
              Save Preferences
            </button>
          </div>
        </form>
      )}

      {tab === 'rates' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-5 space-y-3 text-xs max-w-3xl">
          <p className="text-graphite-500">
            Rate changes apply only to <strong>new</strong> nozzle readings and deliveries. Previously saved rate snapshots remain unchanged.
          </p>
          <div className="divide-y divide-graphite-100 dark:divide-graphite-800">
            {fuelTypes.map((ft) => (
              <div key={ft.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: ft.colorHex }} />
                  <div>
                    <div className="font-semibold">{ft.label}</div>
                    <div className="font-mono text-[11px] text-graphite-500">{ft.code} · per {ft.unit}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div>
                    <label className="block text-[10px] text-graphite-500">Sale Rate (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      defaultValue={ft.currentSaleRate}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0 && val !== ft.currentSaleRate) {
                          updateFuelTypeRate(ft.id, val, ft.defaultPurchaseRate);
                          pushToast(`${ft.code} sale rate updated to ₹${val}.`, 'success');
                        }
                      }}
                      className="w-24 px-2 py-1 rounded border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-graphite-500">Purchase (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      defaultValue={ft.defaultPurchaseRate}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0 && val !== ft.defaultPurchaseRate) {
                          updateFuelTypeRate(ft.id, ft.currentSaleRate, val);
                          pushToast(`${ft.code} purchase rate updated to ₹${val}.`, 'success');
                        }
                      }}
                      className="w-24 px-2 py-1 rounded border border-graphite-200 dark:border-graphite-700 bg-white dark:bg-graphite-800 font-mono"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 text-amberfuel-700 dark:text-amberfuel-300 bg-amberfuel-50 dark:bg-amberfuel-950/30 p-3 rounded-lg border border-amberfuel-200 dark:border-amberfuel-800/60">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Permissions below are <strong>simulated frontend controls</strong> for demonstration only — not production authentication or security.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Role</th>
                  <th className="px-3.5 py-2.5 font-medium">Allowed Actions</th>
                  <th className="px-3.5 py-2.5 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {(Object.keys(ROLE_LABELS) as RoleKey[]).map((rk) => (
                  <tr key={rk}>
                    <td className="px-3.5 py-3 font-semibold whitespace-nowrap">{ROLE_LABELS[rk]}</td>
                    <td className="px-3.5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {ROLE_PERMISSIONS[rk].map((act) => (
                          <span key={act} className="px-1.5 py-0.5 rounded bg-graphite-100 dark:bg-graphite-800 font-mono text-[10px]">
                            {act}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-graphite-500">{ROLE_DESCRIPTIONS[rk]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl p-5 space-y-4 text-xs max-w-2xl">
          <p className="text-graphite-500">
            All data is persisted in browser <code>localStorage</code> under key <code>leo_fuelmax_v1</code>. Export a JSON snapshot to back up or move your demo session.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleBackup}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-graphite-900 text-white dark:bg-amberfuel-500 dark:text-graphite-950 font-semibold"
            >
              <Download className="h-4 w-4" /> Export JSON Backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-graphite-200 dark:border-graphite-700 hover:bg-graphite-100 dark:hover:bg-graphite-800 font-medium"
            >
              <Upload className="h-4 w-4" /> Restore JSON Backup
            </button>
            <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 font-medium"
            >
              <RefreshCw className="h-4 w-4" /> Reset Demo Data
            </button>
          </div>
          {importErrors.length > 0 && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 space-y-1">
              <div className="font-semibold">Import Validation Errors (rollback preserved existing data):</div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {importErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div className="bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-graphite-50 dark:bg-graphite-800/60 text-left text-graphite-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Timestamp</th>
                  <th className="px-4 py-2.5 font-medium">Actor</th>
                  <th className="px-4 py-2.5 font-medium">Module</th>
                  <th className="px-4 py-2.5 font-medium">Action</th>
                  <th className="px-4 py-2.5 font-medium">Ref</th>
                  <th className="px-4 py-2.5 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-100 dark:divide-graphite-800">
                {activityLog.map((act) => (
                  <tr key={act.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-graphite-500">{formatDateTime(act.timestamp)}</td>
                    <td className="px-4 py-2.5 font-medium">{act.actorName}</td>
                    <td className="px-4 py-2.5 capitalize">{act.module}</td>
                    <td className="px-4 py-2.5 font-medium">{act.action}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{act.entityRef}</td>
                    <td className="px-4 py-2.5 text-graphite-500">{act.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
