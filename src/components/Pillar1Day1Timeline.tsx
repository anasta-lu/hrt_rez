import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FileWarning,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type {
  Day1ChecklistItem,
  Engagement,
  LeasedPropertyNotice,
} from '../types/insolvency';
import { calculateStatutoryDeadlines } from '../utils/statutoryEngine';

interface Props {
  engagement: Engagement;
  onUpdateEngagement: (updated: Engagement) => void;
}

export const Pillar1Day1Timeline: React.FC<Props> = ({
  engagement,
  onUpdateEngagement,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] =
    useState<Day1ChecklistItem['category']>('Banks & Cash Sweep');
  const [newTaskSla, setNewTaskSla] =
    useState<Day1ChecklistItem['slaWindow']>('Hour 0–2 (Immediate)');
  const [newTaskSite, setNewTaskSite] = useState('Wetherill Park NSW');
  const [newTaskAssignee, setNewTaskAssignee] = useState('S. Chen (Senior Analyst)');

  const deadlines = calculateStatutoryDeadlines(engagement);
  const s443bDeadline =
    deadlines.find((d) => d.id === 'dl-3' || d.id === 'dl-rec-3' || d.id === 'dl-liq-2')
      ?.dueDate || 'N/A';

  const handleToggleTaskStatus = (taskId: string) => {
    const order: Day1ChecklistItem['status'][] = [
      'PENDING',
      'IN_PROGRESS',
      'COMPLETED',
      'BLOCKED',
    ];
    const updatedList = engagement.day1Checklist.map((item) => {
      if (item.id !== taskId) return item;
      const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
      return {
        ...item,
        status: nextStatus,
        completedAt:
          nextStatus === 'COMPLETED'
            ? new Date().toISOString().slice(0, 16).replace('T', ' ')
            : undefined,
      };
    });
    onUpdateEngagement({ ...engagement, day1Checklist: updatedList });
  };

  const handleAddChecklistTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const item: Day1ChecklistItem = {
      id: `chk-${Date.now()}`,
      category: newTaskCategory,
      taskTitle: newTaskTitle.trim(),
      statutoryRef: 'ARITA Day 1 Field Control',
      slaWindow: newTaskSla,
      siteLocation: newTaskSite,
      assignee: newTaskAssignee,
      status: 'PENDING',
      auditNotes: 'Added by field team during Day 1 site takeover.',
    };
    onUpdateEngagement({
      ...engagement,
      day1Checklist: [item, ...engagement.day1Checklist],
    });
    setNewTaskTitle('');
  };

  const handleLeaseDecisionChange = (
    leaseId: string,
    decision: LeasedPropertyNotice['decision']
  ) => {
    const updatedLeases = engagement.leasedProperties.map((lp) => {
      if (lp.id !== leaseId) return lp;
      return {
        ...lp,
        decision,
        noticeIssuedDate:
          decision === 'FORM_509D_DISCLAIMED'
            ? engagement.appointmentDateTime.slice(0, 10)
            : undefined,
      };
    });
    onUpdateEngagement({ ...engagement, leasedProperties: updatedLeases });
  };

  const categories = [
    'ALL',
    'Banks & Cash Sweep',
    'Premises, Locks & IT',
    'Insurance & Risk',
    'Utilities & Ransom Creditors',
    'Employees & Payroll',
    'ASIC & Statutory Notices',
  ];

  const filteredTasks =
    selectedCategory === 'ALL'
      ? engagement.day1Checklist
      : engagement.day1Checklist.filter((t) => t.category === selectedCategory);

  const completedCount = engagement.day1Checklist.filter(
    (t) => t.status === 'COMPLETED'
  ).length;

  const monthlyRentSavedBy509D = engagement.leasedProperties
    .filter((l) => l.decision === 'FORM_509D_DISCLAIMED')
    .reduce((acc, l) => acc + l.monthlyRentExGst, 0);

  const monthlyRentAdopted = engagement.leasedProperties
    .filter((l) => l.decision === 'OCCUPY_AND_ADOPT')
    .reduce((acc, l) => acc + l.monthlyRentExGst, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* STATUTORY TIMELINE & BUSINESS DAY ENGINE */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <Calendar size={17} />
              Australian Statutory Timeline & Business-Day Deadline Engine ({engagement.state} Jurisdiction)
            </h2>
            <p className="panel-subtitle">
              Auto-computed from exact appointment timestamp ({engagement.appointmentDateTime.replace('T', ' ')}) excluding weekends, {engagement.state} public holidays, and applying s439A(5)(a) December/Easter convening rules.
            </p>
          </div>
          <span className="badge badge-info">
            Relation-Back Date: {engagement.relationBackDate}
          </span>
        </div>
        <div className="panel-body">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Statutory Milestone</th>
                  <th>Corporations Act / IPR Section</th>
                  <th>ASIC Form</th>
                  <th>Statutory Rule</th>
                  <th>Immovable Due Date</th>
                  <th>Liability / Risk Level</th>
                </tr>
              </thead>
              <tbody>
                {deadlines.map((dl) => (
                  <tr key={dl.id}>
                    <td style={{ fontWeight: 600 }}>{dl.milestone}</td>
                    <td className="tabular-nums">{dl.statutorySection}</td>
                    <td>
                      <span className="badge badge-pre">{dl.asicForm || 'N/A'}</span>
                    </td>
                    <td>
                      <div>{dl.businessDaysRule}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        {dl.ruleDescription}
                      </div>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 700, fontSize: '13.5px' }}>
                      {dl.dueDate}
                    </td>
                    <td>
                      {dl.criticality === 'CRITICAL_PERSONAL_LIABILITY' ? (
                        <span className="badge badge-danger">
                          <ShieldAlert size={12} /> s443B Personal Liability Cutoff
                        </span>
                      ) : dl.criticality === 'MEETING_MILESTONE' ? (
                        <span className="badge badge-post">
                          <Clock size={12} /> Creditor Meeting Milestone
                        </span>
                      ) : (
                        <span className="badge badge-info">Mandatory Statutory Filing</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION 443B 5-BUSINESS-DAY LEASE & PROPERTY PERSONAL LIABILITY TRACKER */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <FileWarning size={17} />
              Section 443B Leased Premises & Equipment Disclaimer Tracker (5-Business-Day Alarm: {s443bDeadline})
            </h2>
            <p className="panel-subtitle">
              Under s443B(2)-(3) Corporations Act, the Administrator becomes personally liable for rent/lease payments from Business Day 6 unless ASIC Form 509D (Notice Not to Exercise Property Rights) is served within 5 business days.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-success">
              Form 509D Disclaimed Savings: ${monthlyRentSavedBy509D.toLocaleString()}/mo
            </span>
            <span className="badge badge-post">
              Adopted Trading Rent (s443A): ${monthlyRentAdopted.toLocaleString()}/mo
            </span>
          </div>
        </div>
        <div className="panel-body">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lessor / Landlord</th>
                  <th>Premises or Leased Equipment</th>
                  <th>Site Address</th>
                  <th className="num">Monthly Rent (Ex GST)</th>
                  <th>s443B Decision (Before {s443bDeadline})</th>
                  <th>Operational & Legal Notes</th>
                </tr>
              </thead>
              <tbody>
                {engagement.leasedProperties.map((lp) => (
                  <tr key={lp.id}>
                    <td style={{ fontWeight: 600 }}>{lp.lessorName}</td>
                    <td>{lp.propertyOrEquipmentDescription}</td>
                    <td>{lp.siteAddress}</td>
                    <td className="num">${lp.monthlyRentExGst.toLocaleString()}</td>
                    <td>
                      <select
                        id={`lease-decision-${lp.id}`}
                        className="select"
                        value={lp.decision}
                        onChange={(e) =>
                          handleLeaseDecisionChange(
                            lp.id,
                            e.target.value as LeasedPropertyNotice['decision']
                          )
                        }
                      >
                        <option value="OCCUPY_AND_ADOPT">
                          OCCUPY & ADOPT (Pay Post-Appt Rent from Day 6)
                        </option>
                        <option value="FORM_509D_DISCLAIMED">
                          ISSUE ASIC FORM 509D (Disclaim & Excuse Personal Liability)
                        </option>
                        <option value="UNDETERMINED">
                          UNDETERMINED — Urgent Decision Required!
                        </option>
                      </select>
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {lp.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* DAY 1 HOUR-BY-HOUR RAPID TAKEOVER CHECKLIST */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <h2 className="panel-title">
              <CheckCircle2 size={17} />
              Day 1 — Hour-by-Hour Multi-Site Field Takeover Matrix ({completedCount} / {engagement.day1Checklist.length} Completed)
            </h2>
            <p className="panel-subtitle">
              Click any status badge to cycle task progress (Pending &rarr; In Progress &rarr; Completed &rarr; Blocked) with automatic audit timestamping.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${
                  selectedCategory === cat ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <form
            onSubmit={handleAddChecklistTask}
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
              <label htmlFor="new-task-title">New Field Action / Control Task</label>
              <input
                id="new-task-title"
                className="input"
                placeholder="e.g., Secure petty cash tin & cancel fuel cards..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="new-task-cat">Workstream Category</label>
              <select
                id="new-task-cat"
                className="select"
                value={newTaskCategory}
                onChange={(e) =>
                  setNewTaskCategory(e.target.value as Day1ChecklistItem['category'])
                }
              >
                <option value="Banks & Cash Sweep">Banks & Cash Sweep</option>
                <option value="Premises, Locks & IT">Premises, Locks & IT</option>
                <option value="Insurance & Risk">Insurance & Risk</option>
                <option value="Utilities & Ransom Creditors">Utilities & Ransom Creditors</option>
                <option value="Employees & Payroll">Employees & Payroll</option>
                <option value="ASIC & Statutory Notices">ASIC & Statutory Notices</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="new-task-sla">SLA Window</label>
              <select
                id="new-task-sla"
                className="select"
                value={newTaskSla}
                onChange={(e) =>
                  setNewTaskSla(e.target.value as Day1ChecklistItem['slaWindow'])
                }
              >
                <option value="Hour 0–2 (Immediate)">Hour 0–2 (Immediate)</option>
                <option value="Hour 2–6 (Day 1 AM/PM)">Hour 2–6 (Day 1 AM/PM)</option>
                <option value="Day 1 COB">Day 1 COB</option>
                <option value="Business Day 2–5">Business Day 2–5</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="new-task-site">Site & Assignee</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  id="new-task-site"
                  className="input"
                  style={{ width: '50%' }}
                  value={newTaskSite}
                  onChange={(e) => setNewTaskSite(e.target.value)}
                />
                <input
                  id="new-task-assignee"
                  className="input"
                  style={{ width: '50%' }}
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                />
              </div>
            </div>
            <div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <Plus size={15} /> Add Field Task
              </button>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SLA Window</th>
                  <th>Workstream</th>
                  <th>Day 1 Action & Statutory Basis</th>
                  <th>Site Location</th>
                  <th>Field Assignee</th>
                  <th>Live Status (Click to Toggle)</th>
                  <th>Audit Log & Evidence Notes</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <span className="badge badge-pre">{task.slaWindow}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{task.category}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{task.taskTitle}</div>
                      <div
                        className="tabular-nums"
                        style={{ fontSize: '11px', color: 'var(--text-muted)' }}
                      >
                        Ref: {task.statutoryRef}
                      </div>
                    </td>
                    <td>{task.siteLocation}</td>
                    <td>{task.assignee}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleTaskStatus(task.id)}
                        className={`badge ${
                          task.status === 'COMPLETED'
                            ? 'badge-success'
                            : task.status === 'IN_PROGRESS'
                            ? 'badge-post'
                            : task.status === 'BLOCKED'
                            ? 'badge-danger'
                            : 'badge-pre'
                        }`}
                        style={{ border: 'none', cursor: 'pointer', padding: '5px 10px' }}
                      >
                        {task.status === 'COMPLETED' && <CheckCircle2 size={12} />}
                        {task.status === 'BLOCKED' && <AlertTriangle size={12} />}
                        {task.status}
                      </button>
                      {task.completedAt && (
                        <div
                          className="tabular-nums"
                          style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '3px' }}
                        >
                          {task.completedAt}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {task.auditNotes}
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
