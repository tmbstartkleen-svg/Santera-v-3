export const NOTIFICATION_PRIORITIES = Object.freeze({
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
})

export const NOTIFICATION_CHANNELS = Object.freeze({
  IN_APP: 'in-app',
  EMAIL: 'email',
  PUSH: 'push',
  SMS: 'sms',
  TEAMS: 'teams',
  SLACK: 'slack',
})

const DEFAULT_RULES = [
  {
    eventType: 'atp.failed',
    priority: NOTIFICATION_PRIORITIES.HIGH,
    title: 'ATP Failure',
    channels: [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.PUSH],
    roles: ['Site Manager', 'FSQA', 'Regional Manager'],
    requiresAcknowledgement: true,
  },
  {
    eventType: 'environmental.positive',
    priority: NOTIFICATION_PRIORITIES.CRITICAL,
    title: 'Environmental Positive',
    channels: [
      NOTIFICATION_CHANNELS.IN_APP,
      NOTIFICATION_CHANNELS.PUSH,
      NOTIFICATION_CHANNELS.EMAIL,
    ],
    roles: ['Site Manager', 'FSQA', 'Regional Manager', 'Executive'],
    requiresAcknowledgement: true,
  },
  {
    eventType: 'mss.missed',
    priority: NOTIFICATION_PRIORITIES.HIGH,
    title: 'Master Sanitation Task Missed',
    channels: [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.PUSH],
    roles: ['Site Manager', 'FSQA'],
    requiresAcknowledgement: true,
  },
  {
    eventType: 'proposal.won',
    priority: NOTIFICATION_PRIORITIES.HIGH,
    title: 'Proposal Won',
    channels: [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.EMAIL],
    roles: ['Regional Manager', 'Transition Team', 'Executive'],
    requiresAcknowledgement: false,
  },
  {
    eventType: 'audit.scheduled',
    priority: NOTIFICATION_PRIORITIES.MEDIUM,
    title: 'Audit Scheduled',
    channels: [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.EMAIL],
    roles: ['Site Manager', 'FSQA', 'Regional Manager'],
    requiresAcknowledgement: false,
  },
]

function createId(prefix = 'notification') {
  const random = Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now()}-${random}`
}

function normalizeRecipient(recipient) {
  if (typeof recipient === 'string') {
    return { id: recipient, name: recipient, role: null, facilityIds: [] }
  }

  return {
    id: recipient.id || recipient.userId || recipient.email || recipient.name,
    name: recipient.name || recipient.email || recipient.id,
    email: recipient.email || null,
    phone: recipient.phone || null,
    role: recipient.role || null,
    facilityIds: recipient.facilityIds || recipient.facilities || [],
    channels: recipient.channels || null,
  }
}

export class NotificationEngine {
  constructor({ rules = DEFAULT_RULES, duplicateWindowMs = 5 * 60 * 1000, historyLimit = 1000 } = {}) {
    this.rules = [...rules]
    this.notifications = []
    this.deliveries = []
    this.recipients = []
    this.adapters = new Map()
    this.duplicateWindowMs = duplicateWindowMs
    this.historyLimit = historyLimit
  }

  registerRule(rule) {
    if (!rule?.eventType) throw new Error('Notification rule requires an eventType')
    this.rules.push(rule)
    return rule
  }

  registerRecipient(recipient) {
    const normalized = normalizeRecipient(recipient)
    if (!normalized.id) throw new Error('Recipient requires an id, email, or name')

    const index = this.recipients.findIndex(item => item.id === normalized.id)
    if (index >= 0) this.recipients[index] = normalized
    else this.recipients.push(normalized)

    return normalized
  }

  registerChannel(channel, adapter) {
    if (typeof adapter !== 'function') {
      throw new TypeError('Notification channel adapter must be a function')
    }

    this.adapters.set(channel, adapter)
    return () => this.adapters.delete(channel)
  }

  findRules(eventType) {
    return this.rules.filter(rule => rule.eventType === eventType || rule.eventType === '*')
  }

  resolveRecipients(rule, event) {
    const facilityId = event.metadata?.facilityId || event.payload?.facilityId || null
    const explicitRecipients = event.payload?.recipientIds || event.metadata?.recipientIds || []

    return this.recipients.filter(recipient => {
      const explicitMatch = explicitRecipients.length && explicitRecipients.includes(recipient.id)
      const roleMatch = !rule.roles?.length || rule.roles.includes(recipient.role)
      const facilityMatch =
        !facilityId ||
        !recipient.facilityIds?.length ||
        recipient.facilityIds.map(String).includes(String(facilityId))

      return explicitRecipients.length ? explicitMatch : roleMatch && facilityMatch
    })
  }

  isDuplicate(candidate) {
    const cutoff = Date.now() - this.duplicateWindowMs

    return this.notifications.some(notification => {
      const createdAt = new Date(notification.createdAt).getTime()
      return (
        createdAt >= cutoff &&
        notification.eventType === candidate.eventType &&
        String(notification.facilityId || '') === String(candidate.facilityId || '') &&
        notification.dedupeKey === candidate.dedupeKey
      )
    })
  }

  createNotification(rule, event) {
    const facilityId = event.metadata?.facilityId || event.payload?.facilityId || null
    const dedupeKey =
      event.payload?.dedupeKey ||
      event.payload?.recordId ||
      event.payload?.id ||
      `${event.type}:${facilityId || 'global'}`

    const notification = {
      id: createId(),
      eventId: event.id,
      eventType: event.type,
      facilityId,
      title: event.payload?.notificationTitle || rule.title || event.type,
      message:
        event.payload?.notificationMessage ||
        event.payload?.description ||
        event.payload?.message ||
        rule.message ||
        '',
      priority: event.payload?.priority || rule.priority || NOTIFICATION_PRIORITIES.MEDIUM,
      channels: event.payload?.channels || rule.channels || [NOTIFICATION_CHANNELS.IN_APP],
      roles: rule.roles || [],
      deepLink: event.payload?.deepLink || rule.deepLink || null,
      requiresAcknowledgement:
        event.payload?.requiresAcknowledgement ?? rule.requiresAcknowledgement ?? false,
      acknowledgedAt: null,
      acknowledgedBy: null,
      readBy: [],
      status: 'Pending',
      dedupeKey,
      expiresAt: event.payload?.expiresAt || rule.expiresAt || null,
      createdAt: new Date().toISOString(),
      payload: event.payload || {},
    }

    if (this.isDuplicate(notification)) return null

    this.notifications.unshift(notification)
    if (this.notifications.length > this.historyLimit) {
      this.notifications.length = this.historyLimit
    }

    return notification
  }

  async deliver(notification, recipients) {
    const deliveryResults = []

    for (const recipient of recipients) {
      const channels = recipient.channels || notification.channels

      for (const channel of channels) {
        const adapter = this.adapters.get(channel)
        const delivery = {
          id: createId('delivery'),
          notificationId: notification.id,
          recipientId: recipient.id,
          channel,
          status: adapter ? 'Sending' : channel === NOTIFICATION_CHANNELS.IN_APP ? 'Delivered' : 'Queued',
          createdAt: new Date().toISOString(),
          sentAt: null,
          error: null,
        }

        if (adapter) {
          try {
            await adapter({ notification, recipient, channel })
            delivery.status = 'Delivered'
            delivery.sentAt = new Date().toISOString()
          } catch (error) {
            delivery.status = 'Failed'
            delivery.error = error instanceof Error ? error.message : String(error)
          }
        }

        this.deliveries.unshift(delivery)
        deliveryResults.push(delivery)
      }
    }

    notification.status = deliveryResults.some(item => item.status === 'Failed')
      ? 'Partial'
      : 'Delivered'

    return deliveryResults
  }

  async handleEvent(event) {
    const results = []

    for (const rule of this.findRules(event.type)) {
      const notification = this.createNotification(rule, event)
      if (!notification) continue

      const recipients = this.resolveRecipients(rule, event)
      const deliveries = await this.deliver(notification, recipients)
      results.push({ notification, recipients, deliveries })
    }

    return results
  }

  attachEventBus(eventBus) {
    return eventBus.subscribe('*', event => this.handleEvent(event))
  }

  markRead(notificationId, userId) {
    const notification = this.notifications.find(item => item.id === notificationId)
    if (!notification) return null

    if (!notification.readBy.includes(userId)) notification.readBy.push(userId)
    return notification
  }

  acknowledge(notificationId, userId) {
    const notification = this.notifications.find(item => item.id === notificationId)
    if (!notification) return null

    notification.acknowledgedAt = new Date().toISOString()
    notification.acknowledgedBy = userId
    notification.status = 'Acknowledged'
    return notification
  }

  getNotifications({ userId, facilityId, priority, unreadOnly = false, limit = 100 } = {}) {
    return this.notifications
      .filter(item => !facilityId || String(item.facilityId) === String(facilityId))
      .filter(item => !priority || item.priority === priority)
      .filter(item => !unreadOnly || !userId || !item.readBy.includes(userId))
      .filter(item => !item.expiresAt || new Date(item.expiresAt) > new Date())
      .slice(0, limit)
  }

  getUnacknowledged({ facilityId, priority } = {}) {
    return this.notifications.filter(item => {
      const facilityMatch = !facilityId || String(item.facilityId) === String(facilityId)
      const priorityMatch = !priority || item.priority === priority
      return item.requiresAcknowledgement && !item.acknowledgedAt && facilityMatch && priorityMatch
    })
  }

  getDeliveryHistory({ notificationId, recipientId, channel, limit = 100 } = {}) {
    return this.deliveries
      .filter(item => !notificationId || item.notificationId === notificationId)
      .filter(item => !recipientId || item.recipientId === recipientId)
      .filter(item => !channel || item.channel === channel)
      .slice(0, limit)
  }
}

export function createNotificationEngine(options) {
  return new NotificationEngine(options)
}

export const notificationEngine = createNotificationEngine()
