import {
  NozzleReading,
  PaymentEntry,
  PermissionAction,
  RoleKey,
} from './types';

export const ROLE_LABELS: Record<RoleKey, string> = {
  station_manager: 'Station Manager',
  shift_supervisor: 'Shift Supervisor',
  attendant: 'Attendant',
  fuel_inventory_clerk: 'Fuel Inventory Clerk',
  accountant: 'Accountant',
};

export const ROLE_DESCRIPTIONS: Record<RoleKey, string> = {
  station_manager: 'Full access to operations, approvals, configuration, and shift reversals.',
  shift_supervisor: 'Manage shifts, nozzle readings, payment logs, and submit shift reconciliations.',
  attendant: 'Record nozzle readings and local payment labels for assigned shifts.',
  fuel_inventory_clerk: 'Maintain equipment registry, tank dip journals, and fuel delivery receipts.',
  accountant: 'Review payments, credit accounts, settlements, financial reports, and exports.',
};

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionAction[]> = {
  station_manager: ['read', 'create', 'update', 'approve', 'archive', 'export', 'configure', 'reverse'],
  shift_supervisor: ['read', 'create', 'update', 'approve', 'export'],
  attendant: ['read', 'create', 'update'],
  fuel_inventory_clerk: ['read', 'create', 'update', 'export'],
  accountant: ['read', 'create', 'update', 'approve', 'export'],
};

export function hasPermission(role: RoleKey, action: PermissionAction): boolean {
  return ROLE_PERMISSIONS[role]?.includes(action) ?? false;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round3(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

/**
 * Theoretical closing balance = Opening + Receipt - Dispensing + Adjustment
 */
export function calculateClosingEstimate(
  openingLitres: number,
  receiptLitres: number,
  dispensingLitres: number,
  adjustmentLitres: number
): number {
  return round2(openingLitres + receiptLitres - dispensingLitres + adjustmentLitres);
}

/**
 * Variance = Recorded Dip - Closing Estimate
 * Negative means shortage (dip lower than book); positive means overage.
 */
export function calculateTankVariance(
  recordedDipLitres: number,
  closingEstimateLitres: number
): number {
  return round2(recordedDipLitres - closingEstimateLitres);
}

export interface NozzleCalculationResult {
  recordedLitres: number;
  grossAmountInr: number;
  netAmountInr: number;
  hasNegativeDelta: boolean;
  requiresResetReview: boolean;
}

export function calculateNozzleSale(
  openingMeter: number,
  closingMeter: number,
  saleRateSnapshot: number,
  adjustmentLitres: number,
  resetFlag: boolean
): NozzleCalculationResult {
  const rawDelta = round2(closingMeter - openingMeter);
  const hasNegativeDelta = rawDelta < 0;
  const requiresResetReview = hasNegativeDelta && !resetFlag;
  const effectiveLitres = hasNegativeDelta ? 0 : rawDelta;
  const netLitres = Math.max(0, round2(effectiveLitres - adjustmentLitres));
  const grossAmountInr = round2(effectiveLitres * saleRateSnapshot);
  const netAmountInr = round2(netLitres * saleRateSnapshot);

  return {
    recordedLitres: effectiveLitres,
    grossAmountInr,
    netAmountInr,
    hasNegativeDelta,
    requiresResetReview,
  };
}

/**
 * Detects if a proposed reading overlaps or contradicts an existing reading
 * for the same nozzle in the same shift.
 */
export function hasNozzleShiftOverlap(
  existingReadings: NozzleReading[],
  shiftId: string,
  nozzleId: string,
  excludeId?: string
): boolean {
  return existingReadings.some(
    (r) =>
      r.id !== excludeId &&
      r.shiftId === shiftId &&
      r.nozzleId === nozzleId &&
      r.status !== 'reversed' &&
      r.status !== 'rejected'
  );
}

export interface ShiftReconciliationTotals {
  expectedLitres: number;
  expectedSalesInr: number;
  cashRecordedInr: number;
  cardRecordedInr: number;
  upiRecordedInr: number;
  nonCashTotalInr: number;
  creditTotalInr: number;
  settlementsInr: number;
  totalAccountedInr: number;
  differenceInr: number;
}

export function calculateShiftTotals(
  readings: NozzleReading[],
  payments: PaymentEntry[],
  cashCountedInr: number
): ShiftReconciliationTotals {
  const activeReadings = readings.filter(
    (r) => r.status !== 'rejected' && r.status !== 'reversed'
  );
  const activePayments = payments.filter((p) => p.status !== 'reversed');

  const expectedLitres = round2(
    activeReadings.reduce((sum, r) => sum + r.recordedLitres, 0)
  );
  const expectedSalesInr = round2(
    activeReadings.reduce((sum, r) => sum + r.netAmountInr, 0)
  );

  const cashRecordedInr = round2(
    activePayments
      .filter((p) => p.paymentMethod === 'cash')
      .reduce((sum, p) => sum + p.amountInr, 0)
  );
  const cardRecordedInr = round2(
    activePayments
      .filter((p) => p.paymentMethod === 'card')
      .reduce((sum, p) => sum + p.amountInr, 0)
  );
  const upiRecordedInr = round2(
    activePayments
      .filter((p) => p.paymentMethod === 'upi')
      .reduce((sum, p) => sum + p.amountInr, 0)
  );
  const creditTotalInr = round2(
    activePayments
      .filter((p) => p.paymentMethod === 'fleet_credit')
      .reduce((sum, p) => sum + p.amountInr, 0)
  );
  const settlementsInr = round2(
    activePayments
      .filter((p) => p.paymentMethod === 'settlement')
      .reduce((sum, p) => sum + p.amountInr, 0)
  );

  const nonCashTotalInr = round2(cardRecordedInr + upiRecordedInr);
  const effectiveCash = cashCountedInr > 0 ? cashCountedInr : cashRecordedInr;
  const totalAccountedInr = round2(effectiveCash + nonCashTotalInr + creditTotalInr);
  const differenceInr = round2(totalAccountedInr - expectedSalesInr);

  return {
    expectedLitres,
    expectedSalesInr,
    cashRecordedInr,
    cardRecordedInr,
    upiRecordedInr,
    nonCashTotalInr,
    creditTotalInr,
    settlementsInr,
    totalAccountedInr,
    differenceInr,
  };
}

export function canChargeCredit(
  creditLimitInr: number,
  currentOutstandingInr: number,
  newChargeInr: number
): boolean {
  return round2(currentOutstandingInr + newChargeInr) <= round2(creditLimitInr);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function generateRefNo(prefix: string, existingCount: number): string {
  const num = String(existingCount + 1).padStart(4, '0');
  const year = new Date().getFullYear().toString().slice(-2);
  return `${prefix}-${year}-${num}`;
}
