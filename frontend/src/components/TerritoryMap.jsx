import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'

import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import './TerritoryMap.css'
import './TerritoryMapFilters.css'

const USA_CENTER = [39.5, -98.35]
const USA_ZOOM = 4
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low']
const RECORD_TYPES = ['Facility', 'Recall', 'New construction']

function Icon({ name, size = 18 }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
    route: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h3a4 4 0 0 0 4-4V9a4 4 0 0 1 4-4" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" /><path d="M9 3v15M15 6v15" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    alert: <><path d="M10.3 3.6 2.5 17a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></>,
    target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
    layers: <><path d="m12 2 9 5-9 5-9-5Z" /><path d="m3 12 9 5 9-5M3 17l9 5 9-5" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    close: <><path d="M18 6 6 18M6 6l12 12" /></>,
    filter: <><path d="M4 5h16M7 12h10M10 19h4" /></>,
  }

  return (
    <svg
      aria-hidden="true"
      className="tm-icon"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      {paths[name]}
    </svg>
  )
}

function normalizeCoordinate(value) {
  if (value === null || value === undefined || value === '') return null
  const normalized = typeof value === 'string' ? value.trim().replace(',', '') : value
  const number = Number(normalized)
  return Number.isFinite(number) ? number : null
}

function readCoordinates(record) {
  let latitude = normalizeCoordinate(
    record.lat ?? record.latitude ?? record.location_lat ?? record.locationLat ??
    record.geocode_lat ?? record.geocodeLat ?? record.coordinates?.lat ??
    record.coordinates?.latitude ?? record.location?.lat ?? record.location?.latitude
  )
  let longitude = normalizeCoordinate(
    record.lng ?? record.lon ?? record.longitude ?? record.location_lng ??
    record.location_lon ?? record.locationLng ?? record.locationLon ??
    record.geocode_lng ?? record.geocode_lon ?? record.geocodeLng ??
    record.geocodeLon ?? record.coordinates?.lng ?? record.coordinates?.lon ??
    record.coordinates?.longitude ?? record.location?.lng ?? record.location?.lon ??
    record.location?.longitude
  )

  if (
    latitude !== null && longitude !== null &&
    Math.abs(latitude) > 90 && Math.abs(longitude) <= 90
  ) {
    const originalLatitude = latitude
    latitude = longitude
    longitude = originalLatitude
  }

  return { latitude, longitude }
}

function isValidUSCoordinate(latitude, longitude) {
  return latitude !== null && longitude !== null && latitude >= 18 &&
    latitude <= 72 && longitude >= -180 && longitude <= -60
}

function normalizePriority(value) {
  const text = String(value || '').trim().toLowerCase()
  if (text === 'critical') return 'Critical'
  if (text === 'high') return 'High'
  if (text === 'low') return 'Low'
  return 'Medium'
}

function normalizeState(value) {
  return String(value || '').trim().toUpperCase()
}

function recordName(record) {
  return record.name ?? record.facility_name ?? record.facilityName ??
    record.company_name ?? record.companyName ?? record.firm_name ??
    record.firmName ?? record.company ?? record.title ?? record.headline ??
    'Unknown record'
}

function recordAddress(record) {
  return record.address ?? record.street_address ?? record.streetAddress ??
    record.address1 ?? record.street ?? ''
}

function recordCity(record) {
  return record.city ?? record.location_city ?? ''
}

function recordState(record) {
  return normalizeState(record.state ?? record.state_code ?? record.stateCode ?? '')
}

function recordKey(record, type, index) {
  return String(
    record.id ?? record.facility_id ?? record.facilityId ?? record.project_id ??
    record.recall_id ?? record.provider_id ?? `${type}-${recordName(record)}-${index}`
  )
}

function normalizeRecord(record, type, index) {
  const { latitude, longitude } = readCoordinates(record)
  return {
    ...record,
    _mapKey: `${type}-${recordKey(record, type, index)}`,
    _recordType: type,
    name: recordName(record),
    address: recordAddress(record),
    city: recordCity(record),
    state: recordState(record),
    lat: latitude,
    lng: longitude,
    priority: normalizePriority(record.priority ?? record.severity),
  }
}

function markerColor(record) {
  if (record._recordType === 'Recall') return '#fb7185'
  if (record._recordType === 'New construction') return '#60a5fa'
  const colors = {
    Critical: '#fb7185',
    High: '#fb923c',
    Medium: '#facc15',
    Low: '#86efac',
  }
  return colors[record.priority] || '#5ee3ad'
}

function markerIcon(record, routeSelected = false) {
  const color = markerColor(record)
  const size = record._recordType === 'Facility'
    ? record.priority === 'Critical' ? 22 : record.priority === 'High' ? 20 : 18
    : 21

  return L.divIcon({
    className: 'tm-marker-shell',
    html: `<span class="tm-marker ${routeSelected ? 'is-route' : ''}" style="--tm-marker-color:${color};width:${size}px;height:${size}px" aria-hidden="true"></span>`,
    iconSize: [size + 16, size + 16],
    iconAnchor: [(size + 16) / 2, (size + 16) / 2],
    popupAnchor: [0, -(size / 2 + 10)],
  })
}

function locationQuality(record) {
  const status = String(record.geocode_status ?? record.geocodeStatus ?? '').toLowerCase()
  const result = String(record.geocode_result ?? record.geocodeResult ?? '').toLowerCase()
  if (status === 'complete' && record.address && record.address !== 'Address not published') {
    return 'Verified address'
  }
  if (result.includes('county') || result.includes('city')) return 'Approximate public location'
  return 'Mapped from available coordinates'
}

function ResetMapButton() {
  const map = useMap()
  return (
    <button className="tm-map-control" onClick={() => {
      map.setView(USA_CENTER, USA_ZOOM)
      map.invalidateSize()
    }} type="button">
      <Icon name="target" size={16} /> Reset view
    </button>
  )
}

function MapFocus({ record }) {
  const map = useMap()
  useEffect(() => {
    if (!record) return
    map.flyTo([record.lat, record.lng], Math.max(map.getZoom(), 9), { duration: 0.85 })
  }, [record, map])
  return null
}

function MetricCard({ icon, label, value, detail, tone = 'default' }) {
  return (
    <div className={`tm-metric tm-metric--${tone}`}>
      <div className="tm-metric__icon"><Icon name={icon} size={19} /></div>
      <div><strong>{value.toLocaleString()}</strong><span>{label}</span><small>{detail}</small></div>
    </div>
  )
}

export default function TerritoryMap({
  facilities = [],
  recalls = [],
  projects = [],
  construction = [],
  onSelectFacility,
  onSelectRecall,
  onSelectProject,
  onAddToRoute,
  routeFacilities = [],
}) {
  const [search, setSearch] = useState('')
  const [activePriorities, setActivePriorities] = useState(() => new Set(PRIORITIES))
  const [activeTypes, setActiveTypes] = useState(() => new Set(RECORD_TYPES))
  const [selectedStates, setSelectedStates] = useState(() => new Set())
  const [stateMenuOpen, setStateMenuOpen] = useState(false)
  const [focusedRecord, setFocusedRecord] = useState(null)
  const [panelOpen, setPanelOpen] = useState(true)

  const allRecords = useMemo(() => [
    ...facilities.map((record, index) => normalizeRecord(record, 'Facility', index)),
    ...recalls.map((record, index) => normalizeRecord(record, 'Recall', index)),
    ...[...projects, ...construction].map((record, index) =>
      normalizeRecord(record, 'New construction', index)
    ),
  ], [facilities, recalls, projects, construction])

  const mappedRecords = useMemo(
    () => allRecords.filter(record => isValidUSCoordinate(record.lat, record.lng)),
    [allRecords]
  )
  const unmappedRecords = useMemo(
    () => allRecords.filter(record => !isValidUSCoordinate(record.lat, record.lng)),
    [allRecords]
  )
  const availableStates = useMemo(
    () => [...new Set(mappedRecords.map(record => record.state).filter(Boolean))].sort(),
    [mappedRecords]
  )
  const routeIds = useMemo(() => new Set(routeFacilities.map(record =>
    String(record.id ?? record.facility_id ?? record.facilityId)
  )), [routeFacilities])

  const visibleRecords = useMemo(() => {
    const query = search.trim().toLowerCase()
    return mappedRecords.filter(record => {
      if (!activeTypes.has(record._recordType)) return false
      if (record._recordType === 'Facility' && !activePriorities.has(record.priority)) return false
      if (selectedStates.size > 0 && !selectedStates.has(record.state)) return false
      if (!query) return true
      return [record.name, record.parent, record.address, record.city, record.state,
        record.category, record.products, record.phone, record.summary, record.headline]
        .filter(Boolean).join(' ').toLowerCase().includes(query)
    })
  }, [activePriorities, activeTypes, mappedRecords, search, selectedStates])

  const priorityQueue = useMemo(() => visibleRecords
    .filter(record => record._recordType !== 'Facility' || ['Critical', 'High'].includes(record.priority))
    .sort((a, b) => {
      const rank = { Recall: 0, 'New construction': 1, Facility: 2 }
      return rank[a._recordType] - rank[b._recordType] || a.name.localeCompare(b.name)
    }).slice(0, 8), [visibleRecords])

  const mappedPercent = allRecords.length ? Math.round((mappedRecords.length / allRecords.length) * 100) : 0
  const recallCount = visibleRecords.filter(record => record._recordType === 'Recall').length
  const constructionCount = visibleRecords.filter(record => record._recordType === 'New construction').length

  function toggleSetValue(setter, value) {
    setter(current => {
      const next = new Set(current)
      next.has(value) ? next.delete(value) : next.add(value)
      return next
    })
  }

  function isInRoute(record) {
    if (record._recordType !== 'Facility') return false
    const id = record.id ?? record.facility_id ?? record.facilityId
    return id !== undefined && routeIds.has(String(id))
  }

  function openRecord(record) {
    if (record._recordType === 'Recall') return onSelectRecall?.(record)
    if (record._recordType === 'New construction') return onSelectProject?.(record)
    return onSelectFacility?.(record)
  }

  function focusRecord(record) {
    setFocusedRecord(null)
    window.requestAnimationFrame(() => setFocusedRecord(record))
  }

  return (
    <section className="tm-shell">
      <header className="tm-header">
        <div>
          <div className="tm-kicker"><span className="tm-live-dot" />Live territory intelligence</div>
          <h2>Territory Command Center</h2>
          <p>Filter one state or multiple states, view verified facility records, recalls, and new construction, then open any map point for details.</p>
        </div>
        <div className="tm-header__status">
          <span>Map health</span><strong>{mappedPercent}%</strong>
          <div className="tm-progress" aria-label={`${mappedPercent}% mapped`}><span style={{ width: `${mappedPercent}%` }} /></div>
        </div>
      </header>

      <div className="tm-metrics">
        <MetricCard detail="In the facility database" icon="layers" label="Facilities" value={facilities.length} />
        <MetricCard detail="Visible in selected area" icon="alert" label="Recalls" tone="danger" value={recallCount} />
        <MetricCard detail="Visible projects" icon="map" label="New construction" tone="info" value={constructionCount} />
        <MetricCard detail="Current route plan" icon="route" label="Route stops" tone="success" value={routeFacilities.length} />
      </div>

      <div className="tm-toolbar tm-toolbar--territory">
        <label className="tm-search">
          <Icon name="search" size={18} />
          <input aria-label="Search territory records" onChange={event => setSearch(event.target.value)}
            placeholder="Search facility, city, state, product, recall, or project" type="search" value={search} />
          {search && <button aria-label="Clear search" onClick={() => setSearch('')} type="button"><Icon name="close" size={16} /></button>}
        </label>

        <div className="tm-state-filter">
          <button className={selectedStates.size ? 'is-active' : ''} onClick={() => setStateMenuOpen(open => !open)} type="button">
            <Icon name="filter" size={17} />
            {selectedStates.size ? `${selectedStates.size} state${selectedStates.size === 1 ? '' : 's'}` : 'All states'}
          </button>
          {stateMenuOpen && (
            <div className="tm-state-menu">
              <div className="tm-state-menu__head">
                <strong>Select territory</strong>
                <button onClick={() => setSelectedStates(new Set())} type="button">Clear</button>
              </div>
              <div className="tm-state-grid">
                {availableStates.map(state => (
                  <label key={state}>
                    <input checked={selectedStates.has(state)} onChange={() => toggleSetValue(setSelectedStates, state)} type="checkbox" />
                    <span>{state}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="tm-signal-filters" aria-label="Map record filters">
        {RECORD_TYPES.map(type => (
          <button aria-pressed={activeTypes.has(type)} className={activeTypes.has(type) ? 'is-active' : ''}
            key={type} onClick={() => toggleSetValue(setActiveTypes, type)} type="button">
            <span className={`tm-signal-dot tm-signal-dot--${type.toLowerCase().replace(' ', '-')}`} />{type}
          </button>
        ))}
        <div className="tm-filters" aria-label="Facility priority filters">
          {PRIORITIES.map(priority => (
            <button aria-pressed={activePriorities.has(priority)} className={activePriorities.has(priority) ? 'is-active' : ''}
              key={priority} onClick={() => toggleSetValue(setActivePriorities, priority)}
              style={{ '--tm-filter-color': markerColor({ _recordType: 'Facility', priority }) }} type="button">
              <span />{priority}
            </button>
          ))}
        </div>
      </div>

      {selectedStates.size > 0 && (
        <div className="tm-selected-states">
          {[...selectedStates].sort().map(state => <button key={state} onClick={() => toggleSetValue(setSelectedStates, state)} type="button">{state}<Icon name="close" size={13} /></button>)}
          <button className="tm-selected-states__clear" onClick={() => setSelectedStates(new Set())} type="button">Show all states</button>
        </div>
      )}

      <div className={`tm-workspace ${panelOpen ? '' : 'is-panel-closed'}`}>
        <div className="tm-map-wrap">
          <MapContainer center={USA_CENTER} className="tm-map" maxZoom={18} minZoom={3} scrollWheelZoom zoom={USA_ZOOM}>
            <TileLayer attribution="&copy; OpenStreetMap contributors" maxZoom={19} url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <ResetMapButton /><MapFocus record={focusedRecord} />
            <MarkerClusterGroup chunkedLoading maxClusterRadius={48} removeOutsideVisibleBounds showCoverageOnHover={false} spiderfyOnMaxZoom zoomToBoundsOnClick>
              {visibleRecords.map(record => {
                const routeSelected = isInRoute(record)
                return (
                  <Marker icon={markerIcon(record, routeSelected)} key={record._mapKey} position={[record.lat, record.lng]}>
                    <Popup>
                      <div className="tm-popup">
                        <div className="tm-popup__heading"><span style={{ backgroundColor: markerColor(record) }} />
                          <div><strong>{record.name}</strong><small>{record._recordType}{record._recordType === 'Facility' ? ` · ${record.priority} priority` : ''}</small></div>
                        </div>
                        <p>{[record.address, record.city, record.state].filter(Boolean).join(', ') || 'Location details unavailable'}</p>
                        {(record.summary || record.description) && <p className="tm-popup__summary">{record.summary || record.description}</p>}
                        <div className="tm-popup__meta"><span>{locationQuality(record)}</span>{routeSelected && <span>Route stop</span>}</div>
                        {record.phone && <a className="tm-popup__phone" href={`tel:${record.phone}`}>{record.phone}</a>}
                        {(onSelectFacility || onSelectRecall || onSelectProject || onAddToRoute) && (
                          <div className="tm-popup__actions">
                            {(record._recordType === 'Facility' ? onSelectFacility : record._recordType === 'Recall' ? onSelectRecall : onSelectProject) &&
                              <button onClick={() => openRecord(record)} type="button">Open information</button>}
                            {record._recordType === 'Facility' && onAddToRoute &&
                              <button disabled={routeSelected} onClick={() => onAddToRoute(record)} type="button">{routeSelected ? 'Added to route' : 'Add to route'}</button>}
                          </div>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                )
              })}
            </MarkerClusterGroup>
          </MapContainer>
          <div className="tm-map-status"><span><b>{visibleRecords.length}</b> visible</span><span><b>{mappedRecords.length}</b> mapped</span><span><b>{unmappedRecords.length}</b> need coordinates</span></div>
          {!panelOpen && <button className="tm-panel-toggle tm-panel-toggle--open" onClick={() => setPanelOpen(true)} type="button"><Icon name="layers" size={17} />Open intelligence</button>}
        </div>

        {panelOpen && (
          <aside className="tm-panel">
            <div className="tm-panel__header"><div><span>Selected territory</span><h3>Priority intelligence</h3></div>
              <button aria-label="Close intelligence panel" onClick={() => setPanelOpen(false)} type="button"><Icon name="close" size={18} /></button></div>
            <div className="tm-panel__summary"><div><span>Visible records</span><strong>{visibleRecords.length}</strong></div><div><span>States selected</span><strong>{selectedStates.size || availableStates.length}</strong></div></div>
            <div className="tm-queue">
              {priorityQueue.length ? priorityQueue.map(record => (
                <button className="tm-queue-item" key={record._mapKey} onClick={() => focusRecord(record)} type="button">
                  <span className="tm-queue-item__priority" style={{ backgroundColor: markerColor(record) }} />
                  <span className="tm-queue-item__content"><strong>{record.name}</strong><small>{[record.city, record.state].filter(Boolean).join(', ') || 'Mapped location'}</small><em>{record._recordType === 'Facility' ? record.priority : record._recordType}</em></span>
                  <Icon name="chevron" size={17} />
                </button>
              )) : <div className="tm-empty-state"><Icon name="target" size={24} /><strong>No records visible</strong><p>Adjust states, signal types, search, or priority filters.</p></div>}
            </div>
            <div className="tm-panel__footer"><div><Icon name="pin" size={16} /><span>{unmappedRecords.length === 0 ? 'All available records are mapped.' : `${unmappedRecords.length} records do not have usable coordinates.`}</span></div></div>
          </aside>
        )}
      </div>
    </section>
  )
}
