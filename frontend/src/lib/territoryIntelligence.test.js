import assert from 'node:assert/strict'
import test from 'node:test'
import { buildTerritorySummaries } from './territoryIntelligence.js'

test('territory summaries group facilities, recalls, projects, and pipeline by state', () => {
  const summaries = buildTerritorySummaries({
    facilities: [
      { id: 'f1', name: 'Alpha Foods', state: 'TN', employee_count: 500 },
      { id: 'f2', name: 'Beta Bakery', state: 'KY', employee_count: 125 },
    ],
    recalls: [
      { id: 'r1', firm: 'Alpha Foods', state: 'TN', priority: 'Critical' },
    ],
    projects: [
      { id: 'p1', title: 'Beta Bakery expansion', state: 'KY', score: 75 },
    ],
    opportunities: [
      { id: 'o1', facility: 'Alpha Foods', annualValue: 600000, probability: 50 },
    ],
  })

  const tennessee = summaries.find(item => item.state === 'TN')
  const kentucky = summaries.find(item => item.state === 'KY')

  assert.equal(tennessee.recalls.length, 1)
  assert.equal(tennessee.weightedPipeline, 300000)
  assert.equal(kentucky.projects.length, 1)
  assert.ok(summaries[0].score >= summaries[1].score)
})
