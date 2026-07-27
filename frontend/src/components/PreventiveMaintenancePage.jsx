import { useMemo, useState } from 'react'
import './PreventiveMaintenancePage.css'

const DEFAULT_ASSETS = [
  { id: 'asset-1', name: 'Main Conveyor 1', facility: 'Primary Facility', area: 'Packaging', line: 'Line 1', criticality: 'High', health: 82, lastPm: '2026-07-12', nextPm: '2026-08-12', downtime: 3.5, openWorkOrders: 1 },
  { id: 'asset-2', name: 'Foam Pump 4', facility: 'Primary Facility', area: 'Sanitation', line: 'Utility', criticality: 'Critical', health: 61, lastPm: '2026-06-28', nextPm: '2026-07-28', downtime: 7.2, openWorkOrders: 2 },
  { id: 'asset-3', name: 'Spiral Freezer', facility: 'Primary Facility', area: 'Processing', line: 'Line 3', criticality: 'Critical', health: 74, lastPm: '2026-07-05', nextPm: '2026-08-05', downtime: 5.1, openWorkOrders: 1 },
]

const DEFAULT_ORDERS = [
  { id: 'wo-1', assetId: 'asset-2', title: 'Inspect pump pressure and seals', priority: 'Critical', status: 'Open', technician: 'Maintenance', due: '2026-07-28', type: 'Corrective' },
  { id: 'wo-2', assetId: 'asset-1', title: 'Monthly conveyor bearing inspection', priority: 'High', status: 'In Progress', technician: 'Engineering', due: '2026-07-29', type: 'Preventive' },
  { id: 'wo-3', assetId: 'asset-3', title: 'Verify freezer belt alignment', priority: 'Medium', status: 'Scheduled', technician: 'Maintenance', due: '2026-08-05', type: 'Preventive' },
]

function readStore(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function saveStore(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value))
}

function formatDate(value) {
  if (!value) return 'Not scheduled'
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? 'Not scheduled' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function PreventiveMaintenancePage({ facilities = [] }) {
  const [assets, setAssets] = useState(() => readStore('santera-maintenance-assets', DEFAULT_ASSETS))
  const [orders, setOrders] = useState(() => readStore('santera-maintenance-orders', DEFAULT_ORDERS))
  const [selectedAsset, setSelectedAsset] = useState(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('assets')
  const [assetForm, setAssetForm] = useState({ name: '', facility: '', area: '', line: '', criticality: 'Medium' })
  const [orderForm, setOrderForm] = useState({ title: '', assetId: '', priority: 'Medium', technician: '', due: '', type: 'Preventive' })

  const metrics = useMemo(() => {
    const avgHealth = assets.length ? Math.round(assets.reduce((sum, asset) => sum + Number(asset.health || 0), 0) / assets.length) : 100
    const critical = assets.filter(asset => Number(asset.health || 0) < 70 || asset.criticality === 'Critical').length
    const openOrders = orders.filter(order => !['Complete', 'Closed'].includes(order.status)).length
    const overdue = orders.filter(order => order.due && new Date(`${order.due}T23:59:59`) < new Date() && !['Complete', 'Closed'].includes(order.status)).length
    const downtime = assets.reduce((sum, asset) => sum + Number(asset.downtime || 0), 0)
    return { avgHealth, critical, openOrders, overdue, downtime }
  }, [assets, orders])

  const filteredAssets = useMemo(() => {
    const query = search.trim().toLowerCase()
    return assets.filter(asset => !query || JSON.stringify(asset).toLowerCase().includes(query))
  }, [assets, search])

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase()
    return orders.filter(order => {
      const asset = assets.find(item => item.id === order.assetId)
      return !query || JSON.stringify({ ...order, assetName: asset?.name }).toLowerCase().includes(query)
    })
  }, [orders, assets, search])

  function persistAssets(next) {
    setAssets(next)
    saveStore('santera-maintenance-assets', next)
  }

  function persistOrders(next) {
    setOrders(next)
    saveStore('santera-maintenance-orders', next)
  }

  function addAsset(event) {
    event.preventDefault()
    if (!assetForm.name.trim()) return
    const asset = {
      id: `asset-${Date.now()}`,
      name: assetForm.name.trim(),
      facility: assetForm.facility || 'Primary Facility',
      area: assetForm.area || 'Unassigned Area',
      line: assetForm.line || 'Unassigned Line',
      criticality: assetForm.criticality,
      health: 100,
      lastPm: '',
      nextPm: '',
      downtime: 0,
      openWorkOrders: 0,
      notes: '',
      manufacturer: '',
      model: '',
      serial: '',
    }
    persistAssets([asset, ...assets])
    setAssetForm({ name: '', facility: '', area: '', line: '', criticality: 'Medium' })
  }

  function addOrder(event) {
    event.preventDefault()
    if (!orderForm.title.trim() || !orderForm.assetId) return
    const order = {
      id: `wo-${Date.now()}`,
      title: orderForm.title.trim(),
      assetId: orderForm.assetId,
      priority: orderForm.priority,
      technician: orderForm.technician || 'Unassigned',
      due: orderForm.due,
      type: orderForm.type,
      status: 'Open',
      notes: '',
      parts: '',
      laborHours: 0,
    }
    persistOrders([order, ...orders])
    persistAssets(assets.map(asset => asset.id === order.assetId ? { ...asset, openWorkOrders: Number(asset.openWorkOrders || 0) + 1 } : asset))
    setOrderForm({ title: '', assetId: '', priority: 'Medium', technician: '', due: '', type: 'Preventive' })
  }

  function updateAsset(id, patch) {
    const next = assets.map(asset => asset.id === id ? { ...asset, ...patch } : asset)
    persistAssets(next)
    setSelectedAsset(current => current?.id === id ? { ...current, ...patch } : current)
  }

  function updateOrder(id, patch) {
    persistOrders(orders.map(order => order.id === id ? { ...order, ...patch } : order))
  }

  return (
    <div className="pm-page">
      <section className="pm-hero">
        <div>
          <p className="pm-eyebrow">ASSET RELIABILITY OPERATING SYSTEM</p>
          <h2>Preventive Maintenance & Asset Reliability</h2>
          <p>Connect equipment health, preventive maintenance, downtime, work orders, sanitation risk, and food safety performance in one operational command center.</p>
        </div>
        <div className="pm-health-ring" style={{ '--health': metrics.avgHealth }}><strong>{metrics.avgHealth}</strong><span>Portfolio health</span></div>
      </section>

      <section className="pm-metrics">
        <article><span>Asset health</span><strong>{metrics.avgHealth}%</strong><small>Average across active assets</small></article>
        <article><span>Critical assets</span><strong>{metrics.critical}</strong><small>High-risk or low-health equipment</small></article>
        <article><span>Open work orders</span><strong>{metrics.openOrders}</strong><small>Preventive and corrective work</small></article>
        <article><span>Overdue work</span><strong>{metrics.overdue}</strong><small>Requires immediate escalation</small></article>
        <article><span>Total downtime</span><strong>{metrics.downtime.toFixed(1)} hrs</strong><small>Recorded portfolio downtime</small></article>
      </section>

      <div className="pm-toolbar">
        <div className="pm-view-tabs"><button type="button" className={view === 'assets' ? 'is-active' : ''} onClick={() => setView('assets')}>Asset Registry</button><button type="button" className={view === 'orders' ? 'is-active' : ''} onClick={() => setView('orders')}>Work Orders</button></div>
        <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search assets, areas, technicians, or work orders…" />
      </div>

      <section className="pm-layout">
        <div className="pm-panel">
          {view === 'assets' ? (
            <>
              <header><div><p className="pm-eyebrow">DIGITAL ASSET REGISTRY</p><h3>Equipment health and reliability</h3></div></header>
              <div className="pm-asset-grid">
                {filteredAssets.map(asset => (
                  <button key={asset.id} type="button" className="pm-asset-card" onClick={() => setSelectedAsset(asset)}>
                    <div className="pm-asset-card__top"><span className={`pm-criticality is-${asset.criticality.toLowerCase()}`}>{asset.criticality}</span><strong>{asset.health}%</strong></div>
                    <h4>{asset.name}</h4>
                    <p>{asset.facility}</p>
                    <small>{asset.area} · {asset.line}</small>
                    <div className="pm-health-bar"><i style={{ width: `${Math.max(0, Math.min(100, asset.health))}%` }} /></div>
                    <footer><span>{asset.openWorkOrders || 0} open WO</span><span>Next PM {formatDate(asset.nextPm)}</span></footer>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <header><div><p className="pm-eyebrow">MAINTENANCE EXECUTION</p><h3>Preventive and corrective work orders</h3></div></header>
              <div className="pm-table-wrap"><table className="pm-table"><thead><tr><th>Work order</th><th>Asset</th><th>Type</th><th>Priority</th><th>Technician</th><th>Status</th><th>Due</th></tr></thead><tbody>
                {filteredOrders.map(order => {
                  const asset = assets.find(item => item.id === order.assetId)
                  return <tr key={order.id}><td><strong>{order.title}</strong></td><td>{asset?.name || 'Unknown asset'}</td><td>{order.type}</td><td><span className={`pm-priority is-${order.priority.toLowerCase()}`}>{order.priority}</span></td><td>{order.technician}</td><td><select value={order.status} onChange={event => updateOrder(order.id, { status: event.target.value })}><option>Open</option><option>Scheduled</option><option>In Progress</option><option>Complete</option><option>Closed</option></select></td><td>{formatDate(order.due)}</td></tr>
                })}
              </tbody></table></div>
            </>
          )}
        </div>

        <aside className="pm-panel pm-create-panel">
          {view === 'assets' ? (
            <form onSubmit={addAsset}>
              <p className="pm-eyebrow">REGISTER ASSET</p><h3>Add equipment</h3>
              <label>Equipment name<input value={assetForm.name} onChange={event => setAssetForm({ ...assetForm, name: event.target.value })} placeholder="Conveyor, pump, freezer…" /></label>
              <label>Facility<select value={assetForm.facility} onChange={event => setAssetForm({ ...assetForm, facility: event.target.value })}><option value="">Primary Facility</option>{facilities.map(facility => <option key={facility.id || facility.name}>{facility.name || facility.facility_name || facility.company}</option>)}</select></label>
              <label>Production area<input value={assetForm.area} onChange={event => setAssetForm({ ...assetForm, area: event.target.value })} /></label>
              <label>Line<input value={assetForm.line} onChange={event => setAssetForm({ ...assetForm, line: event.target.value })} /></label>
              <label>Criticality<select value={assetForm.criticality} onChange={event => setAssetForm({ ...assetForm, criticality: event.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
              <button type="submit">Register asset</button>
            </form>
          ) : (
            <form onSubmit={addOrder}>
              <p className="pm-eyebrow">CREATE WORK ORDER</p><h3>Schedule maintenance</h3>
              <label>Work description<input value={orderForm.title} onChange={event => setOrderForm({ ...orderForm, title: event.target.value })} /></label>
              <label>Asset<select value={orderForm.assetId} onChange={event => setOrderForm({ ...orderForm, assetId: event.target.value })}><option value="">Select equipment</option>{assets.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></label>
              <label>Type<select value={orderForm.type} onChange={event => setOrderForm({ ...orderForm, type: event.target.value })}><option>Preventive</option><option>Corrective</option><option>Inspection</option><option>Calibration</option></select></label>
              <label>Priority<select value={orderForm.priority} onChange={event => setOrderForm({ ...orderForm, priority: event.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
              <label>Technician<input value={orderForm.technician} onChange={event => setOrderForm({ ...orderForm, technician: event.target.value })} /></label>
              <label>Due date<input type="date" value={orderForm.due} onChange={event => setOrderForm({ ...orderForm, due: event.target.value })} /></label>
              <button type="submit">Create work order</button>
            </form>
          )}
        </aside>
      </section>

      {selectedAsset && <div className="pm-drawer-backdrop" onMouseDown={() => setSelectedAsset(null)}><aside className="pm-drawer" onMouseDown={event => event.stopPropagation()}>
        <button type="button" className="pm-drawer__close" onClick={() => setSelectedAsset(null)}>×</button>
        <p className="pm-eyebrow">ASSET RELIABILITY PROFILE</p><h2>{selectedAsset.name}</h2><span>{selectedAsset.facility} · {selectedAsset.area} · {selectedAsset.line}</span>
        <div className="pm-drawer-grid"><label>Health score<input type="number" min="0" max="100" value={selectedAsset.health} onChange={event => updateAsset(selectedAsset.id, { health: Number(event.target.value) })} /></label><label>Criticality<select value={selectedAsset.criticality} onChange={event => updateAsset(selectedAsset.id, { criticality: event.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label><label>Last PM<input type="date" value={selectedAsset.lastPm || ''} onChange={event => updateAsset(selectedAsset.id, { lastPm: event.target.value })} /></label><label>Next PM<input type="date" value={selectedAsset.nextPm || ''} onChange={event => updateAsset(selectedAsset.id, { nextPm: event.target.value })} /></label><label>Downtime hours<input type="number" min="0" step="0.1" value={selectedAsset.downtime || 0} onChange={event => updateAsset(selectedAsset.id, { downtime: Number(event.target.value) })} /></label><label>Manufacturer<input value={selectedAsset.manufacturer || ''} onChange={event => updateAsset(selectedAsset.id, { manufacturer: event.target.value })} /></label><label>Model<input value={selectedAsset.model || ''} onChange={event => updateAsset(selectedAsset.id, { model: event.target.value })} /></label><label>Serial number<input value={selectedAsset.serial || ''} onChange={event => updateAsset(selectedAsset.id, { serial: event.target.value })} /></label></div>
        <label>Asset notes<textarea rows="6" value={selectedAsset.notes || ''} onChange={event => updateAsset(selectedAsset.id, { notes: event.target.value })} placeholder="Document reliability concerns, sanitation risks, repeat failures, replacement planning, and engineering notes…" /></label>
        <div className="pm-linked-orders"><h3>Linked work orders</h3>{orders.filter(order => order.assetId === selectedAsset.id).map(order => <article key={order.id}><strong>{order.title}</strong><span>{order.status} · {order.priority} · {formatDate(order.due)}</span></article>)}</div>
      </aside></div>}
    </div>
  )
}
