import { z } from 'zod';
import { FuelMaxSnapshot } from './types';

export const snapshotSchema = z.object({
  schemaVersion: z.number().int().positive(),
  activeRole: z.enum([
    'station_manager',
    'shift_supervisor',
    'attendant',
    'fuel_inventory_clerk',
    'accountant',
  ]),
  activeStationId: z.string().min(1),
  stations: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() }).passthrough()).min(1),
  fuelTypes: z.array(z.object({ id: z.string(), code: z.string(), label: z.string() }).passthrough()).min(1),
  tanks: z.array(z.object({ id: z.string(), stationId: z.string(), code: z.string(), fuelTypeId: z.string() }).passthrough()),
  dispensers: z.array(z.object({ id: z.string(), stationId: z.string(), code: z.string() }).passthrough()),
  nozzles: z.array(z.object({ id: z.string(), stationId: z.string(), dispenserId: z.string(), tankId: z.string() }).passthrough()),
  tankJournal: z.array(z.object({ id: z.string(), tankId: z.string() }).passthrough()),
  suppliers: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  deliveries: z.array(z.object({ id: z.string(), supplierId: z.string(), tankId: z.string() }).passthrough()),
  staff: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  shifts: z.array(z.object({ id: z.string(), stationId: z.string() }).passthrough()),
  nozzleReadings: z.array(z.object({ id: z.string(), shiftId: z.string(), nozzleId: z.string() }).passthrough()),
  creditAccounts: z.array(z.object({ id: z.string(), alias: z.string() }).passthrough()),
  payments: z.array(z.object({ id: z.string(), shiftId: z.string() }).passthrough()),
  activityLog: z.array(z.object({ id: z.string(), timestamp: z.string() }).passthrough()),
  settings: z.object({ companyName: z.string().min(1) }).passthrough(),
});

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  snapshot?: FuelMaxSnapshot;
}

export function validateBackupJSON(raw: unknown): ValidationResult {
  const parsed = snapshotSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
    };
  }

  const data = raw as FuelMaxSnapshot;
  const errors: string[] = [];

  const stationIds = new Set(data.stations.map((s) => s.id));
  const fuelIds = new Set(data.fuelTypes.map((f) => f.id));
  const tankIds = new Set(data.tanks.map((t) => t.id));
  const dispenserIds = new Set(data.dispensers.map((d) => d.id));
  const nozzleIds = new Set(data.nozzles.map((n) => n.id));
  const supplierIds = new Set(data.suppliers.map((s) => s.id));
  const shiftIds = new Set(data.shifts.map((s) => s.id));

  for (const t of data.tanks) {
    if (!stationIds.has(t.stationId)) errors.push(`Tank ${t.code} references missing station ${t.stationId}`);
    if (!fuelIds.has(t.fuelTypeId)) errors.push(`Tank ${t.code} references missing fuel type ${t.fuelTypeId}`);
  }
  for (const n of data.nozzles) {
    if (!dispenserIds.has(n.dispenserId)) errors.push(`Nozzle ${n.code} references missing dispenser ${n.dispenserId}`);
    if (!tankIds.has(n.tankId)) errors.push(`Nozzle ${n.code} references missing tank ${n.tankId}`);
  }
  for (const d of data.deliveries) {
    if (!supplierIds.has(d.supplierId)) errors.push(`Delivery ${d.refNo} references missing supplier ${d.supplierId}`);
    if (!tankIds.has(d.tankId)) errors.push(`Delivery ${d.refNo} references missing tank ${d.tankId}`);
  }
  for (const r of data.nozzleReadings) {
    if (!shiftIds.has(r.shiftId)) errors.push(`Reading ${r.refNo} references missing shift ${r.shiftId}`);
    if (!nozzleIds.has(r.nozzleId)) errors.push(`Reading ${r.refNo} references missing nozzle ${r.nozzleId}`);
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 12) };
  }

  return { valid: true, errors: [], snapshot: data };
}
