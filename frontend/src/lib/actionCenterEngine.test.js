import assert from 'node:assert/strict'
import test from 'node:test'
import { buildActionSignals, filterActionSignals, mergeActionState } from './actionCenterEngine.js'

const now = new Date('2026-08-06T12:00:00Z')

test('newest critical sanitation failure ranks above older growth signals', () => {
  const signals = buildActionSignals({
    recalls: [{ id: 'recall-old', firm_name: 'Older Foods', priority: 'Medium', score: 55, report_date: '2026-03-01' }],
    projects: [{ id: 'project-new', title: 'New dairy expansion', priority: 'High', score: 78, project_date: '2026-07-20' }],
    sanitationRecords: {
      atp: [{ id: 'atp-fail', title: 'Packaging ATP retest', status: 'Failed', severity: 'Critical', updated_at: '2026-08-05' }],
    },
    now,
  })

  assert.equal(signals[0].id, 'sanitation:atp-fail')
  assert.equal(signals[0].priority, 'Critical')
  assert.ok(signals[0].score > signals[1].score)
})

test('source and active-status filters preserve FDA and USDA recall filtering', () => {
  const signals = buildActionSignals({
    recalls: [
      { id: 'fda-1', firm_name: 'FDA Foods', source: 'FDA', priority: 'High', score: 80, report_date: '2026-08-04' },
      { id: 'usda-1', firm_name: 'USDA Foods', source: 'USDA', priority: 'High', score: 80, report_date: '2026-08-04' },
    ],
    now,
  })

  assert.equal(filterActionSignals(signals, { source: 'FDA', status: 'active' }).length, 1)
  assert.equal(filterActionSignals(signals, { source: 'USDA', status: 'active' })[0].sourceRecordId, 'usda-1')
  assert.equal(filterActionSignals(signals, { source: 'recall', status: 'active' }).length, 2)
})

test('local action state survives an empty or refreshed server signal payload', () => {
  const signals = buildActionSignals({
    projects: [{ id: 'project-1', title: 'Plant expansion', score: 82, priority: 'High', project_date: '2026-08-01' }],
    now,
  })
  const merged = mergeActionState(signals, [{ signalId: 'construction:project-1', status: 'Assigned', assignedTo: 'Travis Blevins' }])

  assert.equal(merged[0].status, 'Assigned')
  assert.equal(merged[0].assignedTo, 'Travis Blevins')
  assert.equal(merged[0].title, 'Plant expansion')
})
