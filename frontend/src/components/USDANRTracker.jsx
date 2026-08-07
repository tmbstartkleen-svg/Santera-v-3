import { useEffect, useMemo, useRef, useState } from 'react'
import { parseUSDAImportFile } from '../lib/usdaNrImport'
import './USDANRTracker.css'

const OFFICIAL_DATA_PAGE = 'https://www.fsis.usda.gov/science-data/data-sets-visualizations/inspection-task-data'

function dateLabel(value) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value || 'Date unavailable' : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function normalizeEstablishment(value) { return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '') }

export default function USDANRTracker({ facilities = [], search = '' }) {
  const [records, setRecords] = useState([])
  const [coverage, setCoverage] = useState('loading')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [facilityId, setFacilityId] = useState('all')
  const [status, setStatus] = useState('all')
  const [task, setTask] = useState('all')
  const fileRef = useRef(null)

  async function loadRecords() {
    setLoading(true)
    try {
      const response = await fetch('/api/usda-nr')
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
      setRecords(data.records || [])
      setCoverage(data.coverage || 'unknown')
      setNote(data.publicDatasetScope || data.note || '')
    } catch (error) {
      setCoverage('unavailable')
      setNote(error.message)
    } finally { setLoading(false) }
  }

  useEffect(() => { void loadRecords() }, [])

  const facilitiesWithNumbers = useMemo(() => facilities.filter(item => item.establishment_number).sort((a, b) => String(a.name).localeCompare(String(b.name))), [facilities])
  const facilityByNumber = useMemo(() => new Map(facilitiesWithNumbers.map(item => [normalizeEstablishment(item.establishment_number), item])), [facilitiesWithNumbers])
  const statusOptions = useMemo(() => [...new Set(records.map(item => item.status).filter(Boolean))].sort(), [records])
  const taskOptions = useMemo(() => [...new Set(records.map(item => item.task_name || item.task_code).filter(Boolean))].sort(), [records])
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return records.filter(record => {
      const selectedFacility = facilityId === 'all' || (facilityId === 'unmatched' ? !record.facility_id : String(record.facility_id) === facilityId)
      const selectedStatus = status === 'all' || record.status === status
      const selectedTask = task === 'all' || (record.task_name || record.task_code) === task
      const matchedSearch = !query || JSON.stringify(record).toLowerCase().includes(query)
      return selectedFacility && selectedStatus && selectedTask && matchedSearch
    })
  }, [facilityId, records, search, status, task])
  const openCount = records.filter(record => /open|pending/i.test(record.status || '')).length
  const appealedCount = records.filter(record => record.appeal_status && !/none|not appealed/i.test(record.appeal_status)).length
  const matchedFacilities = new Set(records.map(record => record.facility_id).filter(Boolean)).size

  async function syncOfficial() {
    setMessage('Checking configured official USDA dataset…')
    try {
      const response = await fetch('/api/usda-nr', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'sync_public' }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Official USDA sync failed.')
      setMessage(`Imported ${data.imported || 0} official records; ${data.matched || 0} matched to Santera facilities.`)
      await loadRecords()
    } catch (error) { setMessage(error.message) }
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setMessage(`Reading ${file.name}…`)
    try {
      const parsed = parseUSDAImportFile(await file.text(), file.type)
      const response = await fetch('/api/usda-nr', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'import_records', records: parsed, source_url: OFFICIAL_DATA_PAGE }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'NR import failed.')
      setMessage(`Imported ${data.imported || 0} records; ${data.matched || 0} matched using USDA establishment numbers.`)
      await loadRecords()
    } catch (error) { setMessage(error.message) }
  }

  return (
    <section className="nr-tracker">
      <header className="nr-hero">
        <div><p className="eyebrow">USDA FSIS NONCOMPLIANCE INTELLIGENCE</p><h2>Facility NR tracker</h2><p>Track official public USDA inspection-task NRs and authorized PHIS exports by establishment number, facility, task, regulation, status, appeal, and source.</p></div>
        <div className="nr-hero__actions">
          <button type="button" onClick={syncOfficial}>Sync configured USDA data</button>
          <button type="button" onClick={() => fileRef.current?.click()}>Import official export</button>
          <input ref={fileRef} hidden type="file" accept=".csv,.json,text/csv,application/json" onChange={importFile} />
          <a href={OFFICIAL_DATA_PAGE} target="_blank" rel="noreferrer">Open USDA dataset page</a>
        </div>
      </header>

      <div className="nr-coverage-note">
        <strong>Coverage: {coverage.replaceAll('-', ' ')}</strong>
        <span>{note || 'Loading official-source coverage information…'}</span>
      </div>
      {message && <div className="nr-message">{message}</div>}

      <section className="nr-metrics">
        <article><span>NR records loaded</span><strong>{records.length}</strong><small>Official public or authorized imported records</small></article>
        <article><span>Facilities matched</span><strong>{matchedFacilities}</strong><small>Matched by USDA establishment number</small></article>
        <article><span>Open or pending</span><strong>{openCount}</strong><small>Status published in the source record</small></article>
        <article><span>Appeal activity</span><strong>{appealedCount}</strong><small>Records containing an appeal status</small></article>
        <article><span>Facilities ready</span><strong>{facilitiesWithNumbers.length}</strong><small>Santera facilities with establishment numbers</small></article>
      </section>

      <section className="nr-filters">
        <label>Facility<select value={facilityId} onChange={event => setFacilityId(event.target.value)}><option value="all">All facilities</option>{facilitiesWithNumbers.map(facility => <option key={facility.id} value={facility.id}>{facility.name} · {facility.establishment_number}</option>)}<option value="unmatched">Unmatched USDA records</option></select></label>
        <label>Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="all">All statuses</option>{statusOptions.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Inspection task<select value={task} onChange={event => setTask(event.target.value)}><option value="all">All tasks</option>{taskOptions.map(value => <option key={value}>{value}</option>)}</select></label>
        <span>{filtered.length.toLocaleString()} matching records</span>
      </section>

      {loading ? <div className="nr-empty">Loading USDA NR records…</div> : filtered.length ? (
        <div className="nr-table-wrap"><table className="nr-table"><thead><tr><th>Facility</th><th>NR / Date</th><th>Task</th><th>Regulations and finding</th><th>Status</th><th>Source</th></tr></thead><tbody>{filtered.map(record => {
          const facility = record.facility_id ? facilities.find(item => String(item.id) === String(record.facility_id)) : facilityByNumber.get(normalizeEstablishment(record.establishment_number))
          return <tr key={record.id}><td><strong>{record.facility_name || facility?.name || 'Unmatched establishment'}</strong><small>{record.establishment_number}</small></td><td><strong>{record.nr_number}</strong><small>{dateLabel(record.issue_date)}</small></td><td><strong>{record.task_name || record.task_code || 'Task unavailable'}</strong><small>{record.task_code}</small></td><td><strong>{record.regulations || 'Regulation not included'}</strong><p>{record.description || 'Description not included in the available source record.'}</p>{record.linked_nr_numbers && <small>Linked: {record.linked_nr_numbers}</small>}</td><td><span className="nr-status">{record.status || 'Unknown'}</span>{record.appeal_status && <small>Appeal: {record.appeal_status}</small>}</td><td><a href={record.source_url || OFFICIAL_DATA_PAGE} target="_blank" rel="noreferrer">USDA source</a><small>{record.source_dataset}</small></td></tr>
        })}</tbody></table></div>
      ) : <div className="nr-empty"><strong>No NR records are loaded for this selection.</strong><span>This means public or authorized NR data have not been loaded—not that the facilities have zero NRs. Add USDA establishment numbers, sync a configured official dataset, or import an authorized PHIS/USDA export.</span></div>}
    </section>
  )
}
