import type {
  AustralianState,
  CreditorClaim,
  DebtorInvoice,
  EmployeeRecord,
  Engagement,
  FixedAssetItem,
  PreferenceTransaction,
  StockItem,
  StraddlePayable,
} from '../types/insolvency';

// National + State Public Holidays (2026-2027 reference dates)
const PUBLIC_HOLIDAYS_BY_STATE: Record<AustralianState, string[]> = {
  NSW: [
    '2026-01-01', '2026-01-26', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-06-08', '2026-10-05', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  VIC: [
    '2026-01-01', '2026-01-26', '2026-03-09', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-06-08', '2026-11-03', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  QLD: [
    '2026-01-01', '2026-01-26', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-05-04', '2026-10-05', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  WA: [
    '2026-01-01', '2026-01-26', '2026-03-02', '2026-04-03', '2026-04-06', '2026-04-27',
    '2026-06-01', '2026-09-28', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  SA: [
    '2026-01-01', '2026-01-26', '2026-03-09', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-06-08', '2026-10-05', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  TAS: [
    '2026-01-01', '2026-01-26', '2026-03-09', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-06-08', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  ACT: [
    '2026-01-01', '2026-01-26', '2026-03-09', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-06-08', '2026-10-05', '2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26',
  ],
  NT: [
    '2026-01-01', '2026-01-26', '2026-04-03', '2026-04-06', '2026-04-25',
    '2026-05-04', '2026-06-08', '2026-08-03', '2026-12-25', '2026-12-28', '2027-01-01',
  ],
};

export function isAuBusinessDay(date: Date, state: AustralianState): boolean {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  const isoDate = date.toISOString().slice(0, 10);
  const holidays = PUBLIC_HOLIDAYS_BY_STATE[state] || [];
  return !holidays.includes(isoDate);
}

export function addAuBusinessDays(
  startDateIso: string,
  businessDaysToAdd: number,
  state: AustralianState
): string {
  const datePart = (startDateIso || '').slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return datePart || '2026-11-30';

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const current = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (Number.isNaN(current.getTime())) return datePart;

  const targetDays = Number.isFinite(businessDaysToAdd)
    ? Math.max(0, Math.min(365, Math.floor(businessDaysToAdd)))
    : 0;

  let added = 0;
  let guard = 0;
  while (added < targetDays && guard < 1000) {
    current.setUTCDate(current.getUTCDate() + 1);
    if (isAuBusinessDay(current, state)) {
      added += 1;
    }
    guard += 1;
  }
  return current.toISOString().slice(0, 10);
}

export interface StatutoryDeadlineItem {
  id: string;
  milestone: string;
  statutorySection: string;
  asicForm?: string;
  ruleDescription: string;
  dueDate: string;
  businessDaysRule: string;
  criticality: 'CRITICAL_PERSONAL_LIABILITY' | 'MANDATORY_STATUTORY' | 'MEETING_MILESTONE';
}

export function calculateStatutoryDeadlines(engagement: Engagement): StatutoryDeadlineItem[] {
  const apptDate = (engagement.appointmentDateTime || '2026-11-30').slice(0, 10);
  const state = engagement.state;
  const monthNum = Number(apptDate.slice(5, 7)); // 12 = December, 3 = March
  // Under s439A(5)(a), if VA starts in December or <25 business days before Good Friday, convening period is 25 business days
  const isExtendedConvening = monthNum === 12 || monthNum === 3;
  const conveningBusDays = isExtendedConvening ? 25 : 20;

  if (engagement.appointmentType === 'VA' || engagement.appointmentType === 'DOCA') {
    const conveningEndDate = addAuBusinessDays(apptDate, conveningBusDays, state);
    const secondMeetingMaxDate = addAuBusinessDays(conveningEndDate, 5, state);
    const docaExecutionMaxDate = addAuBusinessDays(secondMeetingMaxDate, 15, state);

    return [
      {
        id: 'dl-1',
        milestone: 'Lodge Notice of Appointment & Publish on ASIC Published Notices Website',
        statutorySection: 's450A(1)(a) & IPR 75-40',
        asicForm: 'Form 505 / PNW',
        ruleDescription: 'Must be lodged with ASIC by the end of the next business day after appointment.',
        dueDate: addAuBusinessDays(apptDate, 1, state),
        businessDaysRule: '+1 Business Day',
        criticality: 'MANDATORY_STATUTORY',
      },
      {
        id: 'dl-2',
        milestone: 'First Circular to Creditors, DIRRI & Notice of First Meeting',
        statutorySection: 's436E(3) & s436DA',
        asicForm: 'DIRRI + Form 529',
        ruleDescription: 'Dispatch Initial Notice, Declaration of Independence (DIRRI), and at least 5 business days notice of First Meeting.',
        dueDate: addAuBusinessDays(apptDate, 3, state),
        businessDaysRule: '+3 Business Days',
        criticality: 'MANDATORY_STATUTORY',
      },
      {
        id: 'dl-3',
        milestone: 'Notice Not to Exercise Property Rights (Disclaim Lease / Equipment)',
        statutorySection: 's443B(3) Corporations Act',
        asicForm: 'ASIC Form 509D',
        ruleDescription: 'STRICT PERSONAL LIABILITY CUTOFF: Administrator becomes personally liable for rent/lease payments from Day 6 unless Form 509D is given within 5 business days.',
        dueDate: addAuBusinessDays(apptDate, 5, state),
        businessDaysRule: '+5 Business Days (Strict)',
        criticality: 'CRITICAL_PERSONAL_LIABILITY',
      },
      {
        id: 'dl-4',
        milestone: 'Directors Submit ROCAP (Report on Company Activities and Property)',
        statutorySection: 's438B(2) Corporations Act',
        asicForm: 'ASIC Form 507',
        ruleDescription: 'Directors must deliver completed ROCAP to Administrator within 5 business days of receiving request.',
        dueDate: addAuBusinessDays(apptDate, 5, state),
        businessDaysRule: '+5 Business Days',
        criticality: 'MANDATORY_STATUTORY',
      },
      {
        id: 'dl-5',
        milestone: 'Hold First Meeting of Creditors (COI & Replacement Administrator Vote)',
        statutorySection: 's436E(2) Corporations Act',
        asicForm: 'Minutes Lodge +10BD',
        ruleDescription: 'Must be held within 8 business days after the administration begins.',
        dueDate: addAuBusinessDays(apptDate, 8, state),
        businessDaysRule: '+8 Business Days',
        criticality: 'MEETING_MILESTONE',
      },
      {
        id: 'dl-6',
        milestone: `Convening Period Ends — Issue s439A Report & Estimated Outcome Statement`,
        statutorySection: isExtendedConvening ? 's439A(5)(a) (Extended Holiday Rule)' : 's439A(5)(b) Corporations Act',
        asicForm: 's439A Report + EOS',
        ruleDescription: `Convening period is ${conveningBusDays} business days (${state} calendar). Report to Creditors and Notice of Second Meeting must be dispatched.`,
        dueDate: conveningEndDate,
        businessDaysRule: `+${conveningBusDays} Business Days`,
        criticality: 'MEETING_MILESTONE',
      },
      {
        id: 'dl-7',
        milestone: 'Hold Second (Watershed) Meeting of Creditors (DOCA vs Liquidation vs End VA)',
        statutorySection: 's439A(2) Corporations Act',
        asicForm: 'IPR 75-115 Poll',
        ruleDescription: 'Must be held within 5 business days before, or within 5 business days after, the end of the convening period.',
        dueDate: secondMeetingMaxDate,
        businessDaysRule: `Convening +5 Business Days`,
        criticality: 'MEETING_MILESTONE',
      },
      {
        id: 'dl-8',
        milestone: 'Deadline to Execute Deed of Company Arrangement (if DOCA Resolved)',
        statutorySection: 's444B(2) Corporations Act',
        asicForm: 'Form 509E',
        ruleDescription: 'Company must execute DOCA within 15 business days after the end of the Second Meeting, or automatically transitions to CVL under s446A.',
        dueDate: docaExecutionMaxDate,
        businessDaysRule: '2nd Meeting +15 Business Days',
        criticality: 'MANDATORY_STATUTORY',
      },
    ];
  }

  if (engagement.appointmentType === 'RECEIVERSHIP') {
    return [
      {
        id: 'dl-rec-1',
        milestone: 'Lodge Notice of Appointment of Receiver & Manager with ASIC',
        statutorySection: 's427(1) Corporations Act',
        asicForm: 'Form 505',
        ruleDescription: 'Must be lodged within 7 days and published on ASIC Published Notices Website.',
        dueDate: addAuBusinessDays(apptDate, 1, state),
        businessDaysRule: '+1 Business Day (Best Practice)',
        criticality: 'MANDATORY_STATUTORY',
      },
      {
        id: 'dl-rec-2',
        milestone: 'Serve Notice of Appointment on Company & Freeze Pre-Appt Accounts',
        statutorySection: 's428 & s429 Corporations Act',
        asicForm: 'Form 504 / s429',
        ruleDescription: 'Require directors to submit ROCAP (Form 507) within 10 business days; ensure "Receivers and Managers Appointed" appears on all public documents.',
        dueDate: addAuBusinessDays(apptDate, 2, state),
        businessDaysRule: '+2 Business Days',
        criticality: 'MANDATORY_STATUTORY',
      },
      {
        id: 'dl-rec-3',
        milestone: 'Section 419A Notice to Lessor Not to Exercise Property Rights',
        statutorySection: 's419A(3) Corporations Act',
        asicForm: 's419A Notice',
        ruleDescription: 'Controller/Receiver personal liability for rent begins 7 days after appointment unless notice is given or property vacated.',
        dueDate: addAuBusinessDays(apptDate, 5, state),
        businessDaysRule: 'Within 7 Calendar Days',
        criticality: 'CRITICAL_PERSONAL_LIABILITY',
      },
      {
        id: 'dl-rec-4',
        milestone: 'Directors Deliver ROCAP to Receiver & Receiver Comments to ASIC',
        statutorySection: 's429(2) Corporations Act',
        asicForm: 'Form 507',
        ruleDescription: 'Directors have 10 business days after notice to submit ROCAP; Receiver lodges within 1 month of receipt.',
        dueDate: addAuBusinessDays(apptDate, 10, state),
        businessDaysRule: '+10 Business Days',
        criticality: 'MANDATORY_STATUTORY',
      },
    ];
  }

  // CVL / COURT_LIQ / SBR
  return [
    {
      id: 'dl-liq-1',
      milestone: 'Lodge Notice of Appointment of Liquidator & Winding Up Resolution',
      statutorySection: 's491(2) & s537 Corporations Act',
      asicForm: 'Form 505 & Form 205',
      ruleDescription: 'Lodge resolution and appointment notice with ASIC and publish notice on PNW.',
      dueDate: addAuBusinessDays(apptDate, 1, state),
      businessDaysRule: '+1 Business Day',
      criticality: 'MANDATORY_STATUTORY',
    },
    {
      id: 'dl-liq-2',
      milestone: 'Disclaimer of Onerous Property / Leases to Avoid Personal Occupation Liability',
      statutorySection: 's568(1) Corporations Act',
      asicForm: 'Form 525',
      ruleDescription: 'Liquidator may disclaim onerous leases and unprofitable contracts at any time; prompt disclaimer avoids occupation claims.',
      dueDate: addAuBusinessDays(apptDate, 5, state),
      businessDaysRule: '+5 Business Days',
      criticality: 'CRITICAL_PERSONAL_LIABILITY',
    },
    {
      id: 'dl-liq-3',
      milestone: 'Directors Deliver ROCAP to Liquidator',
      statutorySection: 's497(4) / s475 Corporations Act',
      asicForm: 'Form 507',
      ruleDescription: 'Directors must submit ROCAP within 5–10 business days of liquidation commencement.',
      dueDate: addAuBusinessDays(apptDate, 7, state),
      businessDaysRule: '+7 Business Days',
      criticality: 'MANDATORY_STATUTORY',
    },
    {
      id: 'dl-liq-4',
      milestone: 'Dispatch Initial Information to Creditors & DIRRI',
      statutorySection: 's497(1) & IPR 70-30',
      asicForm: 'Initial Circular + DIRRI',
      ruleDescription: 'Must send initial notice, summary of affairs, and creditor rights within 10 business days (CVL) or 20 business days (Court).',
      dueDate: addAuBusinessDays(apptDate, 10, state),
      businessDaysRule: '+10 Business Days',
      criticality: 'MANDATORY_STATUTORY',
    },
    {
      id: 'dl-liq-5',
      milestone: 'Statutory Report to Creditors (3-Month Investigation & Dividend Report)',
      statutorySection: 'IPR 70-40 Insolvency Practice Rules',
      asicForm: 'IPR 70-40 Report',
      ruleDescription: 'Comprehensive report on assets, liabilities, voidable transactions (s588FE), insolvent trading (s588G), and likelihood of a dividend within 3 months.',
      dueDate: addAuBusinessDays(apptDate, 62, state),
      businessDaysRule: 'Within 3 Months (~62 BD)',
      criticality: 'MEETING_MILESTONE',
    },
  ];
}

// ---------------------------------------------------------------------------
// PILLAR 2: PRE vs POST CUT-OFF SPLITTER (AR & STRADDLE AP)
// ---------------------------------------------------------------------------
export interface StraddleSplitResult {
  totalDurationHours: number;
  preApptHours: number;
  postApptHours: number;
  preApptPct: number;
  postApptPct: number;
  preApptClaimInclGst: number;
  postApptLiabilityInclGst: number;
  preApptClaimExGst: number;
  postApptLiabilityExGst: number;
  statusLabel: '100% PRE-APPOINTMENT (FROZEN)' | 'STRADDLE PRO-RATA SPLIT' | '100% POST-APPOINTMENT (s443A)';
}

export function calculateStraddleSplit(
  invoice: StraddlePayable,
  appointmentDateTimeIso: string
): StraddleSplitResult {
  const apptMs = new Date(appointmentDateTimeIso).getTime();
  const startMs = new Date(invoice.billingStartDateTime).getTime();
  const endMs = new Date(invoice.billingEndDateTime).getTime();

  if (endMs <= startMs || Number.isNaN(apptMs) || Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return {
      totalDurationHours: 0,
      preApptHours: 0,
      postApptHours: 0,
      preApptPct: 100,
      postApptPct: 0,
      preApptClaimInclGst: invoice.totalAmountInclGst,
      postApptLiabilityInclGst: 0,
      preApptClaimExGst: invoice.totalAmountExGst,
      postApptLiabilityExGst: 0,
      statusLabel: '100% PRE-APPOINTMENT (FROZEN)',
    };
  }

  const totalHours = (endMs - startMs) / (1000 * 60 * 60);

  if (apptMs >= endMs) {
    return {
      totalDurationHours: totalHours,
      preApptHours: totalHours,
      postApptHours: 0,
      preApptPct: 100,
      postApptPct: 0,
      preApptClaimInclGst: invoice.totalAmountInclGst,
      postApptLiabilityInclGst: 0,
      preApptClaimExGst: invoice.totalAmountExGst,
      postApptLiabilityExGst: 0,
      statusLabel: '100% PRE-APPOINTMENT (FROZEN)',
    };
  }

  if (apptMs <= startMs) {
    return {
      totalDurationHours: totalHours,
      preApptHours: 0,
      postApptHours: totalHours,
      preApptPct: 0,
      postApptPct: 100,
      preApptClaimInclGst: 0,
      postApptLiabilityInclGst: invoice.totalAmountInclGst,
      preApptClaimExGst: 0,
      postApptLiabilityExGst: invoice.totalAmountExGst,
      statusLabel: '100% POST-APPOINTMENT (s443A)',
    };
  }

  let preApptHours = (apptMs - startMs) / (1000 * 60 * 60);
  if (invoice.proRataBasis === 'DAILY') {
    const totalDays = Math.max(1, Math.round(totalHours / 24));
    const preDays = Math.max(0, Math.min(totalDays, Math.floor(preApptHours / 24)));
    preApptHours = preDays * 24;
  }

  const postApptHours = Math.max(0, totalHours - preApptHours);
  const preRatio = preApptHours / totalHours;
  const postRatio = 1 - preRatio;

  const preIncl = Math.round(invoice.totalAmountInclGst * preRatio * 100) / 100;
  const postIncl = Math.round((invoice.totalAmountInclGst - preIncl) * 100) / 100;
  const preEx = Math.round(invoice.totalAmountExGst * preRatio * 100) / 100;
  const postEx = Math.round((invoice.totalAmountExGst - preEx) * 100) / 100;

  return {
    totalDurationHours: Math.round(totalHours * 10) / 10,
    preApptHours: Math.round(preApptHours * 10) / 10,
    postApptHours: Math.round(postApptHours * 10) / 10,
    preApptPct: Math.round(preRatio * 1000) / 10,
    postApptPct: Math.round(postRatio * 1000) / 10,
    preApptClaimInclGst: preIncl,
    postApptLiabilityInclGst: postIncl,
    preApptClaimExGst: preEx,
    postApptLiabilityExGst: postEx,
    statusLabel: 'STRADDLE PRO-RATA SPLIT',
  };
}

export function classifyDebtorCutOff(
  debtor: DebtorInvoice,
  appointmentDateTimeIso: string
): {
  isPreAppointment: boolean;
  netRealizableAmount: number;
  legalBucketLabel: string;
} {
  const apptMs = new Date(appointmentDateTimeIso).getTime();
  const issueMs = new Date(debtor.issueDateTime).getTime();
  const isPreAppointment = issueMs <= apptMs;
  const netRealizableAmount = Math.max(
    0,
    debtor.amountInclGst - debtor.collectedAmount - debtor.disputedOrBadDebtAllowance
  );

  let legalBucketLabel = 'Post-Appointment Trading Receivable (Administrator Trading Float)';
  if (isPreAppointment) {
    legalBucketLabel =
      debtor.encumberedBy === 'FACTORING_FINANCIER'
        ? 'Pre-Appointment Debtor — Encumbered by Factoring / Invoice Financier'
        : 'Pre-Appointment Debtor — Circulating Asset (Subject to s561 Employee Priority)';
  }

  return {
    isPreAppointment,
    netRealizableAmount,
    legalBucketLabel,
  };
}

// ---------------------------------------------------------------------------
// PILLAR 2: EMPLOYEE ENTITLEMENTS (s556(1)(e)/(g)/(h), s556(1A) Caps & FEG)
// ---------------------------------------------------------------------------
export interface EmployeeEntitlementBreakdown {
  employeeId: string;
  hourlyRate: number;
  // Raw accrued amounts
  rawWagesAndCommission: number;
  rawSuperArrears: number;
  rawAnnualLeaveInclLoading: number;
  rawLsl: number;
  rawPilon: number;
  rawRedundancy: number;
  rawTotalAccrued: number;
  // s556 Priority Admitted Amounts (after s556(1A)/(1B)/(1C) Excluded Employee caps)
  s556TierEWagesAndSuper: number;
  s556TierGLeaveAndLsl: number;
  s556TierHRetrenchmentAndPilon: number;
  s556TotalPriorityAdmitted: number;
  // Unsecured Spillover (for Excluded Employees exceeding $2,000 / $1,500 / $0 caps)
  unsecuredSpilloverClaim: number;
  // Fair Entitlements Guarantee (FEG Act 2012) Estimate
  fegEligibleTotal: number;
}

export function calculateEmployeeEntitlements(
  emp: EmployeeRecord,
  engagement: Engagement
): EmployeeEntitlementBreakdown {
  const hourlyRate =
    emp.standardWeeklyHours > 0 ? emp.baseWeeklyWage / emp.standardWeeklyHours : 0;

  const rawWagesAndCommission =
    Math.round((emp.unpaidWagesHours * hourlyRate + emp.unpaidCommissions) * 100) / 100;
  const rawSuperArrears = Math.round(emp.unpaidSuperArrears * 100) / 100;
  const rawAnnualLeaveInclLoading =
    Math.round(
      emp.accruedAnnualLeaveHours * hourlyRate * (1 + emp.leaveLoadingPct / 100) * 100
    ) / 100;
  const rawLsl = Math.round(emp.accruedLslWeeks * emp.baseWeeklyWage * 100) / 100;
  const rawPilon = Math.round(emp.pilonWeeks * emp.baseWeeklyWage * 100) / 100;
  const rawRedundancy = Math.round(emp.redundancyWeeks * emp.baseWeeklyWage * 100) / 100;

  const rawTierE = rawWagesAndCommission + rawSuperArrears;
  const rawTierG = rawAnnualLeaveInclLoading + rawLsl;
  const rawTierH = rawPilon + rawRedundancy;
  const rawTotalAccrued = rawTierE + rawTierG + rawTierH;

  let s556TierEWagesAndSuper = rawTierE;
  let s556TierGLeaveAndLsl = rawTierG;
  let s556TierHRetrenchmentAndPilon = rawTierH;

  if (emp.isExcludedEmployee) {
    // Corporations Act s556(1A), (1B), (1C):
    // Excluded employees (directors, spouses, relatives) are capped at:
    // - $2,000 for s556(1)(e) wages & superannuation
    // - $1,500 for s556(1)(g) leave of absence (annual leave + LSL)
    // - $0 for s556(1)(h) retrenchment / redundancy / PILON
    s556TierEWagesAndSuper = Math.min(rawTierE, engagement.s556ExcludedWageSuperCap);
    s556TierGLeaveAndLsl = Math.min(rawTierG, engagement.s556ExcludedLeaveCap);
    s556TierHRetrenchmentAndPilon = 0;
  }

  const s556TotalPriorityAdmitted =
    s556TierEWagesAndSuper + s556TierGLeaveAndLsl + s556TierHRetrenchmentAndPilon;
  const unsecuredSpilloverClaim =
    Math.round(Math.max(0, rawTotalAccrued - s556TotalPriorityAdmitted) * 100) / 100;

  // FEG Eligibility (FEG Act 2012):
  // - Excluded employees (directors/relatives) are strictly ineligible ($0).
  // - Superannuation is excluded from FEG (recovered via ATO SGC).
  // - Weekly wage rate is capped at FEG Maximum Weekly Wage ($2,755).
  let fegEligibleTotal = 0;
  if (!emp.isExcludedEmployee && emp.day1Status === 'TERMINATED_DAY_1') {
    const cappedWeeklyRate = Math.min(emp.baseWeeklyWage, engagement.fegMaxWeeklyWage);
    const wageCapRatio = emp.baseWeeklyWage > 0 ? cappedWeeklyRate / emp.baseWeeklyWage : 1;
    const fegWages = Math.min(rawWagesAndCommission * wageCapRatio, cappedWeeklyRate * 13);
    const fegLeave = rawTierG * wageCapRatio;
    const fegPilon = Math.min(emp.pilonWeeks, 5) * cappedWeeklyRate;
    const fegRedundancy = emp.redundancyWeeks * cappedWeeklyRate;
    fegEligibleTotal = Math.round((fegWages + fegLeave + fegPilon + fegRedundancy) * 100) / 100;
  }

  return {
    employeeId: emp.id,
    hourlyRate: Math.round(hourlyRate * 100) / 100,
    rawWagesAndCommission,
    rawSuperArrears,
    rawAnnualLeaveInclLoading,
    rawLsl,
    rawPilon,
    rawRedundancy,
    rawTotalAccrued: Math.round(rawTotalAccrued * 100) / 100,
    s556TierEWagesAndSuper: Math.round(s556TierEWagesAndSuper * 100) / 100,
    s556TierGLeaveAndLsl: Math.round(s556TierGLeaveAndLsl * 100) / 100,
    s556TierHRetrenchmentAndPilon: Math.round(s556TierHRetrenchmentAndPilon * 100) / 100,
    s556TotalPriorityAdmitted: Math.round(s556TotalPriorityAdmitted * 100) / 100,
    unsecuredSpilloverClaim,
    fegEligibleTotal,
  };
}

// ---------------------------------------------------------------------------
// PILLAR 3: PPSR & RETENTION OF TITLE (ROT) LEGAL VALIDITY ADJUDICATOR
// ---------------------------------------------------------------------------
export interface RotAdjudicationResult {
  isValidRot: boolean;
  verdictCode:
    | 'UNENCUMBERED_COMPANY_STOCK'
    | 'THIRD_PARTY_CONSIGNMENT_RETURN'
    | 'WIP_PROFITABLE_TO_COMPLETE'
    | 'WIP_ABANDON_UNPROFITABLE'
    | 'VALID_PMSI_ROT_ENCUMBERED'
    | 'INVALID_ROT_VESTED_IN_COMPANY';
  legalReasoning: string;
  freeCirculatingValueForEstate: number;
  unsecuredCreditorClaimGenerated: number;
}

export function adjudicateStockItem(item: StockItem): RotAdjudicationResult {
  if (item.bucket === 'UNENCUMBERED') {
    return {
      isValidRot: false,
      verdictCode: 'UNENCUMBERED_COMPANY_STOCK',
      legalReasoning: 'No PPSR ROT security interest claimed. Free circulating asset available for trading or realization.',
      freeCirculatingValueForEstate: item.estimatedRealizableValue,
      unsecuredCreditorClaimGenerated: 0,
    };
  }

  if (item.bucket === 'CONSIGNMENT_3RD_PARTY') {
    return {
      isValidRot: true,
      verdictCode: 'THIRD_PARTY_CONSIGNMENT_RETURN',
      legalReasoning: 'Bona fide third-party bailment / customer-owned goods (not commercial consignment vesting under s12(3) PPSA). Excluded from estate realizations.',
      freeCirculatingValueForEstate: 0,
      unsecuredCreditorClaimGenerated: 0,
    };
  }

  if (item.bucket === 'WIP') {
    const netMarginToComplete = item.wipFinishedSaleValue - item.wipCostToComplete;
    const isProfitable = netMarginToComplete > item.estimatedRealizableValue;
    return {
      isValidRot: false,
      verdictCode: isProfitable ? 'WIP_PROFITABLE_TO_COMPLETE' : 'WIP_ABANDON_UNPROFITABLE',
      legalReasoning: isProfitable
        ? `Spending $${item.wipCostToComplete.toLocaleString()} post-appointment unlocks $${item.wipFinishedSaleValue.toLocaleString()} finished value (Net uplift: +$${(netMarginToComplete - item.estimatedRealizableValue).toLocaleString()} vs scrap).`
        : `Cost to complete ($${item.wipCostToComplete.toLocaleString()}) exceeds net recovery uplift. Recommend selling as-is ($${item.estimatedRealizableValue.toLocaleString()}).`,
      freeCirculatingValueForEstate: isProfitable ? netMarginToComplete : item.estimatedRealizableValue,
      unsecuredCreditorClaimGenerated: 0,
    };
  }

  // ROT_PMSI_CLAIMED evaluation
  const defects: string[] = [];
  if (!item.rotSignedAgreementPriorToSupply) {
    defects.push('No signed security agreement / accepted ROT T&Cs prior to delivery (s20 PPSA)');
  }
  if (!item.rotPpsrRegisteredBeforeDeliveryS62) {
    defects.push('PPSR PMSI not registered prior to grantor obtaining possession of inventory (s62(2)(b) PPSA)');
  }
  if (!item.rotPpsrRegisteredWithin20BusDaysS588FL) {
    defects.push('Out-of-time registration (>20 business days after agreement & <6 months before appointment) — VESTS under s588FL Corporations Act / s267 PPSA');
  }
  if (!item.rotGoodsIdentifiableToUnpaidInvoices) {
    defects.push('Stock on hand cannot be matched by batch/serial to specific unpaid invoices');
  }
  if (!item.rotGoodsNotCommingledIntoManufacturing) {
    defects.push('Raw materials have been commingled/processed into manufactured goods');
  }

  let isValidRot = defects.length === 0;
  if (item.adjudicationOverride === 'FORCE_ADMIT_ROT') isValidRot = true;
  if (item.adjudicationOverride === 'FORCE_REJECT_VESTED') isValidRot = false;

  if (isValidRot) {
    const equityAfterPayingSupplier = Math.max(
      0,
      item.estimatedRealizableValue - item.unpaidInvoiceAmount
    );
    return {
      isValidRot: true,
      verdictCode: 'VALID_PMSI_ROT_ENCUMBERED',
      legalReasoning:
        'Perfected PMSI Inventory ROT under s62(2)(b) PPSA. IP must either return identifiable stock up to unpaid debt or pay supplier to unlock positive margin.',
      freeCirculatingValueForEstate: equityAfterPayingSupplier,
      unsecuredCreditorClaimGenerated: 0,
    };
  }

  return {
    isValidRot: false,
    verdictCode: 'INVALID_ROT_VESTED_IN_COMPANY',
    legalReasoning: `ROT Claim REJECTED (${defects.join('; ') || 'Manual override'}). Security interest vests in company under s267 PPSA / s588FL; stock becomes Free Circulating Asset and supplier becomes an Unsecured Creditor.`,
    freeCirculatingValueForEstate: item.estimatedRealizableValue,
    unsecuredCreditorClaimGenerated: item.unpaidInvoiceAmount,
  };
}

export interface FixedAssetPpsrVerdict {
  isValidSecurity: boolean;
  defectReason?: string;
  netEquityForcedSale: number;
  netEquityGoingConcern: number;
  recommendation: 'SELL_FOR_EQUITY' | 'HAND_BACK_DISCLAIM' | 'VESTED_FREE_ASSET';
}

export function adjudicateFixedAssetPpsr(asset: FixedAssetItem): FixedAssetPpsrVerdict {
  if (asset.securityType === 'UNENCUMBERED') {
    return {
      isValidSecurity: false,
      netEquityForcedSale: asset.forcedSaleAuctionValue,
      netEquityGoingConcern: asset.goingConcernValue,
      recommendation: 'SELL_FOR_EQUITY',
    };
  }

  const defects: string[] = [];
  if (!asset.ppsrRegisteredWithin20BusDaysS588FL) {
    defects.push('Registered outside 20 business days & within 6 months of appointment (Vests under s588FL Corporations Act)');
  }
  if (asset.securityType === 'PMSI_CHATTEL_MORTGAGE_LEASE' && !asset.ppsrWithin15BusDaysForPmsiS62) {
    defects.push('Equipment PMSI registered >15 business days after possession (Loses PMSI super-priority under s62(3)(b) PPSA)');
  }
  if (
    asset.category === 'Motor Vehicle (Serial/VIN Required)' &&
    !asset.ppsrSerialVinExactMatchS164
  ) {
    defects.push('Defective or missing 17-character VIN on PPSR serial-numbered registration (Seriously misleading defect under s164/165 PPSA)');
  }

  if (defects.length > 0) {
    return {
      isValidSecurity: false,
      defectReason: defects.join(' | '),
      netEquityForcedSale: asset.forcedSaleAuctionValue,
      netEquityGoingConcern: asset.goingConcernValue,
      recommendation: 'VESTED_FREE_ASSET',
    };
  }

  const netEquityForcedSale = asset.forcedSaleAuctionValue - asset.amountOwingToFinancier;
  const netEquityGoingConcern = asset.goingConcernValue - asset.amountOwingToFinancier;

  return {
    isValidSecurity: true,
    netEquityForcedSale,
    netEquityGoingConcern,
    recommendation: netEquityForcedSale > 0 ? 'SELL_FOR_EQUITY' : 'HAND_BACK_DISCLAIM',
  };
}

// ---------------------------------------------------------------------------
// PILLAR 5: IPR 75-115 DUAL MAJORITY POLL VOTING CALCULATOR
// ---------------------------------------------------------------------------
export interface PollVotingResult {
  totalVotingCreditorsCount: number;
  forCount: number;
  againstCount: number;
  abstainCount: number;
  totalVotingValue: number;
  forValue: number;
  againstValue: number;
  pctNumberFor: number;
  pctValueFor: number;
  relatedPartyForCount: number;
  relatedPartyForValue: number;
  outcome:
    | 'CARRIED_ON_VOICES_AND_POLL'
    | 'LOST_ON_POLL'
    | 'DEADLOCK_CHAIRPERSON_CASTING_VOTE_IPR_75_115';
  s600ARelatedPartyWarning: boolean;
}

export function calculateCreditorMeetingPoll(claims: CreditorClaim[]): PollVotingResult {
  const eligible = claims.filter(
    (c) =>
      c.adjudicationStatus !== 'REJECTED' &&
      c.adjudicationStatus !== 'PENDING_REVIEW' &&
      c.admittedAmountForVoting > 0 &&
      c.proxyStatus !== 'NOT_VOTING'
  );

  let forCount = 0;
  let againstCount = 0;
  let abstainCount = 0;
  let forValue = 0;
  let againstValue = 0;
  let relatedPartyForCount = 0;
  let relatedPartyForValue = 0;

  for (const c of eligible) {
    if (c.voteDirection === 'FOR_RESOLUTION') {
      forCount += 1;
      forValue += c.admittedAmountForVoting;
      if (c.isRelatedParty) {
        relatedPartyForCount += 1;
        relatedPartyForValue += c.admittedAmountForVoting;
      }
    } else if (c.voteDirection === 'AGAINST_RESOLUTION') {
      againstCount += 1;
      againstValue += c.admittedAmountForVoting;
    } else {
      abstainCount += 1;
    }
  }

  const activeVotersCount = forCount + againstCount;
  const activeVotingValue = forValue + againstValue;

  const pctNumberFor =
    activeVotersCount > 0 ? Math.round((forCount / activeVotersCount) * 1000) / 10 : 0;
  const pctValueFor =
    activeVotingValue > 0 ? Math.round((forValue / activeVotingValue) * 1000) / 10 : 0;

  const majorityInNumber = pctNumberFor > 50;
  const majorityInValue = pctValueFor > 50;

  let outcome: PollVotingResult['outcome'] = 'LOST_ON_POLL';
  if (majorityInNumber && majorityInValue) {
    outcome = 'CARRIED_ON_VOICES_AND_POLL';
  } else if (majorityInNumber !== majorityInValue) {
    outcome = 'DEADLOCK_CHAIRPERSON_CASTING_VOTE_IPR_75_115';
  }

  // Check if resolution only carried or deadlocked because of Related Party votes (s600A Corporations Act)
  const nonRelatedForCount = forCount - relatedPartyForCount;
  const nonRelatedForValue = forValue - relatedPartyForValue;
  const s600ARelatedPartyWarning =
    relatedPartyForCount > 0 &&
    (nonRelatedForCount <= againstCount || nonRelatedForValue <= againstValue);

  return {
    totalVotingCreditorsCount: activeVotersCount,
    forCount,
    againstCount,
    abstainCount,
    totalVotingValue: activeVotingValue,
    forValue,
    againstValue,
    pctNumberFor,
    pctValueFor,
    relatedPartyForCount,
    relatedPartyForValue,
    outcome,
    s600ARelatedPartyWarning,
  };
}

// ---------------------------------------------------------------------------
// PILLAR 5: POST-BADENOCH UNFAIR PREFERENCE (s588FA) FORENSICS
// ---------------------------------------------------------------------------
export interface PreferenceAnalysis {
  recoverablePreferenceAmount: number;
  methodologyUsed: 'STANDALONE_PAYMENTS_S588FA_1' | 'RUNNING_ACCOUNT_NET_REDUCTION_POST_BADENOCH';
  peakIndebtednessComparisonDelta: number;
}

export function analyzePreferenceTransaction(tx: PreferenceTransaction): PreferenceAnalysis {
  if (!tx.isContinuingBusinessRelationship) {
    return {
      recoverablePreferenceAmount: tx.amountPaid,
      methodologyUsed: 'STANDALONE_PAYMENTS_S588FA_1',
      peakIndebtednessComparisonDelta: 0,
    };
  }

  // Following Bryant v Badenoch Integrated Logging Pty Ltd [2023] HCA 2:
  // Peak indebtedness rule is abolished; running account preference under s588FA(3)
  // is strictly the net reduction in indebtedness between start of relation-back / continuing relationship
  // and the appointment date.
  const netReductionPostBadenoch = Math.max(
    0,
    tx.runningAccountOpeningBalanceAtRelationBack - tx.runningAccountClosingBalanceAtAppointment
  );
  const oldPeakReduction = Math.max(
    0,
    tx.runningAccountPeakIndebtedness - tx.runningAccountClosingBalanceAtAppointment
  );

  return {
    recoverablePreferenceAmount: netReductionPostBadenoch,
    methodologyUsed: 'RUNNING_ACCOUNT_NET_REDUCTION_POST_BADENOCH',
    peakIndebtednessComparisonDelta: Math.max(0, oldPeakReduction - netReductionPostBadenoch),
  };
}

// ---------------------------------------------------------------------------
// PILLAR 5: ESTIMATED OUTCOME STATEMENT (EOS) & s556 / s561 WATERFALL ENGINE
// ---------------------------------------------------------------------------
export interface EosScenarioColumn {
  scenarioName: string;
  // 1. Non-Circulating (Fixed Charge / PMSI) Pool
  grossFixedAssetRealisations: number;
  pmsiFinancierPayouts: number;
  nonCirculatingRealisationCosts: number;
  netNonCirculatingAvailableForAllpaap: number;
  allpaapPaidFromNonCirculating: number;
  nonCirculatingSurplusToEstate: number;
  // 2. Circulating Asset Pool (Cash, Debtors, Stock/WIP, Voidable Recoveries, DOCA Fund)
  preApptBankSweep: number;
  circulatingDebtorRealisations: number;
  circulatingStockAndWipRealisations: number;
  voidablePreferenceRecoveries: number;
  docaContributionOrTradingSurplus: number;
  grossCirculatingPool: number;
  // 3. Section 556(1)(a)-(de) Costs & IP Remuneration
  circulatingRealisationCosts: number;
  ipRemunerationAndExpenses: number;
  poolAvailableForS561Employees: number;
  // 4. Section 556(1)(e), (g), (h) Priority Employee Entitlements (stepping ahead of AllPAAP under s561!)
  tierEWagesAndSuperClaim: number;
  tierEWagesAndSuperPaid: number;
  tierGLeaveAndLslClaim: number;
  tierGLeaveAndLslPaid: number;
  tierHRetrenchmentClaim: number;
  tierHRetrenchmentPaid: number;
  totalPriorityEmployeesClaim: number;
  totalPriorityEmployeesPaid: number;
  priorityEmployeeCentsInDollar: number;
  // 5. AllPAAP Circulating Security Holder (after s561 employee priority deduction)
  remainingAllpaapShortfallClaim: number;
  allpaapPaidFromCirculatingPool: number;
  allpaapTotalCentsInDollar: number;
  // 6. Ordinary Unsecured Creditors Pool
  netPoolForUnsecuredCreditors: number;
  totalUnsecuredClaimsPool: number;
  unsecuredCentsInDollar: number;
}

export interface EosWaterfallComparison {
  liquidationScenario: EosScenarioColumn;
  vaOrDocaScenario: EosScenarioColumn;
  betterOutcomeWinner: 'DOCA_OR_VA_TRADING' | 'IMMEDIATE_LIQUIDATION';
  unsecuredCentsDelta: number;
}

export function calculateEosWaterfall(engagement: Engagement): EosWaterfallComparison {
  // Aggregate Fixed Asset realizations & PMSI payouts
  let grossFixedForcedSale = 0;
  let grossFixedGoingConcern = 0;
  let pmsiForcedPayout = 0;
  let pmsiGoingConcernPayout = 0;

  for (const fa of engagement.fixedAssets) {
    const verdict = adjudicateFixedAssetPpsr(fa);
    grossFixedForcedSale += fa.forcedSaleAuctionValue;
    grossFixedGoingConcern += fa.goingConcernValue;
    if (verdict.isValidSecurity && fa.securityType === 'PMSI_CHATTEL_MORTGAGE_LEASE') {
      pmsiForcedPayout += Math.min(fa.forcedSaleAuctionValue, fa.amountOwingToFinancier);
      pmsiGoingConcernPayout += Math.min(fa.goingConcernValue, fa.amountOwingToFinancier);
    }
  }

  // Aggregate Circulating Stock & WIP (after ROT adjudication)
  let stockForcedRealisation = 0;
  let stockGoingConcernRealisation = 0;
  let rejectedRotUnsecuredClaims = 0;

  for (const st of engagement.stockItems) {
    const rotVerdict = adjudicateStockItem(st);
    stockGoingConcernRealisation += rotVerdict.freeCirculatingValueForEstate;
    stockForcedRealisation += Math.round(rotVerdict.freeCirculatingValueForEstate * 0.65);
    rejectedRotUnsecuredClaims += rotVerdict.unsecuredCreditorClaimGenerated;
  }

  // Aggregate Circulating Pre-Appointment Debtors (excluding factored debtors)
  let circulatingDebtorsForced = 0;
  let circulatingDebtorsDoca = 0;
  for (const d of engagement.debtors) {
    const cut = classifyDebtorCutOff(d, engagement.appointmentDateTime);
    if (cut.isPreAppointment && d.encumberedBy !== 'FACTORING_FINANCIER') {
      circulatingDebtorsDoca += cut.netRealizableAmount;
      circulatingDebtorsForced += Math.round(cut.netRealizableAmount * 0.72);
    }
  }

  // Aggregate Employee Priority Tiers (s556(1)(e), (g), (h)) & Excluded Employee Spillover
  let tierEClaim = 0;
  let tierGClaim = 0;
  let tierHClaim = 0;
  let excludedEmployeeSpillover = 0;

  for (const emp of engagement.employees) {
    const calc = calculateEmployeeEntitlements(emp, engagement);
    tierEClaim += calc.s556TierEWagesAndSuper;
    tierGClaim += calc.s556TierGLeaveAndLsl;
    tierHClaim += calc.s556TierHRetrenchmentAndPilon;
    excludedEmployeeSpillover += calc.unsecuredSpilloverClaim;
  }

  // Aggregate Unfair Preference Recoveries (s588FA — only available in Liquidation, NOT in a DOCA!)
  let totalPreferenceRecoveriesInLiq = 0;
  for (const pref of engagement.preferenceTransactions) {
    if (pref.goodFaithDefenceRisk !== 'HIGH') {
      const analysis = analyzePreferenceTransaction(pref);
      totalPreferenceRecoveriesInLiq += Math.round(analysis.recoverablePreferenceAmount * 0.75);
    }
  }

  // Aggregate Unsecured Claims (from POD register + straddle pre-appt splits + rejected ROT + excluded employee spillover)
  let podUnsecuredLiq = rejectedRotUnsecuredClaims + excludedEmployeeSpillover;
  let podUnsecuredDoca = rejectedRotUnsecuredClaims + excludedEmployeeSpillover;

  for (const claim of engagement.creditorClaims) {
    if (
      claim.adjudicationStatus !== 'REJECTED' &&
      (claim.creditorClass === 'UNSECURED_TRADE' ||
        claim.creditorClass === 'STATUTORY_ATO_SRO' ||
        claim.creditorClass === 'RELATED_PARTY')
    ) {
      const amt =
        claim.admittedAmountForDividend > 0 ? claim.admittedAmountForDividend : claim.claimedAmount;
      podUnsecuredLiq += amt;
      if (!(engagement.docaExcludesRelatedPartyCreditors && claim.isRelatedParty)) {
        podUnsecuredDoca += amt;
      }
    }
  }

  for (const straddle of engagement.straddlePayables) {
    if (!straddle.pushedToPodAndCashflow) {
      const split = calculateStraddleSplit(straddle, engagement.appointmentDateTime);
      podUnsecuredLiq += split.preApptClaimInclGst;
      podUnsecuredDoca += split.preApptClaimInclGst;
    }
  }

  const buildScenario = (
    name: string,
    isLiquidation: boolean,
    grossFixed: number,
    pmsiPayout: number,
    debtorsRealised: number,
    stockRealised: number,
    prefRecoveries: number,
    docaContribution: number,
    ipRemuneration: number,
    unsecuredClaimsTotal: number
  ): EosScenarioColumn => {
    const costPct = (engagement.estimatedRealisationCostPct || 8) / 100;
    const nonCirculatingRealisationCosts = Math.round(
      Math.max(0, grossFixed - pmsiPayout) * costPct
    );
    const netNonCirculatingAvailableForAllpaap = Math.max(
      0,
      grossFixed - pmsiPayout - nonCirculatingRealisationCosts
    );

    const allpaapDebt = engagement.allpaapRegistrationValid
      ? engagement.allpaapTotalDebtClaimed
      : 0;
    const allpaapPaidFromNonCirculating = Math.min(
      allpaapDebt,
      netNonCirculatingAvailableForAllpaap
    );
    const nonCirculatingSurplusToEstate = Math.max(
      0,
      netNonCirculatingAvailableForAllpaap - allpaapPaidFromNonCirculating
    );

    const preApptBankSweep = engagement.preAppointmentFrozenBalance;
    const grossCirculatingPool =
      preApptBankSweep +
      debtorsRealised +
      stockRealised +
      prefRecoveries +
      docaContribution +
      nonCirculatingSurplusToEstate;

    const circulatingRealisationCosts = Math.round(
      (debtorsRealised + stockRealised) * (isLiquidation ? costPct : costPct * 0.5)
    );
    const afterCosts = Math.max(0, grossCirculatingPool - circulatingRealisationCosts);
    const ipRemPaid = Math.min(afterCosts, ipRemuneration);
    let remainingPool = Math.max(0, afterCosts - ipRemPaid);
    const poolAvailableForS561Employees = remainingPool;

    // Section 561: Priority employees step ahead of AllPAAP Circulating Security Interest
    const tierEPaid = Math.min(remainingPool, tierEClaim);
    remainingPool = Math.max(0, remainingPool - tierEPaid);

    const tierGPaid = Math.min(remainingPool, tierGClaim);
    remainingPool = Math.max(0, remainingPool - tierGPaid);

    const tierHPaid = Math.min(remainingPool, tierHClaim);
    remainingPool = Math.max(0, remainingPool - tierHPaid);

    const totalPriorityClaim = tierEClaim + tierGClaim + tierHClaim;
    const totalPriorityPaid = tierEPaid + tierGPaid + tierHPaid;
    const priorityEmployeeCentsInDollar =
      totalPriorityClaim > 0
        ? Math.round((totalPriorityPaid / totalPriorityClaim) * 1000) / 10
        : 100;

    // AllPAAP Circulating Security Holder gets remainder of its debt after s561 employees
    const remainingAllpaapShortfallClaim = Math.max(
      0,
      allpaapDebt - allpaapPaidFromNonCirculating
    );
    const allpaapPaidFromCirculatingPool = Math.min(
      remainingPool,
      remainingAllpaapShortfallClaim
    );
    remainingPool = Math.max(0, remainingPool - allpaapPaidFromCirculatingPool);

    const totalAllpaapPaid =
      allpaapPaidFromNonCirculating + allpaapPaidFromCirculatingPool;
    const allpaapTotalCentsInDollar =
      allpaapDebt > 0 ? Math.round((totalAllpaapPaid / allpaapDebt) * 1000) / 10 : 100;

    const netPoolForUnsecuredCreditors = remainingPool;
    const unsecuredCentsInDollar =
      unsecuredClaimsTotal > 0
        ? Math.min(
            100,
            Math.round((netPoolForUnsecuredCreditors / unsecuredClaimsTotal) * 1000) / 10
          )
        : 0;

    return {
      scenarioName: name,
      grossFixedAssetRealisations: grossFixed,
      pmsiFinancierPayouts: pmsiPayout,
      nonCirculatingRealisationCosts,
      netNonCirculatingAvailableForAllpaap,
      allpaapPaidFromNonCirculating,
      nonCirculatingSurplusToEstate,
      preApptBankSweep,
      circulatingDebtorRealisations: debtorsRealised,
      circulatingStockAndWipRealisations: stockRealised,
      voidablePreferenceRecoveries: prefRecoveries,
      docaContributionOrTradingSurplus: docaContribution,
      grossCirculatingPool,
      circulatingRealisationCosts,
      ipRemunerationAndExpenses: ipRemPaid,
      poolAvailableForS561Employees,
      tierEWagesAndSuperClaim: tierEClaim,
      tierEWagesAndSuperPaid: tierEPaid,
      tierGLeaveAndLslClaim: tierGClaim,
      tierGLeaveAndLslPaid: tierGPaid,
      tierHRetrenchmentClaim: tierHClaim,
      tierHRetrenchmentPaid: tierHPaid,
      totalPriorityEmployeesClaim: totalPriorityClaim,
      totalPriorityEmployeesPaid: totalPriorityPaid,
      priorityEmployeeCentsInDollar,
      remainingAllpaapShortfallClaim,
      allpaapPaidFromCirculatingPool,
      allpaapTotalCentsInDollar,
      netPoolForUnsecuredCreditors,
      totalUnsecuredClaimsPool: unsecuredClaimsTotal,
      unsecuredCentsInDollar,
    };
  };

  const liquidationScenario = buildScenario(
    'Immediate Liquidation (Forced Sale + s588FA Clawbacks)',
    true,
    grossFixedForcedSale,
    pmsiForcedPayout,
    circulatingDebtorsForced,
    stockForcedRealisation,
    totalPreferenceRecoveriesInLiq,
    0,
    engagement.ipRemunerationLiquidationScenario,
    podUnsecuredLiq
  );

  const vaOrDocaScenario = buildScenario(
    'Trading-On & DOCA Proposal (Going Concern + DOCA Fund)',
    false,
    grossFixedGoingConcern,
    pmsiGoingConcernPayout,
    circulatingDebtorsDoca,
    stockGoingConcernRealisation,
    0, // Unfair preferences cannot be recovered under a DOCA!
    engagement.docaFundContribution,
    engagement.ipRemunerationVaOrDocaScenario,
    podUnsecuredDoca
  );

  const unsecuredCentsDelta =
    Math.round(
      (vaOrDocaScenario.unsecuredCentsInDollar -
        liquidationScenario.unsecuredCentsInDollar) *
        10
    ) / 10;

  return {
    liquidationScenario,
    vaOrDocaScenario,
    betterOutcomeWinner:
      vaOrDocaScenario.unsecuredCentsInDollar >= liquidationScenario.unsecuredCentsInDollar
        ? 'DOCA_OR_VA_TRADING'
        : 'IMMEDIATE_LIQUIDATION',
    unsecuredCentsDelta,
  };
}
