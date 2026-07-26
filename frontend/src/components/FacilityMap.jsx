import { useEffect, useMemo, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css'
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css'
import './FacilityMap.css'

const DEFAULT_CENTER = [39.8283, -98.5795]
const DEFAULT_NEARBY_RADIUS_MILES = 100
const FAVORITES_STORAGE_KEY = 'santera-favorite-facilities'
const TERRITORY_STORAGE_KEY = 'santera-territory-states'

const LAYER_CONFIG = {
  facilities: { label: 'Facilities', color: '#39d98a' },
  territory: { label: 'My Territory', color: '#9b87f5' },
  favorites: { label: 'Favorites', color: '#d6b35a' },
  fda: { label: 'FDA recalls', color: '#ff5d73' },
  usda: { label: 'USDA recalls', color: '#ff9f43' },
  construction: { label: 'Construction', color: '#5aa9ff' },
  route: { label: 'Current route', color: '#d6b35a' },
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function coordinatesFor(item) {
  const lat = numberOrNull(item?.lat ?? item?.latitude ?? item?.location_lat ?? item?.geocode_lat)
  const lng = numberOrNull(
    item?.lng ?? item?.lon ?? item?.longitude ?? item?.location_lng ??
    item?.location_lon ?? item?.geocode_lng
  )

  if (lat === null || lng === null) return null
  if (lat < 18 || lat > 72 || lng < -180 || lng > -60) return null
  return [lat, lng]
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function facilityMatch(item, facilities) {
  const direct = coordinatesFor(item)
  if (direct) return direct

  const names = [item?.firm, item?.firm_name, item?.facility_name, item?.company, item?.title]
    .map(normalizeText)
    .filter(Boolean)
  const city = normalizeText(item?.city)
  const state = normalizeText(item?.state)

  const match = facilities.find(facility => {
    const facilityName = normalizeText(facility.name || facility.facility_name || facility.company)
    const nameMatch = names.some(name => facilityName.includes(name) || name.includes(facilityName))
    const cityMatch = !city || normalizeText(facility.city) === city
    const stateMatch = !state || normalizeText(facility.state) === state
    return nameMatch && cityMatch && stateMatch
  })

  return coordinatesFor(match)
}

function distanceInMiles(lat1, lng1, lat2, lng2) {
  const earthRadiusMiles = 3958.8
  const toRadians = degrees => (degrees * Math.PI) / 180
  const latitudeDifference = toRadians(lat2 - lat1)
  const longitudeDifference = toRadians(lng2 - lng1)
  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(longitudeDifference / 2) ** 2

  return earthRadiusMiles * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function FitBounds({ points }) {
  const map = useMap()

  useEffect(() => {
    if (!points.length) {
      map.setView(DEFAULT_CENTER, 4)
      return
    }

    map.fitBounds(L.latLngBounds(points), { padding: [42, 42], maxZoom: 10 })
  }, [map, points])

  return null
}

function facilityIcon(priority, inRoute, favorite, inTerritory) {
  const normalized = String(priority || '').toLowerCase()
  const color = favorite
    ? '#d6b35a'
    : inTerritory
      ? '#9b87f5'
      : normalized === 'critical'
        ? '#ff5d73'
        : normalized === 'high'
          ? '#ff9f43'
          : '#39d98a'

  return L.divIcon({
    className: 'intel-marker-shell',
    html: `<span class="intel-marker ${inRoute ? 'is-route' : ''} ${favorite ? 'is-favorite' : ''} ${inTerritory ? 'is-territory' : ''}" style="--marker-color:${color}">${favorite ? '★' : ''}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -15],
  })
}

function formatDate(value) {
  if (!value) return 'Date unavailable'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : parsed.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function sourceUrl(item) {
  return item?.url || item?.source_url || item?.link || ''
}

function normalizeRecall(row) {
  return {
    ...row,
    id: row.id,
    source: String(row.source || 'FDA').toUpperCase(),
    firm: row.firm || row.firm_name || row.facility_name || row.company || 'Unknown facility',
    date: row.date || row.report_date || row.published_date || '',
    product: row.product || row.title || 'Food product',
    reason: row.reason || row.description || '',
    priority: row.priority || 'Medium',
    url: row.url || row.source_url || '',
  }
}

function normalizeProject(row) {
  return {
    ...row,
    id: row.id,
    title: row.title || 'Construction project',
    date: row.date || row.project_date || '',
    stage: row.stage || 'Project Intelligence',
    description: row.description || '',
    url: row.url || row.source_url || row.link || '',
  }
}

function readStoredSet(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]')
    return new Set(Array.isArray(stored) ? stored.map(String) : [])
  } catch {
    return new Set()
  }
}

export default function FacilityMap({
  onOpenFacility,
  onAddToRoute,
  routeFacilities = [],
  recalls: suppliedRecalls,
  projects: suppliedProjects,
}) {
  const [facilities, setFacilities] = useState([])
  const [liveRecalls, setLiveRecalls] = useState([])
  const [liveProjects, setLiveProjects] = useState([])
  const [favoriteIds, setFavoriteIds] = useState(() => readStoredSet(FAVORITES_STORAGE_KEY))
  const [territoryStates, setTerritoryStates] = useState(() => readStoredSet(TERRITORY_STORAGE_KEY))
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [territoryOnly, setTerritoryOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [userLocation, setUserLocation] = useState(null)
  const [nearbyOnly, setNearbyOnly] = useState(false)
  const [nearbyRadius, setNearbyRadius] = useState(DEFAULT_NEARBY_RADIUS_MILES)
  const [locating, setLocating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [layers, setLayers] = useState({
    facilities: true,
    territory: true,
    favorites: true,
    fda: true,
    usda: true,
    construction: true,
    route: true,
  })

  useEffect(() => {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favoriteIds]))
  }, [favoriteIds])

  useEffect(() => {
    localStorage.setItem(TERRITORY_STORAGE_KEY, JSON.stringify([...territoryStates]))
  }, [territoryStates])

  useEffect(() => {
    let cancelled = false

    async function loadIntelligence() {
      setLoading(true)
      setError('')

      try {
        const requests = [fetch('/api/facilities?mapped=1')]
        if (!Array.isArray(suppliedRecalls)) requests.push(fetch('/api/recalls'))
        if (!Array.isArray(suppliedProjects)) requests.push(fetch('/api/projects'))

        const responses = await Promise.all(requests)
        const payloads = await Promise.all(responses.map(response => response.json()))
        const failed = responses.find(response => !response.ok)
        if (failed) throw new Error(`Map intelligence request failed with status ${failed.status}`)

        if (cancelled) return

        setFacilities(payloads[0]?.facilities || [])
        let payloadIndex = 1

        if (!Array.isArray(suppliedRecalls)) {
          setLiveRecalls((payloads[payloadIndex]?.results || []).map(normalizeRecall))
          payloadIndex += 1
        }

        if (!Array.isArray(suppliedProjects)) {
          setLiveProjects((payloads[payloadIndex]?.results || []).map(normalizeProject))
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.message || 'Could not load map intelligence.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadIntelligence()
    return () => { cancelled = true }
  }, [suppliedProjects, suppliedRecalls])

  const recalls = Array.isArray(suppliedRecalls) ? suppliedRecalls : liveRecalls
  const projects = Array.isArray(suppliedProjects) ? suppliedProjects : liveProjects

  const states = useMemo(
    () => [...new Set(facilities.map(item => item.state).filter(Boolean))].sort(),
    [facilities]
  )

  const routeIds = useMemo(
    () => new Set(routeFacilities.map(item => String(item.id))),
    [routeFacilities]
  )

  const mappedFacilities = useMemo(() => facilities
    .map(facility => {
      const coordinates = coordinatesFor(facility)
      if (!coordinates) return null
      const distance = userLocation
        ? distanceInMiles(userLocation.lat, userLocation.lng, coordinates[0], coordinates[1])
        : null
      return {
        ...facility,
        coordinates,
        distance,
        favorite: favoriteIds.has(String(facility.id)),
        inTerritory: territoryStates.has(String(facility.state || '')),
      }
    })
    .filter(Boolean), [facilities, favoriteIds, territoryStates, userLocation])

  const visibleFacilities = useMemo(() => {
    const query = search.trim().toLowerCase()

    return mappedFacilities.filter(facility => {
      const searchable = [
        facility.name,
        facility.parent,
        facility.address,
        facility.city,
        facility.state,
        facility.products,
      ].filter(Boolean).join(' ').toLowerCase()

      return (
        (!query || searchable.includes(query)) &&
        (!stateFilter || facility.state === stateFilter) &&
        (!favoritesOnly || facility.favorite) &&
        (!territoryOnly || facility.inTerritory) &&
        (!nearbyOnly || (facility.distance !== null && facility.distance <= nearbyRadius))
      )
    })
  }, [favoritesOnly, mappedFacilities, nearbyOnly, nearbyRadius, search, stateFilter, territoryOnly])

  const mappedRecalls = useMemo(
    () => recalls
      .map(recall => ({ ...recall, coordinates: facilityMatch(recall, facilities) }))
      .filter(recall => recall.coordinates),
    [facilities, recalls]
  )

  const mappedProjects = useMemo(
    () => projects
      .map(project => ({ ...project, coordinates: facilityMatch(project, facilities) }))
      .filter(project => project.coordinates),
    [facilities, projects]
  )

  const routePoints = useMemo(
    () => routeFacilities.map(coordinatesFor).filter(Boolean),
    [routeFacilities]
  )

  const territoryFacilityCount = mappedFacilities.filter(item => item.inTerritory).length
  const territoryEmployeeCount = mappedFacilities
    .filter(item => item.inTerritory)
    .reduce((total, item) => total + Number(item.employee_count || 0), 0)

  const pointsForBounds = useMemo(() => {
    const points = []
    if (layers.facilities) points.push(...visibleFacilities.filter(item => !item.inTerritory || layers.territory).filter(item => !item.favorite || layers.favorites).map(item => item.coordinates))
    if (layers.fda) points.push(...mappedRecalls.filter(item => item.source === 'FDA').map(item => item.coordinates))
    if (layers.usda) points.push(...mappedRecalls.filter(item => item.source === 'USDA').map(item => item.coordinates))
    if (layers.construction) points.push(...mappedProjects.map(item => item.coordinates))
    return points
  }, [layers, mappedProjects, mappedRecalls, visibleFacilities])

  function toggleLayer(layer) {
    setLayers(current => ({ ...current, [layer]: !current[layer] }))
  }

  function toggleFavorite(facilityId) {
    const id = String(facilityId)
    setFavoriteIds(current => {
      const next = new Set(current)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleTerritoryState(state) {
    if (!state) return
    setTerritoryStates(current => {
      const next = new Set(current)
      next.has(state) ? next.delete(state) : next.add(state)
      return next
    })
  }

  function findNearbyFacilities() {
    if (!navigator.geolocation) {
      setError('Location services are not supported by this browser.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      position => {
        setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude })
        setNearbyOnly(true)
        setLocating(false)
      },
      () => {
        setError('Your location could not be determined.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    )
  }

  const fdaCount = mappedRecalls.filter(item => item.source === 'FDA').length
  const usdaCount = mappedRecalls.filter(item => item.source === 'USDA').length

  return (
    <section className="facility-map-page">
      <header className="facility-map-hero">
        <div>
          <p className="facility-map-page__eyebrow">Executive intelligence map</p>
          <h2>National Opportunity Command Center</h2>
          <p>View facilities, territory coverage, live recall signals, construction opportunities, favorites, and your active route in one operational map.</p>
        </div>
        <div className="facility-map-live"><span /> {loading ? 'Loading intelligence' : 'Live intelligence'}</div>
      </header>

      <div className="facility-map-stats">
        <div><span>Mapped facilities</span><strong>{visibleFacilities.length}</strong></div>
        <div><span>My territory</span><strong>{territoryFacilityCount}</strong></div>
        <div><span>Territory employees</span><strong>{territoryEmployeeCount.toLocaleString()}</strong></div>
        <div><span>Favorite facilities</span><strong>{favoriteIds.size}</strong></div>
        <div><span>FDA recall dots</span><strong>{fdaCount}</strong></div>
        <div><span>USDA recall dots</span><strong>{usdaCount}</strong></div>
        <div><span>Construction dots</span><strong>{mappedProjects.length}</strong></div>
      </div>

      <div className="facility-map-toolbar">
        <label>
          Search intelligence
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Facility, city, state, product..." />
        </label>
        <label>
          State
          <select value={stateFilter} onChange={event => setStateFilter(event.target.value)}>
            <option value="">All states</option>
            {states.map(state => <option key={state}>{state}</option>)}
          </select>
        </label>
        <label>
          Nearby radius
          <select value={nearbyRadius} onChange={event => setNearbyRadius(Number(event.target.value))}>
            {[10, 25, 50, 100, 250].map(value => <option key={value} value={value}>{value} miles</option>)}
          </select>
        </label>
        <button type="button" className={territoryOnly ? 'is-active' : ''} onClick={() => setTerritoryOnly(current => !current)}>
          {territoryOnly ? 'Showing my territory' : 'My territory only'}
        </button>
        <button type="button" className={favoritesOnly ? 'is-active' : ''} onClick={() => setFavoritesOnly(current => !current)}>
          {favoritesOnly ? 'Showing favorites' : 'Favorites only'}
        </button>
        <button type="button" onClick={nearbyOnly ? () => setNearbyOnly(false) : findNearbyFacilities}>
          {locating ? 'Locating...' : nearbyOnly ? 'Show nationwide' : 'Find nearby'}
        </button>
      </div>

      <div className="facility-map-layout">
        <aside className="facility-map-layers">
          <div>
            <span className="facility-map-kicker">Map layers</span>
            <h3>Intelligence controls</h3>
          </div>

          {Object.entries(LAYER_CONFIG).map(([key, config]) => (
            <button type="button" key={key} className={layers[key] ? 'is-active' : ''} onClick={() => toggleLayer(key)}>
              <span className="facility-map-layer-dot" style={{ background: config.color }} />
              <span>{config.label}</span>
              <strong>{layers[key] ? 'On' : 'Off'}</strong>
            </button>
          ))}

          <div className="facility-map-territory-states">
            <span className="facility-map-kicker">Territory states</span>
            <div>
              {states.map(state => (
                <button
                  type="button"
                  key={state}
                  className={territoryStates.has(state) ? 'is-active' : ''}
                  onClick={() => toggleTerritoryState(state)}
                >
                  {state}
                </button>
              ))}
            </div>
          </div>

          <div className="facility-map-coverage">
            <span>Mapped intelligence</span>
            <strong>{visibleFacilities.length + mappedRecalls.length + mappedProjects.length}</strong>
            <small>{territoryStates.size} territory states selected</small>
          </div>
        </aside>

        <div className="facility-map-shell">
          {error && <div className="facility-map-page__error">{error}</div>}
          <MapContainer center={DEFAULT_CENTER} zoom={4} scrollWheelZoom className="facility-map">
            <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <FitBounds points={pointsForBounds} />

            {layers.route && routePoints.length > 1 && (
              <Polyline positions={routePoints} pathOptions={{ color: '#d6b35a', weight: 4, opacity: 0.9 }} />
            )}

            {layers.facilities && (
              <MarkerClusterGroup chunkedLoading showCoverageOnHover={false}>
                {visibleFacilities
                  .filter(facility => layers.territory || !facility.inTerritory)
                  .filter(facility => layers.favorites || !facility.favorite)
                  .map(facility => (
                    <Marker
                      key={`facility-${facility.id}`}
                      position={facility.coordinates}
                      icon={facilityIcon(
                        facility.priority,
                        routeIds.has(String(facility.id)),
                        facility.favorite,
                        facility.inTerritory
                      )}
                    >
                      <Popup>
                        <article className="facility-map-popup">
                          <span className="facility-map-popup__type">
                            {facility.inTerritory ? 'My territory' : facility.favorite ? 'Favorite facility' : 'Facility'}
                          </span>
                          <h3>{facility.name}</h3>
                          <p>{[facility.address, facility.city, facility.state].filter(Boolean).join(', ')}</p>
                          {facility.employee_count && <p><strong>Employees:</strong> {Number(facility.employee_count).toLocaleString()}</p>}
                          <div className="facility-map-popup__actions">
                            <button type="button" onClick={() => toggleTerritoryState(facility.state)}>
                              {facility.inTerritory ? `Remove ${facility.state} from territory` : `Add ${facility.state} to territory`}
                            </button>
                            <button type="button" onClick={() => toggleFavorite(facility.id)}>
                              {facility.favorite ? 'Remove favorite' : 'Add favorite'}
                            </button>
                            {onOpenFacility && <button type="button" onClick={() => onOpenFacility(facility)}>Open facility</button>}
                            {onAddToRoute && (
                              <button type="button" disabled={routeIds.has(String(facility.id))} onClick={() => onAddToRoute(facility)}>
                                {routeIds.has(String(facility.id)) ? 'In route' : 'Add to route'}
                              </button>
                            )}
                            <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(facility.coordinates.join(','))}`} target="_blank" rel="noreferrer">Directions</a>
                          </div>
                        </article>
                      </Popup>
                    </Marker>
                  ))}
              </MarkerClusterGroup>
            )}

            {mappedRecalls.map(recall => {
              const source = recall.source === 'USDA' ? 'usda' : 'fda'
              if (!layers[source]) return null
              const color = LAYER_CONFIG[source].color

              return (
                <CircleMarker key={`recall-${recall.id}`} center={recall.coordinates} radius={recall.priority === 'Critical' ? 10 : 8} pathOptions={{ color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 0.9 }}>
                  <Popup>
                    <article className="facility-map-popup">
                      <span className={`facility-map-popup__type is-${source}`}>{recall.source} recall</span>
                      <h3>{recall.firm || recall.firm_name || 'Recall facility'}</h3>
                      <p><strong>{recall.classification || recall.priority}</strong> · {formatDate(recall.date || recall.report_date)}</p>
                      <p>{recall.product || recall.title}</p>
                      <p>{recall.reason || recall.description}</p>
                      {sourceUrl(recall) && <a className="facility-map-source" href={sourceUrl(recall)} target="_blank" rel="noreferrer">Open official source</a>}
                    </article>
                  </Popup>
                </CircleMarker>
              )
            })}

            {layers.construction && mappedProjects.map(project => (
              <CircleMarker key={`project-${project.id}`} center={project.coordinates} radius={8} pathOptions={{ color: '#ffffff', weight: 2, fillColor: LAYER_CONFIG.construction.color, fillOpacity: 0.9 }}>
                <Popup>
                  <article className="facility-map-popup">
                    <span className="facility-map-popup__type is-construction">Construction</span>
                    <h3>{project.title}</h3>
                    <p><strong>{project.stage}</strong> · {formatDate(project.date || project.project_date)}</p>
                    <p>{project.description}</p>
                    {sourceUrl(project) && <a className="facility-map-source" href={sourceUrl(project)} target="_blank" rel="noreferrer">Open source article</a>}
                  </article>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </div>
    </section>
  )
}
