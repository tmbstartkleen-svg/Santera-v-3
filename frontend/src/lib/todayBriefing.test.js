import test from 'node:test'
import assert from 'node:assert/strict'
import { isImportantProject, isImportantRecall } from './todayBriefing.js'

const now = new Date('2026-08-07T12:00:00Z').getTime()

test('recent high-priority recalls appear in Today', () => {
  assert.equal(isImportantRecall({ priority: 'High', date: '2026-08-01' }, now), true)
})

test('historical recalls do not remain permanent Today alerts', () => {
  assert.equal(isImportantRecall({ priority: 'Critical', date: '2024-01-01', status: 'Closed' }, now), false)
})

test('high-scoring recent construction signals appear in Today', () => {
  assert.equal(isImportantProject({ priority: 'Medium', score: 91, project_date: '2026-07-10' }, now), true)
})
