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
  facilities: { label: 'Facilities', color: '#aeb7c3' },
  territory: { label: 'My Territory', color: '#d8b76a' },
  favorites: { label: 'Favorites', color: '#d6b35a' },
  fda: { label: 'FDA recalls', color: '#ff5d73' },
  usda: { label: 'USDA recalls', color: '#ff9f43' },
  construction: { label: 'Construction', color: '#5aa9ff' },
  route: { label: 'Current route', color: '#d6b35a' },
}
const STATE_CENTERS = {
  AL: [32.8067, -86.7911],
  AK: [61.3707, -152.4044],
  AZ: [33.7298, -111.4312],
  AR: [34.9697, -92.3731],
  CA: [36.1162, -119.6816],
  CO: [39.0598, -105.3111],
  CT: [41.5978, -72.7554],
  DE: [39.3185, -75.5071],
  DC: [38.9072, -77.0369],
  FL: [27.7663, -81.6868],
  GA: [33.0406, -83.6431],
  HI: [21.0943, -157.4983],
  ID: [44.2405, -114.4788],
  IL: [40.3495, -88.9861],
  IN: [39.8494, -86.2583],
  IA: [42.0115, -93.2105],
  KS: [38.5266, -96.7265],
  KY: [37.6681, -84.6701],
  LA: [31.1695, -91.8678],
  ME: [44.6939, -69.3819],
  MD: [39.0639, -76.8021],
  MA: [42.2302, -71.5301],
  MI: [43.3266, -84.5361],
  MN: [45.6945, -93.9002],
  MS: [32.7416, -89.6787],
  MO: [38.4561, -92.2884],
  MT: [46.9219, -110.4544],
  NE: [41.1254, -98.2681],
  NV: [38.3135, -117.0554],
  NH: [43.4525, -71.5639],
  NJ: [40.2989, -74.521],
  NM: [34.8405, -106.2485],
  NY: [42.1657, -74.9481],
  NC: [35.6301, -79.8064],
  ND: [47.5289, -99.784],
  OH: [40.3888, -82.7649],
  OK: [35.5653, -96.9289],
  OR: [44.572, -122.0709],
  PA: [40.5908, -77.2098],
  RI: [41.6809, -71.5118],
  SC: [33.8569, -80.945],
  SD: [44.2998, -99.4388],
  TN: [35.7478, -86.6923],
  TX: [31.0545, -97.5635],
  UT: [40.15, -111.8624],
  VT: [44.0459, -72.7107],
  VA: [37.7693, -78.17],
  WA: [47.4009, -121.4905],
  WV: [38.4912, -80.9545],
  WI: [44.2685, -89.6165],
  WY: [42.756, -107.3025],
}
const STATE_NAME_TO_CODE = {
  alabama: 'AL',
  alaska: 'AK',
  arizona: 'AZ',
  arkansas: 'AR',
  california: 'CA',
  colorado: 'CO',
  connecticut: 'CT',
  delaware: 'DE',
  'district of columbia': 'DC',
  florida: 'FL',
  georgia: 'GA',
  hawaii: 'HI',
  idaho: 'ID',
  illinois: 'IL',
  indiana: 'IN',
  iowa: 'IA',
  kansas: 'KS',
  kentucky: 'KY',
  louisiana: 'LA',
  maine: 'ME',
  maryland: 'MD',
  massachusetts: 'MA',
  michigan: 'MI',
  minnesota: 'MN',
  mississippi: 'MS',
  missouri: 'MO',
  montana: 'MT',
  nebraska: 'NE',
  nevada: 'NV',
  'new hampshire': 'NH',
  'new jersey': 'NJ',
  'new mexico': 'NM',
  'new york': 'NY',
  'north carolina': 'NC',
  'north dakota': 'ND',
  ohio: 'OH',
  oklahoma: 'OK',
  oregon: 'OR',
  pennsylvania: 'PA',
  'rhode island': 'RI',
  'south carolina': 'SC',
  'south dakota': 'SD',
  tennessee: 'TN',
  texas: 'TX',
  utah: 'UT',
  vermont: 'VT',
  virginia: 'VA',
  washington: 'WA',
  'west virginia': 'WV',
  wisconsin: 'WI',
  wyoming: 'WY',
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

function inferStateFromText(value) {
  const normalized = ` ${String(value || '').toLowerCase().replace(/[^a-z]+/g, ' ')} `
  const match = Object.entries(STATE_NAME_TO_CODE)
    .find(([name]) => normalized.includes(` ${name} `))

  return match?.[1] || ''
}

function stateFor(item) {
  const direct = String(item?.state || item?.state_code || item?.stateCode || '').trim().toUpperCase()

  if (direct) return direct

  return inferStateFromText([
    item?.title,
    item?.headline,
    item?.summary,
    item?.description,
    item?.address,
    item?.location,
  ].filter(Boolean).join(' '))
}

function coordinateOffset(item, type, index) {
  const seed = `${type}-${item?.id || item?.title || item?.name || ''}-${index}`
  let hash = 0

  for (let position = 0; position < seed.length; position += 1) {
    hash = (hash * 31 + seed.charCodeAt(position)) % 9973
  }

  return [
    ((hash % 23) - 11) * 0.045,
    (((Math.floor(hash / 23)) % 23) - 11) * 0.055,
  ]
}

function coordinatesForMap(item, type, index) {
  const direct = coordinatesFor(item)
  if (direct) return { coordinates: direct, approximate: false }

  const state = stateFor(item)
  const center = STATE_CENTERS[state]
  if (!center) return { coordinates: null, approximate: false }

  const [latOffset, lngOffset] = coordinateOffset(item, type, index)
  return {
    coordinates: [center[0] + latOffset, center[1] + lngOffset],
    approximate: true,
  }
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

function scoreFacility(facility, recalls, projects) {
  const reasons = []
  let score = 20
  const employeeCount = Number(facility.employee_count || 0)
  const name = normalizeText(facility.name)
  const state = normalizeText(facility.state)

  if (employeeCount >= 1000) {
    score += 24
    reasons.push('1,000+ employees')
  } else if (employeeCount >= 500) {
    score += 18
    reasons.push('500+ employees')
  } else if (employeeCount >= 200) {
    score += 11
    reasons.push('200+ employees')
  }

  if (facility.inTerritory) {
    score += 12
    reasons.push('inside your territory')
  }

  if (facility.favorite) {
    score += 8
    reasons.push('saved as a favorite')
  }

  if ((facility.contacts || []).length >= 2) {
    score += 7
    reasons.push('multiple contacts available')
  }

  const matchingRecalls = recalls.filter(item => {
    const recallName = normalizeText(item.firm || item.firm_name || item.company)
    const recallState = normalizeText(item.state)
    return (
      (name && recallName && (name.includes(recallName) || recallName.includes(name))) ||
      (state && recallState && state === recallState)
    )
  })

  if (matchingRecalls.length) {
    const criticalCount = matchingRecalls.filter(item => item.priority === 'Critical').length
    const highCount = matchingRecalls.filter(item => item.priority === 'High').length
    score += Math.min(30, matchingRecalls.length * 7 + criticalCount * 8 + highCount * 4)
    reasons.push(`${matchingRecalls.length} recall signal${matchingRecalls.length === 1 ? '' : 's'}`)
  }

  const matchingProjects = projects.filter(item => {
    const projectName = normalizeText(item.title || item.company)
    const projectState = normalizeText(item.state)
    return (
      (name && projectName && (name.includes(projectName) || projectName.includes(name))) ||
      (state && projectState && state === projectState)
    )
  })

  if (matchingProjects.length) {
    score += Math.min(20, matchingProjects.length * 8)
    reasons.push(`${matchingProjects.length} construction signal${matchingProjects.length === 1 ? '' : 's'}`)
  }

  return {
    score: Math.min(100, Math.round(score)),
    reasons: reasons.slice(0, 4),
  }
}

function facilityIcon(priority, inRoute, favorite, inTerritory, opportunityScore) {
  const normalized = String(priority || '').toLowerCase()
  const color = opportunityScore >= 80
    ? '#ff5d73'
    : opportunityScore >= 65
      ? '#ff9f43'
      : favorite
        ? '#d6b35a'
      : inTerritory
          ? '#d8b76a'
          : normalized === 'critical'
            ? '#ff5d73'
            : normalized === 'high'
              ? '#ff9f43'
              : '#aeb7c3'

  return L.divIcon({
    className: 'intel-marker-shell',
    html: `<span class="intel-marker ${inRoute ? 'is-route' : ''} ${favorite ? 'is-favorite' : ''} ${inTerritory ? 'is-territory' : ''}" style="--marker-color:${color}">${favorite ? '★' : ''}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -15],
  })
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
  const [minimumScore, setMinimumScore] = useState(0)
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [userLocation, setUserLocation] = useState(null)
  const [nearbyOnly, setNearbyOnly] = useState(false)
  const [nearbyRadius] = useState(DEFAULT_NEARBY_RADIUS_MILES)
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
    () => [...new Set(facilities.map(item => stateFor(item)).filter(Boolean))].sort(),
    [facilities]
  )

  const routeIds = useMemo(
    () => new Set(routeFacilities.map(item => String(item.id))),
    [routeFacilities]
  )

  const mappedFacilities = useMemo(() => facilities
    .map((facility, index) => {
      const directCoordinates = coordinatesFor(facility)
      const mapLocation = directCoordinates
        ? { coordinates: directCoordinates, approximate: false }
        : coordinatesForMap(facility, 'facility', index)
      const { coordinates, approximate } = mapLocation
      if (!coordinates) return null
      const state = stateFor(facility)
      const distance = userLocation && !approximate
        ? distanceInMiles(userLocation.lat, userLocation.lng, coordinates[0], coordinates[1])
        : null
      const enriched = {
        ...facility,
        state,
        coordinates,
        approximateCoordinates: approximate,
        distance,
        favorite: favoriteIds.has(String(facility.id)),
        inTerritory: territoryStates.has(String(state || '')),
      }
      return { ...enriched, opportunity: scoreFacility(enriched, recalls, projects) }
    })
    .filter(Boolean), [facilities, favoriteIds, projects, recalls, territoryStates, userLocation])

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
        facility.opportunity.score >= minimumScore &&
        (!nearbyOnly || (facility.distance !== null && facility.distance <= nearbyRadius))
      )
    })
  }, [favoritesOnly, mappedFacilities, minimumScore, nearbyOnly, nearbyRadius, search, stateFilter, territoryOnly])

  const topOpportunities = useMemo(
    () => [...mappedFacilities]
      .sort((a, b) => b.opportunity.score - a.opportunity.score)
      .slice(0, 10),
    [mappedFacilities]
  )

  const mappedRecalls = useMemo(
    () => recalls
      .map((recall, index) => {
        const matchedCoordinates = facilityMatch(recall, facilities)
        const fallbackLocation = matchedCoordinates
          ? { coordinates: matchedCoordinates, approximate: false }
          : coordinatesForMap(recall, 'recall', index)

        return {
          ...recall,
          state: recall.state || stateFor(recall),
          coordinates: fallbackLocation.coordinates,
          approximateCoordinates: fallbackLocation.approximate,
        }
      })
      .filter(recall => recall.coordinates),
    [facilities, recalls]
  )

  const mappedProjects = useMemo(
    () => projects
      .map((project, index) => {
        const matchedCoordinates = facilityMatch(project, facilities)
        const fallbackLocation = matchedCoordinates
          ? { coordinates: matchedCoordinates, approximate: false }
          : coordinatesForMap(project, 'project', index)

        return {
          ...project,
          state: project.state || stateFor(project),
          coordinates: fallbackLocation.coordinates,
          approximateCoordinates: fallbackLocation.approximate,
        }
      })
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
  const highValueCount = mappedFacilities.filter(item => item.opportunity.score >= 70).length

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
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleTerritoryState(state) {
    if (!state) return
    setTerritoryStates(current => {
      const next = new Set(current)
      if (next.has(state)) next.delete(state)
      else next.add(state)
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
        <div><span>High-value targets</span><strong>{highValueCount}</strong></div>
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
          Minimum score
          <select value={minimumScore} onChange={event => setMinimumScore(Number(event.target.value))}>
            <option value={0}>All scores</option>
            <option value={50}>50+</option>
            <option value={65}>65+</option>
            <option value={80}>80+</option>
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

      <section className="facility-map-opportunities">
        <div className="facility-map-opportunities__heading">
          <div>
            <span className="facility-map-kicker">Explainable scoring</span>
            <h3>Top opportunity targets</h3>
          </div>
          <small>Scores combine plant size, territory fit, recalls, construction signals, favorites, and contact depth.</small>
        </div>
        <div className="facility-map-opportunity-list">
          {topOpportunities.map((facility, index) => (
            <button type="button" key={facility.id} onClick={() => onOpenFacility?.(facility)}>
              <span className="facility-map-opportunity-rank">{index + 1}</span>
              <span className="facility-map-opportunity-name">
                <strong>{facility.name}</strong>
                <small>{[facility.city, facility.state].filter(Boolean).join(', ') || 'Location unavailable'}</small>
              </span>
              <span className="facility-map-opportunity-reason">{facility.opportunity.reasons[0] || 'Baseline facility signal'}</span>
              <span className="facility-map-opportunity-score">{facility.opportunity.score}</span>
            </button>
          ))}
        </div>
      </section>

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
                <button type="button" key={state} className={territoryStates.has(state) ? 'is-active' : ''} onClick={() => toggleTerritoryState(state)}>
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
                        facility.inTerritory,
                        facility.opportunity.score
                      )}
                    >
                      <Popup>
                        <article className="facility-map-popup">
                          <span className="facility-map-popup__type">
                            {facility.inTerritory ? 'My territory' : facility.favorite ? 'Favorite facility' : 'Facility'}
                          </span>
                          <h3>{facility.name}</h3>
                          <p>{[facility.address, facility.city, facility.state].filter(Boolean).join(', ')}</p>
                          {facility.approximateCoordinates && (
                            <p><strong>Location:</strong> Approximate state-level marker pending geocode.</p>
                          )}
                          <p><strong>Opportunity score:</strong> {facility.opportunity.score}/100</p>
                          {facility.opportunity.reasons.length > 0 && (
                            <ul>{facility.opportunity.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
                          )}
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
                              <button type="button" disabled={routeIds.has(String(facility.id)) || facility.approximateCoordinates} onClick={() => onAddToRoute(facility)}>
                                {facility.approximateCoordinates ? 'Geocode for route' : routeIds.has(String(facility.id)) ? 'In route' : 'Add to route'}
                              </button>
                            )}
                            {!facility.approximateCoordinates && (
                              <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(facility.coordinates.join(','))}`} target="_blank" rel="noreferrer">Directions</a>
                            )}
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
                      {recall.approximateCoordinates && <p><strong>Location:</strong> Approximate state-level marker pending geocode.</p>}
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
                    {project.approximateCoordinates && <p><strong>Location:</strong> Approximate state-level marker pending geocode.</p>}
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
