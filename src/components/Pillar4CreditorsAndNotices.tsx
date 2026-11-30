import React, { useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  FileText,
  Gavel,
  Mail,
  Plus,
  Vote,
} from 'lucide-react';
import type {
  CreditorClaim,
  CreditorClass,
  Engagement,
  PodAdjudicationStatus,
} from '../types/insolvency';
import {
  generateFormalNoticeText,
  type NoticeTemplateType,
} from '../utils/exportEngine';
import { calculateCreditorMeetingPoll } from '../utils/statutoryEngine';

interface Props {
  engagement: Engagement;
  onUpdateEngagement: (updated: Engagement) => void;
}

export const Pillar4CreditorsAndNotices: React.FC<Props> = ({
  engagement,
  onUpdateEngagement,
}) => {
  const [selectedNotice, setSelectedNotice] =
    useState<NoticeTemplateType>('BANK_FREEZE_SWEEP');
  const [copiedNotice, setCopiedNotice] = useState(false);

  // New POD claim state
  const [newCredName, setNewCredName] = useState('');
  const [newCredAbn, setNewCredAbn] = useState('62 119 480 331');
  const [newCredClass, setNewCredClass] =
    useState<CreditorClass>('UNSECURED_TRADE');
  const [newClaimedAmt, setNewClaimedAmt] = useState('52000');
  const [newIsRelated, setNewIsRelated] = useState(false);

  const poll = calculateCreditorMeetingPoll(engagement.creditorClaims);
  const generatedNotice = generateFormalNoticeText(engagement, selectedNotice);

  const handleAddPod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCredName.trim()) return;
    const amt = Math.max(0, Number(newClaimedAmt) || 0);
    const claim: CreditorClaim = {
      id: `pod-${Date.now()}`,
      creditorName: newCredName.trim(),
      abn: newCredAbn.trim(),
      emailOrContact: 'claims@creditor.com.au',
      creditorClass: newCredClass,
      isRelatedParty: newIsRelated || newCredClass === 'RELATED_PARTY',
      source: 'MANUAL_POD',
      claimedAmount: amt,
      admittedAmountForDividend: amt,
      admittedAmountForVoting: amt,
      adjudicationStatus: 'ADMITTED_IN_FULL',
      adjudicationNotes: 'Formal Proof of Debt (Form 535) lodged prior to meeting.',
      proxyStatus: 'IN_PERSON_OR_NOMINEE',
      voteDirection: 'FOR_RESOLUTION',
    };
    onUpdateEngagement({
      ...engagement,
      creditorClaims: [claim, ...engagement.creditorClaims],
    });
    setNewCredName('');
  };

  const handleAdjudicationChange = (
    claimId: string,
    status: PodAdjudicationStatus
  ) => {
    const updated = engagement.creditorClaims.map((c) => {
      if (c.id !== claimId) return c;
      let votingAmt = c.claimedAmount;
      let divAmt = c.claimedAmount;
      if (status === 'ADMITTED_VOTING_ONLY_1_DOLLAR') {
        votingAmt = 1;
      } else if (status === 'REJECTED' || status === 'PENDING_REVIEW') {
        votingAmt = 0;
        divAmt = 0;
      }
      return {
        ...c,
        adjudicationStatus: status,
        admittedAmountForVoting: votingAmt,
        admittedAmountForDividend: divAmt,
      };
    });
    onUpdateEngagement({ ...engagement, creditorClaims: updated });
  };

  const handleVoteDirectionChange = (
    claimId: string,
    vote: CreditorClaim['voteDirection']
  ) => {
    const updated = engagement.creditorClaims.map((c) =>
      c.id === claimId
        ? {
            ...c,
            voteDirection: vote,
            proxyStatus:
              vote === 'ABSTAIN'
                ? ('NOT_VOTING' as const)
                : c.proxyStatus === 'NOT_VOTING'
                ? ('IN_PERSON_OR_NOMINEE' as const)
                : c.proxyStatus,
          }
        : c
    );
    onUpdateEngagement({ ...engagement, creditorClaims: updated });
  };

  const handleCopyNotice = () => {
    const fullText = `${generatedNotice.title}\n${generatedNotice.statutoryHeader}\n${generatedNotice.recipientLine}\n\n${generatedNotice.bodyText}`;
    navigator.clipboard.writeText(fullText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleDownloadNoticeTxt = () => {
    const fullText = `${generatedNotice.title}\n${generatedNotice.statutoryHeader}\n${generatedNotice.recipientLine}\n\n${generatedNotice.bodyText}`;
    const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${engagement.acn.replace(/\s+/g, '')}_${selectedNotice}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* PART A: IPR 75-115 DUAL MAJORITY POLL VOTING CALCULATOR */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Vote size={17} />
              Creditor Meeting Poll Calculator — Insolvency Practice Rule (IPR) 75-115 Dual Majority Engine
            </h2>
            <p className="panel-subtitle">
              Under IPR 75-115, a resolution on a poll requires MORE THAN 50% in NUMBER of eligible voting creditors AND MORE THAN 50% in DOLLAR VALUE. Split majorities trigger the Chairperson's Casting Vote under IPR 75-115(3).
            </p>
          </div>
          <span
            className={`badge ${
              poll.outcome === 'CARRIED_ON_VOICES_AND_POLL'
                ? 'badge-success'
                : poll.outcome === 'DEADLOCK_CHAIRPERSON_CASTING_VOTE_IPR_75_115'
                ? 'badge-post'
                : 'badge-danger'
            }`}
            style={{ fontSize: '12.5px', padding: '6px 12px' }}
          >
            <Gavel size={14} /> {poll.outcome.replace(/_/g, ' ')}
          </span>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="grid-2col">
            <div
              style={{
                padding: '14px',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-surface-subtle)',
              }}
            >
              <div className="kpi-label">Test 1: Majority in Number of Creditors (&gt;50.0% Required)</div>
              <div
                className="tabular-nums"
                style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}
              >
                {poll.pctNumberFor}% FOR ({poll.forCount} For vs {poll.againstCount} Against)
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Status:{' '}
                <strong
                  style={{
                    color:
                      poll.pctNumberFor > 50
                        ? 'var(--status-success-text)'
                        : 'var(--status-danger-text)',
                  }}
                >
                  {poll.pctNumberFor > 50 ? 'MAJORITY IN NUMBER ACHIEVED' : 'FAILS NUMBER TEST'}
                </strong>
              </div>
            </div>

            <div
              style={{
                padding: '14px',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-surface-subtle)',
              }}
            >
              <div className="kpi-label">Test 2: Majority in Dollar Value (&gt;50.0% Required)</div>
              <div
                className="tabular-nums"
                style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}
              >
                {poll.pctValueFor}% FOR (${poll.forValue.toLocaleString()} For vs $
                {poll.againstValue.toLocaleString()} Against)
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Status:{' '}
                <strong
                  style={{
                    color:
                      poll.pctValueFor > 50
                        ? 'var(--status-success-text)'
                        : 'var(--status-danger-text)',
                  }}
                >
                  {poll.pctValueFor > 50 ? 'MAJORITY IN VALUE ACHIEVED' : 'FAILS VALUE TEST'}
                </strong>
              </div>
            </div>
          </div>

          {poll.s600ARelatedPartyWarning && (
            <div className="statutory-callout">
              <div className="statutory-callout-title" style={{ color: 'var(--status-danger-text)' }}>
                <AlertTriangle size={15} />
                Section 600A Corporations Act Warning — Related-Party Vote Influence Detected
              </div>
              <div>
                Related-party creditors ({poll.relatedPartyForCount} creditor(s) voting{' '}
                <strong className="tabular-nums">${poll.relatedPartyForValue.toLocaleString()}</strong>)
                materially affected this poll outcome. Under s600A Corporations Act, arm's-length creditors may apply to the Court to set aside a resolution carried or defeated by related-party votes if contrary to creditors' interests as a whole.
              </div>
            </div>
          )}

          {/* Add Proof of Debt Form */}
          <form
            onSubmit={handleAddPod}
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
              <label htmlFor="pod-name">Creditor Legal Name & ABN</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="pod-name"
                  className="input"
                  style={{ width: '62%' }}
                  placeholder="Creditor Pty Ltd"
                  value={newCredName}
                  onChange={(e) => setNewCredName(e.target.value)}
                />
                <input
                  className="input"
                  style={{ width: '38%' }}
                  placeholder="ABN"
                  value={newCredAbn}
                  onChange={(e) => setNewCredAbn(e.target.value)}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="pod-class">Creditor Class</label>
              <select
                id="pod-class"
                className="select"
                value={newCredClass}
                onChange={(e) => setNewCredClass(e.target.value as CreditorClass)}
              >
                <option value="UNSECURED_TRADE">Ordinary Unsecured Trade Creditor</option>
                <option value="STATUTORY_ATO_SRO">Statutory Creditor (ATO / State Revenue)</option>
                <option value="RELATED_PARTY">Related Party / Director Loan (s600A)</option>
                <option value="PRIORITY_EMPLOYEE">Priority Employee Creditor (s556)</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="pod-amt">Formal POD Claimed ($)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  id="pod-amt"
                  type="number"
                  className="input"
                  style={{ width: '125px' }}
                  value={newClaimedAmt}
                  onChange={(e) => setNewClaimedAmt(e.target.value)}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11.5px' }}>
                  <input
                    type="checkbox"
                    checked={newIsRelated}
                    onChange={(e) => setNewIsRelated(e.target.checked)}
                  />
                  Related?
                </label>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Lodge POD
                </button>
              </div>
            </div>
          </form>

          {/* POD Adjudication & Voting Table */}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Creditor Name & Class</th>
                  <th>Source</th>
                  <th className="num">Claimed ($)</th>
                  <th className="num">Admitted Dividend ($)</th>
                  <th className="num">Admitted Voting ($)</th>
                  <th>Chairperson Adjudication (IPR 75-85)</th>
                  <th>Meeting Poll Vote (Click to Change)</th>
                </tr>
              </thead>
              <tbody>
                {engagement.creditorClaims.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.creditorName}</div>
                      <div style={{ display: 'flex', gap: '6px', marginTop: '3px', alignItems: 'center' }}>
                        <span className="tabular-nums" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          ABN: {c.abn}
                        </span>
                        <span className="badge badge-pre">{c.creditorClass}</span>
                        {c.isRelatedParty && (
                          <span className="badge badge-danger">Related Party (s600A)</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-info">{c.source}</span>
                    </td>
                    <td className="num">${c.claimedAmount.toLocaleString()}</td>
                    <td className="num" style={{ fontWeight: 600 }}>
                      ${c.admittedAmountForDividend.toLocaleString()}
                    </td>
                    <td className="num" style={{ fontWeight: 700 }}>
                      ${c.admittedAmountForVoting.toLocaleString()}
                    </td>
                    <td>
                      <select
                        className="select"
                        value={c.adjudicationStatus}
                        onChange={(e) =>
                          handleAdjudicationChange(
                            c.id,
                            e.target.value as PodAdjudicationStatus
                          )
                        }
                      >
                        <option value="ADMITTED_IN_FULL">Admitted in Full</option>
                        <option value="ADMITTED_VOTING_ONLY_1_DOLLAR">
                          Admitted for Voting Only at $1.00 (IPR 75-85(4) Unliquidated)
                        </option>
                        <option value="ADMITTED_PARTIAL">Admitted in Part</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        value={c.voteDirection}
                        onChange={(e) =>
                          handleVoteDirectionChange(
                            c.id,
                            e.target.value as CreditorClaim['voteDirection']
                          )
                        }
                      >
                        <option value="FOR_RESOLUTION">VOTE FOR RESOLUTION</option>
                        <option value="AGAINST_RESOLUTION">VOTE AGAINST RESOLUTION</option>
                        <option value="ABSTAIN">ABSTAIN / NO PROXY</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PART B: AUTOMATED DAY 1 STATUTORY NOTICE & LETTER PACK GENERATOR */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Mail size={17} />
              Automated Day 1 Statutory Notice & Letter Generator (Live Engagement Mail-Merge)
            </h2>
            <p className="panel-subtitle">
              Generates ready-to-issue Australian statutory letters populated with live ACN/ABN, exact appointment timestamp, bank details, s443B lease dates, and Registered Liquidator numbers.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleCopyNotice}
            >
              <Copy size={14} /> {copiedNotice ? 'Copied to Clipboard!' : 'Copy Formal Text'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleDownloadNoticeTxt}
            >
              <Download size={14} /> Download Notice (.txt)
            </button>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(
              [
                {
                  id: 'BANK_FREEZE_SWEEP',
                  label: '1. To Banks: s437A Freeze & Sweep Direction',
                },
                {
                  id: 'LANDLORD_MORATORIUM_S443B',
                  label: '2. To Landlords: s440B Moratorium & s443B / Form 509D',
                },
                {
                  id: 'EMPLOYEE_CONTINUATION_OR_FEG',
                  label: '3. To Employees: Day 1 Status, s556 Priority & FEG',
                },
                {
                  id: 'SUPPLIER_CUTOFF_S443A_PO',
                  label: '4. To Trade Suppliers: Cut-Off, s443A PO Rule & ROT',
                },
                {
                  id: 'CREDITOR_FIRST_CIRCULAR_DIRRI',
                  label: '5. To Creditors: First Circular, DIRRI & 1st Meeting',
                },
              ] as { id: NoticeTemplateType; label: string }[]
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={`btn btn-sm ${
                  selectedNotice === tpl.id ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setSelectedNotice(tpl.id)}
              >
                <FileText size={13} /> {tpl.label}
              </button>
            ))}
          </div>

          <div className="letter-document">
            <div style={{ fontWeight: 700, fontSize: '13.5px', marginBottom: '4px' }}>
              {generatedNotice.title}
            </div>
            <div
              style={{
                fontSize: '11.5px',
                color: 'var(--accent-primary)',
                fontWeight: 700,
                marginBottom: '6px',
              }}
            >
              {generatedNotice.statutoryHeader}
            </div>
            <div
              style={{
                fontSize: '12px',
                fontWeight: 600,
                borderBottom: '1px solid var(--border-subtle)',
                paddingBottom: '10px',
                marginBottom: '12px',
              }}
            >
              {generatedNotice.recipientLine}
            </div>
            <div>{generatedNotice.bodyText}</div>
          </div>
        </div>
      </section>
    </div>
  );
};
