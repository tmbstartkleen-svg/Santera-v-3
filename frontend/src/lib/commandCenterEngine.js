const clamp = value => Math.max(0, Math.min(100, Number(value) || 0))

function severityRank(value) {
  return { critical: 4, high: 3, medium: 2, low: 1 }[String(value || '').toLowerCase()] || 0
}

export class CommandCenterEngine {
  constructor({ aiContext, scoring, analytics, eventBus, notifications } = {}) {
    this.aiContext = aiContext
    this.scoring = scoring
    this.analytics =