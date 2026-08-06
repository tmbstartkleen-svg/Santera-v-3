import assert from 'node:assert/strict'
import test from 'node:test'
import { scoreFacilityOpportunity } from './opportunityEngine.js'

test('recalls and verified contacts push a facility into critical opportunity range', () => {
  const result = scoreFacilityOpportunity({
    facility: {
      id: 'facility-1',
      name: 'North Valley Foods',
      employee_count: 1200,
      open_nrs: 8,
      sanitation_health_score: 68,
      contacts: [
        { name: 'A', status: 'Verified', confidence: 95 },
        { name: 'B', verification_status: 'Verified', confidence: 90 },
        { name: 'C', verification_status: 'Verified', confidence: 88 },
        { name: 'D', verification_status: 'Verified', confidence: 86 },
      ],
      updated_at: '2026-01-01T00:00:00Z',
    },
    recalls: [
      {
        firm: 'North Valley Foods',
        priority: 'Critical',
        report_date: '2026-07-20T00:00:00Z',
      },
    ],
    projects: [
      {
        title: 'North Valley Foods announces production expansion',
        project_date: '2026-07-01T00:00:00Z',
      },
    ],
    now: new Date('2026-07-29T12:00:00Z'),
  })

  assert.equal(result.priority, 'Critical')
  assert.ok(result.score >= 85)
  assert.match(result.recommendedAction, /decision maker|plant visit/i)
})

test('construction signals create a clear project-owner recommendation', () => {
  const result = scoreFacilityOpportunity({
    facility: {
      id: 'facility-2',
      name: 'Blue Ridge Dairy',
      employee_count: 150,
      status: 'Prospect',
    },
    recalls: [],
    projects: [
      {
        title: 'Blue Ridge Dairy breaks ground on expansion',
        project_date: '2026-06-01T00:00:00Z',
        score: 82,
      },
    ],
    now: new Date('2026-07-29T12:00:00Z'),
  })

  assert.ok(result.score >= 30)
  assert.equal(result.factors[0].key, 'construction')
  assert.match(result.recommendedAction, /project owner/i)
})
