const LEVELS = ['enterprise', 'company', 'region', 'facility', 'building', 'area', 'line', 'equipment']

function normalizeId(value, fallback) {
  const text = String(value ?? '').trim()
  return text || fallback
}

function normalizeNode(node = {}, index = 0) {
  const type = LEVELS.includes(node.type) ? node.type : 'equipment'
  const id = normalizeId(node.id, `${type}-${index + 1}`)

  return {
    id,
    type,
    name: node.name || node.title || `${type[0].toUpperCase()}${type.slice(1)} ${index + 1}`,
    parentId: node.parentId || node.parent_id || null,
    facilityId: node.facilityId || node.facility_id || (type === 'facility' ? id : null),
    status: node.status || 'Active',
    riskScore: Number(node.riskScore ?? node.risk_score ?? 0),
    healthScore: Number(node.healthScore ?? node.health_score ?? 100),
    metadata: node.metadata || {},
    coordinates: node.coordinates || null,
    source: node.source || 'manual',
  }
}

export function buildFacilityHierarchy(nodes = []) {
  const normalized = nodes.map(normalizeNode)
  const byId = new Map(normalized.map(node => [String(node.id), { ...node, children: [] }]))
  const roots = []

  for (const node of byId.values()) {
    const parent = node.parentId ? byId.get(String(node.parentId)) : null
    if (parent) parent.children.push(node)
    else roots.push(node)
  }

  const sortTree = items => {
    items.sort((a, b) => LEVELS.indexOf(a.type) - LEVELS.indexOf(b.type) || a.name.localeCompare(b.name))
    items.forEach(item => sortTree(item.children))
    return items
  }

  return {
    roots: sortTree(roots),
    nodes: [...byId.values()],
    byId,
  }
}

export function getNodePath(hierarchy, nodeId) {
  const node = hierarchy.byId.get(String(nodeId))
  if (!node) return []

  const path = [node]
  let current = node

  while (current.parentId) {
    current = hierarchy.byId.get(String(current.parentId))
    if (!current) break
    path.unshift(current)
  }

  return path
}

export function getDescendants(hierarchy, nodeId, options = {}) {
  const node = hierarchy.byId.get(String(nodeId))
  if (!node) return []

  const output = []
  const allowedTypes = options.types ? new Set(options.types) : null

  const visit = current => {
    current.children.forEach(child => {
      if (!allowedTypes || allowedTypes.has(child.type)) output.push(child)
      visit(child)
    })
  }

  visit(node)
  return output
}

export function attachRecordsToHierarchy(hierarchy, records = []) {
  const attached = new Map()

  records.forEach((record, index) => {
    const targetId = record.nodeId || record.node_id || record.equipmentId || record.equipment_id || record.lineId || record.line_id || record.facilityId || record.facility_id
    if (!targetId || !hierarchy.byId.has(String(targetId))) return

    const current = attached.get(String(targetId)) || []
    current.push({
      ...record,
      id: record.id || `${record.type || 'record'}-${index + 1}`,
      recordType: record.recordType || record.record_type || record.type || 'activity',
      occurredAt: record.occurredAt || record.occurred_at || record.date || null,
    })
    attached.set(String(targetId), current)
  })

  return attached
}

function scoreMetric(value, target, direction = 'higher') {
  const number = Number(value || 0)
  if (!target) return 100
  const ratio = number / target
  const score = direction === 'lower' ? 100 - Math.max(0, ratio - 1) * 100 : ratio * 100
  return Math.max(0, Math.min(100, Math.round(score)))
}

export function calculateNodeHealth(node, records = []) {
  const recent = records.filter(record => {
    if (!record.occurredAt) return true
    const age = Date.now() - new Date(record.occurredAt).getTime()
    return Number.isFinite(age) && age <= 90 * 86400000
  })

  const atp = recent.filter(record => record.recordType === 'atp')
  const environmental = recent.filter(record => record.recordType === 'environmental')
  const correctiveActions = recent.filter(record => record.recordType === 'corrective-action')
  const maintenance = recent.filter(record => record.recordType === 'maintenance')
  const mss = recent.filter(record => record.recordType === 'mss')

  const atpPassRate = atp.length ? (atp.filter(item => item.result === 'Pass').length / atp.length) * 100 : 100
  const environmentalPassRate = environmental.length ? (environmental.filter(item => item.result !== 'Positive').length / environmental.length) * 100 : 100
  const correctiveClosureRate = correctiveActions.length ? (correctiveActions.filter(item => item.status === 'Closed').length / correctiveActions.length) * 100 : 100
  const maintenanceReliability = maintenance.length ? (maintenance.filter(item => item.status !== 'Overdue').length / maintenance.length) * 100 : 100
  const mssCompletion = mss.length ? (mss.filter(item => item.status === 'Complete').length / mss.length) * 100 : 100

  const weighted = Math.round(
    atpPassRate * 0.25 +
    environmentalPassRate * 0.25 +
    correctiveClosureRate * 0.2 +
    maintenanceReliability * 0.15 +
    mssCompletion * 0.15
  )

  const criticalPositives = environmental.filter(item => item.result === 'Positive').length
  const overdueActions = correctiveActions.filter(item => item.status !== 'Closed' && item.dueDate && new Date(item.dueDate) < new Date()).length
  const riskScore = Math.min(100, Math.round((100 - weighted) + criticalPositives * 12 + overdueActions * 6))

  return {
    nodeId: node.id,
    healthScore: Math.max(0, 100 - riskScore),
    riskScore,
    status: riskScore >= 70 ? 'Critical' : riskScore >= 40 ? 'At Risk' : 'Healthy',
    metrics: {
      atpPassRate: Math.round(atpPassRate),
      environmentalPassRate: Math.round(environmentalPassRate),
      correctiveClosureRate: Math.round(correctiveClosureRate),
      maintenanceReliability: Math.round(maintenanceReliability),
      mssCompletion: Math.round(mssCompletion),
      criticalPositives,
      overdueActions,
    },
  }
}

export function createFacilityDigitalTwin({ nodes = [], records = [] } = {}) {
  const hierarchy = buildFacilityHierarchy(nodes)
  const attachedRecords = attachRecordsToHierarchy(hierarchy, records)

  const healthByNode = new Map()
  hierarchy.nodes.forEach(node => {
    const direct = attachedRecords.get(String(node.id)) || []
    const descendantRecords = getDescendants(hierarchy, node.id)
      .flatMap(child => attachedRecords.get(String(child.id)) || [])
    healthByNode.set(String(node.id), calculateNodeHealth(node, [...direct, ...descendantRecords]))
  })

  return {
    ...hierarchy,
    recordsByNode: attachedRecords,
    healthByNode,
    getNode(nodeId) {
      return hierarchy.byId.get(String(nodeId)) || null
    },
    getPath(nodeId) {
      return getNodePath(hierarchy, nodeId)
    },
    getHealth(nodeId) {
      return healthByNode.get(String(nodeId)) || null
    },
    getRecords(nodeId, includeDescendants = false) {
      const direct = attachedRecords.get(String(nodeId)) || []
      if (!includeDescendants) return direct
      return [
        ...direct,
        ...getDescendants(hierarchy, nodeId).flatMap(child => attachedRecords.get(String(child.id)) || []),
      ]
    },
  }
}

export function generateFacilityHeatMap(twin, metric = 'riskScore') {
  return twin.nodes.map(node => {
    const health = twin.healthByNode.get(String(node.id))
    const value = Number(health?.[metric] ?? node[metric] ?? 0)
    const severity = metric === 'healthScore'
      ? value >= 90 ? 'excellent' : value >= 75 ? 'watch' : 'critical'
      : value >= 70 ? 'critical' : value >= 40 ? 'watch' : 'excellent'

    return {
      nodeId: node.id,
      name: node.name,
      type: node.type,
      coordinates: node.coordinates,
      value,
      severity,
    }
  })
}

export function compareFacilitySnapshots(currentTwin, previousTwin) {
  return currentTwin.nodes.map(node => {
    const current = currentTwin.getHealth(node.id)
    const previous = previousTwin.getHealth(node.id)
    const currentScore = current?.healthScore ?? 100
    const previousScore = previous?.healthScore ?? currentScore

    return {
      nodeId: node.id,
      name: node.name,
      type: node.type,
      currentScore,
      previousScore,
      change: currentScore - previousScore,
      trend: currentScore > previousScore ? 'Improving' : currentScore < previousScore ? 'Declining' : 'Stable',
    }
  }).sort((a, b) => a.change - b.change)
}

export function forecastNodeRisk(history = []) {
  if (history.length < 3) return { confidence: 0, projectedRisk: null, trend: 'Insufficient data' }

  const sorted = [...history].sort((a, b) => new Date(a.date) - new Date(b.date))
  const recent = sorted.slice(-6)
  const first = Number(recent[0].riskScore || 0)
  const last = Number(recent[recent.length - 1].riskScore || 0)
  const slope = (last - first) / Math.max(1, recent.length - 1)
  const projectedRisk = Math.max(0, Math.min(100, Math.round(last + slope * 2)))
  const consistency = recent.reduce((total, item, index) => {
    if (!index) return total
    const previous = Number(recent[index - 1].riskScore || 0)
    return total + Math.abs(Number(item.riskScore || 0) - previous)
  }, 0) / Math.max(1, recent.length - 1)

  return {
    projectedRisk,
    confidence: Math.max(25, Math.min(95, Math.round(90 - consistency))),
    trend: slope > 2 ? 'Increasing' : slope < -2 ? 'Decreasing' : 'Stable',
    slope: Number(slope.toFixed(2)),
  }
}

export function buildFacilityHierarchyFromRecords({ enterprise, companies = [], regions = [], facilities = [], buildings = [], areas = [], lines = [], equipment = [] } = {}) {
  const nodes = []
  if (enterprise) nodes.push({ ...enterprise, type: 'enterprise' })
  nodes.push(...companies.map(item => ({ ...item, type: 'company' })))
  nodes.push(...regions.map(item => ({ ...item, type: 'region' })))
  nodes.push(...facilities.map(item => ({ ...item, type: 'facility' })))
  nodes.push(...buildings.map(item => ({ ...item, type: 'building' })))
  nodes.push(...areas.map(item => ({ ...item, type: 'area' })))
  nodes.push(...lines.map(item => ({ ...item, type: 'line' })))
  nodes.push(...equipment.map(item => ({ ...item, type: 'equipment' })))
  return buildFacilityHierarchy(nodes)
}
