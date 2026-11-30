export type AppointmentType =
  | 'VA' // Voluntary Administration (Part 5.3A)
  | 'RECEIVERSHIP' // Receivership & Management (Part 5.2)
  | 'CVL' // Creditors' Voluntary Liquidation (Part 5.5)
  | 'COURT_LIQ' // Court Liquidation (Part 5.4)
  | 'DOCA' // Deed of Company Arrangement (Part 5.3A Div 10)
  | 'SBR'; // Small Business Restructuring (Part 5.3B)

export type AustralianState = 'NSW' | 'VIC' | 'QLD' | 'WA' | 'SA' | 'TAS' | 'ACT' | 'NT';

export interface Appointee {
  id: string;
  fullName: string;
  roleTitle: string;
  registeredLiquidatorNumber: string;
  firmName: string;
}

export interface LeasedPropertyNotice {
  id: string;
  lessorName: string;
  propertyOrEquipmentDescription: string;
  siteAddress: string;
  monthlyRentExGst: number;
  decision: 'UNDETERMINED' | 'OCCUPY_AND_ADOPT' | 'FORM_509D_DISCLAIMED';
  noticeIssuedDate?: string;
  notes: string;
}

export interface Day1ChecklistItem {
  id: string;
  category:
    | 'Banks & Cash Sweep'
    | 'Premises, Locks & IT'
    | 'Insurance & Risk'
    | 'Utilities & Ransom Creditors'
    | 'Employees & Payroll'
    | 'ASIC & Statutory Notices';
  taskTitle: string;
  statutoryRef: string;
  slaWindow: 'Hour 0–2 (Immediate)' | 'Hour 2–6 (Day 1 AM/PM)' | 'Day 1 COB' | 'Business Day 2–5';
  siteLocation: string;
  assignee: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
  completedAt?: string;
  auditNotes: string;
}

export interface DebtorInvoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  issueDateTime: string; // ISO datetime
  dueDate: string;
  amountInclGst: number;
  collectedAmount: number;
  encumberedBy: 'FACTORING_FINANCIER' | 'CIRCULATING_ALLPAAP' | 'POST_APPOINTMENT_TRADING';
  disputedOrBadDebtAllowance: number;
  notes: string;
}

export interface StraddlePayable {
  id: string;
  supplierName: string;
  supplierAbn: string;
  invoiceNumber: string;
  category:
    | 'Electricity & Gas'
    | 'Commercial Rent & Outgoings'
    | 'Software & Cloud IT Hosting'
    | 'Payroll & Subcontractors'
    | 'Logistics & Freight'
    | 'Trade Raw Materials';
  billingStartDateTime: string; // ISO datetime
  billingEndDateTime: string; // ISO datetime
  totalAmountExGst: number;
  gstAmount: number;
  totalAmountInclGst: number;
  proRataBasis: 'HOURLY' | 'DAILY';
  isRansomCreditor: boolean;
  pushedToPodAndCashflow: boolean;
  notes: string;
}

export type PoApprovalTier =
  | 'ANALYST_DRAFT'
  | 'MANAGER_LIMIT_5K'
  | 'APPOINTEE_PARTNER_UNLIMITED';

export type PoStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED_ISSUED'
  | 'INVOICED'
  | 'PAID'
  | 'CANCELLED';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  supplierAbn: string;
  category: string;
  description: string;
  siteLocation: string;
  requestedBy: string;
  createdAt: string;
  requiredApprovalTier: PoApprovalTier;
  approvedBy?: string;
  approvedAt?: string;
  status: PoStatus;
  committedAmountExGst: number;
  gstAmount: number;
  committedAmountInclGst: number;
  invoicedAmountInclGst: number;
  paidAmountInclGst: number;
  includeS443ADisclaimer: boolean;
}

export type AsicCashbookCategory =
  | 'Asset Realisations - Non-Circulating (Fixed/PMSI)'
  | 'Asset Realisations - Circulating (Debtors/Stock)'
  | 'Trading Receipts (Post-Appointment Sales)'
  | 'Pre-Appointment Bank Sweep'
  | 'Secured Creditor / FEG Advance Received'
  | 'Trading Payments - Direct Cost of Sales (POs)'
  | 'Trading Payments - Post-Appointment Wages & Super'
  | 'Trading Payments - Rent, Utilities & IT'
  | 'Asset Preservation, Insurance & Locksmiths'
  | 'Appointee Remuneration & Legal Disbursements'
  | 'Secured Creditor Distribution'
  | 'Priority / Unsecured Dividend Distribution';

export interface CashbookEntry {
  id: string;
  date: string;
  reference: string;
  partyName: string;
  description: string;
  type: 'RECEIPT' | 'PAYMENT';
  asicCategory: AsicCashbookCategory;
  amountExGst: number;
  gstAmount: number;
  amountInclGst: number;
  linkedPoNumber?: string;
}

export interface CashflowWeek {
  weekNumber: number;
  weekEndingDate: string;
  forecastTradingReceipts: number;
  forecastAssetRealisations: number;
  forecastDebtorCollections: number;
  forecastPayrollAndSuper: number;
  forecastSupplierPos: number;
  forecastRentAndUtilities: number;
  forecastInsuranceAndSecurity: number;
  forecastProfessionalFees: number;
  notes: string;
}

export interface EmployeeRecord {
  id: string;
  fullName: string;
  role: string;
  isExcludedEmployee: boolean; // Director, Spouse, or Relative under s556(2)
  employmentStartDate: string;
  cutoffOrTerminationDate: string;
  day1Status: 'RETAINED_TRADING_ON' | 'TERMINATED_DAY_1' | 'STOOD_DOWN';
  baseWeeklyWage: number;
  standardWeeklyHours: number;
  unpaidWagesHours: number;
  unpaidCommissions: number;
  unpaidSuperArrears: number; // Plus SGC nominal interest component
  accruedAnnualLeaveHours: number;
  leaveLoadingPct: number; // e.g., 17.5%
  accruedLslWeeks: number;
  pilonWeeks: number;
  redundancyWeeks: number;
}

export type StockBucket =
  | 'UNENCUMBERED'
  | 'ROT_PMSI_CLAIMED'
  | 'CONSIGNMENT_3RD_PARTY'
  | 'WIP';

export interface StockItem {
  id: string;
  sku: string;
  description: string;
  siteLocation: string;
  quantity: number;
  unitCost: number;
  bookValue: number;
  estimatedRealizableValue: number;
  bucket: StockBucket;
  // WIP specific
  wipCostToComplete: number;
  wipFinishedSaleValue: number;
  // ROT / PPSR specific legal validity tests (PPSA 2009 & s588FL Corporations Act)
  supplierClaimingRot?: string;
  ppsrRegistrationNumber?: string;
  unpaidInvoiceAmount: number;
  rotSignedAgreementPriorToSupply: boolean;
  rotPpsrRegisteredBeforeDeliveryS62: boolean; // s62(2)(b) PPSA inventory PMSI timing
  rotPpsrRegisteredWithin20BusDaysS588FL: boolean; // s588FL Corporations Act / s267 PPSA vesting
  rotGoodsIdentifiableToUnpaidInvoices: boolean;
  rotGoodsNotCommingledIntoManufacturing: boolean;
  adjudicationOverride: 'AUTO' | 'FORCE_ADMIT_ROT' | 'FORCE_REJECT_VESTED';
  inspectionNotes: string;
}

export interface FixedAssetItem {
  id: string;
  assetTag: string;
  description: string;
  category:
    | 'Plant & Manufacturing Machinery'
    | 'Motor Vehicle (Serial/VIN Required)'
    | 'IT, Servers & Office Equipment'
    | 'Land & Real Property';
  serialOrVin: string;
  siteLocation: string;
  bookValue: number;
  forcedSaleAuctionValue: number;
  goingConcernValue: number;
  securityType: 'UNENCUMBERED' | 'PMSI_CHATTEL_MORTGAGE_LEASE' | 'ALLPAAP_CIRCULATING_OR_FIXED';
  financierName: string;
  ppsrRegistrationNumber: string;
  securityAgreementDate: string;
  ppsrRegistrationDate: string;
  ppsrRegisteredWithin20BusDaysS588FL: boolean;
  ppsrWithin15BusDaysForPmsiS62: boolean;
  ppsrSerialVinExactMatchS164: boolean; // s164/165 PPSA serial defect check for Motor Vehicles
  amountOwingToFinancier: number;
  insuredOnIpOpenCover: boolean;
  insurancePolicyRef: string;
}

export type CreditorClass =
  | 'SECURED_PMSI'
  | 'SECURED_ALLPAAP'
  | 'PRIORITY_EMPLOYEE'
  | 'UNSECURED_TRADE'
  | 'STATUTORY_ATO_SRO'
  | 'RELATED_PARTY';

export type PodAdjudicationStatus =
  | 'PENDING_REVIEW'
  | 'ADMITTED_IN_FULL'
  | 'ADMITTED_PARTIAL'
  | 'ADMITTED_VOTING_ONLY_1_DOLLAR'
  | 'REJECTED';

export interface CreditorClaim {
  id: string;
  creditorName: string;
  abn: string;
  emailOrContact: string;
  creditorClass: CreditorClass;
  isRelatedParty: boolean;
  source:
    | 'MANUAL_POD'
    | 'AUTO_STRADDLE_SPLIT'
    | 'AUTO_REJECTED_ROT'
    | 'AUTO_EXCLUDED_EMPLOYEE_SPILLOVER';
  claimedAmount: number;
  admittedAmountForDividend: number;
  admittedAmountForVoting: number;
  adjudicationStatus: PodAdjudicationStatus;
  adjudicationNotes: string;
  proxyStatus: 'CHAIRPERSON_GENERAL' | 'CHAIRPERSON_DIRECTED' | 'IN_PERSON_OR_NOMINEE' | 'NOT_VOTING';
  voteDirection: 'FOR_RESOLUTION' | 'AGAINST_RESOLUTION' | 'ABSTAIN';
}

export interface InsolvencyIndicator {
  id: string;
  code: string;
  indicatorTitle: string;
  legalAuthority: string; // e.g. ASIC v Plymin (2003) 46 ACSR 126
  isObserved: boolean;
  dateFirstObserved: string;
  evidenceSummary: string;
  weightScore: number; // 1 to 10
}

export type PreferenceFlag =
  | 'ROUND_SUM_PAYMENT'
  | 'PAYMENT_PLAN_INSTALMENT'
  | 'COD_OR_STOP_SUPPLY_PRESSURE'
  | 'STATUTORY_DEMAND_OR_LEGAL_THREAT'
  | 'DISHONOURED_PAYMENT_REPLACEMENT'
  | 'RELATED_PARTY_REDUCTION';

export interface PreferenceTransaction {
  id: string;
  paymentDate: string;
  creditorName: string;
  isRelatedParty: boolean;
  invoiceReference: string;
  amountPaid: number;
  isContinuingBusinessRelationship: boolean; // Running account defence s588FA(3)
  runningAccountOpeningBalanceAtRelationBack: number;
  runningAccountPeakIndebtedness: number; // Historical note (abolished in Bryant v Badenoch [2023] HCA 2)
  runningAccountClosingBalanceAtAppointment: number;
  flags: PreferenceFlag[];
  goodFaithDefenceRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  liquidatorAction: 'DEMAND_LETTER_ISSUED' | 'UNDER_INVESTIGATION' | 'RUNNING_ACCOUNT_PROTECTED';
}

export interface Engagement {
  id: string;
  companyName: string;
  tradingName: string;
  acn: string;
  abn: string;
  industry: string;
  appointmentType: AppointmentType;
  previousAppointmentType?: AppointmentType;
  transitionDate?: string;
  appointmentDateTime: string; // Exact ISO Date/Time e.g. 2026-11-30T14:15
  relationBackDate: string; // e.g. 2026-11-30
  state: AustralianState;
  appointingParty: string;
  appointees: Appointee[];
  // Banking & Float
  preAppointmentBankName: string;
  preAppointmentFrozenBalance: number;
  postAppointmentAccountName: string;
  postAppointmentBsb: string;
  postAppointmentAccountNumber: string;
  allpaapSecuredBankName: string;
  allpaapTotalDebtClaimed: number;
  allpaapRegistrationValid: boolean;
  // Statutory Caps & EOS Assumptions
  fegMaxWeeklyWage: number; // e.g. $2,755
  s556ExcludedWageSuperCap: number; // $2,000 under s556(1A)
  s556ExcludedLeaveCap: number; // $1,500 under s556(1B)
  estimatedRealisationCostPct: number; // e.g. 8% auction/agent commission
  ipRemunerationLiquidationScenario: number;
  ipRemunerationVaOrDocaScenario: number;
  docaProponentName: string;
  docaFundContribution: number;
  docaExcludesRelatedPartyCreditors: boolean;
  // Pillar Collections
  day1Checklist: Day1ChecklistItem[];
  leasedProperties: LeasedPropertyNotice[];
  debtors: DebtorInvoice[];
  straddlePayables: StraddlePayable[];
  purchaseOrders: PurchaseOrder[];
  cashbook: CashbookEntry[];
  cashflowWeeks: CashflowWeek[];
  employees: EmployeeRecord[];
  stockItems: StockItem[];
  fixedAssets: FixedAssetItem[];
  creditorClaims: CreditorClaim[];
  insolvencyIndicators: InsolvencyIndicator[];
  preferenceTransactions: PreferenceTransaction[];
}
