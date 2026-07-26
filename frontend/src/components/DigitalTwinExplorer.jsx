import { useMemo, useState } from 'react'
import './DigitalTwinExplorer.css'
import {
  createFacilityDigitalTwin,
  generateFacilityHeatMap,
} from '../lib/facilityHierarchy'

function scoreClass(score, inverse = false) {
  const value = Number(score || 0)
  if (inverse) return value >= 70 ? 'critical' : value >= 40 ? 'watch' : 'healthy'
  return value >= 90 ? 'healthy' : value >= 75 ? 'watch' : 'critical'
}

function labelType(value) {
  return String(value || '')
    .replaceAll('-', ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase())
}

function TreeNode({ node, selectedId, expanded, onToggle, onSelect, healthByNode }) {
  const isExpanded = expanded.has(String(node.id))
  const hasChildren = node.children.length > 0
  const health = healthByNode.get(String(node.id))

  return (
    <div className="digital-tree__branch">
      <div className={`digital-tree__row ${String(selectedId) === String(node.id) ? 'is-selected' : ''}`}>
        <button
          type="button"
          className="digital-tree__toggle"
          onClick={() => hasChildren && onToggle(node.id)}
          aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
        >
          {hasChildren ? (isExpanded ? '−' : '+') : '·'}
        </button>
        <button type="button" className="digital-tree__select" onClick={() => onSelect(node.id)}>
          <span className={`digital-tree__status is-${scoreClass(health?.riskScore, true)}`} />
          <span>
            <strong>{node.name}</strong>
            <small>{labelType(node.type)}</small>
          </span>
          <em>{health?.healthScore ?? 100}</em>
        </button>
      </div>

      {hasChildren && isExpanded && (
        <div className="digital-tree__children">
          {node.children.map(child => (
            <TreeNode
              key={child.id}
              node={child}
              selectedId={selectedId}
              expanded={expanded}
              onToggle={onToggle}
              onSelect={onSelect}
              healthByNode={healthByNode}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, suffix = '%', inverse = false }) {
  return (
    <article className={`digital-metric is-${scoreClass(value, inverse)}`}>
      <span>{label}</span>
      <strong>{value}{suffix}</strong>
      <div><i style={{ width: `${Math.max(0, Math.min(100, Number(value || 0)))}%` }} /></div>
    </article>
  )
}

export default function DigitalTwinExplorer({ nodes = [], records = [] }) {
  const twin = useMemo(() => createFacilityDigitalTwin({ nodes, records }), [nodes, records])
  const firstNode = twin.roots[0] || twin.nodes[0] || null
  const [selectedId, setSelectedId] = useState(firstNode?.id || '')
  const [expanded, setExpanded] = useState(() => new Set(twin.roots.map(node => String(node.id))))
  const [heatMetric, setHeatMetric] = useState('riskScore')
  const [recordFilter, setRecordFilter] = useState('all')

  const selectedNode = twin.getNode(selectedId) || firstNode
  const selectedHealth = selectedNode ? twin.getHealth(selectedNode.id) : null
  const selectedPath = selectedNode ? twin.getPath(selectedNode.id) : []
  const selectedRecords = selectedNode ? twin.getRecords(selectedNode.id, true) : []
  const heatMap = useMemo(() => generateFacilityHeatMap(twin, heatMetric), [twin, heatMetric])

  const recordTypes = useMemo(() => {
    return [...new Set(selectedRecords.map(record => record.recordType))].filter(Boolean).sort()
  }, [selectedRecords])

  const visibleRecords = selectedRecords
    .filter(record => recordFilter === 'all' || record.recordType === recordFilter)
    .sort((a, b) => String(b.occurredAt || '').localeCompare(String(a.occurredAt || '')))
    .slice(0, 20)

  const selectedHeat = heatMap.find(item => String(item.nodeId) === String(selectedNode?.id))

  function toggleNode(nodeId) {
    setExpanded(current => {
      const next = new Set(current)
      const key = String(nodeId)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (!selectedNode) {
    return (
      <section className="digital-twin digital-twin--empty">
        <h2>Digital Twin Explorer</h2>
        <p>Add facility hierarchy records to activate the interactive facility model.</p>
      </section>
    )
  }

  return (
    <section className="digital-twin">
      <header className="digital-twin__hero">
        <div>
          <p className="digital-twin__eyebrow">SANTERA DIGITAL TWIN</p>
          <h2>Facility Explorer</h2>
          <p>Navigate from the enterprise level to individual equipment while viewing live food safety, maintenance, and operational risk.</p>
        </div>
        <div className={`digital-twin__health is-${scoreClass(selectedHealth?.healthScore)}`}>
          <span>Selected health</span>
          <strong>{selectedHealth?.healthScore ?? 100}</strong>
          <small>{selectedHealth?.status || 'Healthy'}</small>
        </div>
      </header>

      <div className="digital-twin__layout">
        <aside className="digital-tree-panel">
          <div className="digital-panel__heading">
            <span>Facility structure</span>
            <h3>Hierarchy</h3>
          </div>
          <div className="digital-tree">
            {twin.roots.map(node => (
              <TreeNode
                key={node.id}
                node={node}
                selectedId={selectedNode.id}
                expanded={expanded}
                onToggle={toggleNode}
                onSelect={setSelectedId}
                healthByNode={twin.healthByNode}
              />
            ))}
          </div>
        </aside>

        <main className="digital-twin__workspace">
          <section className="digital-node-header">
            <div>
              <div className="digital-breadcrumbs">
                {selectedPath.map((node, index) => (
                  <button key={node.id} type="button" onClick={() => setSelectedId(node.id)}>
                    {node.name}{index < selectedPath.length - 1 ? ' /' : ''}
                  </button>
                ))}
              </div>
              <span>{labelType(selectedNode.type)}</span>
              <h3>{selectedNode.name}</h3>
              <p>{selectedNode.metadata?.description || `Live operational profile for this ${selectedNode.type}.`}</p>
            </div>
            <div className="digital-node-header__actions">
              <label>
                <span>Heat map</span>
                <select value={heatMetric} onChange={event => setHeatMetric(event.target.value)}>
                  <option value="riskScore">Risk score</option>
                  <option value="healthScore">Health score</option>
                </select>
              </label>
              <div className={`digital-risk-chip is-${selectedHeat?.severity || 'excellent'}`}>
                {heatMetric === 'riskScore' ? 'Risk' : 'Health'}: {selectedHeat?.value ?? 0}
              </div>
            </div>
          </section>

          <section className="digital-metrics-grid">
            <Metric label="ATP pass rate" value={selectedHealth?.metrics.atpPassRate ?? 100} />
            <Metric label="Environmental" value={selectedHealth?.metrics.environmentalPassRate ?? 100} />
            <Metric label="Corrective action closure" value={selectedHealth?.metrics.correctiveClosureRate ?? 100} />
            <Metric label="MSS completion" value={selectedHealth?.metrics.mssCompletion ?? 100} />
            <Metric label="Maintenance reliability" value={selectedHealth?.metrics.maintenanceReliability ?? 100} />
            <Metric label="Risk score" value={selectedHealth?.riskScore ?? 0} suffix="" inverse />
          </section>

          <section className="digital-twin__content-grid">
            <article className="digital-visual-panel">
              <div className="digital-panel__heading digital-panel__heading--inline">
                <div><span>Facility heat map</span><h3>Operational risk view</h3></div>
                <small>{heatMap.length} monitored objects</small>
              </div>
              <div className="digital-heat-grid">
                {heatMap
                  .filter(item => item.type === selectedNode.type || selectedNode.children.some(child => String(child.id) === String(item.nodeId)))
                  .slice(0, 30)
                  .map(item => (
                    <button
                      key={item.nodeId}
                      type="button"
                      className={`digital-heat-cell is-${item.severity} ${String(selectedNode.id) === String(item.nodeId) ? 'is-selected' : ''}`}
                      onClick={() => setSelectedId(item.nodeId)}
                    >
                      <span>{item.name}</span>
                      <strong>{item.value}</strong>
                      <small>{labelType(item.type)}</small>
                    </button>
                  ))}
              </div>
            </article>

            <article className="digital-records-panel">
              <div className="digital-panel__heading digital-panel__heading--inline">
                <div><span>Connected intelligence</span><h3>Recent activity</h3></div>
                <select value={recordFilter} onChange={event => setRecordFilter(event.target.value)}>
                  <option value="all">All records</option>
                  {recordTypes.map(type => <option key={type} value={type}>{labelType(type)}</option>)}
                </select>
              </div>
              <div className="digital-record-list">
                {visibleRecords.length ? visibleRecords.map(record => (
                  <div key={record.id} className="digital-record">
                    <span className={`digital-record__status is-${record.result === 'Positive' || record.status === 'Overdue' ? 'critical' : record.result === 'Pass' || record.status === 'Closed' || record.status === 'Complete' ? 'healthy' : 'watch'}`} />
                    <div>
                      <strong>{record.title || record.name || labelType(record.recordType)}</strong>
                      <small>{labelType(record.recordType)} · {record.occurredAt ? new Date(record.occurredAt).toLocaleDateString() : 'Date unavailable'}</small>
                    </div>
                    <em>{record.result || record.status || 'Recorded'}</em>
                  </div>
                )) : (
                  <p className="digital-empty-message">No connected records exist for this part of the facility yet.</p>
                )}
              </div>
            </article>
          </section>
        </main>
      </div>
    </section>
  )
}
