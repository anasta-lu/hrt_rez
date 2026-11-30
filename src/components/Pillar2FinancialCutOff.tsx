import React, { useState } from 'react';
import {
  ArrowRightLeft,
  Banknote,
  Check,
  FileCheck2,
  Plus,
  Scissors,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AsicCashbookCategory,
  CashbookEntry,
  CreditorClaim,
  Engagement,
  PurchaseOrder,
  StraddlePayable,
} from '../types/insolvency';
import {
  calculateEmployeeEntitlements,
  calculateStraddleSplit,
  classifyDebtorCutOff,
} from '../utils/statutoryEngine';

interface Props {
  engagement: Engagement;
  onUpdateEngagement: (updated: Engagement) => void;
}

export const Pillar2FinancialCutOff: React.FC<Props> = ({
  engagement,
  onUpdateEngagement,
}) => {
  const [subTab, setSubTab] = useState<
    'CUTOFF_SPLITTER' | 'PO_S443A' | 'CASHBOOK_13WK' | 'EMPLOYEES_S556'
  >('CUTOFF_SPLITTER');

  // Straddle form state
  const [strSupplier, setStrSupplier] = useState('');
  const [strInvNum, setStrInvNum] = useState('');
  const [strCategory, setStrCategory] =
    useState<StraddlePayable['category']>('Electricity & Gas');
  const [strStart, setStrStart] = useState('2026-11-15T00:00');
  const [strEnd, setStrEnd] = useState('2026-12-15T00:00');
  const [strExGst, setStrExGst] = useState('12000');
  const [strRansom, setStrRansom] = useState(true);

  // PO form state
  const [poSupplier, setPoSupplier] = useState('');
  const [poAbn, setPoAbn] = useState('55 102 884 910');
  const [poCategory, setPoCategory] = useState(
    'Trading Payments - Direct Cost of Sales (POs)'
  );
  const [poDesc, setPoDesc] = useState('');
  const [poAmountExGst, setPoAmountExGst] = useState('4500');

  // Cashbook form state
  const [cbParty, setCbParty] = useState('');
  const [cbDesc, setCbDesc] = useState('');
  const [cbType, setCbType] = useState<'RECEIPT' | 'PAYMENT'>('RECEIPT');
  const [cbCat, setCbCat] = useState<AsicCashbookCategory>(
    'Trading Receipts (Post-Appointment Sales)'
  );
  const [cbExGst, setCbExGst] = useState('15000');

  // Add Straddle Invoice
  const handleAddStraddle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!strSupplier.trim() || !strInvNum.trim()) return;
    const ex = Math.max(0, Number(strExGst) || 0);
    const gst = Math.round(ex * 0.1 * 100) / 100;
    const newItem: StraddlePayable = {
      id: `str-${Date.now()}`,
      supplierName: strSupplier.trim(),
      supplierAbn: '44 109 882 310',
      invoiceNumber: strInvNum.trim(),
      category: strCategory,
      billingStartDateTime: strStart,
      billingEndDateTime: strEnd,
      totalAmountExGst: ex,
      gstAmount: gst,
      totalAmountInclGst: ex + gst,
      proRataBasis: 'HOURLY',
      isRansomCreditor: strRansom,
      pushedToPodAndCashflow: false,
      notes: 'Pro-rated across exact appointment timestamp.',
    };
    onUpdateEngagement({
      ...engagement,
      straddlePayables: [newItem, ...engagement.straddlePayables],
    });
    setStrSupplier('');
    setStrInvNum('');
  };

  // Push Straddle Split -> Pre-Appt goes to POD Register, Post-Appt goes to s443A PO Register
  const handlePostStraddleToLedgers = (straddle: StraddlePayable) => {
    if (straddle.pushedToPodAndCashflow) return;
    const split = calculateStraddleSplit(straddle, engagement.appointmentDateTime);

    const newPod: CreditorClaim = {
      id: `pod-str-${Date.now()}`,
      creditorName: `${straddle.supplierName} (Pre-Appt Straddle Share #${straddle.invoiceNumber})`,
      abn: straddle.supplierAbn,
      emailOrContact: 'accounts@supplier.com.au',
      creditorClass: 'UNSECURED_TRADE',
      isRelatedParty: false,
      source: 'AUTO_STRADDLE_SPLIT',
      claimedAmount: split.preApptClaimInclGst,
      admittedAmountForDividend: split.preApptClaimInclGst,
      admittedAmountForVoting: split.preApptClaimInclGst,
      adjudicationStatus: 'ADMITTED_IN_FULL',
      adjudicationNotes: `Auto-split ${split.preApptPct}% pre-appointment share (${split.preApptHours} hrs before ${engagement.appointmentDateTime.replace('T', ' ')}).`,
      proxyStatus: 'NOT_VOTING',
      voteDirection: 'ABSTAIN',
    };

    const nextPoNum = `ADM-PO-${String(engagement.purchaseOrders.length + 1).padStart(
      4,
      '0'
    )}`;
    const postGst =
      Math.round((split.postApptLiabilityInclGst - split.postApptLiabilityExGst) * 100) /
      100;
    const newPo: PurchaseOrder = {
      id: `po-str-${Date.now()}`,
      poNumber: nextPoNum,
      supplierName: straddle.supplierName,
      supplierAbn: straddle.supplierAbn,
      category: 'Trading Payments - Rent, Utilities & IT',
      description: `Post-Appt Straddle Share (${split.postApptPct}%) of Invoice #${straddle.invoiceNumber}`,
      siteLocation: 'Wetherill Park NSW',
      requestedBy: 'Cut-Off Splitter Engine',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      requiredApprovalTier:
        split.postApptLiabilityInclGst > 5000
          ? 'APPOINTEE_PARTNER_UNLIMITED'
          : 'MANAGER_LIMIT_5K',
      approvedBy: 'L. Sterling (Partner)',
      approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: 'APPROVED_ISSUED',
      committedAmountExGst: split.postApptLiabilityExGst,
      gstAmount: postGst,
      committedAmountInclGst: split.postApptLiabilityInclGst,
      invoicedAmountInclGst: split.postApptLiabilityInclGst,
      paidAmountInclGst: 0,
      includeS443ADisclaimer: true,
    };

    const updatedStraddles = engagement.straddlePayables.map((s) =>
      s.id === straddle.id ? { ...s, pushedToPodAndCashflow: true } : s
    );

    onUpdateEngagement({
      ...engagement,
      straddlePayables: updatedStraddles,
      creditorClaims: [newPod, ...engagement.creditorClaims],
      purchaseOrders: [newPo, ...engagement.purchaseOrders],
    });
  };

  // Issue new s443A PO
  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupplier.trim() || !poDesc.trim()) return;
    const ex = Math.max(0, Number(poAmountExGst) || 0);
    const gst = Math.round(ex * 0.1 * 100) / 100;
    const incl = ex + gst;
    const nextPoNum = `ADM-PO-${String(engagement.purchaseOrders.length + 1).padStart(
      4,
      '0'
    )}`;
    const tier: PurchaseOrder['requiredApprovalTier'] =
      incl > 5000 ? 'APPOINTEE_PARTNER_UNLIMITED' : 'MANAGER_LIMIT_5K';

    const newPo: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber: nextPoNum,
      supplierName: poSupplier.trim(),
      supplierAbn: poAbn.trim(),
      category: poCategory,
      description: poDesc.trim(),
      siteLocation: 'Wetherill Park NSW',
      requestedBy: 'S. Chen (Senior Analyst)',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      requiredApprovalTier: tier,
      status: 'PENDING_APPROVAL',
      committedAmountExGst: ex,
      gstAmount: gst,
      committedAmountInclGst: incl,
      invoicedAmountInclGst: 0,
      paidAmountInclGst: 0,
      includeS443ADisclaimer: true,
    };

    onUpdateEngagement({
      ...engagement,
      purchaseOrders: [newPo, ...engagement.purchaseOrders],
    });
    setPoSupplier('');
    setPoDesc('');
  };

  const handleApprovePo = (poId: string) => {
    const updated = engagement.purchaseOrders.map((po) => {
      if (po.id !== poId) return po;
      return {
        ...po,
        status: 'APPROVED_ISSUED' as const,
        approvedBy:
          po.requiredApprovalTier === 'APPOINTEE_PARTNER_UNLIMITED'
            ? 'L. Sterling (Partner)'
            : 'T. O’Connor (Manager)',
        approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
    });
    onUpdateEngagement({ ...engagement, purchaseOrders: updated });
  };

  const handlePayPoIntoCashbook = (po: PurchaseOrder) => {
    if (po.status === 'PAID') return;
    const updatedPos = engagement.purchaseOrders.map((p) =>
      p.id === po.id
        ? {
            ...p,
            status: 'PAID' as const,
            invoicedAmountInclGst: p.committedAmountInclGst,
            paidAmountInclGst: p.committedAmountInclGst,
          }
        : p
    );

    const newCb: CashbookEntry = {
      id: `cb-po-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      reference: `PAY-${String(engagement.cashbook.length + 1).padStart(4, '0')}`,
      partyName: po.supplierName,
      description: `Settlement of ${po.poNumber} — ${po.description}`,
      type: 'PAYMENT',
      asicCategory: (po.category as AsicCashbookCategory) || 'Trading Payments - Direct Cost of Sales (POs)',
      amountExGst: po.committedAmountExGst,
      gstAmount: po.gstAmount,
      amountInclGst: po.committedAmountInclGst,
      linkedPoNumber: po.poNumber,
    };

    onUpdateEngagement({
      ...engagement,
      purchaseOrders: updatedPos,
      cashbook: [...engagement.cashbook, newCb],
    });
  };

  const handleAddCashbookEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cbParty.trim() || !cbDesc.trim()) return;
    const ex = Math.max(0, Number(cbExGst) || 0);
    const noGstCategories: AsicCashbookCategory[] = [
      'Pre-Appointment Bank Sweep',
      'Secured Creditor / FEG Advance Received',
      'Trading Payments - Post-Appointment Wages & Super',
      'Secured Creditor Distribution',
      'Priority / Unsecured Dividend Distribution',
    ];
    const gst = noGstCategories.includes(cbCat) ? 0 : Math.round(ex * 0.1 * 100) / 100;
    const newEntry: CashbookEntry = {
      id: `cb-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      reference: `${cbType === 'RECEIPT' ? 'REC' : 'PAY'}-${String(
        engagement.cashbook.length + 1
      ).padStart(4, '0')}`,
      partyName: cbParty.trim(),
      description: cbDesc.trim(),
      type: cbType,
      asicCategory: cbCat,
      amountExGst: ex,
      gstAmount: gst,
      amountInclGst: ex + gst,
    };
    onUpdateEngagement({
      ...engagement,
      cashbook: [...engagement.cashbook, newEntry],
    });
    setCbParty('');
    setCbDesc('');
  };

  const handleToggleEmployeeExcluded = (empId: string) => {
    const updated = engagement.employees.map((emp) =>
      emp.id === empId ? { ...emp, isExcludedEmployee: !emp.isExcludedEmployee } : emp
    );
    onUpdateEngagement({ ...engagement, employees: updated });
  };

  const handleToggleEmployeeDay1Status = (empId: string) => {
    const updated = engagement.employees.map((emp) =>
      emp.id === empId
        ? {
            ...emp,
            day1Status:
              emp.day1Status === 'RETAINED_TRADING_ON'
                ? ('TERMINATED_DAY_1' as const)
                : ('RETAINED_TRADING_ON' as const),
          }
        : emp
    );
    onUpdateEngagement({ ...engagement, employees: updated });
  };

  // Summary calculations
  const totalReceipts = engagement.cashbook
    .filter((c) => c.type === 'RECEIPT')
    .reduce((a, b) => a + b.amountInclGst, 0);
  const totalPayments = engagement.cashbook
    .filter((c) => c.type === 'PAYMENT')
    .reduce((a, b) => a + b.amountInclGst, 0);
  const currentTrustCashBalance = totalReceipts - totalPayments;

  const totalPoCommitted = engagement.purchaseOrders
    .filter((p) => p.status !== 'CANCELLED')
    .reduce((a, b) => a + b.committedAmountInclGst, 0);
  const totalPoPaid = engagement.purchaseOrders
    .filter((p) => p.status !== 'CANCELLED')
    .reduce((a, b) => a + b.paidAmountInclGst, 0);
  const unpaidS443ALiability = Math.max(0, totalPoCommitted - totalPoPaid);
  const unencumberedTradingHeadroom = currentTrustCashBalance - unpaidS443ALiability;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Sub-navigation bar */}
      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subTab === 'CUTOFF_SPLITTER' ? 'active' : ''}`}
          onClick={() => setSubTab('CUTOFF_SPLITTER')}
        >
          <Scissors size={15} />
          1. Pre/Post Cut-Off Splitter (Straddle AP & AR Debtors)
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'PO_S443A' ? 'active' : ''}`}
          onClick={() => setSubTab('PO_S443A')}
        >
          <FileCheck2 size={15} />
          2. Post-Appt Purchase Orders & s443A Personal Liability ({engagement.purchaseOrders.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'CASHBOOK_13WK' ? 'active' : ''}`}
          onClick={() => setSubTab('CASHBOOK_13WK')}
        >
          <Banknote size={15} />
          3. ASIC Form 5602/5603 R&P Cashbook & 13-Week Cashflow
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'EMPLOYEES_S556' ? 'active' : ''}`}
          onClick={() => setSubTab('EMPLOYEES_S556')}
        >
          <Users size={15} />
          4. Employee Entitlements (s556(1A) Caps & FEG)
        </button>
      </div>

      {/* SUBTAB 1: PRE/POST CUT-OFF SPLITTER */}
      {subTab === 'CUTOFF_SPLITTER' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">
                  <Scissors size={17} />
                  Straddle Accounts Payable Pro-Rata Splitter (Exact Appointment Cut-Off: {engagement.appointmentDateTime.replace('T', ' ')})
                </h2>
                <p className="panel-subtitle">
                  Automatically splits utility, rent, IT hosting, and freight bills that cross the exact appointment hour into Pre-Appointment Unsecured Claims vs. Post-Appointment s443A Trading Expenses.
                </p>
              </div>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <form
                onSubmit={handleAddStraddle}
                className="form-grid"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  alignItems: 'end',
                }}
              >
                <div className="form-field">
                  <label htmlFor="str-sup">Supplier / Utility Name</label>
                  <input
                    id="str-sup"
                    className="input"
                    placeholder="e.g., AGL Industrial Gas..."
                    value={strSupplier}
                    onChange={(e) => setStrSupplier(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="str-inv">Invoice # & Category</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      id="str-inv"
                      className="input"
                      style={{ width: '45%' }}
                      placeholder="INV-#"
                      value={strInvNum}
                      onChange={(e) => setStrInvNum(e.target.value)}
                    />
                    <select
                      className="select"
                      style={{ width: '55%' }}
                      value={strCategory}
                      onChange={(e) =>
                        setStrCategory(e.target.value as StraddlePayable['category'])
                      }
                    >
                      <option value="Electricity & Gas">Electricity & Gas</option>
                      <option value="Commercial Rent & Outgoings">Commercial Rent & Outgoings</option>
                      <option value="Software & Cloud IT Hosting">Software & Cloud IT Hosting</option>
                      <option value="Logistics & Freight">Logistics & Freight</option>
                      <option value="Payroll & Subcontractors">Payroll & Subcontractors</option>
                    </select>
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="str-start">Billing Period Start</label>
                  <input
                    id="str-start"
                    type="datetime-local"
                    className="input"
                    value={strStart}
                    onChange={(e) => setStrStart(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="str-end">Billing Period End</label>
                  <input
                    id="str-end"
                    type="datetime-local"
                    className="input"
                    value={strEnd}
                    onChange={(e) => setStrEnd(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="str-amt">Amount Ex GST ($)</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      id="str-amt"
                      type="number"
                      className="input"
                      style={{ width: '110px' }}
                      value={strExGst}
                      onChange={(e) => setStrExGst(e.target.value)}
                    />
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
                      <input
                        type="checkbox"
                        checked={strRansom}
                        onChange={(e) => setStrRansom(e.target.checked)}
                      />
                      Ransom?
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Plus size={14} /> Split Bill
                    </button>
                  </div>
                </div>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice & Supplier</th>
                      <th>Billing Period (Crossing {engagement.appointmentDateTime.replace('T', ' ')})</th>
                      <th className="num">Total (Incl GST)</th>
                      <th className="num">Pre-Appt Share (%)</th>
                      <th className="num">Pre-Appt Unsecured Claim ($)</th>
                      <th className="num">Post-Appt Share (%)</th>
                      <th className="num">Post-Appt s443A Liability ($)</th>
                      <th>Post to POD & PO Register</th>
                    </tr>
                  </thead>
                  <tbody>
                    {engagement.straddlePayables.map((sp) => {
                      const split = calculateStraddleSplit(
                        sp,
                        engagement.appointmentDateTime
                      );
                      return (
                        <tr key={sp.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{sp.supplierName}</div>
                            <div style={{ display: 'flex', gap: '6px', marginTop: '3px', alignItems: 'center' }}>
                              <span className="tabular-nums" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                                #{sp.invoiceNumber} ({sp.category})
                              </span>
                              {sp.isRansomCreditor && (
                                <span className="badge badge-danger">Ransom / Essential</span>
                              )}
                            </div>
                          </td>
                          <td className="tabular-nums" style={{ fontSize: '12px' }}>
                            <div>{sp.billingStartDateTime.replace('T', ' ')} &rarr;</div>
                            <div>{sp.billingEndDateTime.replace('T', ' ')}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              ({split.preApptHours}h Pre / {split.postApptHours}h Post)
                            </div>
                          </td>
                          <td className="num" style={{ fontWeight: 600 }}>
                            ${sp.totalAmountInclGst.toLocaleString()}
                          </td>
                          <td className="num">{split.preApptPct.toFixed(1)}%</td>
                          <td className="num">
                            <span className="badge badge-pre">
                              ${split.preApptClaimInclGst.toLocaleString()}
                            </span>
                          </td>
                          <td className="num">{split.postApptPct.toFixed(1)}%</td>
                          <td className="num">
                            <span className="badge badge-post">
                              ${split.postApptLiabilityInclGst.toLocaleString()}
                            </span>
                          </td>
                          <td>
                            {sp.pushedToPodAndCashflow ? (
                              <span className="badge badge-success">
                                <Check size={12} /> Posted to POD & POs
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handlePostStraddleToLedgers(sp)}
                              >
                                <ArrowRightLeft size={13} /> Post Split to Ledgers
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
          </section>

          {/* ACCOUNTS RECEIVABLE (DEBTORS) PRE vs POST CUT-OFF */}
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">
                  Accounts Receivable (Debtors) Cut-Off & Encumbrance Split
                </h2>
                <p className="panel-subtitle">
                  Separates Pre-Appointment Circulating Debtors (subject to s561 employee priority ahead of AllPAAP bank), Factored Debtors (owned by Invoice Financier), and Post-Appointment Trading Sales.
                </p>
              </div>
            </div>
            <div className="panel-body">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice #</th>
                      <th>Customer Name</th>
                      <th>Issue Timestamp</th>
                      <th className="num">Gross Invoiced ($)</th>
                      <th className="num">Collected ($)</th>
                      <th className="num">Doubtful Allowance ($)</th>
                      <th className="num">Net Realizable ($)</th>
                      <th>Cut-Off & Security Classification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {engagement.debtors.map((d) => {
                      const cut = classifyDebtorCutOff(d, engagement.appointmentDateTime);
                      return (
                        <tr key={d.id}>
                          <td className="tabular-nums" style={{ fontWeight: 600 }}>
                            {d.invoiceNumber}
                          </td>
                          <td style={{ fontWeight: 600 }}>{d.customerName}</td>
                          <td className="tabular-nums">{d.issueDateTime.replace('T', ' ')}</td>
                          <td className="num">${d.amountInclGst.toLocaleString()}</td>
                          <td className="num">${d.collectedAmount.toLocaleString()}</td>
                          <td className="num">${d.disputedOrBadDebtAllowance.toLocaleString()}</td>
                          <td className="num" style={{ fontWeight: 700 }}>
                            ${cut.netRealizableAmount.toLocaleString()}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                !cut.isPreAppointment
                                  ? 'badge-success'
                                  : d.encumberedBy === 'FACTORING_FINANCIER'
                                  ? 'badge-danger'
                                  : 'badge-info'
                              }`}
                            >
                              {cut.legalBucketLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 2: POST-APPOINTMENT s443A PO & PERSONAL LIABILITY SYSTEM */}
      {subTab === 'PO_S443A' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="statutory-callout">
            <div className="statutory-callout-title">
              <ShieldAlert size={16} />
              Section 443A Personal Liability Guardrail — Committed Spend vs. Trust Cash Headroom
            </div>
            <div>
              Under <strong>s443A(1) Corporations Act 2001</strong>, an Administrator is personally liable for debts incurred in performing functions (services rendered, goods bought, property leased). Current Trust Cash Balance is{' '}
              <strong className="tabular-nums">${currentTrustCashBalance.toLocaleString()}</strong> against Unpaid PO Commitments of{' '}
              <strong className="tabular-nums">${unpaidS443ALiability.toLocaleString()}</strong>, leaving{' '}
              <strong className="tabular-nums" style={{ color: 'var(--status-success-text)' }}>
                ${unencumberedTradingHeadroom.toLocaleString()}
              </strong>{' '}
              in unencumbered cash headroom.
            </div>
          </div>

          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">
                  <FileCheck2 size={17} />
                  Post-Appointment Purchase Order (ADM-PO) Generator & Approval Register
                </h2>
                <p className="panel-subtitle">
                  Sequential PO control with tiered sign-off limits (Manager up to $5,000; Appointee Partner &gt;$5,000) and one-click settlement into the ASIC Form 5602 Cashbook.
                </p>
              </div>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <form
                onSubmit={handleCreatePo}
                className="form-grid"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  alignItems: 'end',
                }}
              >
                <div className="form-field">
                  <label htmlFor="po-sup">Supplier Name & ABN</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      id="po-sup"
                      className="input"
                      style={{ width: '60%' }}
                      placeholder="Supplier Pty Ltd"
                      value={poSupplier}
                      onChange={(e) => setPoSupplier(e.target.value)}
                    />
                    <input
                      className="input"
                      style={{ width: '40%' }}
                      placeholder="ABN"
                      value={poAbn}
                      onChange={(e) => setPoAbn(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="po-cat">ASIC Form 5602 Expense Category</label>
                  <select
                    id="po-cat"
                    className="select"
                    value={poCategory}
                    onChange={(e) => setPoCategory(e.target.value)}
                  >
                    <option value="Trading Payments - Direct Cost of Sales (POs)">
                      Trading Payments - Direct Cost of Sales (POs)
                    </option>
                    <option value="Asset Preservation, Insurance & Locksmiths">
                      Asset Preservation, Insurance & Locksmiths
                    </option>
                    <option value="Trading Payments - Rent, Utilities & IT">
                      Trading Payments - Rent, Utilities & IT
                    </option>
                    <option value="Appointee Remuneration & Legal Disbursements">
                      Appointee Remuneration & Legal Disbursements
                    </option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="po-desc">Goods / Services Description</label>
                  <input
                    id="po-desc"
                    className="input"
                    placeholder="Exact specification of post-appointment order..."
                    value={poDesc}
                    onChange={(e) => setPoDesc(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="po-amt">Order Amount Ex GST ($)</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="po-amt"
                      type="number"
                      className="input"
                      value={poAmountExGst}
                      onChange={(e) => setPoAmountExGst(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary">
                      <Plus size={15} /> Issue ADM-PO
                    </button>
                  </div>
                </div>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>PO Number</th>
                      <th>Supplier & Description</th>
                      <th>Approval Tier & Sign-Off</th>
                      <th>Status</th>
                      <th className="num">Committed (Incl GST)</th>
                      <th className="num">Invoiced ($)</th>
                      <th className="num">Paid ($)</th>
                      <th className="num">Open s443A Liability</th>
                      <th>Workflow Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {engagement.purchaseOrders.map((po) => {
                      const openLiab = Math.max(
                        0,
                        po.committedAmountInclGst - po.paidAmountInclGst
                      );
                      return (
                        <tr key={po.id}>
                          <td className="tabular-nums" style={{ fontWeight: 700 }}>
                            {po.poNumber}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{po.supplierName}</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                              {po.description}
                            </div>
                          </td>
                          <td>
                            <span className="badge badge-pre">
                              {po.requiredApprovalTier === 'APPOINTEE_PARTNER_UNLIMITED'
                                ? 'Partner Sign-Off (>$5k)'
                                : 'Manager Limit (<=$5k)'}
                            </span>
                            {po.approvedBy && (
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>
                                Signed: {po.approvedBy} ({po.approvedAt})
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                po.status === 'PAID'
                                  ? 'badge-success'
                                  : po.status === 'PENDING_APPROVAL'
                                  ? 'badge-danger'
                                  : 'badge-post'
                              }`}
                            >
                              {po.status}
                            </span>
                          </td>
                          <td className="num" style={{ fontWeight: 600 }}>
                            ${po.committedAmountInclGst.toLocaleString()}
                          </td>
                          <td className="num">${po.invoicedAmountInclGst.toLocaleString()}</td>
                          <td className="num">${po.paidAmountInclGst.toLocaleString()}</td>
                          <td className="num" style={{ fontWeight: 700 }}>
                            ${openLiab.toLocaleString()}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              {po.status === 'PENDING_APPROVAL' && (
                                <button
                                  type="button"
                                  className="btn btn-amber btn-sm"
                                  onClick={() => handleApprovePo(po.id)}
                                >
                                  Approve & Sign PO
                                </button>
                              )}
                              {(po.status === 'APPROVED_ISSUED' ||
                                po.status === 'INVOICED') && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handlePayPoIntoCashbook(po)}
                                >
                                  Pay & Post to Cashbook
                                </button>
                              )}
                              {po.status === 'PAID' && (
                                <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                  Settled in Cashbook
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4}>TOTAL POST-APPOINTMENT s443A PO COMMITMENTS</td>
                      <td className="num">${totalPoCommitted.toLocaleString()}</td>
                      <td className="num">
                        $
                        {engagement.purchaseOrders
                          .reduce((a, b) => a + b.invoicedAmountInclGst, 0)
                          .toLocaleString()}
                      </td>
                      <td className="num">${totalPoPaid.toLocaleString()}</td>
                      <td className="num">${unpaidS443ALiability.toLocaleString()}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 3: ASIC FORM 5602/5603 R&P CASHBOOK & 13-WEEK ROLLING CASHFLOW */}
      {subTab === 'CASHBOOK_13WK' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">
                  <Banknote size={17} />
                  ASIC Form 5602 / 5603 Statutory Receipts & Payments (R&P) Trust Cashbook
                </h2>
                <p className="panel-subtitle">
                  Post-Appointment Bank Account: <strong>{engagement.postAppointmentAccountName}</strong> (BSB: {engagement.postAppointmentBsb} | Account: {engagement.postAppointmentAccountNumber})
                </p>
              </div>
              <span className="badge badge-success" style={{ fontSize: '12.5px' }}>
                Cleared Trust Balance: ${currentTrustCashBalance.toLocaleString()}
              </span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <form
                onSubmit={handleAddCashbookEntry}
                className="form-grid"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  alignItems: 'end',
                }}
              >
                <div className="form-field">
                  <label htmlFor="cb-type">Transaction Type & Party</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select
                      id="cb-type"
                      className="select"
                      style={{ width: '38%' }}
                      value={cbType}
                      onChange={(e) => setCbType(e.target.value as 'RECEIPT' | 'PAYMENT')}
                    >
                      <option value="RECEIPT">RECEIPT (+)</option>
                      <option value="PAYMENT">PAYMENT (-)</option>
                    </select>
                    <input
                      className="input"
                      style={{ width: '62%' }}
                      placeholder="Payer / Payee Name"
                      value={cbParty}
                      onChange={(e) => setCbParty(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="cb-cat">ASIC Form 5602 Statutory Category</label>
                  <select
                    id="cb-cat"
                    className="select"
                    value={cbCat}
                    onChange={(e) => setCbCat(e.target.value as AsicCashbookCategory)}
                  >
                    <option value="Trading Receipts (Post-Appointment Sales)">
                      Trading Receipts (Post-Appointment Sales)
                    </option>
                    <option value="Asset Realisations - Circulating (Debtors/Stock)">
                      Asset Realisations - Circulating (Debtors/Stock)
                    </option>
                    <option value="Asset Realisations - Non-Circulating (Fixed/PMSI)">
                      Asset Realisations - Non-Circulating (Fixed/PMSI)
                    </option>
                    <option value="Pre-Appointment Bank Sweep">
                      Pre-Appointment Bank Sweep
                    </option>
                    <option value="Trading Payments - Direct Cost of Sales (POs)">
                      Trading Payments - Direct Cost of Sales (POs)
                    </option>
                    <option value="Trading Payments - Post-Appointment Wages & Super">
                      Trading Payments - Post-Appointment Wages & Super
                    </option>
                    <option value="Trading Payments - Rent, Utilities & IT">
                      Trading Payments - Rent, Utilities & IT
                    </option>
                    <option value="Asset Preservation, Insurance & Locksmiths">
                      Asset Preservation, Insurance & Locksmiths
                    </option>
                    <option value="Appointee Remuneration & Legal Disbursements">
                      Appointee Remuneration & Legal Disbursements
                    </option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="cb-desc">Narration / Voucher Reference</label>
                  <input
                    id="cb-desc"
                    className="input"
                    placeholder="Statutory voucher description..."
                    value={cbDesc}
                    onChange={(e) => setCbDesc(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="cb-amt">Amount Ex GST ($)</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="cb-amt"
                      type="number"
                      className="input"
                      value={cbExGst}
                      onChange={(e) => setCbExGst(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary">
                      <Plus size={15} /> Post R&P
                    </button>
                  </div>
                </div>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Voucher Ref</th>
                      <th>Payer / Payee</th>
                      <th>ASIC Form 5602 / 5603 Classification</th>
                      <th>Description</th>
                      <th className="num">Receipt (Incl GST)</th>
                      <th className="num">Payment (Incl GST)</th>
                      <th className="num">GST ($)</th>
                      <th className="num">Running Trust Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      let running = 0;
                      return engagement.cashbook.map((c) => {
                        if (c.type === 'RECEIPT') running += c.amountInclGst;
                        else running -= c.amountInclGst;
                        return (
                          <tr key={c.id}>
                            <td className="tabular-nums">{c.date}</td>
                            <td className="tabular-nums" style={{ fontWeight: 600 }}>
                              {c.reference}
                            </td>
                            <td style={{ fontWeight: 600 }}>{c.partyName}</td>
                            <td>
                              <span className="badge badge-pre">{c.asicCategory}</span>
                            </td>
                            <td>{c.description}</td>
                            <td className="num" style={{ color: 'var(--status-success-text)', fontWeight: 600 }}>
                              {c.type === 'RECEIPT'
                                ? `$${c.amountInclGst.toLocaleString()}`
                                : '-'}
                            </td>
                            <td className="num" style={{ color: 'var(--status-danger-text)', fontWeight: 600 }}>
                              {c.type === 'PAYMENT'
                                ? `$${c.amountInclGst.toLocaleString()}`
                                : '-'}
                            </td>
                            <td className="num">${c.gstAmount.toLocaleString()}</td>
                            <td className="num" style={{ fontWeight: 700 }}>
                              ${running.toLocaleString()}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={5}>TOTAL STATUTORY RECEIPTS & PAYMENTS</td>
                      <td className="num">${totalReceipts.toLocaleString()}</td>
                      <td className="num">${totalPayments.toLocaleString()}</td>
                      <td className="num">
                        $
                        {engagement.cashbook
                          .reduce((a, b) => a + b.gstAmount, 0)
                          .toLocaleString()}
                      </td>
                      <td className="num">${currentTrustCashBalance.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>

          {/* 13-WEEK ROLLING CASHFLOW FORECAST */}
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">
                  13-Week Rolling Administration Trading Cashflow Forecast
                </h2>
                <p className="panel-subtitle">
                  Monitors weekly liquidity headroom across the convening period, Second Meeting, and DOCA/dividend transition.
                </p>
              </div>
            </div>
            <div className="panel-body">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Week</th>
                      <th>Week Ending</th>
                      <th className="num">Trading Sales ($)</th>
                      <th className="num">Asset / Bank Realisations ($)</th>
                      <th className="num">Debtor Collections ($)</th>
                      <th className="num">Payroll & Super ($)</th>
                      <th className="num">Supplier POs ($)</th>
                      <th className="num">Rent, Power & Insurance ($)</th>
                      <th className="num">IP Fees ($)</th>
                      <th className="num">Net Weekly Cash ($)</th>
                      <th className="num">Closing Bank Balance ($)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      let cumulative = 0;
                      return engagement.cashflowWeeks.map((w) => {
                        const inflows =
                          w.forecastTradingReceipts +
                          w.forecastAssetRealisations +
                          w.forecastDebtorCollections;
                        const outflows =
                          w.forecastPayrollAndSuper +
                          w.forecastSupplierPos +
                          w.forecastRentAndUtilities +
                          w.forecastInsuranceAndSecurity +
                          w.forecastProfessionalFees;
                        const netWeek = inflows - outflows;
                        cumulative += netWeek;
                        return (
                          <tr key={w.weekNumber}>
                            <td className="tabular-nums" style={{ fontWeight: 700 }}>
                              Wk {w.weekNumber}
                            </td>
                            <td className="tabular-nums">{w.weekEndingDate}</td>
                            <td className="num">
                              ${w.forecastTradingReceipts.toLocaleString()}
                            </td>
                            <td className="num">
                              ${w.forecastAssetRealisations.toLocaleString()}
                            </td>
                            <td className="num">
                              ${w.forecastDebtorCollections.toLocaleString()}
                            </td>
                            <td className="num">
                              ${w.forecastPayrollAndSuper.toLocaleString()}
                            </td>
                            <td className="num">
                              ${w.forecastSupplierPos.toLocaleString()}
                            </td>
                            <td className="num">
                              $
                              {(
                                w.forecastRentAndUtilities +
                                w.forecastInsuranceAndSecurity
                              ).toLocaleString()}
                            </td>
                            <td className="num">
                              ${w.forecastProfessionalFees.toLocaleString()}
                            </td>
                            <td
                              className="num"
                              style={{
                                fontWeight: 600,
                                color:
                                  netWeek >= 0
                                    ? 'var(--status-success-text)'
                                    : 'var(--status-danger-text)',
                              }}
                            >
                              {netWeek >= 0
                                ? `+$${netWeek.toLocaleString()}`
                                : `-$${Math.abs(netWeek).toLocaleString()}`}
                            </td>
                            <td className="num" style={{ fontWeight: 700 }}>
                              ${cumulative.toLocaleString()}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 4: EMPLOYEE ENTITLEMENTS CALCULATOR (s556(1A) CAPS & FEG) */}
      {subTab === 'EMPLOYEES_S556' && (
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <h2 className="panel-title">
                <Users size={17} />
                Employee Entitlements Calculator — Section 556(1)(e)/(g)/(h), s556(1A) Excluded Director Caps & FEG
              </h2>
              <p className="panel-subtitle">
                Automatically applies s556(1A)-(1C) statutory caps to Excluded Employees (Directors/Spouses/Relatives: $2,000 Wages/Super, $1,500 Leave, $0 Redundancy), routing excess claims to Ordinary Unsecured Creditors and calculating Commonwealth FEG eligibility.
              </p>
            </div>
          </div>
          <div className="panel-body">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee & Role</th>
                    <th>s556(2) Excluded Status (Click)</th>
                    <th>Day 1 Action (Click)</th>
                    <th className="num">Raw Accrued Total ($)</th>
                    <th className="num">Tier 1: s556(1)(e) Wages & Super</th>
                    <th className="num">Tier 2: s556(1)(g) Annual & LSL</th>
                    <th className="num">Tier 3: s556(1)(h) PILON & Redundancy</th>
                    <th className="num">Admitted s556 Priority ($)</th>
                    <th className="num">Unsecured Spillover ($)</th>
                    <th className="num">FEG Scheme Advance ($)</th>
                  </tr>
                </thead>
                <tbody>
                  {engagement.employees.map((emp) => {
                    const c = calculateEmployeeEntitlements(emp, engagement);
                    return (
                      <tr key={emp.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{emp.fullName}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            {emp.role} (${emp.baseWeeklyWage.toLocaleString()}/wk)
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleToggleEmployeeExcluded(emp.id)}
                            className={`badge ${
                              emp.isExcludedEmployee ? 'badge-danger' : 'badge-info'
                            }`}
                            style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}
                          >
                            {emp.isExcludedEmployee
                              ? 'EXCLUDED (Director/Relative Caps)'
                              : 'Ordinary Employee (Full s556)'}
                          </button>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleToggleEmployeeDay1Status(emp.id)}
                            className={`badge ${
                              emp.day1Status === 'RETAINED_TRADING_ON'
                                ? 'badge-success'
                                : 'badge-post'
                            }`}
                            style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}
                          >
                            {emp.day1Status === 'RETAINED_TRADING_ON'
                              ? 'RETAINED (Trading On)'
                              : 'TERMINATED DAY 1'}
                          </button>
                        </td>
                        <td className="num">${c.rawTotalAccrued.toLocaleString()}</td>
                        <td className="num">${c.s556TierEWagesAndSuper.toLocaleString()}</td>
                        <td className="num">${c.s556TierGLeaveAndLsl.toLocaleString()}</td>
                        <td className="num">
                          ${c.s556TierHRetrenchmentAndPilon.toLocaleString()}
                        </td>
                        <td className="num" style={{ fontWeight: 700 }}>
                          ${c.s556TotalPriorityAdmitted.toLocaleString()}
                        </td>
                        <td
                          className="num"
                          style={{
                            color:
                              c.unsecuredSpilloverClaim > 0
                                ? 'var(--status-danger-text)'
                                : 'var(--text-muted)',
                            fontWeight: c.unsecuredSpilloverClaim > 0 ? 700 : 400,
                          }}
                        >
                          ${c.unsecuredSpilloverClaim.toLocaleString()}
                        </td>
                        <td className="num" style={{ fontWeight: 600 }}>
                          ${c.fegEligibleTotal.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  {(() => {
                    const totals = engagement.employees.reduce(
                      (acc, emp) => {
                        const c = calculateEmployeeEntitlements(emp, engagement);
                        acc.raw += c.rawTotalAccrued;
                        acc.tierE += c.s556TierEWagesAndSuper;
                        acc.tierG += c.s556TierGLeaveAndLsl;
                        acc.tierH += c.s556TierHRetrenchmentAndPilon;
                        acc.priority += c.s556TotalPriorityAdmitted;
                        acc.spillover += c.unsecuredSpilloverClaim;
                        acc.feg += c.fegEligibleTotal;
                        return acc;
                      },
                      {
                        raw: 0,
                        tierE: 0,
                        tierG: 0,
                        tierH: 0,
                        priority: 0,
                        spillover: 0,
                        feg: 0,
                      }
                    );
                    return (
                      <tr>
                        <td colSpan={3}>TOTAL EMPLOYEE ENTITLEMENTS (FLOWS TO s556/s561 EOS WATERFALL)</td>
                        <td className="num">${totals.raw.toLocaleString()}</td>
                        <td className="num">${totals.tierE.toLocaleString()}</td>
                        <td className="num">${totals.tierG.toLocaleString()}</td>
                        <td className="num">${totals.tierH.toLocaleString()}</td>
                        <td className="num">${totals.priority.toLocaleString()}</td>
                        <td className="num">${totals.spillover.toLocaleString()}</td>
                        <td className="num">${totals.feg.toLocaleString()}</td>
                      </tr>
                    );
                  })()}
                </tfoot>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
