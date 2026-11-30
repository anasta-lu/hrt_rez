import React, { useEffect, useState } from 'react';
import {
  Boxes,
  Clock,
  FileSpreadsheet,
  FolderPlus,
  Layers,
  RotateCcw,
  Scale,
  Scissors,
  ShieldAlert,
  Vote,
} from 'lucide-react';
import { Pillar1Day1Timeline } from './components/Pillar1Day1Timeline';
import { Pillar2FinancialCutOff } from './components/Pillar2FinancialCutOff';
import { Pillar3StockAssetsPpsr } from './components/Pillar3StockAssetsPpsr';
import { Pillar4CreditorsAndNotices } from './components/Pillar4CreditorsAndNotices';
import { Pillar5WaterfallAndForensics } from './components/Pillar5WaterfallAndForensics';
import { SAMPLE_ENGAGEMENTS } from './data/sampleEngagements';
import type {
  AppointmentType,
  AustralianState,
  Engagement,
} from './types/insolvency';
import { exportMasterInsolvencyWorkbook } from './utils/exportEngine';
import {
  calculateEosWaterfall,
  calculateStatutoryDeadlines,
} from './utils/statutoryEngine';

const STORAGE_KEY = 'insolvency_au_engagements_v1';

export type ActivePillar =
  | 'PILLAR_1_DAY1_TIMELINE'
  | 'PILLAR_2_FINANCIAL_CUTOFF'
  | 'PILLAR_3_STOCK_ASSETS_PPSR'
  | 'PILLAR_4_CREDITORS_NOTICES'
  | 'PILLAR_5_WATERFALL_FORENSICS';

export function App() {
  const [engagements, setEngagements] = useState<Engagement[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to sample engagements
    }
    return SAMPLE_ENGAGEMENTS;
  });

  const [activeEngagementId, setActiveEngagementId] = useState<string>(
    () => engagements[0]?.id || SAMPLE_ENGAGEMENTS[0].id
  );
  const [activePillar, setActivePillar] = useState<ActivePillar>(
    'PILLAR_1_DAY1_TIMELINE'
  );
  const [showNewModal, setShowNewModal] = useState(false);

  // New Engagement modal fields
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newAcn, setNewAcn] = useState('648 910 224');
  const [newAbn, setNewAbn] = useState('41 648 910 224');
  const [newType, setNewType] = useState<AppointmentType>('VA');
  const [newState, setNewState] = useState<AustralianState>('NSW');
  const [newDateTime, setNewDateTime] = useState('2026-11-30T14:15');
  const [newBankDebt, setNewBankDebt] = useState('650000');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(engagements));
    } catch {
      // Ignore quota errors
    }
  }, [engagements]);

  const activeEngagement =
    engagements.find((e) => e.id === activeEngagementId) || engagements[0];

  const handleUpdateEngagement = (updated: Engagement) => {
    setEngagements((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleResetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setEngagements(SAMPLE_ENGAGEMENTS);
    setActiveEngagementId(SAMPLE_ENGAGEMENTS[0].id);
  };

  const handleCreateNewEngagement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;
    const created: Engagement = {
      ...SAMPLE_ENGAGEMENTS[0],
      id: `eng-${Date.now()}`,
      companyName: newCompanyName.trim(),
      tradingName: newCompanyName.trim(),
      acn: newAcn.trim(),
      abn: newAbn.trim(),
      appointmentType: newType,
      state: newState,
      appointmentDateTime: newDateTime,
      relationBackDate: newDateTime.slice(0, 10),
      allpaapTotalDebtClaimed: Math.max(0, Number(newBankDebt) || 0),
    };
    setEngagements((prev) => [created, ...prev]);
    setActiveEngagementId(created.id);
    setShowNewModal(false);
    setNewCompanyName('');
  };

  // Global KPI metrics
  const eos = calculateEosWaterfall(activeEngagement);
  const deadlines = calculateStatutoryDeadlines(activeEngagement);
  const s443bDeadline =
    deadlines.find(
      (d) => d.id === 'dl-3' || d.id === 'dl-rec-3' || d.id === 'dl-liq-2'
    )?.dueDate || 'N/A';

  const totalReceipts = activeEngagement.cashbook
    .filter((c) => c.type === 'RECEIPT')
    .reduce((a, b) => a + b.amountInclGst, 0);
  const totalPayments = activeEngagement.cashbook
    .filter((c) => c.type === 'PAYMENT')
    .reduce((a, b) => a + b.amountInclGst, 0);
  const trustCashBalance = totalReceipts - totalPayments;

  const openS443APoLiabilities = activeEngagement.purchaseOrders
    .filter((p) => p.status !== 'CANCELLED')
    .reduce(
      (acc, p) => acc + Math.max(0, p.committedAmountInclGst - p.paidAmountInclGst),
      0
    );

  const legalSuffixMap: Record<AppointmentType, string> = {
    VA: '(Administrators Appointed)',
    RECEIVERSHIP: '(Receivers and Managers Appointed)',
    CVL: '(In Liquidation — CVL)',
    COURT_LIQ: '(In Liquidation — Court)',
    DOCA: '(Subject to Deed of Company Arrangement)',
    SBR: '(Restructuring Practitioner Appointed)',
  };

  return (
    <div className="app-shell">
      {/* LEFT COMMAND RAIL */}
      <aside className="nav-rail">
        <div className="rail-brand">
          <div className="rail-brand-title">
            <Scale size={17} />
            INSOLVENCY.AU
          </div>
          <div className="rail-brand-subtitle">
            Day 1 Takeover, s443A Trading Control &amp; Statutory Waterfall Suite
          </div>
        </div>

        <div className="rail-cutoff-box">
          <div className="rail-cutoff-label">
            Exact Appointment Cut-Off Clock
          </div>
          <div className="rail-cutoff-time">
            {activeEngagement.appointmentDateTime.replace('T', ' ')} ({activeEngagement.state})
          </div>
          <div className="rail-cutoff-meta">
            Pre-Cutoff = Frozen POD Claim
            <br />
            Post-Cutoff = s443A Personal Liability
          </div>
        </div>

        <div className="rail-section-label">5-Pillar Field &amp; Financial Suite</div>
        <ul className="rail-nav-list">
          <li>
            <button
              id="nav-pillar-1"
              type="button"
              className={`rail-nav-btn ${
                activePillar === 'PILLAR_1_DAY1_TIMELINE' ? 'active' : ''
              }`}
              onClick={() => setActivePillar('PILLAR_1_DAY1_TIMELINE')}
            >
              <Clock size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div className="rail-nav-btn-text">
                <span className="rail-nav-btn-title">
                  1. Day 1 Takeover &amp; Deadlines
                </span>
                <span className="rail-nav-btn-sub">
                  Hour-by-Hour Matrix, s443B 5-Day Leases &amp; AU Business Days
                </span>
              </div>
            </button>
          </li>

          <li>
            <button
              id="nav-pillar-2"
              type="button"
              className={`rail-nav-btn ${
                activePillar === 'PILLAR_2_FINANCIAL_CUTOFF' ? 'active' : ''
              }`}
              onClick={() => setActivePillar('PILLAR_2_FINANCIAL_CUTOFF')}
            >
              <Scissors size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div className="rail-nav-btn-text">
                <span className="rail-nav-btn-title">
                  2. Pre/Post Cut-Off &amp; s443A POs
                </span>
                <span className="rail-nav-btn-sub">
                  Straddle Splitter, PO Approvals, Form 5602 R&amp;P &amp; s556/FEG Staff
                </span>
              </div>
            </button>
          </li>

          <li>
            <button
              id="nav-pillar-3"
              type="button"
              className={`rail-nav-btn ${
                activePillar === 'PILLAR_3_STOCK_ASSETS_PPSR' ? 'active' : ''
              }`}
              onClick={() => setActivePillar('PILLAR_3_STOCK_ASSETS_PPSR')}
            >
              <Boxes size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div className="rail-nav-btn-text">
                <span className="rail-nav-btn-title">
                  3. Stock, ROT &amp; PPSR Assets
                </span>
                <span className="rail-nav-btn-sub">
                  4-Bucket Stock/WIP, PPSA s62/s588FL Vesting &amp; s164 VIN Check
                </span>
              </div>
            </button>
          </li>

          <li>
            <button
              id="nav-pillar-4"
              type="button"
              className={`rail-nav-btn ${
                activePillar === 'PILLAR_4_CREDITORS_NOTICES' ? 'active' : ''
              }`}
              onClick={() => setActivePillar('PILLAR_4_CREDITORS_NOTICES')}
            >
              <Vote size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div className="rail-nav-btn-text">
                <span className="rail-nav-btn-title">
                  4. Creditor PODs, Voting &amp; Letters
                </span>
                <span className="rail-nav-btn-sub">
                  IPR 75-115 Dual Majority Poll, s600A Check &amp; Day 1 Notice Pack
                </span>
              </div>
            </button>
          </li>

          <li>
            <button
              id="nav-pillar-5"
              type="button"
              className={`rail-nav-btn ${
                activePillar === 'PILLAR_5_WATERFALL_FORENSICS' ? 'active' : ''
              }`}
              onClick={() => setActivePillar('PILLAR_5_WATERFALL_FORENSICS')}
            >
              <Layers size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div className="rail-nav-btn-text">
                <span className="rail-nav-btn-title">
                  5. EOS Waterfall &amp; Forensics
                </span>
                <span className="rail-nav-btn-sub">
                  s556/s561 Circulating Split, Plymin Matrix &amp; Post-Badenoch s588FA
                </span>
              </div>
            </button>
          </li>
        </ul>

        <div className="rail-footer">
          <button
            id="btn-export-excel-rail"
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            onClick={() => exportMasterInsolvencyWorkbook(activeEngagement)}
          >
            <FileSpreadsheet size={15} />
            Export 8-Tab .XLSX Pack
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{
              width: '100%',
              backgroundColor: 'transparent',
              color: 'var(--text-on-dark-muted)',
              borderColor: 'hsl(218, 25%, 26%)',
            }}
            onClick={handleResetDemoData}
          >
            <RotateCcw size={13} /> Reset Sample Case Studies
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <main className="main-workspace">
        {/* TOP ENGAGEMENT CONTROL BAR */}
        <header className="engagement-topbar">
          <div className="engagement-identity">
            <div className="engagement-title-row">
              <h1>
                {activeEngagement.companyName}{' '}
                <span style={{ fontWeight: 500, color: 'var(--accent-primary)' }}>
                  {legalSuffixMap[activeEngagement.appointmentType]}
                </span>
              </h1>
              <span className="badge badge-pre tabular-nums">
                ACN {activeEngagement.acn}
              </span>
              <span className="badge badge-info">
                {activeEngagement.state} Jurisdiction
              </span>
            </div>
            <div className="engagement-meta-row">
              <span>
                <strong>Appointees:</strong>{' '}
                {activeEngagement.appointees
                  .map((a) => `${a.fullName} (RL#${a.registeredLiquidatorNumber})`)
                  .join(' & ')}
              </span>
              <span>•</span>
              <span>
                <strong>AllPAAP Bank:</strong> {activeEngagement.allpaapSecuredBankName} ($
                {activeEngagement.allpaapTotalDebtClaimed.toLocaleString()})
              </span>
            </div>
          </div>

          <div className="engagement-actions">
            {/* Switch Engagement */}
            <select
              id="engagement-switcher"
              className="select"
              aria-label="Select Active Engagement"
              value={activeEngagement.id}
              onChange={(e) => setActiveEngagementId(e.target.value)}
            >
              {engagements.map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {eng.companyName} ({eng.appointmentType} — ACN {eng.acn})
                </option>
              ))}
            </select>

            {/* Live Appointment Type / Lifecycle Transition Selector */}
            <select
              id="appointment-type-selector"
              className="select"
              aria-label="Transition Appointment Type"
              value={activeEngagement.appointmentType}
              onChange={(e) =>
                handleUpdateEngagement({
                  ...activeEngagement,
                  previousAppointmentType: activeEngagement.appointmentType,
                  appointmentType: e.target.value as AppointmentType,
                  transitionDate: new Date().toISOString().slice(0, 10),
                })
              }
            >
              <option value="VA">Mode: Voluntary Administration (Part 5.3A)</option>
              <option value="DOCA">Transition &rarr; DOCA (Part 5.3A Div 10)</option>
              <option value="CVL">Transition &rarr; Creditors&apos; Voluntary Liquidation</option>
              <option value="RECEIVERSHIP">Mode: Receivership &amp; Management (Part 5.2)</option>
              <option value="COURT_LIQ">Mode: Court Liquidation (Part 5.4)</option>
              <option value="SBR">Mode: Small Business Restructuring (Part 5.3B)</option>
            </select>

            {/* Live Appointment Timestamp Editor */}
            <input
              id="appointment-timestamp-input"
              type="datetime-local"
              className="input tabular-nums"
              aria-label="Exact Appointment Cut-Off Timestamp"
              value={activeEngagement.appointmentDateTime}
              onChange={(e) =>
                handleUpdateEngagement({
                  ...activeEngagement,
                  appointmentDateTime: e.target.value,
                })
              }
            />

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowNewModal(true)}
            >
              <FolderPlus size={15} /> New Appointment
            </button>

            <button
              id="btn-export-excel-top"
              type="button"
              className="btn btn-primary"
              onClick={() => exportMasterInsolvencyWorkbook(activeEngagement)}
            >
              <FileSpreadsheet size={15} /> Export .XLSX Workpapers
            </button>
          </div>
        </header>

        {/* GLOBAL REAL-TIME KPI STRIP */}
        <section className="kpi-strip" aria-label="Engagement Executive Metrics">
          <div className="kpi-card">
            <span className="kpi-label">Post-Appt Trust Cash Balance</span>
            <span className="kpi-value">${trustCashBalance.toLocaleString()}</span>
            <span className="kpi-sub">
              ASIC Form 5602 R&amp;P Cleared Funds
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Open s443A Personal Liability POs</span>
            <span
              className="kpi-value"
              style={{ color: 'var(--status-post-text)' }}
            >
              ${openS443APoLiabilities.toLocaleString()}
            </span>
            <span className="kpi-sub">
              Net Cash Headroom: ${(trustCashBalance - openS443APoLiabilities).toLocaleString()}
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">s443B 5-Day Lease Cutoff</span>
            <span
              className="kpi-value"
              style={{ color: 'var(--status-danger-text)' }}
            >
              {s443bDeadline}
            </span>
            <span className="kpi-sub">
              Form 509D Disclaimer Deadline ({activeEngagement.state})
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">s561 Priority Employee Return</span>
            <span
              className="kpi-value"
              style={{ color: 'var(--status-success-text)' }}
            >
              {eos.vaOrDocaScenario.priorityEmployeeCentsInDollar}c / $1
            </span>
            <span className="kpi-sub">
              Priority Pool: $
              {eos.vaOrDocaScenario.totalPriorityEmployeesClaim.toLocaleString()}
            </span>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">EOS Unsecured Dividend (DOCA vs Liq)</span>
            <span className="kpi-value">
              {eos.vaOrDocaScenario.unsecuredCentsInDollar}c vs{' '}
              {eos.liquidationScenario.unsecuredCentsInDollar}c
            </span>
            <span className="kpi-sub">
              DOCA Uplift: +{eos.unsecuredCentsDelta} cents in the dollar
            </span>
          </div>
        </section>

        {/* ACTIVE PILLAR WORKSPACE */}
        <div className="workspace-content">
          {activePillar === 'PILLAR_1_DAY1_TIMELINE' && (
            <Pillar1Day1Timeline
              engagement={activeEngagement}
              onUpdateEngagement={handleUpdateEngagement}
            />
          )}
          {activePillar === 'PILLAR_2_FINANCIAL_CUTOFF' && (
            <Pillar2FinancialCutOff
              engagement={activeEngagement}
              onUpdateEngagement={handleUpdateEngagement}
            />
          )}
          {activePillar === 'PILLAR_3_STOCK_ASSETS_PPSR' && (
            <Pillar3StockAssetsPpsr
              engagement={activeEngagement}
              onUpdateEngagement={handleUpdateEngagement}
            />
          )}
          {activePillar === 'PILLAR_4_CREDITORS_NOTICES' && (
            <Pillar4CreditorsAndNotices
              engagement={activeEngagement}
              onUpdateEngagement={handleUpdateEngagement}
            />
          )}
          {activePillar === 'PILLAR_5_WATERFALL_FORENSICS' && (
            <Pillar5WaterfallAndForensics
              engagement={activeEngagement}
              onUpdateEngagement={handleUpdateEngagement}
            />
          )}
        </div>
      </main>

      {/* NEW APPOINTMENT MODAL */}
      {showNewModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <div className="panel-title-group">
                <h2 className="panel-title">
                  <ShieldAlert size={17} />
                  Initialize Day 1 Australian Insolvency Appointment
                </h2>
                <p className="panel-subtitle">
                  Creates a new engagement with pre-configured Australian statutory deadlines, s443A PO controls, and s556 waterfall templates.
                </p>
              </div>
            </div>
            <form
              onSubmit={handleCreateNewEngagement}
              className="panel-body"
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="modal-comp-name">Company Legal Name</label>
                  <input
                    id="modal-comp-name"
                    className="input"
                    required
                    placeholder="e.g., Tasman Civil & Mining Pty Ltd"
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="modal-acn">9-Digit ACN &amp; 11-Digit ABN</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      id="modal-acn"
                      className="input"
                      style={{ width: '45%' }}
                      value={newAcn}
                      onChange={(e) => setNewAcn(e.target.value)}
                    />
                    <input
                      className="input"
                      style={{ width: '55%' }}
                      value={newAbn}
                      onChange={(e) => setNewAbn(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-appt-type">Appointment Type</label>
                  <select
                    id="modal-appt-type"
                    className="select"
                    value={newType}
                    onChange={(e) =>
                      setNewType(e.target.value as AppointmentType)
                    }
                  >
                    <option value="VA">Voluntary Administration (Part 5.3A)</option>
                    <option value="RECEIVERSHIP">Receivership &amp; Management (Part 5.2)</option>
                    <option value="CVL">Creditors&apos; Voluntary Liquidation (Part 5.5)</option>
                    <option value="COURT_LIQ">Court Liquidation (Part 5.4)</option>
                    <option value="DOCA">Deed of Company Arrangement (DOCA)</option>
                    <option value="SBR">Small Business Restructuring (Part 5.3B)</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-state">Australian State / Public Holiday Calendar</label>
                  <select
                    id="modal-state"
                    className="select"
                    value={newState}
                    onChange={(e) =>
                      setNewState(e.target.value as AustralianState)
                    }
                  >
                    <option value="NSW">New South Wales (NSW)</option>
                    <option value="VIC">Victoria (VIC)</option>
                    <option value="QLD">Queensland (QLD)</option>
                    <option value="WA">Western Australia (WA)</option>
                    <option value="SA">South Australia (SA)</option>
                    <option value="TAS">Tasmania (TAS)</option>
                    <option value="ACT">Australian Capital Territory (ACT)</option>
                    <option value="NT">Northern Territory (NT)</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-dt">Exact Hour &amp; Minute of Appointment</label>
                  <input
                    id="modal-dt"
                    type="datetime-local"
                    className="input"
                    value={newDateTime}
                    onChange={(e) => setNewDateTime(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="modal-bank-debt">AllPAAP Secured Bank Debt ($)</label>
                  <input
                    id="modal-bank-debt"
                    type="number"
                    className="input"
                    value={newBankDebt}
                    onChange={(e) => setNewBankDebt(e.target.value)}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowNewModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Initialize Day 1 Appointment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
