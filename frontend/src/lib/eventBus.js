export const PLATFORM_EVENTS = Object.freeze({
  RECALL_CREATED: 'recall.created',
  CRM_OPPORTUNITY_CREATED: 'crm.opportunity.created',
  PROPOSAL_WON: 'proposal.won',
  TRANSITION_STARTED: 'transition.started',
  TRANSITION_COMPLETED: 'transition.completed',
  FACILITY_UPDATED: 'facility.updated',
  EQUIPMENT_UPDATED: 'equipment.updated',
  ATP_FAILED: 'atp.failed',
  ENVIRONMENTAL_POSITIVE: 'environmental.positive',
  CORRECTIVE_ACTION_CREATED: 'correctiveAction.created',
  AUDIT_SCHEDULED: 'audit.scheduled',
  WORKFLOW_STARTED: 'workflow.started',
  WORKFLOW_COMPLETED: 'workflow.completed',
  NOTIFICATION_CREATED: 'notification.created',
})

function createEventId(type) {
  const random = Math.random().toString(36).slice(2, 10)
  return `${type}-${Date.now()}-${random}`
}

export class EventBus {
  constructor({ historyLimit = 250 } = {}) {
    this.listeners = new Map()
    this.middleware = []
    this.history = []
    this.historyLimit = historyLimit
  }

  subscribe(type, handler) {
    if (typeof handler !== 'function') {
      throw new TypeError('Event handler must be a function')
    }

    const handlers = this.listeners.get(type) || new Set()
    handlers.add(handler)
    this.listeners.set(type, handlers)

    return () => this.unsubscribe(type, handler)
  }

  once(type, handler) {
    const unsubscribe = this.subscribe(type, event => {
      unsubscribe()
      handler(event)
    })

    return unsubscribe
  }

  unsubscribe(type, handler) {
    const handlers = this.listeners.get(type)
    if (!handlers) return false

    const removed = handlers.delete(handler)
    if (!handlers.size) this.listeners.delete(type)
    return removed
  }

  use(middleware) {
    if (typeof middleware !== 'function') {
      throw new TypeError('Middleware must be a function')
    }

    this.middleware.push(middleware)
    return () => {
      this.middleware = this.middleware.filter(item => item !== middleware)
    }
  }

  async publish(type, payload = {}, metadata = {}) {
    const event = {
      id: createEventId(type),
      type,
      payload,
      metadata: {
        source: metadata.source || 'santera',
        userId: metadata.userId || null,
        facilityId: metadata.facilityId || payload.facilityId || payload.facility_id || null,
        correlationId: metadata.correlationId || null,
        ...metadata,
      },
      occurredAt: new Date().toISOString(),
    }

    let processedEvent = event
    for (const middleware of this.middleware) {
      const result = await middleware(processedEvent)
      if (result === false) return null
      if (result && typeof result === 'object') processedEvent = result
    }

    this.history.unshift(processedEvent)
    if (this.history.length > this.historyLimit) {
      this.history.length = this.historyLimit
    }

    const exactHandlers = [...(this.listeners.get(type) || [])]
    const wildcardHandlers = [...(this.listeners.get('*') || [])]
    const handlers = [...exactHandlers, ...wildcardHandlers]

    const results = await Promise.allSettled(
      handlers.map(handler => Promise.resolve(handler(processedEvent)))
    )

    return {
      event: processedEvent,
      delivered: handlers.length,
      succeeded: results.filter(result => result.status === 'fulfilled').length,
      failed: results.filter(result => result.status === 'rejected').length,
      errors: results
        .filter(result => result.status === 'rejected')
        .map(result => result.reason),
    }
  }

  getHistory({ type, facilityId, limit = 50 } = {}) {
    return this.history
      .filter(event => !type || event.type === type)
      .filter(event => !facilityId || String(event.metadata.facilityId) === String(facilityId))
      .slice(0, limit)
  }

  clearHistory() {
    this.history = []
  }

  clearListeners(type) {
    if (type) this.listeners.delete(type)
    else this.listeners.clear()
  }
}

export function connectWorkflowEngine(eventBus, workflowEngine, onWorkflowCreated) {
  return eventBus.subscribe('*', async event => {
    const workflows = workflowEngine.run(event.type, event.payload)

    for (const workflow of workflows) {
      const created = {
        ...workflow,
        sourceEventId: event.id,
        sourceEventType: event.type,
        createdAt: new Date().toISOString(),
      }

      if (onWorkflowCreated) await onWorkflowCreated(created, event)

      await eventBus.publish(
        PLATFORM_EVENTS.WORKFLOW_STARTED,
        created,
        {
          source: 'workflow-engine',
          facilityId: event.metadata.facilityId,
          correlationId: event.metadata.correlationId || event.id,
        }
      )
    }
  })
}

export function createTimelineMiddleware(onTimelineEvent) {
  return async event => {
    if (onTimelineEvent) {
      await onTimelineEvent({
        id: event.id,
        eventType: event.type,
        facilityId: event.metadata.facilityId,
        occurredAt: event.occurredAt,
        title: event.payload.title || event.payload.name || event.type,
        description: event.payload.description || '',
        payload: event.payload,
      })
    }

    return event
  }
}

export function createAuditMiddleware(onAuditRecord) {
  return async event => {
    if (onAuditRecord) {
      await onAuditRecord({
        eventId: event.id,
        eventType: event.type,
        actorId: event.metadata.userId,
        facilityId: event.metadata.facilityId,
        source: event.metadata.source,
        occurredAt: event.occurredAt,
        payload: event.payload,
      })
    }

    return event
  }
}

export function createEventBus(options) {
  return new EventBus(options)
}

export const eventBus = createEventBus()
