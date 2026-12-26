import { describe, expect, it } from 'vitest';
import {
  calculateClosingEstimate,
  calculateNozzleSale,
  calculateShiftTotals,
  calculateTankVariance,
  canChargeCredit,
  hasPermission,
} from './rules';
import { validateBackupJSON } from './validation';
import { createSeedData } from '../data/seed';
import { NozzleReading, PaymentEntry } from './types';

describe('LEO FuelMax domain rules', () => {
  it('calculates theoretical tank closing estimate and variance accurately', () => {
    const closing = calculateClosingEstimate(7200, 8000, 1450, 0);
    expect(closing).toBe(13750);
    expect(calculateTankVariance(13730, closing)).toBe(-20);
    expect(calculateTankVariance(13780, closing)).toBe(30);
  });

  it('calculates nozzle sales using rate snapshot and flags negative deltas', () => {
    const ok = calculateNozzleSale(1000, 1250.5, 100.75, 0.5, false);
    expect(ok.recordedLitres).toBe(250.5);
    expect(ok.hasNegativeDelta).toBe(false);
    expect(ok.requiresResetReview).toBe(false);
    expect(ok.grossAmountInr).toBe(25237.88);
    expect(ok.netAmountInr).toBe(25187.5);

    const negUnflagged = calculateNozzleSale(176340, 120.5, 92.34, 0, false);
    expect(negUnflagged.hasNegativeDelta).toBe(true);
    expect(negUnflagged.requiresResetReview).toBe(true);
    expect(negUnflagged.recordedLitres).toBe(0);

    const negFlagged = calculateNozzleSale(176340, 120.5, 92.34, 0, true);
    expect(negFlagged.hasNegativeDelta).toBe(true);
    expect(negFlagged.requiresResetReview).toBe(false);
  });

  it('computes shift reconciliation totals and variance', () => {
    const readings: NozzleReading[] = [
      {
        id: 'r1', refNo: 'NRD-1', shiftId: 's1', stationId: 'st-1', nozzleId: 'n1', tankId: 't1', fuelTypeId: 'f1', attendantId: 'a1',
        openingMeter: 100, closingMeter: 200, recordedLitres: 100, saleRateSnapshot: 100, grossAmountInr: 10000,
        adjustmentLitres: 0, netAmountInr: 10000, resetFlag: false, status: 'recorded', createdAt: '', updatedAt: '',
      },
    ];
    const payments: PaymentEntry[] = [
      { id: 'p1', refNo: 'P1', shiftId: 's1', stationId: 'st-1', paymentMethod: 'cash', amountInr: 4000, settlementDate: '', receiptRef: '', note: '', status: 'recorded', isLocalRecordOnly: true, createdBy: '', createdAt: '', updatedAt: '' },
      { id: 'p2', refNo: 'P2', shiftId: 's1', stationId: 'st-1', paymentMethod: 'upi', amountInr: 3000, settlementDate: '', receiptRef: '', note: '', status: 'recorded', isLocalRecordOnly: true, createdBy: '', createdAt: '', updatedAt: '' },
      { id: 'p3', refNo: 'P3', shiftId: 's1', stationId: 'st-1', paymentMethod: 'fleet_credit', amountInr: 2800, settlementDate: '', receiptRef: '', note: '', status: 'recorded', isLocalRecordOnly: true, createdBy: '', createdAt: '', updatedAt: '' },
    ];
    const totals = calculateShiftTotals(readings, payments, 4000);
    expect(totals.expectedSalesInr).toBe(10000);
    expect(totals.totalAccountedInr).toBe(9800);
    expect(totals.differenceInr).toBe(-200);
  });

  it('enforces fleet credit limits and simulated role permissions', () => {
    expect(canChargeCredit(100000, 80000, 20000)).toBe(true);
    expect(canChargeCredit(100000, 80000, 25000)).toBe(false);
    expect(hasPermission('station_manager', 'reverse')).toBe(true);
    expect(hasPermission('attendant', 'approve')).toBe(false);
  });

  it('validates seed backup JSON and rejects broken references', () => {
    const seed = createSeedData();
    const ok = validateBackupJSON(seed);
    expect(ok.valid).toBe(true);

    const broken = {
      ...seed,
      tanks: [{ ...seed.tanks[0], stationId: 'missing-station-id' }],
    };
    const fail = validateBackupJSON(broken);
    expect(fail.valid).toBe(false);
    expect(fail.errors.length).toBeGreaterThan(0);
  });
});
