const DAY = 24 * 60 * 60 * 1000

function addDays(value, days) {
  const date = new Date(value)
  date.setDate(date.getDate() + days)
  return date
}

function isoDate(value) {
  return new Date(value).toISOString().slice(0, 10)
}

function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

function task(id, title, owner, category, dayOffset, options = {}) {
  return {
    id,
    title,
    owner,
    category,
    dayOffset,
    priority: options.priority || 'Medium',
    required: options.required !== false,
    evidenceRequired: Boolean(options.evidenceRequired),
    customerVisible: Boolean(options.customerVisible),
    dependencies: options.dependencies || [],
    description: options.description || '',
  }
}

export const TRANSITION_PHASES = [
  {
    id: 'startup-week-1',
    phase: 'startup',
    week: 1,
    title: 'Discovery and Planning',
    objective: 'Confirm scope, leadership, staffing assumptions, risks, and communication routines.',
    tasks: [
      task('kickoff', 'Complete executive startup kickoff', 'Regional Manager', 'Leadership', 0, { priority: 'Critical', evidenceRequired: true, customerVisible: true }),
      task('scope-review', 'Confirm sanitation scope and cleaning boundaries', 'Regional Manager', 'Operations', 1, { priority: 'Critical', dependencies: ['kickoff'], evidenceRequired: true, customerVisible: true }),
      task('production-review', 'Review production schedule and sanitation windows', 'Site Manager', 'Operations', 1, { priority: 'High', dependencies: ['kickoff'] }),
      task('mss-review', 'Review Master Sanitation Schedule and frequencies', 'FSQA', 'Food Safety', 2, { priority: 'Critical', dependencies: ['kickoff'], evidenceRequired: true }),
      task('food-safety-review', 'Review SSOPs, allergens, environmental monitoring, and GMP requirements', 'FSQA', 'Food Safety', 2, { priority: 'Critical', dependencies: ['kickoff'], evidenceRequired: true }),
      task('staffing-plan', 'Build staffing plan by shift and role', 'Regional Manager', 'Staffing', 3, { priority: 'Critical', dependencies: ['scope-review', 'production-review'], evidenceRequired: true }),
      task('leadership-selection', 'Select Site Manager and startup leadership team', 'Regional Manager', 'Staffing', 3, { priority: 'Critical', dependencies: ['staffing-plan'] }),
      task('equipment-assessment', 'Complete equipment, PPE, uniform, and tool assessment', 'Site Manager', 'Equipment', 4, { priority: 'High', dependencies: ['scope-review'], evidenceRequired: true }),
      task('chemical-assessment', 'Complete chemical program and application assessment', 'Chemical Services', 'Chemicals', 4, { priority: 'High', dependencies: ['scope-review', 'food-safety-review'], evidenceRequired: true }),
      task('risk-assessment', 'Complete startup risk assessment and escalation plan', 'Regional Manager', 'Leadership', 5, { priority: 'Critical', dependencies: ['staffing-plan', 'equipment-assessment', 'chemical-assessment'], evidenceRequired: true, customerVisible: true }),
    ],
  },
  {
    id: 'startup-week-2',
    phase: 'startup',
    week: 2,
    title: 'Hiring and Training',
    objective: 'Fill leadership and hourly positions while preparing every employee for safe sanitation work.',
    tasks: [
      task('recruiting-launch', 'Launch recruiting plan for all approved positions', 'Human Resources', 'Staffing', 7, { priority: 'Critical', dependencies: ['staffing-plan'] }),
      task('supervisor-hiring', 'Interview and select supervisors and leads', 'Regional Manager', 'Staffing', 8, { priority: 'Critical', dependencies: ['recruiting-launch'] }),
      task('hourly-hiring', 'Track sanitation associate hiring against staffing plan', 'Human Resources', 'Staffing', 8, { priority: 'Critical', dependencies: ['recruiting-launch'], evidenceRequired: true }),
      task('badge-access', 'Submit badges, plant access, and system access requests', 'Site Manager', 'Administration', 9, { priority: 'High', dependencies: ['leadership-selection'] }),
      task('training-matrix', 'Create role-based training matrix', 'FSQA', 'Training', 9, { priority: 'High', dependencies: ['food-safety-review'], evidenceRequired: true }),
      task('gmp-training', 'Schedule GMP and food safety training', 'FSQA', 'Training', 10, { priority: 'Critical', dependencies: ['training-matrix'] }),
      task('loto-training', 'Schedule lockout/tagout and equipment safety training', 'Safety', 'Training', 10, { priority: 'Critical', dependencies: ['training-matrix'] }),
      task('chemical-training', 'Schedule chemical safety, SDS, dilution, and application training', 'Chemical Services', 'Training', 11, { priority: 'Critical', dependencies: ['chemical-assessment', 'training-matrix'] }),
      task('equipment-ordering', 'Order approved equipment, PPE, uniforms, and tools', 'Site Manager', 'Equipment', 11, { priority: 'Critical', dependencies: ['equipment-assessment'], evidenceRequired: true }),
      task('readiness-review-2', 'Complete Week 2 staffing and training readiness review', 'Regional Manager', 'Leadership', 12, { priority: 'Critical', dependencies: ['supervisor-hiring', 'hourly-hiring', 'equipment-ordering'], customerVisible: true }),
    ],
  },
  {
    id: 'startup-week-3',
    phase: 'startup',
    week: 3,
    title: 'Facility Readiness',
    objective: 'Install, validate, rehearse, and verify the operating system before go-live.',
    tasks: [
      task('equipment-install', 'Receive and stage sanitation equipment and tools', 'Site Manager', 'Equipment', 14, { priority: 'Critical', dependencies: ['equipment-ordering'], evidenceRequired: true }),
      task('chemical-install', 'Install chemical dispensing and application systems', 'Chemical Services', 'Chemicals', 15, { priority: 'Critical', dependencies: ['equipment-install', 'chemical-assessment'], evidenceRequired: true }),
      task('chemical-validation', 'Validate concentrations, titrations, labels, and SDS access', 'FSQA', 'Chemicals', 16, { priority: 'Critical', dependencies: ['chemical-install'], evidenceRequired: true }),
      task('employee-training', 'Complete employee onboarding and required training', 'Site Manager', 'Training', 16, { priority: 'Critical', dependencies: ['gmp-training', 'loto-training', 'chemical-training'], evidenceRequired: true }),
      task('shadow-provider', 'Shadow current sanitation process or customer team', 'Site Manager', 'Operations', 17, { priority: 'High', dependencies: ['employee-training'], customerVisible: true }),
      task('route-validation', 'Validate cleaning routes, inspection routes, and shift handoffs', 'Operations', 'Operations', 18, { priority: 'Critical', dependencies: ['shadow-provider', 'scope-review'], evidenceRequired: true }),
      task('documentation-validation', 'Verify SSOPs, MSS records, pre-op forms, and escalation documents', 'FSQA', 'Food Safety', 18, { priority: 'Critical', dependencies: ['mss-review', 'food-safety-review'], evidenceRequired: true }),
      task('dry-run', 'Complete full operational dry run', 'Regional Manager', 'Operations', 19, { priority: 'Critical', dependencies: ['chemical-validation', 'employee-training', 'route-validation', 'documentation-validation'], evidenceRequired: true, customerVisible: true }),
      task('startup-audit', 'Complete pre-startup food safety and operational audit', 'FSQA', 'Food Safety', 20, { priority: 'Critical', dependencies: ['dry-run'], evidenceRequired: true, customerVisible: true }),
    ],
  },
  {
    id: 'startup-week-4',
    phase: 'startup',
    week: 4,
    title: 'Go-Live',
    objective: 'Launch safely, verify execution daily, and close immediate startup gaps.',
    tasks: [
      task('go-live-meeting', 'Conduct go-live leadership meeting', 'Regional Manager', 'Leadership', 21, { priority: 'Critical', dependencies: ['startup-audit'], customerVisible: true }),
      task('staffing-verification', 'Verify scheduled versus clocked-in staffing by shift', 'Site Manager', 'Staffing', 21, { priority: 'Critical', dependencies: ['go-live-meeting'], evidenceRequired: true }),
      task('first-shift-review', 'Complete first-shift sanitation and pre-op review', 'FSQA', 'Food Safety', 22, { priority: 'Critical', dependencies: ['go-live-meeting'], evidenceRequired: true, customerVisible: true }),
      task('daily-kpi-review', 'Review daily food safety, staffing, safety, and completion KPIs', 'Regional Manager', 'Leadership', 23, { priority: 'High', dependencies: ['first-shift-review'], customerVisible: true }),
      task('startup-corrective-actions', 'Assign and track startup corrective actions', 'Site Manager', 'Corrective Actions', 24, { priority: 'Critical', dependencies: ['daily-kpi-review'], evidenceRequired: true }),
      task('process-optimization', 'Adjust labor deployment, routes, and shift handoffs', 'Operations', 'Operations', 25, { priority: 'High', dependencies: ['daily-kpi-review'] }),
      task('week-4-executive-review', 'Complete go-live week executive and customer review', 'Regional Manager', 'Leadership', 27, { priority: 'Critical', dependencies: ['startup-corrective-actions', 'process-optimization'], evidenceRequired: true, customerVisible: true }),
    ],
  },
  {
    id: 'post-week-1',
    phase: 'post-startup',
    week: 1,
    title: 'Stabilize Daily Execution',
    objective: 'Maintain visible leadership and control staffing, quality, safety, and customer concerns.',
    tasks: [
      task('post-daily-huddle', 'Complete daily startup stabilization huddle', 'Site Manager', 'Leadership', 28, { priority: 'Critical', customerVisible: true }),
      task('post-attendance-review', 'Review attendance, vacancies, overtime, and call-offs', 'Human Resources', 'Staffing', 29, { priority: 'High', dependencies: ['post-daily-huddle'] }),
      task('post-quality-review', 'Review pre-op results, ATP trends, and quality concerns', 'FSQA', 'Food Safety', 30, { priority: 'Critical', dependencies: ['post-daily-huddle'], evidenceRequired: true }),
      task('post-customer-log', 'Log and assign all customer concerns and requests', 'Site Manager', 'Customer', 31, { priority: 'High', dependencies: ['post-daily-huddle'], customerVisible: true }),
      task('post-week1-review', 'Complete first post-startup executive review', 'Regional Manager', 'Leadership', 34, { priority: 'Critical', dependencies: ['post-attendance-review', 'post-quality-review', 'post-customer-log'], evidenceRequired: true, customerVisible: true }),
    ],
  },
  {
    id: 'post-week-2',
    phase: 'post-startup',
    week: 2,
    title: 'Operational Stabilization',
    objective: 'Control labor, chemical usage, equipment reliability, MSS execution, and customer satisfaction.',
    tasks: [
      task('labor-efficiency', 'Compare planned versus actual labor hours by shift', 'Operations', 'Labor', 35, { priority: 'High', evidenceRequired: true }),
      task('chemical-usage', 'Review chemical usage, concentration, and cost trends', 'Chemical Services', 'Chemicals', 36, { priority: 'High', evidenceRequired: true }),
      task('equipment-reliability', 'Review equipment downtime, repairs, and spare inventory', 'Maintenance', 'Equipment', 37, { priority: 'High', evidenceRequired: true }),
      task('mss-completion', 'Audit MSS completion and missed-task recovery', 'FSQA', 'Food Safety', 38, { priority: 'Critical', evidenceRequired: true, customerVisible: true }),
      task('customer-satisfaction-check', 'Complete structured customer satisfaction check-in', 'Regional Manager', 'Customer', 40, { priority: 'Critical', dependencies: ['labor-efficiency', 'chemical-usage', 'equipment-reliability', 'mss-completion'], customerVisible: true }),
    ],
  },
  {
    id: 'post-week-3',
    phase: 'post-startup',
    week: 3,
    title: 'Optimization',
    objective: 'Improve labor, chemistry, cleaning times, handoffs, verification results, and audit readiness.',
    tasks: [
      task('labor-optimization', 'Implement approved labor and crew deployment improvements', 'Operations', 'Labor', 42, { priority: 'High', dependencies: ['labor-efficiency'] }),
      task('chemical-optimization', 'Implement approved chemical and application improvements', 'Chemical Services', 'Chemicals', 43, { priority: 'High', dependencies: ['chemical-usage'] }),
      task('cleaning-time-study', 'Complete cleaning-time and bottleneck review', 'Site Manager', 'Operations', 44, { priority: 'High', evidenceRequired: true }),
      task('handoff-improvement', 'Standardize production-to-sanitation and sanitation-to-production handoffs', 'Regional Manager', 'Operations', 45, { priority: 'High', customerVisible: true }),
      task('verification-trend', 'Review ATP, environmental, pre-op, and recurring defect trends', 'FSQA', 'Food Safety', 46, { priority: 'Critical', evidenceRequired: true }),
      task('audit-readiness', 'Complete audit readiness review and close documentation gaps', 'FSQA', 'Food Safety', 47, { priority: 'Critical', dependencies: ['verification-trend', 'mss-completion'], evidenceRequired: true, customerVisible: true }),
    ],
  },
  {
    id: 'post-week-4',
    phase: 'post-startup',
    week: 4,
    title: 'Transition Completion',
    objective: 'Verify stable operations, document results, and transfer the account into normal management routines.',
    tasks: [
      task('final-kpi-report', 'Generate final transition KPI report', 'Regional Manager', 'Reporting', 49, { priority: 'Critical', evidenceRequired: true, customerVisible: true }),
      task('final-staffing-report', 'Complete staffing stability and vacancy report', 'Human Resources', 'Staffing', 50, { priority: 'High', evidenceRequired: true }),
      task('final-food-safety-report', 'Complete food safety performance and audit readiness summary', 'FSQA', 'Food Safety', 51, { priority: 'Critical', evidenceRequired: true, customerVisible: true }),
      task('open-actions-review', 'Review all open corrective actions and assign long-term owners', 'Site Manager', 'Corrective Actions', 52, { priority: 'Critical', evidenceRequired: true, customerVisible: true }),
      task('improvement-plan', 'Create 30-60-90 day continuous improvement plan', 'Regional Manager', 'Leadership', 53, { priority: 'High', dependencies: ['final-kpi-report', 'final-food-safety-report'], evidenceRequired: true, customerVisible: true }),
      task('transition-closeout', 'Complete customer transition closeout meeting', 'Regional Manager', 'Leadership', 55, { priority: 'Critical', dependencies: ['final-staffing-report', 'open-actions-review', 'improvement-plan'], evidenceRequired: true, customerVisible: true }),
    ],
  },
]

export function generateTransitionPlan({ facility = {}, goLiveDate, existingTasks = [] } = {}) {
  if (!goLiveDate) throw new Error('goLiveDate is required to generate a transition plan.')

  const goLive = new Date(goLiveDate)
  if (Number.isNaN(goLive.getTime())) throw new Error('goLiveDate must be a valid date.')

  const startupStart = addDays(goLive, -21)
  const statusById = new Map(existingTasks.map(item => [item.id, item]))

  const phases = TRANSITION_PHASES.map(phase => {
    const tasks = phase.tasks.map(template => {
      const prior = statusById.get(template.id) || {}
      const dueDate = addDays(startupStart, template.dayOffset)
      const status = prior.status || 'Not Started'
      const completed = status === 'Complete'

      return {
        ...template,
        facilityId: facility.id || null,
        facilityName: facility.name || 'Unnamed facility',
        dueDate: isoDate(dueDate),
        status,
        completedAt: prior.completedAt || null,
        notes: prior.notes || '',
        evidence: prior.evidence || [],
        blocked: template.dependencies.some(dependency => {
          const dependencyTask = statusById.get(dependency)
          return dependencyTask && dependencyTask.status !== 'Complete'
        }),
        complete: completed,
      }
    })

    const required = tasks.filter(item => item.required)
    const completedRequired = required.filter(item => item.complete)
    const completion = required.length ? Math.round((completedRequired.length / required.length) * 100) : 100

    return {
      ...phase,
      tasks,
      startDate: isoDate(tasks[0]?.dueDate || startupStart),
      endDate: isoDate(tasks[tasks.length - 1]?.dueDate || startupStart),
      completion,
    }
  })

  return summarizeTransitionPlan({ facility, goLiveDate: isoDate(goLive), phases })
}

export function summarizeTransitionPlan(plan, now = new Date()) {
  const tasks = plan.phases.flatMap(phase => phase.tasks)
  const required = tasks.filter(item => item.required)
  const complete = required.filter(item => item.status === 'Complete')
  const overdue = required.filter(item => item.status !== 'Complete' && new Date(`${item.dueDate}T23:59:59`) < now)
  const blocked = required.filter(item => item.blocked && item.status !== 'Complete')
  const criticalOpen = required.filter(item => item.priority === 'Critical' && item.status !== 'Complete')
  const evidenceMissing = required.filter(item => item.evidenceRequired && item.status === 'Complete' && !(item.evidence || []).length)
  const readiness = required.length ? Math.round((complete.length / required.length) * 100) : 100
  const riskPenalty = overdue.length * 4 + blocked.length * 3 + criticalOpen.length * 1.5 + evidenceMissing.length * 2
  const readinessScore = clamp(Math.round(readiness - riskPenalty))

  let health = 'On Track'
  if (readinessScore < 80 || overdue.length >= 3) health = 'At Risk'
  if (readinessScore < 60 || overdue.length >= 7) health = 'Critical'

  return {
    ...plan,
    metrics: {
      totalTasks: tasks.length,
      requiredTasks: required.length,
      completedTasks: complete.length,
      overdueTasks: overdue.length,
      blockedTasks: blocked.length,
      criticalOpenTasks: criticalOpen.length,
      evidenceMissing: evidenceMissing.length,
      completion: readiness,
      readinessScore,
      health,
    },
    nextActions: required
      .filter(item => item.status !== 'Complete')
      .sort((a, b) => {
        if (a.blocked !== b.blocked) return a.blocked ? 1 : -1
        if (a.priority !== b.priority) {
          const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 }
          return (rank[b.priority] || 0) - (rank[a.priority] || 0)
        }
        return String(a.dueDate).localeCompare(String(b.dueDate))
      })
      .slice(0, 8),
  }
}

export function updateTransitionTask(plan, taskId, changes = {}) {
  const phases = plan.phases.map(phase => ({
    ...phase,
    tasks: phase.tasks.map(item => item.id === taskId ? { ...item, ...changes } : item),
  }))

  return summarizeTransitionPlan({ ...plan, phases })
}

export function getTransitionCalendar(plan) {
  return plan.phases.map(phase => ({
    id: phase.id,
    phase: phase.phase,
    week: phase.week,
    title: phase.title,
    objective: phase.objective,
    startDate: phase.startDate,
    endDate: phase.endDate,
    completion: phase.completion,
    tasks: phase.tasks,
  }))
}

export function getTransitionExecutiveSummary(plan) {
  const { metrics } = plan
  const currentPhase = plan.phases.find(phase => phase.completion < 100) || plan.phases[plan.phases.length - 1]

  return {
    facility: plan.facility?.name || 'Unnamed facility',
    goLiveDate: plan.goLiveDate,
    health: metrics.health,
    readinessScore: metrics.readinessScore,
    completion: metrics.completion,
    currentPhase: currentPhase?.title || 'Transition complete',
    overdueTasks: metrics.overdueTasks,
    blockedTasks: metrics.blockedTasks,
    criticalOpenTasks: metrics.criticalOpenTasks,
    nextActions: plan.nextActions,
  }
}

export function calculateTransitionDates(goLiveDate) {
  const goLive = new Date(goLiveDate)
  if (Number.isNaN(goLive.getTime())) throw new Error('goLiveDate must be a valid date.')

  return {
    startupStart: isoDate(addDays(goLive, -21)),
    goLiveDate: isoDate(goLive),
    startupEnd: isoDate(addDays(goLive, 6)),
    postStartupStart: isoDate(addDays(goLive, 7)),
    transitionEnd: isoDate(addDays(goLive, 34)),
    totalDays: Math.round((addDays(goLive, 34) - addDays(goLive, -21)) / DAY) + 1,
  }
}
