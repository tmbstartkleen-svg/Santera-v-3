import { useEffect, useMemo, useState } from 'react'
import './AutomationPage.css'
import ExecutiveCommandLayer from './ExecutiveCommandLayer'
import { shouldUseServerRecords } from '../lib/operatingData'

const modules = [
  ['command', 'Command Center'],
  ['environmental', 'Environmental Monitoring'],
  ['atp', 'ATP Data'],
  ['apc', 'APC / Micro'],
  ['ssops', 'SSOP Library'],
  ['mss', 'Master Sanitation'],
  ['preop', 'Pre-Op'],
  ['nr', 'NR + CAPA'],
  ['verification', 'Verification'],
  ['loto', 'LOTO'],
  ['chemicals', 'Chemicals'],
  ['equipment', 'Equipment Risk'],
  ['workforce', 'Workforce'],
  ['training', 'Training'],
  ['audits', 'Audits'],
  ['documents', 'Documents'],
  ['integrations', 'Integrations'],
]

const moduleIds = modules.map(([id]) => id)

const initialRecords = {
  environmental: [],
  atp: [],
  apc: [],
  ssops: [],
  mss: [],
  nrs: [],
  verification: [],
  documents: [],
  preop: [],
  loto: [],
}

async function fetchJSON(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
  return data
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

function loadStoredRecords() {
  try {
    const saved = window.localStorage.getItem('santera-sanitation-records')
    return saved ? { ...initialRecords, ...JSON.parse(saved) } : initialRecords
  } catch {
    return initialRecords
  }
}

function RecordTable({ eyebrow, title, action, columns, rows, onAdd }) {
  return (
    <section className="sos-panel records-workspace">
      <div className="sos-heading">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h3>{title}</h3>
        </div>
        <button className="sos-primary" type="button" onClick={onAdd}>{action}</button>
      </div>

      {rows.length ? (
        <div className="sos-table-wrap">
          <table>
            <thead>
              <tr>{columns.map(column => <th key={column}>{column}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="sos-empty">
          <strong>No records loaded.</strong>
          <span>Create the first controlled record or connect an approved source before using this module operationally.</span>
        </div>
      )}
    </section>
  )
}

export default function AutomationPage({ initialModule = 'command', onNavigate }) {
  const [module, setModule] = useState('command')
  const [query, setQuery] = useState('')
  const [records, setRecords] = useState(loadStoredRecords)
  const [dataMode, setDataMode] = useState('Browser local fallback')
  const [dataError, setDataError] = useState('')
  const filter = list =>
    list.filter(item => !query || JSON.stringify(item).toLowerCase().includes(query.toLowerCase()))
  const add = (key, record) => {
    const savedRecord = { ...record, id: `${key.toUpperCase()}-${Date.now().toString().slice(-6)}` }
    setRecords(current => ({
      ...current,
      [key]: [
        savedRecord,
        ...(current[key] || []),
      ],
    }))
    void saveSanitationRecord(key, savedRecord)
  }

  async function saveSanitationRecord(key, record) {
    try {
      await fetchJSON('/api/sanitation', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'save_record', module: key, record }),
      })
      setDataMode('Shared D1 sanitation records')
      setDataError('')
    } catch (error) {
      setDataMode('Browser local fallback')
      setDataError(error.message)
    }
  }

  useEffect(() => {
    if (moduleIds.includes(initialModule)) setModule(initialModule)
  }, [initialModule])

  useEffect(() => {
    let mounted = true
    const localRecords = loadStoredRecords()

    async function loadSanitationRecords() {
      try {
        const data = await fetchJSON('/api/sanitation')
        if (!mounted) return
        const loadedRecords = { ...initialRecords, ...(data.records || {}) }
        if (shouldUseServerRecords(data.recordCount, localRecords)) {
          setRecords(loadedRecords)
        }
        setDataMode(data.mode === 'shared' ? 'Shared D1 sanitation records' : 'Browser local fallback')
        setDataError('')
      } catch (error) {
        if (!mounted) return
        setDataMode('Browser local fallback')
        setDataError(error.message)
      }
    }

    loadSanitationRecords()
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    window.localStorage.setItem('santera-sanitation-records', JSON.stringify(records))
  }, [records])

  const operatingStats = useMemo(() => {
    const openNrs = records.nrs.filter(item => !/closed|complete|verified/i.test(item.status || '')).length
    const criticalNrs = records.nrs.filter(item => /critical/i.test(item.severity || '')).length
    const overdueMss = records.mss.filter(item =>
      item.due && new Date(`${item.due}T23:59:59`) < new Date() && !/complete|closed/i.test(item.status || '')
    ).length
    const environmentalFindings = records.environmental.filter(item =>
      /positive|detect|fail|investigation|corrective/i.test(`${item.result || ''} ${item.status || ''}`)
    ).length
    const atpPass = records.atp.filter(item => /pass|released/i.test(item.status || '')).length
    const apcEscalations = records.apc.filter(item =>
      /fail|hold|exceed|investigation|out/i.test(`${item.status || ''} ${item.result || ''}`)
    ).length
    const lotoOpen = records.loto.filter(item => !/closed|complete|verified/i.test(item.status || '')).length
    const approvedSsops = records.ssops.filter(item => /approved|effective/i.test(item.status || '')).length
    const effectiveDocs = records.documents.filter(item => /approved|effective/i.test(item.status || '')).length
    const totalRecords = Object.values(records).reduce((sum, list) => sum + list.length, 0)
    const riskItems =
      criticalNrs +
      overdueMss +
      environmentalFindings +
      apcEscalations +
      records.atp.filter(item => /fail/i.test(item.status || '')).length +
      records.verification.filter(item => /fail/i.test(item.status || '')).length
    const health = totalRecords
      ? Math.max(0, Math.round((1 - riskItems / Math.max(1, totalRecords)) * 1000) / 10)
      : null

    return {
      openNrs,
      criticalNrs,
      overdueMss,
      environmentalFindings,
      atpPass,
      apcEscalations,
      lotoOpen,
      approvedSsops,
      effectiveDocs,
      totalRecords,
      health,
    }
  }, [records])

  const alerts = useMemo(() => {
    const items = []
    records.environmental
      .filter(item => /positive|detect|fail|investigation|corrective/i.test(`${item.result || ''} ${item.status || ''}`))
      .forEach(item => items.push([`${item.organism || 'Environmental'} monitoring finding`, `${item.zone || 'Zone pending'} / ${item.location || 'Location pending'}`, 'critical']))
    records.atp
      .filter(item => /fail/i.test(item.status || ''))
      .forEach(item => items.push(['ATP failure requires reclean verification', `${item.location || 'Location pending'} / ${item.rlu || 'RLU pending'}`, 'critical']))
    records.apc
      .filter(item => /fail|hold|exceed|investigation|out/i.test(`${item.status || ''} ${item.result || ''}`))
      .forEach(item => items.push(['APC or micro result needs review', `${item.sample || 'Sample pending'} / ${item.result || 'Result pending'}`, 'warning']))
    records.loto
      .filter(item => /deviation|open|pending/i.test(item.status || ''))
      .forEach(item => items.push(['LOTO control requires verification', `${item.equipment || 'Equipment pending'} / ${item.authorized || 'Authorized employee pending'}`, 'warning']))
    records.verification
      .filter(item => /fail/i.test(item.status || ''))
      .forEach(item => items.push([`${item.type || 'Verification'} failure requires action`, `${item.location || 'Location pending'} / ${item.result || 'Result pending'}`, 'critical']))
    records.mss
      .filter(item => item.due && new Date(`${item.due}T23:59:59`) < new Date() && !/complete|closed/i.test(item.status || ''))
      .forEach(item => items.push(['Master Sanitation item is overdue', `${item.area || 'Area pending'} / ${item.task || 'Task pending'}`, 'critical']))
    records.nrs
      .filter(item => /critical|high/i.test(item.severity || ''))
      .forEach(item => items.push([`${item.severity || 'Open'} nonconformance`, `${item.area || 'Area pending'} / ${item.finding || 'Finding pending'}`, /critical/i.test(item.severity || '') ? 'critical' : 'warning']))
    return items.slice(0, 6)
  }, [records])

  const kpis = useMemo(() => [
    ['Total records', operatingStats.totalRecords.toLocaleString(), 'Created or imported records', 'info'],
    ['EM findings', operatingStats.environmentalFindings.toLocaleString(), `${records.environmental.length} monitoring records`, operatingStats.environmentalFindings ? 'critical' : 'success'],
    ['ATP pass rate', records.atp.length ? `${Math.round(operatingStats.atpPass / records.atp.length * 100)}%` : 'No data', `${records.atp.length} ATP records`, 'info'],
    ['APC escalations', operatingStats.apcEscalations.toLocaleString(), `${records.apc.length} APC / micro records`, operatingStats.apcEscalations ? 'critical' : 'success'],
    ['Open NRs', operatingStats.openNrs.toLocaleString(), `${operatingStats.criticalNrs} critical`, operatingStats.criticalNrs ? 'critical' : 'info'],
    ['MSS overdue', operatingStats.overdueMss.toLocaleString(), 'Tasks past due', operatingStats.overdueMss ? 'critical' : 'success'],
    ['Approved SSOPs', operatingStats.approvedSsops.toLocaleString(), `${records.ssops.length} total procedures`, 'info'],
    ['LOTO open', operatingStats.lotoOpen.toLocaleString(), `${records.loto.length} LOTO records`, operatingStats.lotoOpen ? 'warning' : 'success'],
    ['Effective documents', operatingStats.effectiveDocs.toLocaleString(), `${records.documents.length} controlled documents`, 'info'],
  ], [operatingStats, records.apc.length, records.atp.length, records.documents.length, records.environmental.length, records.loto.length, records.ssops.length])

  function handleExecutiveNavigate(target) {
    if (target === 'operations') return setModule('command')
    if (target === 'growth') return onNavigate?.('crm')
    if (target === 'facilities') return onNavigate?.('facilities')
    if (target === 'travel') return onNavigate?.('route')
    if (target === 'crm') return onNavigate?.('crm')
  }

  return (
    <div className="automation-page sanitation-os">
      <section className="sos-hero">
        <div>
          <p className="eyebrow">SANTERA SANITATION OPERATING SYSTEM</p>
          <h2>Food safety execution. Verified every shift.</h2>
          <p>One controlled system for environmental monitoring, ATP, APC/micro, SSOPs, master sanitation, LOTO, pre-op, NRs, CAPA, verification, chemicals, workforce, audits, documents, integrations, and executive oversight.</p>
        </div>
        <div className="sos-score">
          <span>Sanitation health</span>
          <strong>{operatingStats.health ?? '--'}</strong>
          <small>{operatingStats.totalRecords ? `Computed from ${dataMode}` : 'No records loaded'}</small>
        </div>
      </section>

      <section className={`sos-data-strip ${dataError ? 'is-warning' : 'is-live'}`}>
        <strong>{dataMode}</strong>
        <span>{dataError ? `D1 save unavailable: ${dataError}. Local fallback remains active.` : 'Sanitation operating records save through the Santera API and remain available locally as fallback.'}</span>
      </section>

      <section className="sos-context">
        <div><span>Current operator</span><strong>Travis Blevins</strong><small>Regional Manager · StartKleen</small></div>
        <div><span>Operating scope</span><strong>Enterprise Portfolio</strong><small>All authorized facilities</small></div>
        <label><span>Search sanitation records</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="SSOP, NR, equipment, document..." /></label>
      </section>

      <nav className="sos-module-nav">
        {modules.map(([id, label]) => (
          <button key={id} type="button" className={module === id ? 'active' : ''} onClick={() => setModule(id)}>
            {label}
          </button>
        ))}
      </nav>

      {module === 'command' && (
        <>
          <section className="sos-kpis">
            {kpis.map(([label, value, detail, tone]) => (
              <article className={`sos-kpi ${tone}`} key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{detail}</small>
                <i />
              </article>
            ))}
          </section>
          <section className="sos-grid command-grid">
            <article className="sos-panel span-2">
              <div className="sos-heading"><div><p className="eyebrow">LIVE SHIFT CONTROL</p><h3>Sanitation release board</h3></div><Status tone={records.preop.length ? 'warning' : 'info'}>{records.preop.length} records</Status></div>
              {records.preop.length ? <div className="release-board">{records.preop.map(item => <div key={item.id}><div><strong>{item.area || item.location || 'Area pending'}</strong><span>{item.status || 'Pending'}</span></div><div className="release-progress"><i style={{ width: `${/released|complete/i.test(item.status || '') ? 100 : 50}%` }} /></div><Status tone={/released|complete/i.test(item.status || '') ? 'success' : 'warning'}>{item.status || 'Pending'}</Status></div>)}</div> : <div className="sos-empty"><strong>No pre-op release records loaded.</strong><span>Create or import inspection records before using this board operationally.</span><button className="sos-primary" type="button" onClick={() => setModule('preop')}>Open pre-op module</button></div>}
            </article>
            <article className="sos-panel">
              <div className="sos-heading"><div><p className="eyebrow">IMMEDIATE ATTENTION</p><h3>Risk alerts</h3></div></div>
              {alerts.length ? <div className="alert-list">{alerts.map(([title, meta, tone]) => <div className={tone} key={`${title}-${meta}`}><i /><div><strong>{title}</strong><p>{meta}</p></div></div>)}</div> : <div className="sos-empty"><strong>No active alerts.</strong><span>Alerts will appear from failed verification, overdue MSS, environmental findings, APC escalations, LOTO deviations, or high-severity NRs.</span></div>}
            </article>
            <article className="sos-panel">
              <div className="sos-heading"><div><p className="eyebrow">NR CONTROL</p><h3>Open nonconformances</h3></div><button type="button" onClick={() => setModule('nr')}>Open tracker</button></div>
              {records.nrs.length ? <div className="compact-list">{records.nrs.map(item => <div key={item.id}><div><strong>{item.id}</strong><p>{item.finding}</p></div><Status tone={item.severity}>{item.severity}</Status></div>)}</div> : <div className="sos-empty"><strong>No NR records loaded.</strong><span>Create a nonconformance when a real finding is documented.</span></div>}
            </article>
            <article className="sos-panel">
              <div className="sos-heading"><div><p className="eyebrow">VERIFICATION</p><h3>Latest checks</h3></div><button type="button" onClick={() => setModule('verification')}>View all</button></div>
              {records.verification.length ? <div className="compact-list">{records.verification.map(item => <div key={item.id}><div><strong>{item.location}</strong><p>{item.type} / {item.result}</p></div><Status tone={item.status === 'Pass' ? 'success' : 'critical'}>{item.status}</Status></div>)}</div> : <div className="sos-empty"><strong>No verification records loaded.</strong><span>Record ATP, allergen, micro, or inspection results as they occur.</span></div>}
            </article>
          </section>
        </>
      )}

      {module === 'environmental' && <RecordTable eyebrow="PATHOGEN + ZONE CONTROL" title="Environmental Monitoring" action="Record sample" columns={['Record', 'Zone', 'Location', 'Organism', 'Result', 'Corrective Action', 'Status']} rows={filter(records.environmental).map(x => [x.id, x.zone, x.location, x.organism, x.result, x.correctiveAction, <Status key="status" tone={x.status}>{x.status}</Status>])} onAdd={() => add('environmental', { zone: 'Zone pending', location: 'New sample location', organism: 'Target organism', result: 'Pending', correctiveAction: 'Pending verification', status: 'Pending' })} />}
      {module === 'atp' && <RecordTable eyebrow="ATP RELEASE DATA" title="ATP Verification" action="Record ATP" columns={['Record', 'Location', 'RLU', 'Limit', 'Result', 'Corrective Action', 'Status']} rows={filter(records.atp).map(x => [x.id, x.location, x.rlu, x.limit, x.result, x.correctiveAction, <Status key="status" tone={x.status}>{x.status}</Status>])} onAdd={() => add('atp', { location: 'New ATP location', rlu: 'Pending', limit: '30 RLU', result: 'Pending', correctiveAction: 'None recorded', status: 'Pending' })} />}
      {module === 'apc' && <RecordTable eyebrow="APC + MICROBIOLOGY" title="APC / Micro Data" action="Record lab result" columns={['Record', 'Sample', 'Matrix', 'Result', 'Specification', 'Lab Date', 'Status']} rows={filter(records.apc).map(x => [x.id, x.sample, x.matrix, x.result, x.specification, x.labDate, <Status key="status" tone={x.status}>{x.status}</Status>])} onAdd={() => add('apc', { sample: 'New sample', matrix: 'Surface / product', result: 'Pending', specification: 'Spec pending', labDate: new Date().toISOString().slice(0, 10), status: 'Pending' })} />}
      {module === 'ssops' && <RecordTable eyebrow="CONTROLLED PROCEDURES" title="SSOP Library" action="Create SSOP" columns={['ID', 'Procedure', 'Area', 'Frequency', 'Revision', 'Owner', 'Status']} rows={filter(records.ssops).map(x => [x.id, x.title, x.area, x.frequency, `Rev ${x.revision}`, x.owner, <Status key="status" tone={x.status === 'Approved' ? 'success' : 'warning'}>{x.status}</Status>])} onAdd={() => add('ssops', { title: 'New sanitation procedure', area: 'Unassigned', frequency: 'Daily', revision: '1', owner: 'Travis Blevins', status: 'Draft' })} />}
      {module === 'mss' && <RecordTable eyebrow="FREQUENCY + ACCOUNTABILITY" title="Master Sanitation Schedule" action="Schedule task" columns={['ID', 'Task', 'Area', 'Due', 'Assigned', 'Risk', 'Status']} rows={filter(records.mss).map(x => [x.id, x.task, x.area, x.due, x.assignee, <Status key="risk" tone={x.risk}>{x.risk}</Status>, <Status key="status" tone={x.status === 'Overdue' ? 'critical' : 'warning'}>{x.status}</Status>])} onAdd={() => add('mss', { task: 'New master sanitation task', area: 'Unassigned', due: new Date().toISOString().slice(0, 10), assignee: 'Travis Blevins', risk: 'Medium', status: 'Scheduled' })} />}
      {module === 'nr' && <RecordTable eyebrow="NONCONFORMANCE TO EFFECTIVENESS" title="NR + CAPA Control" action="Create NR" columns={['NR', 'Finding', 'Area', 'Severity', 'Owner', 'Due', 'Workflow']} rows={filter(records.nrs).map(x => [x.id, x.finding, x.area, <Status key="severity" tone={x.severity}>{x.severity}</Status>, x.owner, x.due, x.status])} onAdd={() => add('nrs', { finding: 'New sanitation nonconformance', area: 'Unassigned', severity: 'High', owner: 'Travis Blevins', due: new Date().toISOString().slice(0, 10), status: 'Investigation' })} />}
      {module === 'verification' && <RecordTable eyebrow="ATP · ALLERGEN · MICRO" title="Sanitation Verification" action="Record result" columns={['Record', 'Type', 'Location', 'Result', 'Threshold', 'Time', 'Status']} rows={filter(records.verification).map(x => [x.id, x.type, x.location, x.result, x.threshold, x.time, <Status key="status" tone={x.status === 'Pass' ? 'success' : 'critical'}>{x.status}</Status>])} onAdd={() => add('verification', { type: 'ATP', location: 'New sample location', result: 'Pending', threshold: '30 RLU', status: 'Pending', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })} />}
      {module === 'loto' && <RecordTable eyebrow="LOCKOUT TAGOUT CONTROL" title="LOTO Records" action="Create LOTO record" columns={['Record', 'Equipment', 'Procedure', 'Authorized Employee', 'Verification', 'Date', 'Status']} rows={filter(records.loto).map(x => [x.id, x.equipment, x.procedure, x.authorized, x.verification, x.date, <Status key="status" tone={x.status}>{x.status}</Status>])} onAdd={() => add('loto', { equipment: 'Equipment pending', procedure: 'LOTO procedure pending', authorized: 'Authorized employee', verification: 'Pending', date: new Date().toISOString().slice(0, 10), status: 'Pending' })} />}
      {module === 'documents' && <RecordTable eyebrow="VERSIONED SANITATION RECORDS" title="Controlled Documents" action="Upload document" columns={['Document', 'Title', 'Category', 'Revision', 'Owner', 'Status']} rows={filter(records.documents).map(x => [x.id, x.title, x.category, `Rev ${x.revision}`, x.owner, <Status key="status" tone={x.status === 'Effective' ? 'success' : 'warning'}>{x.status}</Status>])} onAdd={() => add('documents', { title: 'New controlled document', category: 'Program', revision: '1', owner: 'Travis Blevins', status: 'Draft' })} />}

      {foundations[module] && (
        <section className="sos-grid foundation-grid">
          <article className="sos-panel foundation-hero">
            <p className="eyebrow">SANITATION MODULE</p>
            <h3>{foundations[module][0]}</h3>
            <p>{foundations[module][1]}</p>
            <button className="sos-primary" type="button" onClick={() => module === 'preop' ? add('preop', { area: 'Unassigned area', status: 'Pending', owner: 'Travis Blevins' }) : setModule('documents')}>Create first record</button>
          </article>
          {foundations[module][2].map((item, index) => (
            <article className="sos-panel foundation-card" key={item}>
              <span>0{index + 1}</span>
              <h3>{item}</h3>
              <p>Structured records, evidence, ownership, due dates, approvals, and full history.</p>
            </article>
          ))}
        </section>
      )}

      {module === 'integrations' && (
        <section className="sos-grid integrations-grid">
          <article className="sos-panel foundation-hero">
            <p className="eyebrow">CONNECTED WORKSPACE</p>
            <h3>Enterprise Integration Center</h3>
            <p>Connect Santera to the tools used by sanitation leaders without losing the controlled sanitation record.</p>
            <button className="sos-primary" type="button" onClick={() => onNavigate?.('integrations')}>Configure Microsoft 365</button>
          </article>
          {[
            ['Microsoft 365', 'Outlook, Teams, Entra ID, SharePoint and OneDrive', 'Requires OAuth'],
            ['Outlook Calendar', 'Plant visits, audits, meetings and follow-ups', 'Requires OAuth'],
            ['Apple Calendar', '.ics export and secure subscription feeds', 'Local export'],
            ['PDF Engine', 'Controlled SSOP, CAPA, audit and executive reports', 'Local output'],
          ].map(([name, detail, status]) => (
            <article className="sos-panel integration-card" key={name}>
              <div className="integration-mark">{name.slice(0, 1)}</div>
              <div><h3>{name}</h3><p>{detail}</p></div>
              <Status tone={status.includes('Local') ? 'success' : 'warning'}>{status}</Status>
            </article>
          ))}
        </section>
      )}

      <ExecutiveCommandLayer
        activeTab={module === 'command' ? 'operations' : module}
        onNavigate={handleExecutiveNavigate}
        intelligenceCount={alerts.length}
        facilityCount={operatingStats.totalRecords}
      />
    </div>
  )
}
