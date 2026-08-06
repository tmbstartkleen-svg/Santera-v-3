const clamp = value => Math.max(0, Math.min(100, Number(value) || 0))

function severityRank(value) {
  return { critical: 4, high: 3, medium: 2, low: 1 }[String(value || '').toLowerCase()] || 0
}

export class CommandCenterEngine {
  constructor({ aiContext, scoring, analytics, eventBus, notifications } = {}) {
    this.aiContext = aiContext
    this.scoring = scoring
    this.analytics = analytics
    this.eventBus = eventBus
    this.notifications = notifications
  }

  summarize({ recalls = [], projects = [], facilities = [] } = {}) {
    const criticalRecalls = recalls.filter(item => severityRank(item.priority) >= 4).length
    const highRecalls = recalls.filter(item => severityRank(item.priority) >= 3).length
    const highProjects = projects.filter(item => clamp(item.score) >= 75).length
    const mappedFacilities = facilities.filter(item => item.lat && item.lng).length

    return {
      criticalRecalls,
      highRecalls,
      highProjects,
      mappedFacilities,
      facilityCoverage: facilities.length
        ? clamp((mappedFacilities / facilities.length) * 100)
        : 0,
    }
  }

  publish(eventName, payload) {
    this.eventBus?.publish?.(eventName, payload)
    this.notifications?.notify?.(eventName, payload)
  }
}
