import React from 'react';
import {
  AlertOctagon,
  Award,
  Layers,
  Scale,
  SearchCode,
  TrendingUp,
} from 'lucide-react';
import type { Engagement } from '../types/insolvency';
import {
  analyzePreferenceTransaction,
  calculateEosWaterfall,
} from '../utils/statutoryEngine';

interface Props {
  engagement: Engagement;
  onUpdateEngagement: (updated: Engagement) => void;
}

export const Pillar5WaterfallAndForensics: React.FC<Props> = ({
  engagement,
  onUpdateEngagement,
}) => {
  const eos = calculateEosWaterfall(engagement);
  const liq = eos.liquidationScenario;
  const doca = eos.vaOrDocaScenario;

  const handleTogglePlyminIndicator = (indId: string) => {
    const updated = engagement.insolvencyIndicators.map((ind) =>
      ind.id === indId ? { ...ind, isObserved: !ind.isObserved } : ind
    );
    onUpdateEngagement({ ...engagement, insolvencyIndicators: updated });
  };

  const handleToggleRunningAccount = (prefId: string) => {
    const updated = engagement.preferenceTransactions.map((p) =>
      p.id === prefId
        ? {
            ...p,
            isContinuingBusinessRelationship: !p.isContinuingBusinessRelationship,
          }
        : p
    );
    onUpdateEngagement({ ...engagement, preferenceTransactions: updated });
  };

  const observedIndicators = engagement.insolvencyIndicators.filter(
    (i) => i.isObserved
  );
  const earliestInsolvencyDate =
    observedIndicators
      .map((i) => i.dateFirstObserved)
      .sort()[0] || engagement.relationBackDate;
  const insolvencySeverityScore = observedIndicators.reduce(
    (a, b) => a + b.weightScore,
    0
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* PART A: ESTIMATED OUTCOME STATEMENT (EOS) & s556 / s561 PRIORITY WATERFALL */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Layers size={17} />
              Estimated Outcome Statement (EOS) & Section 556 / Section 561 Statutory Priority Waterfall
            </h2>
            <p className="panel-subtitle">
              Live waterfall fed automatically by Fixed Assets, Stock/ROT Adjudication, Circulating Debtors, Employee Entitlements (with s556(1A) caps), PODs, and Post-Badenoch Preference Recoveries.
            </p>
          </div>
          <span
            className={`badge ${
              eos.betterOutcomeWinner === 'DOCA_OR_VA_TRADING'
                ? 'badge-success'
                : 'badge-info'
            }`}
            style={{ fontSize: '12.5px', padding: '6px 12px' }}
          >
            <Award size={14} /> s439A Recommendation:{' '}
            {eos.betterOutcomeWinner === 'DOCA_OR_VA_TRADING'
              ? `Recommend DOCA (+${eos.unsecuredCentsDelta}c / $1 higher Unsecured Dividend)`
              : `Recommend Immediate Liquidation (+${Math.abs(eos.unsecuredCentsDelta)}c / $1)`}
          </span>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Interactive Scenario Sensitivity Controls */}
          <div
            className="form-grid"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              alignItems: 'center',
            }}
          >
            <div className="form-field">
              <label htmlFor="eos-doca-fund">
                DOCA Proponent Contribution Fund ($)
              </label>
              <input
                id="eos-doca-fund"
                type="number"
                className="input"
                value={engagement.docaFundContribution}
                onChange={(e) =>
                  onUpdateEngagement({
                    ...engagement,
                    docaFundContribution: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div className="form-field">
              <label htmlFor="eos-allpaap-debt">
                AllPAAP Secured Bank Total Debt ($)
              </label>
              <input
                id="eos-allpaap-debt"
                type="number"
                className="input"
                value={engagement.allpaapTotalDebtClaimed}
                onChange={(e) =>
                  onUpdateEngagement({
                    ...engagement,
                    allpaapTotalDebtClaimed: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div className="form-field">
              <label htmlFor="eos-liq-rem">
                IP Remuneration (Liquidation vs DOCA $)
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="eos-liq-rem"
                  type="number"
                  className="input"
                  style={{ width: '50%' }}
                  value={engagement.ipRemunerationLiquidationScenario}
                  onChange={(e) =>
                    onUpdateEngagement({
                      ...engagement,
                      ipRemunerationLiquidationScenario: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    })
                  }
                />
                <input
                  type="number"
                  className="input"
                  style={{ width: '50%' }}
                  value={engagement.ipRemunerationVaOrDocaScenario}
                  onChange={(e) =>
                    onUpdateEngagement({
                      ...engagement,
                      ipRemunerationVaOrDocaScenario: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    })
                  }
                />
              </div>
            </div>
            <div className="form-field">
              <label>Related-Party Creditor Treatment in DOCA</label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  paddingTop: '6px',
                }}
              >
                <input
                  type="checkbox"
                  checked={engagement.docaExcludesRelatedPartyCreditors}
                  onChange={(e) =>
                    onUpdateEngagement({
                      ...engagement,
                      docaExcludesRelatedPartyCreditors: e.target.checked,
                    })
                  }
                />
                Subordinate / Exclude Related-Party PODs in DOCA
              </label>
            </div>
          </div>

          {/* EOS Waterfall Table */}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Statutory Priority Waterfall Tier & Asset Pool</th>
                  <th>Corporations Act / PPSA Basis</th>
                  <th className="num">Scenario A: Immediate Liquidation ($)</th>
                  <th className="num">Scenario B: Trading-On & DOCA Proposal ($)</th>
                </tr>
              </thead>
              <tbody>
                {/* SECTION 1: NON-CIRCULATING ASSETS */}
                <tr style={{ backgroundColor: 'var(--bg-surface-subtle)', fontWeight: 700 }}>
                  <td colSpan={4}>
                    1. NON-CIRCULATING ASSETS (FIXED CHARGE &amp; PMSI EQUIPMENT POOL)
                  </td>
                </tr>
                <tr>
                  <td>Gross Fixed Asset Realisations (Incl. Vested Serial-Defective Assets)</td>
                  <td className="tabular-nums">s554E / s164 PPSA</td>
                  <td className="num">${liq.grossFixedAssetRealisations.toLocaleString()}</td>
                  <td className="num">${doca.grossFixedAssetRealisations.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Less: Valid PMSI Equipment Financier Super-Priority Payouts</td>
                  <td className="tabular-nums">s62(3) PPSA PMSI</td>
                  <td className="num" style={{ color: 'var(--status-danger-text)' }}>
                    (${liq.pmsiFinancierPayouts.toLocaleString()})
                  </td>
                  <td className="num" style={{ color: 'var(--status-danger-text)' }}>
                    (${doca.pmsiFinancierPayouts.toLocaleString()})
                  </td>
                </tr>
                <tr>
                  <td>Less: Non-Circulating Realisation Costs ({engagement.estimatedRealisationCostPct}%)</td>
                  <td className="tabular-nums">s556(1)(a)</td>
                  <td className="num">
                    (${liq.nonCirculatingRealisationCosts.toLocaleString()})
                  </td>
                  <td className="num">
                    (${doca.nonCirculatingRealisationCosts.toLocaleString()})
                  </td>
                </tr>
                <tr>
                  <td>Paid to AllPAAP Secured Bank from Non-Circulating Pool</td>
                  <td>{engagement.allpaapSecuredBankName}</td>
                  <td className="num">
                    (${liq.allpaapPaidFromNonCirculating.toLocaleString()})
                  </td>
                  <td className="num">
                    (${doca.allpaapPaidFromNonCirculating.toLocaleString()})
                  </td>
                </tr>

                {/* SECTION 2: CIRCULATING ASSETS */}
                <tr style={{ backgroundColor: 'var(--bg-surface-subtle)', fontWeight: 700 }}>
                  <td colSpan={4}>
                    2. CIRCULATING ASSET POOL (SUBJECT TO SECTION 561 EMPLOYEE PRIORITY OVER ALLPAAP BANK)
                  </td>
                </tr>
                <tr>
                  <td>Pre-Appointment Frozen Bank Balance Swept</td>
                  <td className="tabular-nums">s437A / s474</td>
                  <td className="num">${liq.preApptBankSweep.toLocaleString()}</td>
                  <td className="num">${doca.preApptBankSweep.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Circulating Pre-Appointment Debtors Realised (Excl. Factored)</td>
                  <td className="tabular-nums">s340 PPSA Circulating</td>
                  <td className="num">${liq.circulatingDebtorRealisations.toLocaleString()}</td>
                  <td className="num">${doca.circulatingDebtorRealisations.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Unencumbered Stock, Net WIP Uplift &amp; Vested ROT Stock Realised</td>
                  <td className="tabular-nums">s267 PPSA / s588FL</td>
                  <td className="num">
                    ${liq.circulatingStockAndWipRealisations.toLocaleString()}
                  </td>
                  <td className="num">
                    ${doca.circulatingStockAndWipRealisations.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td>Voidable Unfair Preference Recoveries (Liquidation Only — Post-Badenoch)</td>
                  <td className="tabular-nums">s588FA / [2023] HCA 2</td>
                  <td className="num" style={{ color: 'var(--status-info-text)', fontWeight: 600 }}>
                    ${liq.voidablePreferenceRecoveries.toLocaleString()}
                  </td>
                  <td className="num" style={{ color: 'var(--text-muted)' }}>
                    $0 (Not Available in DOCA)
                  </td>
                </tr>
                <tr>
                  <td>DOCA Proponent Contribution Fund ({engagement.docaProponentName})</td>
                  <td className="tabular-nums">Part 5.3A Div 10</td>
                  <td className="num" style={{ color: 'var(--text-muted)' }}>
                    $0
                  </td>
                  <td className="num" style={{ color: 'var(--status-success-text)', fontWeight: 700 }}>
                    ${doca.docaContributionOrTradingSurplus.toLocaleString()}
                  </td>
                </tr>
                <tr style={{ fontWeight: 700 }}>
                  <td>GROSS CIRCULATING ASSET POOL</td>
                  <td></td>
                  <td className="num">${liq.grossCirculatingPool.toLocaleString()}</td>
                  <td className="num">${doca.grossCirculatingPool.toLocaleString()}</td>
                </tr>
                <tr>
                  <td>Less: Circulating Realisation Costs &amp; Appointee Remuneration</td>
                  <td className="tabular-nums">s556(1)(a)–(de)</td>
                  <td className="num">
                    ($
                    {(
                      liq.circulatingRealisationCosts + liq.ipRemunerationAndExpenses
                    ).toLocaleString()}
                    )
                  </td>
                  <td className="num">
                    ($
                    {(
                      doca.circulatingRealisationCosts + doca.ipRemunerationAndExpenses
                    ).toLocaleString()}
                    )
                  </td>
                </tr>
                <tr style={{ fontWeight: 700 }}>
                  <td>NET CIRCULATING POOL AVAILABLE FOR s561 PRIORITY EMPLOYEES</td>
                  <td className="tabular-nums">s561 Corporations Act</td>
                  <td className="num">${liq.poolAvailableForS561Employees.toLocaleString()}</td>
                  <td className="num">${doca.poolAvailableForS561Employees.toLocaleString()}</td>
                </tr>

                {/* SECTION 3: PRIORITY EMPLOYEES */}
                <tr style={{ backgroundColor: 'var(--bg-surface-subtle)', fontWeight: 700 }}>
                  <td colSpan={4}>
                    3. PRIORITY EMPLOYEE CREDITORS (STEPPING AHEAD OF ALLPAAP BANK UNDER SECTION 561)
                  </td>
                </tr>
                <tr>
                  <td>Tier 1: Wages &amp; Superannuation / SGC (After s556(1A) $2,000 Director Cap)</td>
                  <td className="tabular-nums">s556(1)(e) &amp; s556(1A)</td>
                  <td className="num">(${liq.tierEWagesAndSuperPaid.toLocaleString()})</td>
                  <td className="num">(${doca.tierEWagesAndSuperPaid.toLocaleString()})</td>
                </tr>
                <tr>
                  <td>Tier 2: Annual Leave &amp; Long Service Leave (After s556(1B) $1,500 Cap)</td>
                  <td className="tabular-nums">s556(1)(g) &amp; s556(1B)</td>
                  <td className="num">(${liq.tierGLeaveAndLslPaid.toLocaleString()})</td>
                  <td className="num">(${doca.tierGLeaveAndLslPaid.toLocaleString()})</td>
                </tr>
                <tr>
                  <td>Tier 3: PILON &amp; Redundancy / Retrenchment (s556(1C) $0 Director Cap)</td>
                  <td className="tabular-nums">s556(1)(h) &amp; s556(1C)</td>
                  <td className="num">(${liq.tierHRetrenchmentPaid.toLocaleString()})</td>
                  <td className="num">(${doca.tierHRetrenchmentPaid.toLocaleString()})</td>
                </tr>
                <tr style={{ fontWeight: 700 }}>
                  <td>Priority Employee Dividend Return (Cents in the Dollar)</td>
                  <td className="tabular-nums">s556 / s444DA</td>
                  <td className="num">
                    <span className="badge badge-success">
                      {liq.priorityEmployeeCentsInDollar}c / $1.00
                    </span>
                  </td>
                  <td className="num">
                    <span className="badge badge-success">
                      {doca.priorityEmployeeCentsInDollar}c / $1.00
                    </span>
                  </td>
                </tr>

                {/* SECTION 4: ALLPAAP BANK CIRCULATING SHORTFALL */}
                <tr style={{ backgroundColor: 'var(--bg-surface-subtle)', fontWeight: 700 }}>
                  <td colSpan={4}>
                    4. ALLPAAP CIRCULATING SECURITY HOLDER ({engagement.allpaapSecuredBankName})
                  </td>
                </tr>
                <tr>
                  <td>Remaining AllPAAP Bank Debt Shortfall After Non-Circulating Pool</td>
                  <td className="tabular-nums">AllPAAP Security</td>
                  <td className="num">
                    ${liq.remainingAllpaapShortfallClaim.toLocaleString()}
                  </td>
                  <td className="num">
                    ${doca.remainingAllpaapShortfallClaim.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td>Paid to AllPAAP Bank from Circulating Pool (After s561 Employees)</td>
                  <td className="tabular-nums">Post-s561 Distribution</td>
                  <td className="num">
                    (${liq.allpaapPaidFromCirculatingPool.toLocaleString()})
                  </td>
                  <td className="num">
                    (${doca.allpaapPaidFromCirculatingPool.toLocaleString()})
                  </td>
                </tr>
                <tr style={{ fontWeight: 700 }}>
                  <td>Combined AllPAAP Secured Bank Return (Cents in the Dollar)</td>
                  <td>Total Debt: ${engagement.allpaapTotalDebtClaimed.toLocaleString()}</td>
                  <td className="num">{liq.allpaapTotalCentsInDollar}c / $1.00</td>
                  <td className="num">{doca.allpaapTotalCentsInDollar}c / $1.00</td>
                </tr>

                {/* SECTION 5: ORDINARY UNSECURED CREDITORS */}
                <tr style={{ backgroundColor: 'var(--bg-surface-subtle)', fontWeight: 700 }}>
                  <td colSpan={4}>
                    5. ORDINARY UNSECURED CREDITORS DIVIDEND WATERFALL
                  </td>
                </tr>
                <tr>
                  <td>Net Surplus Pool Available for Ordinary Unsecured Creditors</td>
                  <td className="tabular-nums">s555 Pari Passu</td>
                  <td className="num" style={{ fontWeight: 700 }}>
                    ${liq.netPoolForUnsecuredCreditors.toLocaleString()}
                  </td>
                  <td className="num" style={{ fontWeight: 700 }}>
                    ${doca.netPoolForUnsecuredCreditors.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td>
                    Total Participating Unsecured Creditor Claims (PODs + Straddle + Vested ROT + Excluded Employee Spillover)
                  </td>
                  <td className="tabular-nums">
                    {engagement.docaExcludesRelatedPartyCreditors
                      ? 'Related Parties Excluded in DOCA'
                      : 'All Unsecured Claims'}
                  </td>
                  <td className="num">${liq.totalUnsecuredClaimsPool.toLocaleString()}</td>
                  <td className="num">${doca.totalUnsecuredClaimsPool.toLocaleString()}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>
                    ESTIMATED DIVIDEND TO ORDINARY UNSECURED CREDITORS (CENTS IN THE DOLLAR)
                  </td>
                  <td className="num" style={{ fontSize: '15px' }}>
                    <span className="badge badge-pre" style={{ fontSize: '13.5px', padding: '5px 10px' }}>
                      {liq.unsecuredCentsInDollar} cents / $1.00
                    </span>
                  </td>
                  <td className="num" style={{ fontSize: '15px' }}>
                    <span className="badge badge-success" style={{ fontSize: '13.5px', padding: '5px 10px' }}>
                      {doca.unsecuredCentsInDollar} cents / $1.00
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* PART B: UNFAIR PREFERENCE FORENSICS (s588FA) — POST-BRYANT v BADENOCH [2023] HCA 2 */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Scale size={17} />
              Unfair Preference Forensics (s588FA) & High Court Post-Badenoch Running-Account Engine
            </h2>
            <p className="panel-subtitle">
              Following <em>Bryant v Badenoch Integrated Logging Pty Ltd</em> [2023] HCA 2, the "Peak Indebtedness Rule" is abolished in Australia. Toggle "Continuing Business Relationship (s588FA(3))" to compare standalone recovery vs. post-Badenoch net running-account reduction.
            </p>
          </div>
        </div>
        <div className="panel-body">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Payment Date & Creditor</th>
                  <th>Pressure / Preference Indicators</th>
                  <th className="num">Gross Paid in 6-Mo Window ($)</th>
                  <th>s588FA(3) Running Account Defence (Click)</th>
                  <th className="num">Opening &rarr; Peak &rarr; Closing ($)</th>
                  <th className="num">Old Peak Rule Delta ($)</th>
                  <th className="num">Post-Badenoch Recoverable ($)</th>
                </tr>
              </thead>
              <tbody>
                {engagement.preferenceTransactions.map((tx) => {
                  const analysis = analyzePreferenceTransaction(tx);
                  return (
                    <tr key={tx.id}>
                      <td>
                        <div className="tabular-nums" style={{ fontWeight: 700 }}>
                          {tx.paymentDate}
                        </div>
                        <div style={{ fontWeight: 600 }}>{tx.creditorName}</div>
                        {tx.isRelatedParty && (
                          <span className="badge badge-danger">
                            4-Year Related Party Relation-Back (s588FE(4))
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {tx.flags.map((f) => (
                            <span key={f} className="badge badge-post">
                              {f.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        ${tx.amountPaid.toLocaleString()}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleRunningAccount(tx.id)}
                          className={`badge ${
                            tx.isContinuingBusinessRelationship
                              ? 'badge-info'
                              : 'badge-pre'
                          }`}
                          style={{ border: 'none', cursor: 'pointer', padding: '5px 9px' }}
                        >
                          {tx.isContinuingBusinessRelationship
                            ? 'YES — Running Account (s588FA(3))'
                            : 'NO — Standalone Payment (s588FA(1))'}
                        </button>
                      </td>
                      <td className="num" style={{ fontSize: '11.5px' }}>
                        <div>
                          Open: ${tx.runningAccountOpeningBalanceAtRelationBack.toLocaleString()}
                        </div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          Peak: ${tx.runningAccountPeakIndebtedness.toLocaleString()}
                        </div>
                        <div>
                          Close: ${tx.runningAccountClosingBalanceAtAppointment.toLocaleString()}
                        </div>
                      </td>
                      <td className="num" style={{ color: 'var(--text-muted)' }}>
                        {analysis.peakIndebtednessComparisonDelta > 0
                          ? `-$${analysis.peakIndebtednessComparisonDelta.toLocaleString()} (Badenoch Reduction)`
                          : '$0'}
                      </td>
                      <td className="num" style={{ fontWeight: 700, fontSize: '13.5px' }}>
                        <span className="badge badge-success">
                          ${analysis.recoverablePreferenceAmount.toLocaleString()}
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

      {/* PART C: INSOLVENT TRADING (s588G) & ASIC v PLYMIN 14-INDICATOR MATRIX */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <SearchCode size={17} />
              Date of Insolvency Matrix — Section 588G Insolvent Trading & <em>ASIC v Plymin</em> (2003) Indicators
            </h2>
            <p className="panel-subtitle">
              Evidentiary checklist establishing the exact date the company became unable to pay its debts as and when they fell due under s95A Corporations Act.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-danger">
              <AlertOctagon size={13} /> Earliest Provable Date of Insolvency: {earliestInsolvencyDate}
            </span>
            <span className="badge badge-info">
              <TrendingUp size={13} /> Evidentiary Score: {insolvencySeverityScore} / 90 ({observedIndicators.length} of {engagement.insolvencyIndicators.length} Indicators)
            </span>
          </div>
        </div>
        <div className="panel-body">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Statutory / Judicial Indicator of Insolvency (ASIC v Plymin / RG 217)</th>
                  <th>Observed? (Click)</th>
                  <th>Date First Observed</th>
                  <th className="num">Weight</th>
                  <th>Forensic Accounting & Bank Statement Evidence</th>
                </tr>
              </thead>
              <tbody>
                {engagement.insolvencyIndicators.map((ind) => (
                  <tr key={ind.id}>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>
                      {ind.code}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ind.indicatorTitle}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {ind.legalAuthority}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleTogglePlyminIndicator(ind.id)}
                        className={`badge ${
                          ind.isObserved ? 'badge-danger' : 'badge-pre'
                        }`}
                        style={{ border: 'none', cursor: 'pointer', padding: '5px 9px' }}
                      >
                        {ind.isObserved ? 'OBSERVED (PROVEN)' : 'Not Observed'}
                      </button>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>
                      {ind.dateFirstObserved}
                    </td>
                    <td className="num">{ind.weightScore}/10</td>
                    <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {ind.evidenceSummary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
