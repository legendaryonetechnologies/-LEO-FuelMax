import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createSeedData } from '../data/seed';
import {
  calculateClosingEstimate,
  calculateNozzleSale,
  calculateShiftTotals,
  calculateTankVariance,
  generateId,
  generateRefNo,
  ROLE_LABELS,
  round2,
} from '../domain/rules';
import {
  ActivityLogEntry,
  BusinessSettings,
  CreditAccount,
  Dispenser,
  FuelDelivery,
  FuelMaxSnapshot,
  Nozzle,
  NozzleReading,
  PaymentEntry,
  RoleKey,
  ShiftRecord,
  Station,
  Supplier,
  Tank,
  TankJournalEntry,
} from '../domain/types';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface FuelMaxStore extends FuelMaxSnapshot {
  toasts: ToastItem[];
  pushToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  // Session / Context
  setActiveRole: (role: RoleKey) => void;
  setActiveStationId: (stationId: string) => void;
  toggleTheme: () => void;

  // Equipment Registry
  addTank: (data: Omit<Tank, 'id' | 'createdAt' | 'updatedAt'>) => Tank;
  updateTank: (id: string, patch: Partial<Tank>) => void;
  addNozzle: (data: Omit<Nozzle, 'id' | 'createdAt' | 'updatedAt'>) => Nozzle;
  updateNozzle: (id: string, patch: Partial<Nozzle>) => void;
  addDispenser: (data: Omit<Dispenser, 'id' | 'createdAt' | 'updatedAt'>) => Dispenser;
  updateDispenser: (id: string, patch: Partial<Dispenser>) => void;
  addStation: (data: Omit<Station, 'id' | 'createdAt' | 'updatedAt'>) => Station;
  updateFuelTypeRate: (id: string, saleRate: number, purchaseRate: number) => void;

  // Tank Stock Journal
  addTankJournalEntry: (input: {
    tankId: string;
    entryDateTime: string;
    openingBalanceLitres: number;
    receiptLitres: number;
    dispensingLitres: number;
    adjustmentLitres: number;
    recordedDipLitres: number;
    reviewerName: string;
    note: string;
  }) => TankJournalEntry;
  reviewTankJournalEntry: (id: string, status: 'approved' | 'rejected', note?: string) => void;

  // Fuel Deliveries
  addSupplier: (data: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  addDelivery: (input: Omit<FuelDelivery, 'id' | 'refNo' | 'totalAmountInr' | 'stockPosted' | 'createdAt' | 'updatedAt'>) => FuelDelivery;
  approveDelivery: (id: string) => { ok: boolean; error?: string };
  rejectDelivery: (id: string, reason: string) => void;

  // Shifts
  createShift: (input: {
    stationId: string;
    shiftLabel: string;
    shiftDate: string;
    startTime: string;
    endTime: string;
    supervisorId: string;
    note: string;
  }) => ShiftRecord;
  updateShiftCashCount: (shiftId: string, cashCountedInr: number, note?: string) => void;
  submitShiftForReview: (shiftId: string) => void;
  approveAndCloseShift: (shiftId: string) => { ok: boolean; error?: string };
  reverseShift: (shiftId: string, reason: string) => void;

  // Nozzle Readings
  addNozzleReading: (input: {
    shiftId: string;
    nozzleId: string;
    attendantId: string;
    openingMeter: number;
    closingMeter: number;
    adjustmentLitres: number;
    resetFlag: boolean;
    resetReason?: string;
    anomalyNote?: string;
  }) => { ok: boolean; error?: string; reading?: NozzleReading };
  reviewNozzleReading: (id: string, decision: 'approved' | 'rejected', note?: string) => void;

  // Payments & Credit
  addCreditAccount: (data: Omit<CreditAccount, 'id' | 'outstandingInr' | 'createdAt' | 'updatedAt'>) => CreditAccount;
  updateCreditAccountStatus: (id: string, status: CreditAccount['status']) => void;
  addPaymentEntry: (input: {
    shiftId: string;
    paymentMethod: PaymentEntry['paymentMethod'];
    amountInr: number;
    creditAccountId?: string;
    settlementDate: string;
    receiptRef: string;
    note: string;
  }) => { ok: boolean; error?: string; payment?: PaymentEntry };
  verifyPayment: (id: string) => void;
  reversePayment: (id: string) => void;

  // Settings & Data Management
  updateSettings: (patch: Partial<BusinessSettings>) => void;
  importSnapshot: (snapshot: FuelMaxSnapshot) => void;
  resetDemoData: () => void;
  getExportSnapshot: () => FuelMaxSnapshot;
}

function nowISO() {
  return new Date().toISOString();
}

function makeActivity(
  state: FuelMaxSnapshot,
  module: ActivityLogEntry['module'],
  action: string,
  entityRef: string,
  detail: string,
  severity: ActivityLogEntry['severity'] = 'info',
  entityId?: string
): ActivityLogEntry {
  const actor = state.staff.find((s) => s.role === state.activeRole)?.name || ROLE_LABELS[state.activeRole];
  return {
    id: generateId('act'),
    timestamp: nowISO(),
    actorName: actor,
    actorRole: state.activeRole,
    module,
    action,
    entityRef,
    entityId,
    detail,
    severity,
  };
}

function recomputeShift(
  shift: ShiftRecord,
  readings: NozzleReading[],
  payments: PaymentEntry[]
): ShiftRecord {
  const shiftReadings = readings.filter((r) => r.shiftId === shift.id);
  const shiftPayments = payments.filter((p) => p.shiftId === shift.id);
  const totals = calculateShiftTotals(shiftReadings, shiftPayments, shift.cashCountedInr);
  return {
    ...shift,
    expectedLitres: totals.expectedLitres,
    expectedSalesInr: totals.expectedSalesInr,
    nonCashTotalInr: totals.nonCashTotalInr,
    creditTotalInr: totals.creditTotalInr,
    differenceInr: totals.differenceInr,
    updatedAt: nowISO(),
  };
}

export const useFuelMaxStore = create<FuelMaxStore>()(
  persist(
    (set, get) => ({
      ...createSeedData(),
      toasts: [],

      pushToast: (message, type = 'info') => {
        const id = generateId('tst');
        set((s) => ({ toasts: [...s.toasts.slice(-4), { id, message, type }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setActiveRole: (role) =>
        set((s) => ({
          activeRole: role,
          activityLog: [
            makeActivity({ ...s, activeRole: role }, 'system', 'Role Switched', ROLE_LABELS[role], `Switched simulated demo session role to ${ROLE_LABELS[role]}.`, 'info'),
            ...s.activityLog,
          ].slice(0, 100),
        })),

      setActiveStationId: (stationId) => set({ activeStationId: stationId }),

      toggleTheme: () =>
        set((s) => ({
          settings: {
            ...s.settings,
            theme: s.settings.theme === 'dark' ? 'light' : 'dark',
          },
        })),

      addTank: (data) => {
        const tank: Tank = {
          ...data,
          id: generateId('tnk'),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((s) => ({
          tanks: [tank, ...s.tanks],
          activityLog: [makeActivity(s, 'equipment', 'Tank Created', tank.code, `Added tank ${tank.code} (${tank.capacityLitres.toLocaleString('en-IN')} L).`, 'success', tank.id), ...s.activityLog].slice(0, 100),
        }));
        return tank;
      },

      updateTank: (id, patch) =>
        set((s) => {
          const target = s.tanks.find((t) => t.id === id);
          if (!target) return s;
          return {
            tanks: s.tanks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: nowISO() } : t)),
            activityLog: [makeActivity(s, 'equipment', 'Tank Updated', target.code, `Updated details/status for ${target.code}.`, 'info', id), ...s.activityLog].slice(0, 100),
          };
        }),

      addDispenser: (data) => {
        const dispenser: Dispenser = {
          ...data,
          id: generateId('dsp'),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((s) => ({
          dispensers: [dispenser, ...s.dispensers],
          activityLog: [makeActivity(s, 'equipment', 'Dispenser Created', dispenser.code, `Registered dispenser ${dispenser.label}.`, 'success', dispenser.id), ...s.activityLog].slice(0, 100),
        }));
        return dispenser;
      },

      updateDispenser: (id, patch) =>
        set((s) => ({
          dispensers: s.dispensers.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: nowISO() } : d)),
        })),

      addNozzle: (data) => {
        const nozzle: Nozzle = {
          ...data,
          id: generateId('noz'),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((s) => ({
          nozzles: [nozzle, ...s.nozzles],
          activityLog: [makeActivity(s, 'equipment', 'Nozzle Created', nozzle.code, `Mapped nozzle ${nozzle.code} to dispenser and tank.`, 'success', nozzle.id), ...s.activityLog].slice(0, 100),
        }));
        return nozzle;
      },

      updateNozzle: (id, patch) =>
        set((s) => {
          const target = s.nozzles.find((n) => n.id === id);
          if (!target) return s;
          return {
            nozzles: s.nozzles.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n)),
            activityLog: [makeActivity(s, 'equipment', 'Nozzle Updated', target.code, `Updated nozzle ${target.code} configuration.`, 'info', id), ...s.activityLog].slice(0, 100),
          };
        }),

      addStation: (data) => {
        const station: Station = {
          ...data,
          id: generateId('st'),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((s) => ({
          stations: [...s.stations, station],
          activityLog: [makeActivity(s, 'settings', 'Station Added', station.code, `Added station site ${station.name}.`, 'success', station.id), ...s.activityLog].slice(0, 100),
        }));
        return station;
      },

      updateFuelTypeRate: (id, saleRate, purchaseRate) =>
        set((s) => {
          const ft = s.fuelTypes.find((f) => f.id === id);
          if (!ft) return s;
          return {
            fuelTypes: s.fuelTypes.map((f) =>
              f.id === id
                ? { ...f, currentSaleRate: round2(saleRate), defaultPurchaseRate: round2(purchaseRate), updatedAt: nowISO() }
                : f
            ),
            activityLog: [makeActivity(s, 'settings', 'Fuel Rate Updated', ft.code, `Updated ${ft.label} sale rate to ₹${round2(saleRate)}/${ft.unit} (applies to new readings only).`, 'info', id), ...s.activityLog].slice(0, 100),
          };
        }),

      addTankJournalEntry: (input) => {
        const s = get();
        const tank = s.tanks.find((t) => t.id === input.tankId);
        const closingEstimateLitres = calculateClosingEstimate(
          input.openingBalanceLitres,
          input.receiptLitres,
          input.dispensingLitres,
          input.adjustmentLitres
        );
        const varianceLitres = calculateTankVariance(input.recordedDipLitres, closingEstimateLitres);
        const exceedsTol = Math.abs(varianceLitres) > s.settings.varianceToleranceLitres;
        const refNo = generateRefNo(s.settings.numbering.journalPrefix, s.tankJournal.length);

        const entry: TankJournalEntry = {
          id: generateId('tj'),
          refNo,
          tankId: input.tankId,
          stationId: tank?.stationId ?? s.stations[0].id,
          entryDateTime: input.entryDateTime,
          openingBalanceLitres: round2(input.openingBalanceLitres),
          receiptLitres: round2(input.receiptLitres),
          dispensingLitres: round2(input.dispensingLitres),
          adjustmentLitres: round2(input.adjustmentLitres),
          closingEstimateLitres,
          recordedDipLitres: round2(input.recordedDipLitres),
          varianceLitres,
          reviewerName: input.reviewerName,
          reviewerRole: s.activeRole,
          status: exceedsTol ? 'pending_review' : 'approved',
          note: input.note,
          revision: 1,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };

        set((prev) => ({
          tankJournal: [entry, ...prev.tankJournal],
          tanks: prev.tanks.map((t) =>
            t.id === input.tankId
              ? {
                  ...t,
                  lastDipLitres: entry.recordedDipLitres,
                  lastDipAt: entry.entryDateTime,
                  currentBalanceLitres: entry.closingEstimateLitres,
                  updatedAt: nowISO(),
                }
              : t
          ),
          activityLog: [
            makeActivity(
              prev,
              'tanks',
              exceedsTol ? 'Dip Variance Flagged' : 'Tank Journal Logged',
              entry.refNo,
              `Recorded manual dip ${entry.recordedDipLitres} L on ${tank?.code ?? 'Tank'} (variance: ${varianceLitres} L).`,
              exceedsTol ? 'warning' : 'success',
              entry.id
            ),
            ...prev.activityLog,
          ].slice(0, 100),
        }));
        return entry;
      },

      reviewTankJournalEntry: (id, status, note) =>
        set((s) => {
          const target = s.tankJournal.find((e) => e.id === id);
          if (!target) return s;
          return {
            tankJournal: s.tankJournal.map((e) =>
              e.id === id ? { ...e, status, note: note ? `${e.note} | Review: ${note}` : e.note, updatedAt: nowISO() } : e
            ),
            activityLog: [
              makeActivity(s, 'tanks', `Journal ${status === 'approved' ? 'Approved' : 'Rejected'}`, target.refNo, `Manager marked ${target.refNo} as ${status}.`, status === 'approved' ? 'success' : 'warning', id),
              ...s.activityLog,
            ].slice(0, 100),
          };
        }),

      addSupplier: (data) => {
        const sup: Supplier = { ...data, id: generateId('sup'), createdAt: nowISO() };
        set((s) => ({
          suppliers: [sup, ...s.suppliers],
          activityLog: [makeActivity(s, 'deliveries', 'Supplier Added', sup.code, `Added supplier ${sup.name}.`, 'success', sup.id), ...s.activityLog].slice(0, 100),
        }));
        return sup;
      },

      addDelivery: (input) => {
        const s = get();
        const refNo = generateRefNo(s.settings.numbering.deliveryPrefix, s.deliveries.length);
        const totalAmountInr = round2(input.receivedLitres * input.purchasePricePerLitre);
        const delivery: FuelDelivery = {
          ...input,
          id: generateId('del'),
          refNo,
          totalAmountInr,
          stockPosted: false,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((prev) => ({
          deliveries: [delivery, ...prev.deliveries],
          activityLog: [makeActivity(prev, 'deliveries', 'Delivery Logged', delivery.refNo, `Recorded ${delivery.receivedLitres.toLocaleString('en-IN')} L delivery (${delivery.status}).`, 'info', delivery.id), ...prev.activityLog].slice(0, 100),
        }));
        return delivery;
      },

      approveDelivery: (id) => {
        const s = get();
        const delivery = s.deliveries.find((d) => d.id === id);
        if (!delivery) return { ok: false, error: 'Delivery record not found.' };
        if (delivery.stockPosted) return { ok: false, error: 'Stock for this delivery has already been posted.' };

        const tank = s.tanks.find((t) => t.id === delivery.tankId);
        if (!tank) return { ok: false, error: 'Target tank not found.' };

        const newBalance = round2(tank.currentBalanceLitres + delivery.receivedLitres);
        if (newBalance > tank.capacityLitres) {
          return {
            ok: false,
            error: `Exceeds tank ${tank.code} capacity (${tank.capacityLitres.toLocaleString('en-IN')} L). Projected balance: ${newBalance.toLocaleString('en-IN')} L.`,
          };
        }

        const isPartial = delivery.receivedLitres < delivery.orderedLitres;
        const actor = s.staff.find((st) => st.role === s.activeRole)?.name || ROLE_LABELS[s.activeRole];
        const journalRef = generateRefNo(s.settings.numbering.journalPrefix, s.tankJournal.length);
        const journalEntry: TankJournalEntry = {
          id: generateId('tj'),
          refNo: journalRef,
          tankId: tank.id,
          stationId: tank.stationId,
          entryDateTime: nowISO(),
          openingBalanceLitres: tank.currentBalanceLitres,
          receiptLitres: delivery.receivedLitres,
          dispensingLitres: 0,
          adjustmentLitres: 0,
          closingEstimateLitres: newBalance,
          recordedDipLitres: newBalance,
          varianceLitres: 0,
          reviewerName: actor,
          reviewerRole: s.activeRole,
          status: 'approved',
          note: `Auto-created from approved delivery ${delivery.refNo}.`,
          sourceDeliveryId: delivery.id,
          revision: 1,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };

        set((prev) => ({
          deliveries: prev.deliveries.map((d) =>
            d.id === id
              ? { ...d, status: isPartial ? 'partial' : 'approved', stockPosted: true, reviewedBy: actor, reviewedAt: nowISO(), updatedAt: nowISO() }
              : d
          ),
          tanks: prev.tanks.map((t) =>
            t.id === tank.id ? { ...t, currentBalanceLitres: newBalance, updatedAt: nowISO() } : t
          ),
          suppliers: prev.suppliers.map((sup) =>
            sup.id === delivery.supplierId
              ? { ...sup, ledgerBalanceInr: round2(sup.ledgerBalanceInr + delivery.totalAmountInr) }
              : sup
          ),
          tankJournal: [journalEntry, ...prev.tankJournal],
          activityLog: [
            makeActivity(prev, 'deliveries', isPartial ? 'Partial Delivery Approved' : 'Delivery Approved & Posted', delivery.refNo, `Added ${delivery.receivedLitres.toLocaleString('en-IN')} L to ${tank.code} and updated supplier ledger (+₹${delivery.totalAmountInr.toLocaleString('en-IN')}).`, 'success', delivery.id),
            ...prev.activityLog,
          ].slice(0, 100),
        }));

        return { ok: true };
      },

      rejectDelivery: (id, reason) =>
        set((s) => {
          const target = s.deliveries.find((d) => d.id === id);
          if (!target) return s;
          return {
            deliveries: s.deliveries.map((d) =>
              d.id === id ? { ...d, status: 'rejected', note: `${d.note} | Rejected: ${reason}`, updatedAt: nowISO() } : d
            ),
            activityLog: [makeActivity(s, 'deliveries', 'Delivery Rejected', target.refNo, `Rejected ${target.refNo}: ${reason}`, 'warning', id), ...s.activityLog].slice(0, 100),
          };
        }),

      createShift: (input) => {
        const s = get();
        const refNo = generateRefNo(s.settings.numbering.shiftPrefix, s.shifts.length);
        const shift: ShiftRecord = {
          id: generateId('shf'),
          refNo,
          stationId: input.stationId,
          shiftLabel: input.shiftLabel,
          shiftDate: input.shiftDate,
          startTime: input.startTime,
          endTime: input.endTime,
          supervisorId: input.supervisorId,
          status: 'open',
          expectedSalesInr: 0,
          expectedLitres: 0,
          cashCountedInr: 0,
          nonCashTotalInr: 0,
          creditTotalInr: 0,
          differenceInr: 0,
          note: input.note,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((prev) => ({
          shifts: [shift, ...prev.shifts],
          activityLog: [makeActivity(prev, 'shifts', 'Shift Opened', shift.refNo, `Opened ${shift.shiftLabel} on ${shift.shiftDate}.`, 'info', shift.id), ...prev.activityLog].slice(0, 100),
        }));
        return shift;
      },

      updateShiftCashCount: (shiftId, cashCountedInr, note) =>
        set((s) => ({
          shifts: s.shifts.map((sh) => {
            if (sh.id !== shiftId) return sh;
            const updated = { ...sh, cashCountedInr: round2(cashCountedInr), note: note ?? sh.note };
            return recomputeShift(updated, s.nozzleReadings, s.payments);
          }),
        })),

      submitShiftForReview: (shiftId) =>
        set((s) => {
          const target = s.shifts.find((sh) => sh.id === shiftId);
          if (!target) return s;
          return {
            shifts: s.shifts.map((sh) =>
              sh.id === shiftId ? { ...recomputeShift(sh, s.nozzleReadings, s.payments), status: 'awaiting_review' } : sh
            ),
            activityLog: [makeActivity(s, 'shifts', 'Shift Submitted for Review', target.refNo, `${target.refNo} submitted for close approval.`, 'info', shiftId), ...s.activityLog].slice(0, 100),
          };
        }),

      approveAndCloseShift: (shiftId) => {
        const s = get();
        const shift = s.shifts.find((sh) => sh.id === shiftId);
        if (!shift) return { ok: false, error: 'Shift not found.' };

        const pendingAnomalies = s.nozzleReadings.filter(
          (r) => r.shiftId === shiftId && r.status === 'anomaly_review'
        );
        if (pendingAnomalies.length > 0 && s.settings.requireApprovalForReset) {
          return {
            ok: false,
            error: `${pendingAnomalies.length} nozzle reading(s) have unreviewed reset anomalies. Resolve them before closing.`,
          };
        }

        const actor = s.staff.find((st) => st.role === s.activeRole)?.name || ROLE_LABELS[s.activeRole];
        const recomputed = recomputeShift(shift, s.nozzleReadings, s.payments);

        set((prev) => ({
          shifts: prev.shifts.map((sh) =>
            sh.id === shiftId
              ? { ...recomputed, status: 'closed', approvedBy: actor, closedAt: nowISO(), updatedAt: nowISO() }
              : sh
          ),
          nozzleReadings: prev.nozzleReadings.map((r) =>
            r.shiftId === shiftId && (r.status === 'draft' || r.status === 'recorded')
              ? { ...r, status: 'approved', reviewedBy: actor, updatedAt: nowISO() }
              : r
          ),
          payments: prev.payments.map((p) =>
            p.shiftId === shiftId && p.status === 'recorded'
              ? { ...p, status: 'verified', updatedAt: nowISO() }
              : p
          ),
          activityLog: [
            makeActivity(prev, 'shifts', 'Shift Closed & Reconciled', shift.refNo, `Closed ${shift.refNo}. Expected ₹${recomputed.expectedSalesInr.toLocaleString('en-IN')}, variance ₹${recomputed.differenceInr.toLocaleString('en-IN')}.`, 'success', shift.id),
            ...prev.activityLog,
          ].slice(0, 100),
        }));

        return { ok: true };
      },

      reverseShift: (shiftId, reason) =>
        set((s) => {
          const shift = s.shifts.find((sh) => sh.id === shiftId);
          if (!shift) return s;
          const actor = s.staff.find((st) => st.role === s.activeRole)?.name || ROLE_LABELS[s.activeRole];
          return {
            shifts: s.shifts.map((sh) =>
              sh.id === shiftId
                ? { ...sh, status: 'reversed', reversedBy: actor, reversedAt: nowISO(), reversalReason: reason, updatedAt: nowISO() }
                : sh
            ),
            activityLog: [makeActivity(s, 'shifts', 'Shift Reversed', shift.refNo, `Reversed ${shift.refNo}. Reason: ${reason}. Historical records preserved.`, 'error', shiftId), ...s.activityLog].slice(0, 100),
          };
        }),

      addNozzleReading: (input) => {
        const s = get();
        const shift = s.shifts.find((sh) => sh.id === input.shiftId);
        const nozzle = s.nozzles.find((n) => n.id === input.nozzleId);
        const fuel = s.fuelTypes.find((f) => f.id === nozzle?.fuelTypeId);
        if (!shift || !nozzle || !fuel) {
          return { ok: false, error: 'Linked shift, nozzle, or fuel type not found.' };
        }
        if (shift.status === 'closed' || shift.status === 'reversed') {
          return { ok: false, error: 'Cannot add readings to a closed or reversed shift.' };
        }

        const calc = calculateNozzleSale(
          input.openingMeter,
          input.closingMeter,
          fuel.currentSaleRate,
          input.adjustmentLitres,
          input.resetFlag
        );

        if (calc.requiresResetReview) {
          return {
            ok: false,
            error: 'Closing meter is below opening meter. Tick "Meter Reset / Anomaly" and provide a reason for review.',
          };
        }

        const refNo = generateRefNo(s.settings.numbering.readingPrefix, s.nozzleReadings.length);
        const reading: NozzleReading = {
          id: generateId('nr'),
          refNo,
          shiftId: input.shiftId,
          stationId: nozzle.stationId,
          nozzleId: nozzle.id,
          tankId: nozzle.tankId,
          fuelTypeId: nozzle.fuelTypeId,
          attendantId: input.attendantId,
          openingMeter: input.openingMeter,
          closingMeter: input.closingMeter,
          recordedLitres: calc.recordedLitres,
          saleRateSnapshot: fuel.currentSaleRate,
          grossAmountInr: calc.grossAmountInr,
          adjustmentLitres: input.adjustmentLitres,
          netAmountInr: calc.netAmountInr,
          resetFlag: input.resetFlag,
          resetReason: input.resetReason,
          anomalyNote: calc.hasNegativeDelta ? 'Closing meter < opening meter (reset review required).' : input.anomalyNote,
          status: calc.hasNegativeDelta || input.resetFlag ? 'anomaly_review' : 'recorded',
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };

        set((prev) => {
          const nextReadings = [reading, ...prev.nozzleReadings];
          return {
            nozzleReadings: nextReadings,
            nozzles: prev.nozzles.map((n) =>
              n.id === nozzle.id && !calc.hasNegativeDelta
                ? { ...n, lastMeterReading: input.closingMeter, updatedAt: nowISO() }
                : n
            ),
            tanks: prev.tanks.map((t) =>
              t.id === nozzle.tankId && calc.recordedLitres > 0
                ? { ...t, currentBalanceLitres: Math.max(0, round2(t.currentBalanceLitres - calc.recordedLitres)), updatedAt: nowISO() }
                : t
            ),
            shifts: prev.shifts.map((sh) =>
              sh.id === shift.id ? recomputeShift(sh, nextReadings, prev.payments) : sh
            ),
            activityLog: [
              makeActivity(
                prev,
                'sales',
                reading.status === 'anomaly_review' ? 'Reset Anomaly Flagged' : 'Nozzle Reading Recorded',
                reading.refNo,
                `${nozzle.code}: ${reading.recordedLitres} ${fuel.unit} @ ₹${fuel.currentSaleRate} = ₹${reading.netAmountInr.toLocaleString('en-IN')}.`,
                reading.status === 'anomaly_review' ? 'warning' : 'success',
                reading.id
              ),
              ...prev.activityLog,
            ].slice(0, 100),
          };
        });

        return { ok: true, reading };
      },

      reviewNozzleReading: (id, decision, note) =>
        set((s) => {
          const target = s.nozzleReadings.find((r) => r.id === id);
          if (!target) return s;
          const actor = s.staff.find((st) => st.role === s.activeRole)?.name || ROLE_LABELS[s.activeRole];
          const nextReadings = s.nozzleReadings.map((r) =>
            r.id === id
              ? { ...r, status: decision, reviewedBy: actor, anomalyNote: note ? `${r.anomalyNote ?? ''} | ${note}` : r.anomalyNote, updatedAt: nowISO() }
              : r
          );
          return {
            nozzleReadings: nextReadings,
            shifts: s.shifts.map((sh) =>
              sh.id === target.shiftId ? recomputeShift(sh, nextReadings, s.payments) : sh
            ),
            activityLog: [makeActivity(s, 'sales', `Reading ${decision === 'approved' ? 'Approved' : 'Rejected'}`, target.refNo, `Reviewed ${target.refNo} as ${decision}.`, decision === 'approved' ? 'success' : 'warning', id), ...s.activityLog].slice(0, 100),
          };
        }),

      addCreditAccount: (data) => {
        const acct: CreditAccount = {
          ...data,
          id: generateId('cr'),
          outstandingInr: 0,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };
        set((s) => ({
          creditAccounts: [acct, ...s.creditAccounts],
          activityLog: [makeActivity(s, 'payments', 'Credit Account Created', acct.code, `Created fleet credit account ${acct.alias}.`, 'success', acct.id), ...s.activityLog].slice(0, 100),
        }));
        return acct;
      },

      updateCreditAccountStatus: (id, status) =>
        set((s) => ({
          creditAccounts: s.creditAccounts.map((c) => (c.id === id ? { ...c, status, updatedAt: nowISO() } : c)),
        })),

      addPaymentEntry: (input) => {
        const s = get();
        const shift = s.shifts.find((sh) => sh.id === input.shiftId);
        if (!shift) return { ok: false, error: 'Linked shift not found.' };
        if (input.amountInr <= 0) return { ok: false, error: 'Amount must be greater than zero.' };

        let creditAccount: CreditAccount | undefined;
        if (input.paymentMethod === 'fleet_credit' || input.paymentMethod === 'settlement') {
          if (!input.creditAccountId) {
            return { ok: false, error: 'Please select a fleet credit account.' };
          }
          creditAccount = s.creditAccounts.find((c) => c.id === input.creditAccountId);
          if (!creditAccount) return { ok: false, error: 'Selected credit account not found.' };

          if (input.paymentMethod === 'fleet_credit') {
            if (creditAccount.status === 'on_hold') {
              return { ok: false, error: `Credit account "${creditAccount.alias}" is currently on hold.` };
            }
            if (creditAccount.outstandingInr + input.amountInr > creditAccount.creditLimitInr) {
              return {
                ok: false,
                error: `Exceeds credit limit (₹${creditAccount.creditLimitInr.toLocaleString('en-IN')}). Available credit: ₹${(creditAccount.creditLimitInr - creditAccount.outstandingInr).toLocaleString('en-IN')}.`,
              };
            }
          }
        }

        const actor = s.staff.find((st) => st.role === s.activeRole)?.name || ROLE_LABELS[s.activeRole];
        const refNo = generateRefNo(s.settings.numbering.paymentPrefix, s.payments.length);
        const payment: PaymentEntry = {
          id: generateId('pay'),
          refNo,
          shiftId: shift.id,
          stationId: shift.stationId,
          paymentMethod: input.paymentMethod,
          amountInr: round2(input.amountInr),
          creditAccountId: input.creditAccountId,
          settlementDate: input.settlementDate,
          receiptRef: input.receiptRef,
          note: input.note,
          status: 'recorded',
          isLocalRecordOnly: true,
          createdBy: actor,
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };

        set((prev) => {
          const nextPayments = [payment, ...prev.payments];
          return {
            payments: nextPayments,
            creditAccounts: prev.creditAccounts.map((c) => {
              if (c.id !== input.creditAccountId) return c;
              if (input.paymentMethod === 'fleet_credit') {
                return { ...c, outstandingInr: round2(c.outstandingInr + input.amountInr), updatedAt: nowISO() };
              }
              if (input.paymentMethod === 'settlement') {
                return { ...c, outstandingInr: Math.max(0, round2(c.outstandingInr - input.amountInr)), updatedAt: nowISO() };
              }
              return c;
            }),
            shifts: prev.shifts.map((sh) =>
              sh.id === shift.id ? recomputeShift(sh, prev.nozzleReadings, nextPayments) : sh
            ),
            activityLog: [
              makeActivity(prev, 'payments', 'Local Payment Recorded', payment.refNo, `Recorded ${payment.paymentMethod.replace('_', ' ')} entry of ₹${payment.amountInr.toLocaleString('en-IN')} (local demo label).`, 'success', payment.id),
              ...prev.activityLog,
            ].slice(0, 100),
          };
        });

        return { ok: true, payment };
      },

      verifyPayment: (id) =>
        set((s) => ({
          payments: s.payments.map((p) => (p.id === id ? { ...p, status: 'verified', updatedAt: nowISO() } : p)),
        })),

      reversePayment: (id) =>
        set((s) => {
          const target = s.payments.find((p) => p.id === id);
          if (!target || target.status === 'reversed') return s;
          const nextPayments = s.payments.map((p) =>
            p.id === id ? { ...p, status: 'reversed' as const, updatedAt: nowISO() } : p
          );
          return {
            payments: nextPayments,
            creditAccounts: s.creditAccounts.map((c) => {
              if (c.id !== target.creditAccountId) return c;
              if (target.paymentMethod === 'fleet_credit') {
                return { ...c, outstandingInr: Math.max(0, round2(c.outstandingInr - target.amountInr)), updatedAt: nowISO() };
              }
              if (target.paymentMethod === 'settlement') {
                return { ...c, outstandingInr: round2(c.outstandingInr + target.amountInr), updatedAt: nowISO() };
              }
              return c;
            }),
            shifts: s.shifts.map((sh) =>
              sh.id === target.shiftId ? recomputeShift(sh, s.nozzleReadings, nextPayments) : sh
            ),
            activityLog: [makeActivity(s, 'payments', 'Payment Reversed', target.refNo, `Reversed local payment ${target.refNo}.`, 'warning', id), ...s.activityLog].slice(0, 100),
          };
        }),

      updateSettings: (patch) =>
        set((s) => ({
          settings: { ...s.settings, ...patch },
          activityLog: [makeActivity(s, 'settings', 'Settings Updated', 'CONFIG', 'Updated business/operational settings.', 'info'), ...s.activityLog].slice(0, 100),
        })),

      importSnapshot: (snapshot) =>
        set({
          ...snapshot,
          toasts: [],
        }),

      resetDemoData: () => {
        const fresh = createSeedData();
        set({ ...fresh, toasts: [] });
      },

      getExportSnapshot: () => {
        const s = get();
        return {
          schemaVersion: s.schemaVersion,
          activeRole: s.activeRole,
          activeStationId: s.activeStationId,
          stations: s.stations,
          fuelTypes: s.fuelTypes,
          tanks: s.tanks,
          dispensers: s.dispensers,
          nozzles: s.nozzles,
          tankJournal: s.tankJournal,
          suppliers: s.suppliers,
          deliveries: s.deliveries,
          staff: s.staff,
          shifts: s.shifts,
          nozzleReadings: s.nozzleReadings,
          creditAccounts: s.creditAccounts,
          payments: s.payments,
          activityLog: s.activityLog,
          settings: s.settings,
        };
      },
    }),
    {
      name: 'leo_fuelmax_v1',
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        activeRole: state.activeRole,
        activeStationId: state.activeStationId,
        stations: state.stations,
        fuelTypes: state.fuelTypes,
        tanks: state.tanks,
        dispensers: state.dispensers,
        nozzles: state.nozzles,
        tankJournal: state.tankJournal,
        suppliers: state.suppliers,
        deliveries: state.deliveries,
        staff: state.staff,
        shifts: state.shifts,
        nozzleReadings: state.nozzleReadings,
        creditAccounts: state.creditAccounts,
        payments: state.payments,
        activityLog: state.activityLog,
        settings: state.settings,
      }),
    }
  )
);
