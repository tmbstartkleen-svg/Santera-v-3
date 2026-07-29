import { useMemo, useState } from 'react'
import './AutomationPage.css'

const modules = [
  ['command', 'Command Center'], ['ssops', 'SSOP Library'], ['mss', 'Master Sanitation'],
  ['preop', 'Pre-Op'], ['nr', 'NR + CAPA'], ['verification', 'Verification'],
  ['chemicals', 'Chemicals'], ['equipment', 'Equipment Risk'], ['workforce', 'Workforce'],
  ['training', 'Training'], ['audits', 'Audits'], ['documents', 'Documents'], ['integrations', 'Integrations'],
]

const initialRecords = {
  ssops: [
    { id: 'SSOP-001', title: 'Raw Line Foam Cleaning', area: 'Raw Processing', frequency: 'Daily', revision: '7', owner: 'Travis Blevins', status: 'Approved' },
    { id: 'SSOP-014', title: 'Allergen Changeover Verification', area: 'Packaging', frequency: 'Changeover', revision: '4', owner: 'Travis Blevins', status: 'Review due' },
    { id: 'SSOP-027', title: 'Overhead Structure Detail Clean', area: 'Plant-wide', frequency: 'Monthly', revision: '2', owner: 'Travis Blevins', status: 'Approved' },
  ],
  mss: [
    { id: 'MSS-1832', task: 'Evaporator framework detail clean', area: 'Cook Room', due: '2026-07-29', assignee: 'Travis Blevins', risk: 'High', status: 'Due today' },
    { id: 'MSS-1833', task: 'Packaging conveyor underside', area: 'Line 3', due: '2026-07-28', assignee: 'Travis Blevins', risk: 'Critical', status: 'Overdue' },
    { id: 'MSS-1840', task: 'Freezer fan guards', area: 'Spiral Freezer', due: '2026-08-01', assignee: 'Travis Blevins', risk: 'Medium', status: 'Scheduled' },
  ],
  nrs: [
    { id: 'NR-2026-118', finding: 'Residue beneath belt return', area: 'Line 2', severity: 'High', owner: 'Travis Blevins', due: '2026-07-29', status: 'Corrective action' },
    { id: 'NR-2026-117', finding: 'Rusted lock on e-stop housing', area: 'Line 1', severity: 'Medium', owner: 'Travis Blevins', due: '2026-08-02', status: 'Work order open' },
    { id: 'NR-2026-112', finding: 'ATP failure after initial clean', area: 'Packaging', severity: 'Critical', owner: 'Travis Blevins', due: '2026-07-27', status: 'Effectiveness check' },
  ],
  verification: [
    { id: 'ATP-8841', type: 'ATP', location: 'Slicer blade hub', result: '68 RLU', threshold: '30 RLU', status: 'Fail', time: '01:22' },
    { id: 'ALG-441', type: 'Allergen', location: 'Mixer discharge', result: 'Negative', threshold: 'Negative', status: 'Pass', time: '00:48' },
    { id: 'ATP-8838', type: 'ATP', location: 'Line 1 conveyor', result: '12 RLU', threshold: '30 RLU', status: 'Pass', time: '00:31' },
  ],
  documents: [
    { id: 'DOC-221', title: 'Plant Master Sanitation Program', category: 'Program', revision: '12', owner: 'Travis Blevins', status: 'Effective' },
    { id: 'DOC-219', title: 'Chemical Emergency Response', category: 'Safety', revision: '5', owner: 'Travis Blevins', status: 'Effective' },
    { id: 'DOC-215', title: 'Customer Pre-Op Release Standard', category: 'Customer', revision: '3', owner: 'Travis Blevins', status: 'Review due' },
  ],
}

const foundations = {
  preop: ['Pre-Operational Inspection', 'Release production only after documented sanitation and FSQA verification.', ['Inspection templates', 'Findings and photos', 'Re-clean workflow', 'Production release']],
  chemicals: ['Chemical Control', 'Control approved chemicals, concentrations, inventory, SDS files, and exceptions.', ['Concentration logs', 'Titration records', 'Inventory', 'SDS library']],
  equipment: ['Equipment Sanitation Risk', 'Track harborage points, corrosion, damaged seals, hygienic design, and maintenance actions.', ['Risk register', 'Photo evidence', 'Work orders', 'Reinspection']],
  workforce: ['Sanitation Workforce', 'Manage planned headcount, attendance, assignments, labor hours, and productivity.', ['Headcount plan', 'Attendance', 'Crew assignments', 'Labor variance']],
  training: ['Training + Competency', 'Control role requirements, SSOP acknowledgements, hands-on verification, and expirations.', ['Training matrix', 'Expirations', 'Assessments', 'Digital signatures']],
  audits: ['Audit Readiness', 'Organize SQF, BRCGS, customer, internal, FDA, and USDA readiness evidence.', ['Audit calendar', 'Findings', 'Corrective actions', 'Audit packet']],
}

function Status({ children, tone = '' }) {
  return <span className={`sos-status ${String(tone).toLowerCase().replaceAll(' ', '-')}`}>{children}</span>
}

function RecordTable({ eyebrow, title, action, columns, rows, onAdd }) {
  return <section className="sos-panel records-workspace">
    <div className="sos-heading"><div><p className="eyebrow">{eyebrow}</p><h3>{title}</h3></div><button className="sos-primary" onClick={onAdd}>{action}</button></div>
    <div className="sos-table-wrap"><table><thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>
  </section>
}

export default function AutomationPage() {
  const [module, setModule] = useState('command')
  const [query, setQuery] = useState('')
  const [records, setRecords] = useState(initialRecords)
  const filter = list => list.filter(item => !query || JSON.stringify(item).toLowerCase().includes(query.toLowerCase()))
  const add = (key, record) => setRecords(current => ({ ...current, [key]: [{ ...record, id: `${key.toUpperCase()}-${Date.now().toString().slice(-6)}` }, ...current[key]] }))

  const alerts = useMemo(() => [
    ['ATP failure requires re-clean and verification', 'Packaging · Slicer blade hub · 18 minutes ago', 'critical'],
    ['Master Sanitation item is overdue', 'Line 3 · Packaging conveyor underside', 'critical'],
    ['Four employee certifications expire in 14 days', 'Chemical handling and LOTO awareness', 'warning'],
    ['Pre-op release pending on three lines', 'Lines 2, 3, and Spiral Freezer', 'warning'],
  ], [])

  return <div className="automation-page sanitation-os">
    <section className="sos-hero">
      <div><p className="eyebrow">SANTERA SANITATION OPERATING SYSTEM</p><h2>Food safety execution. Verified every shift.</h2><p>One controlled system for SSOPs, master sanitation, pre-op, NRs, CAPA, verification, chemicals, workforce, audits, documents, integrations, and executive oversight.</p></div>
      <div className="sos-score"><span>Sanitation health</span><strong>92.4</strong><small>Enterprise score</small></div>
    </section>

    <section className="sos-context">
      <div><span>Current operator</span><strong>Travis Blevins</strong><small>Regional Manager · StartKleen</small></div>
      <div><span>Operating scope</span><strong>Enterprise Portfolio</strong><small>All authorized facilities</small></div>
      <label><span>Search sanitation records</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="SSOP, NR, equipment, document…" /></label>
    </section>

    <nav className="sos-module-nav">{modules.map(([id, label]) => <button key={id} className={module === id ? 'active' : ''} onClick={() => setModule(id)}>{label}</button>)}</nav>

    {module === 'command' && <>
      <section className="sos-kpis">
        {[['Pre-op release', '87%', '3 lines pending', 'warning'], ['Open NRs', '12', '3 critical', 'critical'], ['MSS compliance', '94.6%', 'Above last week', 'success'], ['ATP pass rate', '96.2%', '2 failures tonight', 'warning'], ['Training compliance', '98%', '4 expirations due', 'info'], ['Labor vs plan', '+3.4%', '18 overtime hours', 'warning']].map(([label, value, detail, tone]) => <article className={`sos-kpi ${tone}`} key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small><i /></article>)}
      </section>
      <section className="sos-grid command-grid">
        <article className="sos-panel span-2"><div className="sos-heading"><div><p className="eyebrow">LIVE SHIFT CONTROL</p><h3>Sanitation release board</h3></div><Status tone="warning">3 pending</Status></div><div className="release-board">{['Raw Processing', 'Cook Room', 'Packaging Line 1', 'Packaging Line 2', 'Packaging Line 3', 'Spiral Freezer'].map((area, index) => <div key={area}><div><strong>{area}</strong><span>{index < 3 ? 'Sanitation complete' : index === 3 ? 'Re-clean in progress' : 'Inspection pending'}</span></div><div className="release-progress"><i style={{ width: `${index < 3 ? 100 : index === 3 ? 74 : 52}%` }} /></div><Status tone={index < 3 ? 'success' : index === 3 ? 'critical' : 'warning'}>{index < 3 ? 'Released' : index === 3 ? 'Hold' : 'Pending'}</Status></div>)}</div></article>
        <article className="sos-panel"><div className="sos-heading"><div><p className="eyebrow">IMMEDIATE ATTENTION</p><h3>Risk alerts</h3></div></div><div className="alert-list">{alerts.map(([title, meta, tone]) => <div className={tone} key={title}><i /><div><strong>{title}</strong><p>{meta}</p></div></div>)}</div></article>
        <article className="sos-panel"><div className="sos-heading"><div><p className="eyebrow">NR CONTROL</p><h3>Open nonconformances</h3></div><button onClick={() => setModule('nr')}>Open tracker</button></div><div className="compact-list">{records.nrs.map(item => <div key={item.id}><div><strong>{item.id}</strong><p>{item.finding}</p></div><Status tone={item.severity}>{item.severity}</Status></div>)}</div></article>
        <article className="sos-panel"><div className="sos-heading"><div><p className="eyebrow">VERIFICATION</p><h3>Latest checks</h3></div><button onClick={() => setModule('verification')}>View all</button></div><div className="compact-list">{records.verification.map(item => <div key={item.id}><div><strong>{item.location}</strong><p>{item.type} · {item.result}</p></div><Status tone={item.status === 'Pass' ? 'success' : 'critical'}>{item.status}</Status></div>)}</div></article>
      </section>
    </>}

    {module === 'ssops' && <RecordTable eyebrow="CONTROLLED PROCEDURES" title="SSOP Library" action="Create SSOP" columns={['ID', 'Procedure', 'Area', 'Frequency', 'Revision', 'Owner', 'Status']} rows={filter(records.ssops).map(x => [x.id, x.title, x.area, x.frequency, `Rev ${x.revision}`, x.owner, <Status tone={x.status === 'Approved' ? 'success' : 'warning'}>{x.status}</Status>])} onAdd={() => add('ssops', { title: 'New sanitation procedure', area: 'Unassigned', frequency: 'Daily', revision: '1', owner: 'Travis Blevins', status: 'Draft' })} />}
    {module === 'mss' && <RecordTable eyebrow="FREQUENCY + ACCOUNTABILITY" title="Master Sanitation Schedule" action="Schedule task" columns={['ID', 'Task', 'Area', 'Due', 'Assigned', 'Risk', 'Status']} rows={filter(records.mss).map(x => [x.id, x.task, x.area, x.due, x.assignee, <Status tone={x.risk}>{x.risk}</Status>, <Status tone={x.status === 'Overdue' ? 'critical' : 'warning'}>{x.status}</Status>])} onAdd={() => add('mss', { task: 'New master sanitation task', area: 'Unassigned', due: new Date().toISOString().slice(0, 10), assignee: 'Travis Blevins', risk: 'Medium', status: 'Scheduled' })} />}
    {module === 'nr' && <RecordTable eyebrow="NONCONFORMANCE TO EFFECTIVENESS" title="NR + CAPA Control" action="Create NR" columns={['NR', 'Finding', 'Area', 'Severity', 'Owner', 'Due', 'Workflow']} rows={filter(records.nrs).map(x => [x.id, x.finding, x.area, <Status tone={x.severity}>{x.severity}</Status>, x.owner, x.due, x.status])} onAdd={() => add('nrs', { finding: 'New sanitation nonconformance', area: 'Unassigned', severity: 'High', owner: 'Travis Blevins', due: new Date().toISOString().slice(0, 10), status: 'Investigation' })} />}
    {module === 'verification' && <RecordTable eyebrow="ATP · ALLERGEN · MICRO" title="Sanitation Verification" action="Record result" columns={['Record', 'Type', 'Location', 'Result', 'Threshold', 'Time', 'Status']} rows={filter(records.verification).map(x => [x.id, x.type, x.location, x.result, x.threshold, x.time, <Status tone={x.status === 'Pass' ? 'success' : 'critical'}>{x.status}</Status>])} onAdd={() => add('verification', { type: 'ATP', location: 'New sample location', result: 'Pending', threshold: '30 RLU', status: 'Pending', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })} />}
    {module === 'documents' && <RecordTable eyebrow="VERSIONED SANITATION RECORDS" title="Controlled Documents" action="Upload document" columns={['Document', 'Title', 'Category', 'Revision', 'Owner', 'Status']} rows={filter(records.documents).map(x => [x.id, x.title, x.category, `Rev ${x.revision}`, x.owner, <Status tone={x.status === 'Effective' ? 'success' : 'warning'}>{x.status}</Status>])} onAdd={() => add('documents', { title: 'New controlled document', category: 'Program', revision: '1', owner: 'Travis Blevins', status: 'Draft' })} />}

    {foundations[module] && <section className="sos-grid foundation-grid"><article className="sos-panel foundation-hero"><p className="eyebrow">SANITATION MODULE</p><h3>{foundations[module][0]}</h3><p>{foundations[module][1]}</p><button className="sos-primary">Create first record</button></article>{foundations[module][2].map((item, index) => <article className="sos-panel foundation-card" key={item}><span>0{index + 1}</span><h3>{item}</h3><p>Structured records, evidence, ownership, due dates, approvals, and full history.</p></article>)}</section>}

    {module === 'integrations' && <section className="sos-grid integrations-grid">
      <article className="sos-panel foundation-hero"><p className="eyebrow">CONNECTED WORKSPACE</p><h3>Enterprise Integration Center</h3><p>Connect Santera to the tools used by sanitation leaders without losing the controlled sanitation record.</p><button className="sos-primary">Configure Microsoft 365</button></article>
      {[['Microsoft 365', 'Outlook, Teams, Entra ID, SharePoint and OneDrive', 'Planned'], ['Outlook Calendar', 'Plant visits, audits, meetings and follow-ups', 'Planned'], ['Apple Calendar', '.ics export and secure subscription feeds', 'Foundation ready'], ['PDF Engine', 'Controlled SSOP, CAPA, audit and executive reports', 'Foundation ready']].map(([name, detail, status]) => <article className="sos-panel integration-card" key={name}><div className="integration-mark">{name.slice(0, 1)}</div><div><h3>{name}</h3><p>{detail}</p></div><Status tone={status === 'Foundation ready' ? 'success' : 'warning'}>{status}</Status></article>)}
    </section>}
  </div>
}
