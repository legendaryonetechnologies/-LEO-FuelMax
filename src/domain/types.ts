export type RoleKey =
  | 'station_manager'
  | 'shift_supervisor'
  | 'attendant'
  | 'fuel_inventory_clerk'
  | 'accountant';

export type PermissionAction =
  | 'read'
  | 'create'
  | 'update'
  | 'approve'
  | 'archive'
  | 'export'
  | 'configure'
  | 'reverse';

export type EquipmentStatus = 'active' | 'maintenance' | 'inactive' | 'archived';

export type FuelCategory = 'petrol' | 'diesel' | 'premium_petrol' | 'cng';

export type ReviewStatus = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'reversed' | 'archived';

export type DeliveryStatus = 'draft' | 'pending_review' | 'approved' | 'partial' | 'rejected' | 'reversed';

export type NozzleReadingStatus = 'draft' | 'recorded' | 'anomaly_review' | 'approved' | 'rejected' | 'reversed';

export type PaymentMethod = 'cash' | 'card' | 'upi' | 'fleet_credit' | 'settlement';

export type ShiftStatus = 'open' | 'awaiting_review' | 'closed' | 'reversed';

export interface Station {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  gstLabel: string;
  status: EquipmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FuelType {
  id: string;
  code: string;
  label: string;
  category: FuelCategory;
  unit: 'L' | 'kg';
  colorHex: string;
  currentSaleRate: number;
  defaultPurchaseRate: number;
  active: boolean;
  updatedAt: string;
}

export interface Tank {
  id: string;
  stationId: string;
  code: string;
  fuelTypeId: string;
  capacityLitres: number;
  currentBalanceLitres: number;
  reorderThresholdLitres: number;
  lastDipLitres?: number;
  lastDipAt?: string;
  status: EquipmentStatus;
  maintenanceNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface Dispenser {
  id: string;
  stationId: string;
  code: string;
  label: string;
  bayNumber: string;
  status: EquipmentStatus;
  maintenanceNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface Nozzle {
  id: string;
  stationId: string;
  dispenserId: string;
  tankId: string;
  code: string;
  fuelTypeId: string;
  lastMeterReading: number;
  status: EquipmentStatus;
  maintenanceNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface TankJournalEntry {
  id: string;
  refNo: string;
  tankId: string;
  stationId: string;
  entryDateTime: string;
  openingBalanceLitres: number;
  receiptLitres: number;
  dispensingLitres: number;
  adjustmentLitres: number;
  closingEstimateLitres: number;
  recordedDipLitres: number;
  varianceLitres: number;
  reviewerName: string;
  reviewerRole?: RoleKey;
  status: ReviewStatus;
  note: string;
  sourceDeliveryId?: string;
  sourceShiftId?: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactAlias: string;
  phone: string;
  city: string;
  ledgerBalanceInr: number;
  active: boolean;
  createdAt: string;
}

export interface FuelDelivery {
  id: string;
  refNo: string;
  stationId: string;
  supplierId: string;
  deliveryReference: string;
  invoiceNo: string;
  fuelTypeId: string;
  tankId: string;
  orderedLitres: number;
  receivedLitres: number;
  purchasePricePerLitre: number;
  totalAmountInr: number;
  receiptDate: string;
  status: DeliveryStatus;
  stockPosted: boolean;
  reviewedBy?: string;
  reviewedAt?: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffMember {
  id: string;
  code: string;
  name: string;
  role: RoleKey;
  stationId: string;
  phone: string;
  active: boolean;
}

export interface NozzleReading {
  id: string;
  refNo: string;
  shiftId: string;
  stationId: string;
  nozzleId: string;
  tankId: string;
  fuelTypeId: string;
  attendantId: string;
  openingMeter: number;
  closingMeter: number;
  recordedLitres: number;
  saleRateSnapshot: number;
  grossAmountInr: number;
  adjustmentLitres: number;
  netAmountInr: number;
  resetFlag: boolean;
  resetReason?: string;
  anomalyNote?: string;
  status: NozzleReadingStatus;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreditAccount {
  id: string;
  code: string;
  alias: string;
  contactPerson: string;
  phone: string;
  stationId: string;
  creditLimitInr: number;
  outstandingInr: number;
  dueDays: number;
  status: 'active' | 'on_hold' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntry {
  id: string;
  refNo: string;
  shiftId: string;
  stationId: string;
  paymentMethod: PaymentMethod;
  amountInr: number;
  creditAccountId?: string;
  settlementDate: string;
  receiptRef: string;
  note: string;
  status: 'recorded' | 'verified' | 'reversed';
  isLocalRecordOnly: true;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShiftRecord {
  id: string;
  refNo: string;
  stationId: string;
  shiftLabel: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  supervisorId: string;
  status: ShiftStatus;
  expectedSalesInr: number;
  expectedLitres: number;
  cashCountedInr: number;
  nonCashTotalInr: number;
  creditTotalInr: number;
  differenceInr: number;
  note: string;
  approvedBy?: string;
  closedAt?: string;
  reversedBy?: string;
  reversedAt?: string;
  reversalReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: RoleKey;
  module:
    | 'equipment'
    | 'tanks'
    | 'deliveries'
    | 'sales'
    | 'payments'
    | 'shifts'
    | 'settings'
    | 'system';
  action: string;
  entityRef: string;
  entityId?: string;
  detail: string;
  severity: 'info' | 'success' | 'warning' | 'error';
}

export interface NumberingConfig {
  journalPrefix: string;
  deliveryPrefix: string;
  readingPrefix: string;
  paymentPrefix: string;
  shiftPrefix: string;
}

export interface BusinessSettings {
  companyName: string;
  brandTagline: string;
  businessPhone: string;
  businessEmail: string;
  address: string;
  gstLabel: string;
  currencyCode: 'INR';
  currencySymbol: '₹';
  varianceToleranceLitres: number;
  cashVarianceToleranceInr: number;
  requireApprovalForReset: boolean;
  requireApprovalForDeliveryPost: boolean;
  workingHoursStart: string;
  workingHoursEnd: string;
  theme: 'light' | 'dark';
  numbering: NumberingConfig;
  printFooterNote: string;
}

export interface FuelMaxSnapshot {
  schemaVersion: number;
  activeRole: RoleKey;
  activeStationId: string; // 'all' or station.id
  stations: Station[];
  fuelTypes: FuelType[];
  tanks: Tank[];
  dispensers: Dispenser[];
  nozzles: Nozzle[];
  tankJournal: TankJournalEntry[];
  suppliers: Supplier[];
  deliveries: FuelDelivery[];
  staff: StaffMember[];
  shifts: ShiftRecord[];
  nozzleReadings: NozzleReading[];
  creditAccounts: CreditAccount[];
  payments: PaymentEntry[];
  activityLog: ActivityLogEntry[];
  settings: BusinessSettings;
}
