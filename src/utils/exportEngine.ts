import * as XLSX from 'xlsx';
import type { Engagement } from '../types/insolvency';
import {
  adjudicateFixedAssetPpsr,
  adjudicateStockItem,
  analyzePreferenceTransaction,
  calculateCreditorMeetingPoll,
  calculateEmployeeEntitlements,
  calculateEosWaterfall,
  calculateStatutoryDeadlines,
  calculateStraddleSplit,
  classifyDebtorCutOff,
} from './statutoryEngine';

export function exportMasterInsolvencyWorkbook(engagement: Engagement): void {
  const wb = XLSX.utils.book_new();
  const deadlines = calculateStatutoryDeadlines(engagement);
  const eos = calculateEosWaterfall(engagement);
  const poll = calculateCreditorMeetingPoll(engagement.creditorClaims);

  // TAB 1: 01_Engagement_Overview
  const overviewRows: (string | number)[][] = [
    ['AUSTRALIAN INSOLVENCY PRACTITIONER WORKPAPER PACK — ENGAGEMENT SUMMARY & STATUTORY TIMELINE'],
    ['Company Name', engagement.companyName, 'ACN', engagement.acn],
    ['Trading Name', engagement.tradingName, 'ABN', engagement.abn],
    ['Appointment Type', engagement.appointmentType, 'State Jurisdiction', engagement.state],
    ['Exact Appointment Timestamp', engagement.appointmentDateTime, 'Relation-Back Date', engagement.relationBackDate],
    [
      'Joint & Several Appointees',
      engagement.appointees.map((a) => `${a.fullName} (RL#${a.registeredLiquidatorNumber})`).join('; '),
      'Firm',
      engagement.appointees[0]?.firmName || '',
    ],
    ['AllPAAP Secured Bank', engagement.allpaapSecuredBankName, 'AllPAAP Debt Claimed ($)', engagement.allpaapTotalDebtClaimed],
    ['Pre-Appt Frozen Cash ($)', engagement.preAppointmentFrozenBalance, 'Post-Appt Bank Account', `${engagement.postAppointmentAccountName} (${engagement.postAppointmentBsb} / ${engagement.postAppointmentAccountNumber})`],
    [],
    ['STATUTORY DEADLINE ENGINE (AUSTRALIAN BUSINESS DAYS)'],
    ['Milestone', 'Statutory Section', 'ASIC Form', 'Rule', 'Due Date', 'Criticality'],
    ...deadlines.map((d) => [
      d.milestone,
      d.statutorySection,
      d.asicForm || '-',
      d.businessDaysRule,
      d.dueDate,
      d.criticality,
    ]),
    [],
    ['SECTION 443B LEASED PROPERTY & PREMISES DISCLAIMER TRACKER (5-BUSINESS-DAY PERSONAL LIABILITY CUTOFF)'],
    ['Lessor / Landlord', 'Premises / Equipment', 'Address', 'Monthly Rent (Ex GST)', 's443B Decision', 'Notice Date / Notes'],
    ...engagement.leasedProperties.map((lp) => [
      lp.lessorName,
      lp.propertyOrEquipmentDescription,
      lp.siteAddress,
      lp.monthlyRentExGst,
      lp.decision,
      lp.noticeIssuedDate ? `${lp.noticeIssuedDate} — ${lp.notes}` : lp.notes,
    ]),
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  wsOverview['!cols'] = [{ wch: 44 }, { wch: 34 }, { wch: 24 }, { wch: 24 }, { wch: 18 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsOverview, '01_Engagement_Timeline');

  // TAB 2: 02_Pre_Post_CutOff_Splitter
  const straddleHeaderRow = 4;
  const straddleRows: (string | number | { f: string })[][] = [
    ['PRE vs. POST APPOINTMENT CUT-OFF LEDGER SPLITTER (APPOINTMENT TIMESTAMP: ' + engagement.appointmentDateTime + ')'],
    ['STRADDLE ACCOUNTS PAYABLE (PRO-RATA SPLIT BETWEEN UNSECURED CREDITOR CLAIM & POST-APPT s443A TRADING EXPENSE)'],
    [
      'Invoice #',
      'Supplier Name',
      'Category',
      'Billing Start',
      'Billing End',
      'Total (Incl GST)',
      'Pre-Appt %',
      'Post-Appt %',
      'Pre-Appt Claim ($)',
      'Post-Appt Trading ($)',
      'Ransom Creditor',
      'Status',
    ],
  ];

  engagement.straddlePayables.forEach((sp, idx) => {
    const split = calculateStraddleSplit(sp, engagement.appointmentDateTime);
    const excelRow = straddleHeaderRow + idx;
    straddleRows.push([
      sp.invoiceNumber,
      sp.supplierName,
      sp.category,
      sp.billingStartDateTime,
      sp.billingEndDateTime,
      sp.totalAmountInclGst,
      split.preApptPct / 100,
      split.postApptPct / 100,
      { f: `ROUND(F${excelRow}*G${excelRow}, 2)` },
      { f: `ROUND(F${excelRow}-I${excelRow}, 2)` },
      sp.isRansomCreditor ? 'YES — CRITICAL' : 'No',
      split.statusLabel,
    ]);
  });

  const lastStraddleRow = straddleHeaderRow + engagement.straddlePayables.length - 1;
  if (engagement.straddlePayables.length > 0) {
    straddleRows.push([
      'TOTAL STRADDLE AP',
      '',
      '',
      '',
      '',
      { f: `SUM(F${straddleHeaderRow}:F${lastStraddleRow})` },
      '',
      '',
      { f: `SUM(I${straddleHeaderRow}:I${lastStraddleRow})` },
      { f: `SUM(J${straddleHeaderRow}:J${lastStraddleRow})` },
      '',
      '',
    ]);
  }

  straddleRows.push(
    [],
    ['ACCOUNTS RECEIVABLE (DEBTORS) CUT-OFF REGISTER (CIRCULATING vs FACTORED vs POST-APPT TRADING)'],
    ['Invoice #', 'Customer Name', 'Issue Date/Time', 'Gross Invoiced ($)', 'Collected ($)', 'Bad Debt Allowance ($)', 'Net Realizable ($)', 'Encumbrance / Legal Classification']
  );

  engagement.debtors.forEach((d) => {
    const cut = classifyDebtorCutOff(d, engagement.appointmentDateTime);
    straddleRows.push([
      d.invoiceNumber,
      d.customerName,
      d.issueDateTime,
      d.amountInclGst,
      d.collectedAmount,
      d.disputedOrBadDebtAllowance,
      cut.netRealizableAmount,
      cut.legalBucketLabel,
    ]);
  });

  const wsCutOff = XLSX.utils.aoa_to_sheet(straddleRows);
  wsCutOff['!cols'] = [
    { wch: 16 }, { wch: 28 }, { wch: 24 }, { wch: 20 }, { wch: 20 },
    { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCutOff, '02_CutOff_Splitter');

  // TAB 3: 03_s443A_PO_Register
  const poRows: (string | number | { f: string })[][] = [
    ['POST-APPOINTMENT PURCHASE ORDER (PO) & SECTION 443A PERSONAL LIABILITY REGISTER'],
    [
      'PO Number',
      'Supplier Name',
      'ABN',
      'Category',
      'Description',
      'Approval Tier',
      'Approved By',
      'Status',
      'Committed (Ex GST)',
      'GST ($)',
      'Committed (Incl GST)',
      'Invoiced ($)',
      'Paid ($)',
      'Unpaid Liability ($)',
    ],
  ];
  const poStartRow = 3;
  engagement.purchaseOrders.forEach((po, idx) => {
    const r = poStartRow + idx;
    poRows.push([
      po.poNumber,
      po.supplierName,
      po.supplierAbn,
      po.category,
      po.description,
      po.requiredApprovalTier,
      po.approvedBy || 'Pending',
      po.status,
      po.committedAmountExGst,
      po.gstAmount,
      { f: `I${r}+J${r}` },
      po.invoicedAmountInclGst,
      po.paidAmountInclGst,
      { f: `K${r}-M${r}` },
    ]);
  });
  const poEndRow = poStartRow + engagement.purchaseOrders.length - 1;
  if (engagement.purchaseOrders.length > 0) {
    poRows.push([
      'TOTAL s443A COMMITMENTS',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      { f: `SUM(I${poStartRow}:I${poEndRow})` },
      { f: `SUM(J${poStartRow}:J${poEndRow})` },
      { f: `SUM(K${poStartRow}:K${poEndRow})` },
      { f: `SUM(L${poStartRow}:L${poEndRow})` },
      { f: `SUM(M${poStartRow}:M${poEndRow})` },
      { f: `SUM(N${poStartRow}:N${poEndRow})` },
    ]);
  }
  const wsPo = XLSX.utils.aoa_to_sheet(poRows);
  wsPo['!cols'] = [
    { wch: 15 }, { wch: 26 }, { wch: 16 }, { wch: 20 }, { wch: 32 },
    { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 12 },
    { wch: 18 }, { wch: 15 }, { wch: 15 }, { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPo, '03_s443A_PO_Register');

  // TAB 4: 04_ASIC_5602_Cashbook_13Wk
  const cbRows: (string | number | { f: string })[][] = [
    ['ASIC FORM 5602 / 5603 STATUTORY RECEIPTS & PAYMENTS CASHBOOK'],
    ['Date', 'Ref', 'Party', 'ASIC Statutory Category', 'Description', 'Type', 'Receipt (Incl GST)', 'Payment (Incl GST)', 'GST Component', 'Running Net Cash Balance'],
  ];
  const cbStartRow = 3;
  engagement.cashbook.forEach((entry, idx) => {
    const r = cbStartRow + idx;
    const receiptVal = entry.type === 'RECEIPT' ? entry.amountInclGst : 0;
    const paymentVal = entry.type === 'PAYMENT' ? entry.amountInclGst : 0;
    const prevBalanceFormula = idx === 0 ? `G${r}-H${r}` : `J${r - 1}+G${r}-H${r}`;
    cbRows.push([
      entry.date,
      entry.reference,
      entry.partyName,
      entry.asicCategory,
      entry.description,
      entry.type,
      receiptVal,
      paymentVal,
      entry.gstAmount,
      { f: prevBalanceFormula },
    ]);
  });

  cbRows.push(
    [],
    ['13-WEEK ROLLING TRADING CASHFLOW FORECAST'],
    [
      'Week #',
      'Week Ending',
      'Trading Receipts ($)',
      'Asset Sales ($)',
      'Debtor Collections ($)',
      'Payroll & Super ($)',
      'Supplier POs ($)',
      'Rent & Utilities ($)',
      'Insurance & Security ($)',
      'Professional Fees ($)',
      'Net Weekly Cashflow ($)',
    ]
  );

  const cfStartRow = cbRows.length + 1;
  engagement.cashflowWeeks.forEach((w, idx) => {
    const r = cfStartRow + idx;
    cbRows.push([
      w.weekNumber,
      w.weekEndingDate,
      w.forecastTradingReceipts,
      w.forecastAssetRealisations,
      w.forecastDebtorCollections,
      w.forecastPayrollAndSuper,
      w.forecastSupplierPos,
      w.forecastRentAndUtilities,
      w.forecastInsuranceAndSecurity,
      w.forecastProfessionalFees,
      { f: `(C${r}+D${r}+E${r})-(F${r}+G${r}+H${r}+I${r}+J${r})` },
    ]);
  });

  const wsCashbook = XLSX.utils.aoa_to_sheet(cbRows);
  wsCashbook['!cols'] = [
    { wch: 12 }, { wch: 14 }, { wch: 24 }, { wch: 36 }, { wch: 32 },
    { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 22 }, { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCashbook, '04_ASIC5602_Cashbook_13Wk');

  // TAB 5: 05_s556_FEG_Employees
  const empRows: (string | number)[][] = [
    ['EMPLOYEE ENTITLEMENTS SCHEDULE — CORPORATIONS ACT s556(1)(e)/(g)/(h), s556(1A) EXCLUDED EMPLOYEE CAPS & FEG'],
    [
      'Employee Name',
      'Role',
      'Excluded (s556(2))',
      'Day 1 Status',
      'Weekly Wage ($)',
      'Raw Wages & Super ($)',
      'Raw Leave & LSL ($)',
      'Raw PILON & Redundancy ($)',
      'Raw Total ($)',
      's556(1)(e) Priority Wages/Super ($)',
      's556(1)(g) Priority Leave/LSL ($)',
      's556(1)(h) Priority Retrenchment ($)',
      'Total s556 Priority ($)',
      'Unsecured Spillover Claim ($)',
      'FEG Eligible Advance ($)',
    ],
  ];

  engagement.employees.forEach((emp) => {
    const c = calculateEmployeeEntitlements(emp, engagement);
    empRows.push([
      emp.fullName,
      emp.role,
      emp.isExcludedEmployee ? 'YES (Director/Relative Cap)' : 'No (Ordinary)',
      emp.day1Status,
      emp.baseWeeklyWage,
      c.rawWagesAndCommission + c.rawSuperArrears,
      c.rawAnnualLeaveInclLoading + c.rawLsl,
      c.rawPilon + c.rawRedundancy,
      c.rawTotalAccrued,
      c.s556TierEWagesAndSuper,
      c.s556TierGLeaveAndLsl,
      c.s556TierHRetrenchmentAndPilon,
      c.s556TotalPriorityAdmitted,
      c.unsecuredSpilloverClaim,
      c.fegEligibleTotal,
    ]);
  });

  const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
  wsEmp['!cols'] = [
    { wch: 22 }, { wch: 22 }, { wch: 24 }, { wch: 20 }, { wch: 15 },
    { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 16 }, { wch: 22 },
    { wch: 22 }, { wch: 22 }, { wch: 20 }, { wch: 22 }, { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsEmp, '05_s556_FEG_Employees');

  // TAB 6: 06_Stock_ROT_PPSR_Assets
  const assetRows: (string | number)[][] = [
    ['STOCKTAKE, RETENTION OF TITLE (ROT) & PPSR FIXED ASSET ADJUDICATION SCHEDULE'],
    ['PART A: 4-BUCKET INVENTORY, WIP & PPSA s62 / s588FL ROT LEGAL VALIDITY'],
    [
      'SKU',
      'Description',
      'Location',
      'Bucket',
      'Book Value ($)',
      'Realizable Value ($)',
      'Supplier Claiming ROT',
      'PPSR Reg #',
      'Unpaid Invoices ($)',
      'Legal Adjudication Verdict',
      'Free Estate Value ($)',
      'Unsecured Claim Generated ($)',
      'Legal Reasoning',
    ],
    ...engagement.stockItems.map((st) => {
      const v = adjudicateStockItem(st);
      return [
        st.sku,
        st.description,
        st.siteLocation,
        st.bucket,
        st.bookValue,
        st.estimatedRealizableValue,
        st.supplierClaimingRot || '-',
        st.ppsrRegistrationNumber || '-',
        st.unpaidInvoiceAmount,
        v.verdictCode,
        v.freeCirculatingValueForEstate,
        v.unsecuredCreditorClaimGenerated,
        v.legalReasoning,
      ];
    }),
    [],
    ['PART B: FIXED ASSET REGISTER, PPSR PMSI / s164 VIN DEFECT CHECK & OPEN-COVER INSURANCE'],
    [
      'Asset Tag',
      'Description',
      'Category',
      'Serial / VIN',
      'Book Value ($)',
      'Forced Sale ($)',
      'Going Concern ($)',
      'Financier',
      'PPSR Reg #',
      'Debt Owing ($)',
      'PPSR Legal Verdict',
      'Net Equity (Forced Sale)',
      'Open-Cover Insured',
    ],
    ...engagement.fixedAssets.map((fa) => {
      const v = adjudicateFixedAssetPpsr(fa);
      return [
        fa.assetTag,
        fa.description,
        fa.category,
        fa.serialOrVin,
        fa.bookValue,
        fa.forcedSaleAuctionValue,
        fa.goingConcernValue,
        fa.financierName || 'Unencumbered',
        fa.ppsrRegistrationNumber || '-',
        fa.amountOwingToFinancier,
        v.isValidSecurity ? `Valid Security (${v.recommendation})` : `VESTED / FREE (${v.defectReason || 'Unencumbered'})`,
        v.netEquityForcedSale,
        fa.insuredOnIpOpenCover ? `YES (${fa.insurancePolicyRef})` : 'NO — URGENT',
      ];
    }),
  ];
  const wsAssets = XLSX.utils.aoa_to_sheet(assetRows);
  wsAssets['!cols'] = [
    { wch: 14 }, { wch: 28 }, { wch: 22 }, { wch: 22 }, { wch: 15 },
    { wch: 16 }, { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 26 },
    { wch: 20 }, { wch: 22 }, { wch: 45 },
  ];
  XLSX.utils.book_append_sheet(wb, wsAssets, '06_Stock_ROT_PPSR_Assets');

  // TAB 7: 07_POD_IPR75_115_Voting
  const podRows: (string | number)[][] = [
    ['PROOF OF DEBT (POD) ADJUDICATION & IPR 75-115 DUAL MAJORITY POLL REGISTER'],
    [
      'Poll Tally Summary:',
      `For: ${poll.forCount} creditors ($${poll.forValue.toLocaleString()})`,
      `Against: ${poll.againstCount} creditors ($${poll.againstValue.toLocaleString()})`,
      `% Number For: ${poll.pctNumberFor}%`,
      `% Value For: ${poll.pctValueFor}%`,
      `Outcome: ${poll.outcome}`,
    ],
    [],
    [
      'Creditor Name',
      'ABN',
      'Class',
      'Related Party',
      'Source',
      'Claimed ($)',
      'Admitted Dividend ($)',
      'Admitted Voting ($)',
      'Adjudication Status',
      'Proxy Type',
      'Vote Cast',
      'Notes',
    ],
    ...engagement.creditorClaims.map((c) => [
      c.creditorName,
      c.abn,
      c.creditorClass,
      c.isRelatedParty ? 'YES (s600A)' : 'No',
      c.source,
      c.claimedAmount,
      c.admittedAmountForDividend,
      c.admittedAmountForVoting,
      c.adjudicationStatus,
      c.proxyStatus,
      c.voteDirection,
      c.adjudicationNotes,
    ]),
  ];
  const wsPod = XLSX.utils.aoa_to_sheet(podRows);
  wsPod['!cols'] = [
    { wch: 28 }, { wch: 16 }, { wch: 20 }, { wch: 15 }, { wch: 22 },
    { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 22 }, { wch: 18 }, { wch: 35 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPod, '07_POD_IPR75_115_Voting');

  // TAB 8: 08_EOS_Waterfall_s556_s561
  const liq = eos.liquidationScenario;
  const doca = eos.vaOrDocaScenario;
  const eosRows: (string | number)[][] = [
    ['ESTIMATED OUTCOME STATEMENT (EOS) & SECTION 556 / SECTION 561 STATUTORY PRIORITY WATERFALL'],
    ['Waterfall Line Item', 'Statutory Priority Reference', 'Scenario A: Immediate Liquidation ($)', 'Scenario B: Trading-On / DOCA ($)'],
    ['1. NON-CIRCULATING ASSETS (FIXED CHARGE / PMSI POOL)', '', '', ''],
    ['Gross Fixed Asset Realisations', 's554E / PPSA PMSI', liq.grossFixedAssetRealisations, doca.grossFixedAssetRealisations],
    ['Less: Valid PMSI Equipment Financier Payouts', 's62 PPSA Super-Priority', -liq.pmsiFinancierPayouts, -doca.pmsiFinancierPayouts],
    ['Less: Non-Circulating Realisation Costs', 's556(1)(a)', -liq.nonCirculatingRealisationCosts, -doca.nonCirculatingRealisationCosts],
    ['Net Non-Circulating Pool Available for AllPAAP Bank', 'Non-Circulating Security', liq.netNonCirculatingAvailableForAllpaap, doca.netNonCirculatingAvailableForAllpaap],
    ['Less: Paid to AllPAAP Bank from Non-Circulating Assets', engagement.allpaapSecuredBankName, -liq.allpaapPaidFromNonCirculating, -doca.allpaapPaidFromNonCirculating],
    ['Non-Circulating Surplus Flowing to Estate', '', liq.nonCirculatingSurplusToEstate, doca.nonCirculatingSurplusToEstate],
    [],
    ['2. CIRCULATING ASSET POOL (SUBJECT TO s561 EMPLOYEE PRIORITY)', '', '', ''],
    ['Pre-Appointment Frozen Bank Balance Swept', 's437A / s474', liq.preApptBankSweep, doca.preApptBankSweep],
    ['Circulating Pre-Appointment Debtors Realised', 's340 PPSA Circulating', liq.circulatingDebtorRealisations, doca.circulatingDebtorRealisations],
    ['Unencumbered Stock, WIP & Vested ROT Stock Realised', 's267 PPSA / s588FL', liq.circulatingStockAndWipRealisations, doca.circulatingStockAndWipRealisations],
    ['Unfair Preference Recoveries (Liquidation Only)', 's588FA / Post-Badenoch', liq.voidablePreferenceRecoveries, doca.voidablePreferenceRecoveries],
    ['DOCA Proponent Contribution / Trading Surplus', 'Part 5.3A Div 10', liq.docaContributionOrTradingSurplus, doca.docaContributionOrTradingSurplus],
    ['Gross Circulating Asset Pool', '', liq.grossCirculatingPool, doca.grossCirculatingPool],
    ['Less: Circulating Asset Realisation Costs', 's556(1)(a)', -liq.circulatingRealisationCosts, -doca.circulatingRealisationCosts],
    ['Less: Appointee Remuneration & Post-Appt Expenses', 's556(1)(c)-(de)', -liq.ipRemunerationAndExpenses, -doca.ipRemunerationAndExpenses],
    ['Net Circulating Pool Available for s561 Priority Employees', 's561 Corporations Act', liq.poolAvailableForS561Employees, doca.poolAvailableForS561Employees],
    [],
    ['3. PRIORITY EMPLOYEE CREDITORS (STEPPING AHEAD OF ALLPAAP UNDER s561)', '', '', ''],
    ['Tier 1: Wages & Superannuation / SGC Paid', `s556(1)(e) & s556(1A) $2k Cap`, -liq.tierEWagesAndSuperPaid, -doca.tierEWagesAndSuperPaid],
    ['Tier 2: Annual Leave & Long Service Leave Paid', `s556(1)(g) & s556(1B) $1.5k Cap`, -liq.tierGLeaveAndLslPaid, -doca.tierGLeaveAndLslPaid],
    ['Tier 3: PILON & Redundancy / Retrenchment Paid', `s556(1)(h) & s556(1C) $0 Cap`, -liq.tierHRetrenchmentPaid, -doca.tierHRetrenchmentPaid],
    ['Priority Employee Dividend Return (Cents in the Dollar)', '', `${liq.priorityEmployeeCentsInDollar}c / $1`, `${doca.priorityEmployeeCentsInDollar}c / $1`],
    [],
    ['4. ALLPAAP CIRCULATING SECURITY HOLDER DISTRIBUTION', '', '', ''],
    ['Remaining AllPAAP Shortfall Claim', engagement.allpaapSecuredBankName, liq.remainingAllpaapShortfallClaim, doca.remainingAllpaapShortfallClaim],
    ['Paid to AllPAAP Bank from Remaining Circulating Pool', 'After s561 Deduction', -liq.allpaapPaidFromCirculatingPool, -doca.allpaapPaidFromCirculatingPool],
    ['Total AllPAAP Bank Return (Cents in the Dollar)', '', `${liq.allpaapTotalCentsInDollar}c / $1`, `${doca.allpaapTotalCentsInDollar}c / $1`],
    [],
    ['5. ORDINARY UNSECURED CREDITORS DIVIDEND POOL', '', '', ''],
    ['Net Pool Available for Unsecured Creditors', 's555 Pari Passu', liq.netPoolForUnsecuredCreditors, doca.netPoolForUnsecuredCreditors],
    ['Total Admitted Unsecured Claims Pool', 'Incl. Straddle, Vested ROT & Spillover', liq.totalUnsecuredClaimsPool, doca.totalUnsecuredClaimsPool],
    ['ESTIMATED UNSECURED DIVIDEND (CENTS IN THE DOLLAR)', 's439A Recommendation Basis', `${liq.unsecuredCentsInDollar}c / $1`, `${doca.unsecuredCentsInDollar}c / $1`],
    [],
    ['6. UNFAIR PREFERENCE (s588FA) POST-BADENOCH FORENSIC SCHEDULE', '', '', ''],
    ['Payment Date', 'Creditor Name', 'Amount Paid ($)', 'Net Recoverable Post-Badenoch ($)'],
    ...engagement.preferenceTransactions.map((pt) => {
      const a = analyzePreferenceTransaction(pt);
      return [pt.paymentDate, pt.creditorName, pt.amountPaid, a.recoverablePreferenceAmount];
    }),
  ];
  const wsEos = XLSX.utils.aoa_to_sheet(eosRows);
  wsEos['!cols'] = [{ wch: 52 }, { wch: 30 }, { wch: 30 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsEos, '08_EOS_Waterfall_s556_s561');

  const safeName = engagement.companyName.replace(/[^a-zA-Z0-9]/g, '_');
  XLSX.writeFile(wb, `${safeName}_ACN_${engagement.acn}_Insolvency_Master_Pack.xlsx`);
}

export type NoticeTemplateType =
  | 'BANK_FREEZE_SWEEP'
  | 'LANDLORD_MORATORIUM_S443B'
  | 'EMPLOYEE_CONTINUATION_OR_FEG'
  | 'SUPPLIER_CUTOFF_S443A_PO'
  | 'CREDITOR_FIRST_CIRCULAR_DIRRI';

export function generateFormalNoticeText(
  engagement: Engagement,
  templateType: NoticeTemplateType
): { title: string; statutoryHeader: string; recipientLine: string; bodyText: string } {
  const appointeeNames = engagement.appointees
    .map((a) => `${a.fullName} (Registered Liquidator #${a.registeredLiquidatorNumber})`)
    .join(' and ');
  const firmName = engagement.appointees[0]?.firmName || 'Advisory & Restructuring Partners';
  const legalSuffix =
    engagement.appointmentType === 'VA'
      ? '(Administrators Appointed)'
      : engagement.appointmentType === 'RECEIVERSHIP'
      ? '(Receivers and Managers Appointed)'
      : engagement.appointmentType === 'DOCA'
      ? '(Subject to Deed of Company Arrangement)'
      : '(In Liquidation)';

  const deadlines = calculateStatutoryDeadlines(engagement);
  const firstMeetingDate = deadlines.find((d) => d.id === 'dl-5')?.dueDate || 'TBA';
  const s443bDate = deadlines.find((d) => d.id === 'dl-3')?.dueDate || 'TBA';

  if (templateType === 'BANK_FREEZE_SWEEP') {
    return {
      title: 'URGENT: Notice of Appointment, Account Freeze & Balance Sweep Direction',
      statutoryHeader: 'CORPORATIONS ACT 2001 (CTH) — SECTION 437A / SECTION 474',
      recipientLine: `TO: Head of Insolvency & Bereavement Operations, ${engagement.preAppointmentBankName} (and all Australian ADIs)`,
      bodyText: `RE: ${engagement.companyName.toUpperCase()} ${legalSuffix.toUpperCase()}
ACN: ${engagement.acn} | ABN: ${engagement.abn}

1. NOTICE OF APPOINTMENT
Take notice that on ${engagement.appointmentDateTime.replace('T', ' at ')} (${engagement.state} time), ${appointeeNames} of ${firmName} were appointed Joint and Several ${engagement.appointmentType === 'VA' ? 'Administrators' : engagement.appointmentType === 'RECEIVERSHIP' ? 'Receivers and Managers' : 'Liquidators'} of the Company pursuant to ${engagement.appointingParty}. Attached is a copy of ASIC Form 505.

2. IMMEDIATE FREEZE ON DEBIT OPERATIONS ("HOLD ALL DEBITS")
Pursuant to section 437A / section 437D of the Corporations Act 2001 (Cth), only the Appointees have authority to deal with the Company's property. You are hereby directed to immediately:
   (a) Place a "POST NO DEBITS" stop on all bank accounts held in the name of the Company (allowing credits/customer receipts to continue clearing);
   (b) Cancel all internet banking tokens, direct debit authorities, BPAY authorities, and cheque signatories held by the directors or pre-appointment officers;
   (c) Cancel all corporate credit cards, purchasing cards, and fuel cards issued on the Company's facility.

3. SWEEP OF PRE-APPOINTMENT CREDIT BALANCES & BANK STATEMENTS
Please confirm the exact ledger balance as at the hour of appointment (${engagement.appointmentDateTime.replace('T', ' ')}) — currently recorded in the Company's books at $${engagement.preAppointmentFrozenBalance.toLocaleString()} — and remit all cleared credit balances to our Post-Appointment Administration Trust Account:
   Account Name: ${engagement.postAppointmentAccountName}
   BSB: ${engagement.postAppointmentBsb} | Account Number: ${engagement.postAppointmentAccountNumber}

Please also provide CSV and PDF bank statements for the 24 months prior to ${engagement.relationBackDate} for our statutory voidable transaction investigations under section 588FE.

Yours faithfully,
${appointeeNames}
Joint and Several Appointees | ${firmName}`,
    };
  }

  if (templateType === 'LANDLORD_MORATORIUM_S443B') {
    const propertyLines = engagement.leasedProperties
      .map(
        (lp) =>
          `• ${lp.lessorName} — ${lp.propertyOrEquipmentDescription} (${lp.siteAddress}) | Rent: $${lp.monthlyRentExGst.toLocaleString()}/mo Ex GST | Status: ${lp.decision}`
      )
      .join('\n');

    return {
      title: 'Notice of Statutory Moratorium on Distress/Eviction & Section 443B Notice Period',
      statutoryHeader: 'CORPORATIONS ACT 2001 (CTH) — SECTIONS 440B, 443A & 443B (FORM 509D)',
      recipientLine: 'TO: All Real Property Lessors, Landlords and Chattel Equipment Lessors',
      bodyText: `RE: ${engagement.companyName.toUpperCase()} ${legalSuffix.toUpperCase()}
ACN: ${engagement.acn} | ABN: ${engagement.abn}

1. STATUTORY MORATORIUM ON ENFORCEMENT & RE-ENTRY (SECTION 440B)
Take notice that ${appointeeNames} were appointed at ${engagement.appointmentDateTime.replace('T', ' ')} on ${engagement.appointmentDateTime.slice(0, 10)}.
Pursuant to section 440B of the Corporations Act 2001 (Cth), during the administration of a company, a lessor or third-party owner of property used or occupied by, or in the possession of, the company CANNOT take possession of the property, lock the premises, distrain for rent, or otherwise recover it without the Administrators' written consent or leave of the Court.

2. PRE-APPOINTMENT ARREARS vs. SECTION 443B 5-BUSINESS-DAY DECISION WINDOW
Any unpaid rent or outgoings accrued prior to ${engagement.appointmentDateTime.replace('T', ' ')} are frozen as pre-appointment unsecured claims.
Under section 443B(2)-(3) of the Corporations Act, the Administrators have five (5) business days (until ${s443bDate}) to inspect the premises/equipment and either:
   (a) Continues in occupation beyond 5 business days (in which case post-appointment rent from Day 6 during our period of occupation is paid as an administration expense); OR
   (b) Issue ASIC Form 509D (Notice Not to Exercise Property Rights), excusing the Administrators from personal liability.

3. REGISTERED LEASED PREMISES & EQUIPMENT ON RECORD
${propertyLines}

Yours faithfully,
${appointeeNames}
${firmName}`,
    };
  }

  if (templateType === 'EMPLOYEE_CONTINUATION_OR_FEG') {
    return {
      title: 'Day 1 Memorandum to Employees: Appointment Status, Ongoing Wages & s556 / FEG Priority',
      statutoryHeader: 'CORPORATIONS ACT 2001 (CTH) — SECTION 556(1)(e)-(h), SECTION 561 & FEG ACT 2012',
      recipientLine: `TO: All Employees of ${engagement.companyName} (${engagement.employees.length} Staff on Payroll Register)`,
      bodyText: `RE: ${engagement.companyName.toUpperCase()} ${legalSuffix.toUpperCase()}
ACN: ${engagement.acn} | ABN: ${engagement.abn}

1. APPOINTMENT OF INSOLVENCY PRACTITIONERS
On ${engagement.appointmentDateTime.replace('T', ' ')}, ${appointeeNames} of ${firmName} took control of the Company's operations.

2. IF YOU ARE RETAINED FOR POST-APPOINTMENT TRADING
For employees retained to assist with ongoing trading during the administration period:
   • All wages and superannuation accruing AFTER ${engagement.appointmentDateTime.replace('T', ' ')} are an administration trading expense for which the Administrators are personally responsible under section 443A, paid in the normal payroll cycle from the new Administration Bank Account.
   • Please sign and return your Day 1 Continuation Acknowledgement to the on-site payroll coordinator.

3. PRE-APPOINTMENT ACCRUED ENTITLEMENTS & STATUTORY PRIORITY (SECTION 556 & SECTION 561)
Any unpaid wages, superannuation arrears, annual leave, long service leave, payment in lieu of notice (PILON), or redundancy entitlements accrued prior to ${engagement.appointmentDateTime.replace('T', ' ')} enjoy statutory priority over floating/circulating bank security interests (s561) and ordinary unsecured creditors in the following strict tiers:
   • Tier 1 — s556(1)(e): Unpaid Wages & Superannuation / Superannuation Guarantee Charge (Note: Excluded Employees/Directors capped at $${engagement.s556ExcludedWageSuperCap.toLocaleString()} under s556(1A))
   • Tier 2 — s556(1)(g): Accrued Annual Leave & Long Service Leave (Excluded Employees capped at $${engagement.s556ExcludedLeaveCap.toLocaleString()} under s556(1B))
   • Tier 3 — s556(1)(h): Payment in Lieu of Notice (PILON) & Redundancy (Excluded Employees receive $0 priority under s556(1C))

4. FAIR ENTITLEMENTS GUARANTEE (FEG) SCHEME
If the Company enters Liquidation and has insufficient assets to pay employee entitlements immediately, eligible terminated non-excluded employees may apply under the Commonwealth Fair Entitlements Guarantee (FEG Act 2012) up to the statutory maximum weekly wage cap ($${engagement.fegMaxWeeklyWage.toLocaleString()}/week).

Yours faithfully,
${appointeeNames}
${firmName}`,
    };
  }

  if (templateType === 'SUPPLIER_CUTOFF_S443A_PO') {
    return {
      title: 'Trade Supplier Circular: Account Cut-Off, s443A Purchase Order Protocol & PPSR/ROT Claims',
      statutoryHeader: 'CORPORATIONS ACT 2001 (CTH) — SECTION 443A & PERSONAL PROPERTY SECURITIES ACT 2009',
      recipientLine: 'TO: All Trade Suppliers, Utilities, Contractors and Logistics Providers',
      bodyText: `RE: ${engagement.companyName.toUpperCase()} ${legalSuffix.toUpperCase()}
ACN: ${engagement.acn} | ABN: ${engagement.abn}

1. FREEZE PRE-APPOINTMENT ACCOUNT AT ${engagement.appointmentDateTime.replace('T', ' ')}
Please immediately rule off and close the Company's existing account as at ${engagement.appointmentDateTime.replace('T', ' ')}. Do NOT apply any post-appointment payments to pre-appointment invoices. Forward a statement of all pre-appointment invoices (including pro-rata straddle bills up to ${engagement.appointmentDateTime.replace('T', ' ')}) for entry into the Proof of Debt Register.

2. MANDATORY POST-APPOINTMENT PURCHASE ORDER PROTOCOL (SECTION 443A)
The Appointees are conducting a review of trading operations. IMPORTANT:
   • The Appointees WILL NOT accept personal liability under section 443A of the Corporations Act 2001 for any goods supplied or services rendered after ${engagement.appointmentDateTime.replace('T', ' ')} UNLESS accompanied by an official, sequentially numbered Post-Appointment Purchase Order (Format: ADM-PO-XXXX) signed by an authorized representative of ${firmName}.
   • All existing pre-appointment purchase orders are hereby cancelled unless explicitly re-confirmed in writing with an ADM-PO number.

3. RETENTION OF TITLE (ROT) & PPSR SECURITY CLAIMS
If you claim a Purchase Money Security Interest (PMSI) or Retention of Title over stock currently on the Company's premises, you are NOT permitted to enter the premises or remove goods. Within 48 hours, please provide:
   (a) Copy of the signed Credit Application / Security Agreement incorporating the ROT clause;
   (b) Current PPSR Verification Statement showing registration prior to delivery of inventory under s62(2)(b) PPSA and within 20 business days under s588FL Corporations Act;
   (c) Unpaid invoices identifying batch/serial numbers of stock still unused on hand.

Yours faithfully,
${appointeeNames}
${firmName}`,
    };
  }

  return {
    title: 'First Circular to Creditors, DIRRI & Notice of First Meeting of Creditors',
    statutoryHeader: 'CORPORATIONS ACT 2001 — SECTIONS 436DA, 436E & INSOLVENCY PRACTICE RULES 75-225',
    recipientLine: `TO: All Known Creditors of ${engagement.companyName} (${engagement.creditorClaims.length} Registered Claims)`,
    bodyText: `RE: ${engagement.companyName.toUpperCase()} ${legalSuffix.toUpperCase()}
ACN: ${engagement.acn} | ABN: ${engagement.abn}

1. NOTICE OF FIRST MEETING OF CREDITORS (SECTION 436E)
Notice is hereby given that the First Meeting of Creditors of the Company will be held on ${firstMeetingDate} at 11:00 AM (${engagement.state} Time) at the offices of ${firmName} and via virtual video conference.
The statutory purpose of the First Meeting under section 436E is strictly limited to:
   (a) Determining whether to appoint a Committee of Inspection (COI), and if so, who are to be the committee's members; and
   (b) Allowing creditors, by resolution under IPR 75-115, to replace the Administrators if they wish.

2. VOTING & PROOF OF DEBT (IPR 75-85 & IPR 75-115)
To be eligible to vote at the First Meeting, creditors must lodge a Formal Proof of Debt (Form 535) and, if voting by proxy, an Appointment of Proxy (Form 532) no later than 4:00 PM on the business day prior to the meeting.
Note: Under Insolvency Practice Rule 75-115, a resolution decided on a poll requires a dual majority of MORE THAN 50% in NUMBER and MORE THAN 50% in VALUE of eligible creditors voting.

3. DECLARATION OF INDEPENDENCE, RELEVANT RELATIONSHIPS AND INDEMNITIES (DIRRI)
Pursuant to section 436DA of the Corporations Act and the ARITA Code of Professional Practice, the Appointees declare that they have undertaken a conflict check and had no prior professional relationship with the Company or its directors that would impair their independence, and have received no upfront indemnity other than statutory lien rights under section 443F.

Dated: ${engagement.appointmentDateTime.slice(0, 10)}
${appointeeNames}
${firmName}`,
  };
}
