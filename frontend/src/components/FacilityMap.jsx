import { useEffect, useMemo, useState } from 'react'
import {
  MapContainer,
  Marker,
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

function distanceInMiles(lat1, lng1, lat2, lng2) {
  const earthRadiusMiles = 3958.8
  const toRadians = degrees => (degrees * Math.PI) / 180

  const latitudeDifference = toRadians(lat2 - lat1)
  const longitudeDifference = toRadians(lng2 - lng1)

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(longitudeDifference / 2) ** 2

  return (
    earthRadiusMiles *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  )
}

function FitBounds({ facilities }) {
  const map = useMap()

  useEffect(() => {
    if (!facilities.length) {
      map.setView(DEFAULT_CENTER, 4)
      return
    }

    map.fitBounds(
      L.latLngBounds(
        facilities.map(facility => [
          Number(facility.lat),
          Number(facility.lng),
        ])
      ),
      {
        padding: [40, 40],
        maxZoom: 11,
      }
    )
  }, [facilities, map])

  return null
}

function getMarkerStatusClass(status) {
  const normalized = String(status || '').toLowerCase()

  if (
    normalized.includes('verified') ||
    normalized.includes('mapped') ||
    normalized.includes('complete')
  ) {
    return 'is-mapped'
  }

  if (
    normalized.includes('review') ||
    normalized.includes('pending') ||
    normalized.includes('partial')
  ) {
    return 'is-review'
  }

  if (
    normalized.includes('failed') ||
    normalized.includes('invalid') ||
    normalized.includes('error')
  ) {
    return 'is-failed'
  }

  return 'is-default'
}

function createMarkerIcon(status) {
  const statusClass = getMarkerStatusClass(status)

  return L.divIcon({
    className: 'facility-marker-wrapper',
    html: `<span class="facility-marker ${statusClass}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  })
}

export default function FacilityMap({
  onOpenFacility,
  onAddToRoute,
  routeFacilities = [],
}) {
  const [facilities, setFacilities] = useState([])
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [userLocation, setUserLocation] = useState(null)
  const [nearbyOnly, setNearbyOnly] = useState(false)
  const [nearbyRadius, setNearbyRadius] = useState(
    DEFAULT_NEARBY_RADIUS_MILES
  )
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadFacilities() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(
          '/api/facilities?mapped=1'
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.detail ||
              data.error ||
              `Request failed with status ${response.status}`
          )
        }

        if (!cancelled) {
          setFacilities(data.facilities || [])
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError?.message ||
              'Could not load facilities.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadFacilities()

    return () => {
      cancelled = true
    }
  }, [])

  const states = useMemo(
    () =>
      [
        ...new Set(
          facilities
            .map(facility => facility.state)
            .filter(Boolean)
        ),
      ].sort(),
    [facilities]
  )

  const visibleFacilities = useMemo(() => {
    const query = search.trim().toLowerCase()

    return facilities
      .map(facility => {
        const distance =
          userLocation &&
          Number.isFinite(Number(facility.lat)) &&
          Number.isFinite(Number(facility.lng))
            ? distanceInMiles(
                userLocation.lat,
                userLocation.lng,
                Number(facility.lat),
                Number(facility.lng)
              )
            : null

        return {
          ...facility,
          distance,
        }
      })
      .filter(facility => {
        const searchable = [
          facility.name,
          facility.address,
          facility.city,
          facility.state,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        const matchesNearby =
          !nearbyOnly ||
          (facility.distance !== null &&
            facility.distance <= nearbyRadius)

        return (
          (!query || searchable.includes(query)) &&
          (!stateFilter ||
            facility.state === stateFilter) &&
          matchesNearby
        )
      })
      .sort((a, b) => {
        if (!nearbyOnly) {
          return String(a.name).localeCompare(String(b.name))
        }

        return (a.distance ?? Infinity) - (b.distance ?? Infinity)
      })
  }, [
    facilities,
    search,
    stateFilter,
    userLocation,
    nearbyOnly,
    nearbyRadius,
  ])

  const visibleStateCount = new Set(
    visibleFacilities
      .map(facility => facility.state)
      .filter(Boolean)
  ).size

  function findNearbyFacilities() {
    if (!navigator.geolocation) {
      setLocationError(
        'Location services are not supported by this browser.'
      )
      return
    }

    setLocating(true)
    setLocationError('')

    navigator.geolocation.getCurrentPosition(
      position => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
        setNearbyOnly(true)
        setStateFilter('')
        setLocating(false)
      },
      geolocationError => {
        setNearbyOnly(false)
        setLocating(false)

        if (geolocationError.code === 1) {
          setLocationError(
            'Location access was denied. Allow location access in your browser and try again.'
          )
        } else {
          setLocationError(
            'Your location could not be determined. Please try again.'
          )
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    )
  }

  return (
    <section className="facility-map-page">
      <header>
        <p className="facility-map-page__eyebrow">
          Data Management
        </p>

        <h2>Facility Map</h2>

        <p>
          Explore mapped facilities and open individual
          facility records.
        </p>
      </header>

      <div className="facility-map-stats">
        <div>
          <span>Mapped Facilities</span>
          <strong>{facilities.length}</strong>
        </div>

        <div>
          <span>Visible</span>
          <strong>{visibleFacilities.length}</strong>
        </div>

        <div>
          <span>States</span>
          <strong>{visibleStateCount}</strong>
        </div>
      </div>

      <div className="facility-map-filters">
        <label>
          Search

          <input
            type="search"
            value={search}
            onChange={event =>
              setSearch(event.target.value)
            }
            placeholder="Facility, city, or address..."
          />
        </label>

        <label>
          State

          <select
            value={stateFilter}
            onChange={event =>
              setStateFilter(event.target.value)
            }
          >
            <option value="">All states</option>

            {states.map(state => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </label>

        <label>
          Nearby radius

          <select
            value={nearbyRadius}
            onChange={event =>
              setNearbyRadius(Number(event.target.value))
            }
          >
            <option value={10}>10 miles</option>
            <option value={25}>25 miles</option>
            <option value={50}>50 miles</option>
            <option value={100}>100 miles</option>
            <option value={250}>250 miles</option>
          </select>
        </label>

        <button
          type="button"
          className={
            nearbyOnly
              ? 'facility-map-nearby-button is-active'
              : 'facility-map-nearby-button'
          }
          onClick={
            nearbyOnly
              ? () => setNearbyOnly(false)
              : findNearbyFacilities
          }
          disabled={locating}
        >
          {locating
            ? 'Finding location...'
            : nearbyOnly
              ? 'Show All Facilities'
              : 'Find Nearby'}
        </button>

        <button
          type="button"
          onClick={() => {
            setSearch('')
            setStateFilter('')
            setNearbyOnly(false)
            setLocationError('')
          }}
        >
          Clear filters
        </button>
      </div>

      {nearbyOnly && userLocation && (
        <div className="facility-map-location-message">
          Showing facilities within {nearbyRadius} miles
          of your current location.
        </div>
      )}

      {locationError && (
        <div className="facility-map-page__error">
          {locationError}
        </div>
      )}

      {error && (
        <div className="facility-map-page__error">
          {error}
        </div>
      )}

      <div className="facility-map-legend">
        <span>
          <i className="facility-map-legend__dot is-mapped" />
          Mapped
        </span>

        <span>
          <i className="facility-map-legend__dot is-review" />
          Needs Review
        </span>

        <span>
          <i className="facility-map-legend__dot is-failed" />
          Failed
        </span>

        <span>
          <i className="facility-map-legend__dot is-default" />
          Other
        </span>
      </div>

      <div className="facility-map-shell">
        {loading ? (
          <div className="facility-map-placeholder">
            Loading facilities...
          </div>
        ) : visibleFacilities.length === 0 ? (
          <div className="facility-map-placeholder">
            No mapped facilities match these filters.
          </div>
        ) : (
          <MapContainer
            center={DEFAULT_CENTER}
            zoom={4}
            scrollWheelZoom
            className="facility-map"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <FitBounds
              facilities={visibleFacilities}
            />

            <MarkerClusterGroup
              chunkedLoading
              showCoverageOnHover={false}
            >
              {visibleFacilities.map(facility => (
                <Marker
                  key={facility.id}
                  position={[
                    Number(facility.lat),
                    Number(facility.lng),
                  ]}
                  icon={createMarkerIcon(facility.status)}
                >
                  <Popup>
                    <article className="facility-map-popup">
                      <h3>{facility.name}</h3>

                      <p>
                        {[
                          facility.address,
                          [
                            facility.city,
                            facility.state,
                          ]
                            .filter(Boolean)
                            .join(', '),
                        ]
                          .filter(Boolean)
                          .join(' — ')}
                      </p>

                      <p>
                        <strong>Status:</strong>{' '}
                        {facility.status}
                      </p>

                      {facility.distance !== null && (
                        <p>
                          <strong>Distance:</strong>{' '}
                          {facility.distance.toFixed(1)} miles
                        </p>
                      )}

                      <div className="facility-map-popup__actions">
                        {onOpenFacility && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenFacility(facility)
                            }
                          >
                            Open Facility
                          </button>
                        )}

                        {onAddToRoute && (
                          <button
                            type="button"
                            className="facility-map-popup__route-button"
                            disabled={routeFacilities.some(
                              item =>
                                String(item.id) ===
                                String(facility.id)
                            )}
                            onClick={() =>
                              onAddToRoute(facility)
                            }
                          >
                            {routeFacilities.some(
                              item =>
                                String(item.id) ===
                                String(facility.id)
                            )
                              ? 'Added to Route'
                              : 'Add to Route'}
                          </button>
                        )}

                        <button
                          type="button"
                          className="facility-map-popup__directions-button"
                          onClick={() => {
                            const destination =
                              Number.isFinite(Number(facility.lat)) &&
                              Number.isFinite(Number(facility.lng))
                                ? `${facility.lat},${facility.lng}`
                                : [
                                    facility.address,
                                    facility.city,
                                    facility.state,
                                  ]
                                    .filter(Boolean)
                                    .join(', ')

                            const url =
                              'https://www.google.com/maps/dir/?api=1' +
                              `&destination=${encodeURIComponent(destination)}`

                            window.open(
                              url,
                              '_blank',
                              'noopener,noreferrer'
                            )
                          }}
                        >
                          Directions
                        </button>
                      </div>
                    </article>
                  </Popup>
                </Marker>
              ))}
            </MarkerClusterGroup>
          </MapContainer>
        )}
      </div>
    </section>
  )
}
