import assert from 'node:assert/strict'
import test from 'node:test'
import { onRequestPost } from './index.js'

function fakeDatabase() {
  const calls = []
  return {
    calls,
    prepare(sql) {
      const statement = {
        binds: [],
        bind(...binds) { statement.binds = binds; return statement },
        async run() { calls.push({ sql, binds: statement.binds, method: 'run' }); return { success: true } },
        async all() {
          calls.push({ sql, binds: statement.binds, method: 'all' })
          if (/SELECT id FROM action_signals/.test(sql)) return { results: [{ id: 'signal-db-1' }] }
          return { results: [] }
        },
      }
      return statement
    },
  }
}

test('create_action persists the signal, recommendation, assignment, and linked CRM record', async () => {
  const DB = fakeDatabase()
  const request = new Request('http://localhost/api/action-center', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      action: 'create_action',
      actionType: 'create_crm',
      assignedTo: 'Travis Blevins',
      signal: {
        id: 'recall:recall-1', sourceType: 'recall', signalType: 'recall', sourceRecordId: 'recall-1',
        title: 'North Foods recall review', facility: 'North Foods', priority: 'Critical', score: 96,
        recommendation: 'Review and qualify.',
      },
    }),
  })

  const response = await onRequestPost({ request, env: { DB } })
  const body = await response.json()
  const writes = DB.calls.filter(call => call.method === 'run').map(call => call.sql)

  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.entityType, 'crm_opportunity')
  assert.ok(writes.some(sql => /INSERT INTO action_signals/.test(sql)))
  assert.ok(writes.some(sql => /INSERT INTO action_recommendations/.test(sql)))
  assert.ok(writes.some(sql => /INSERT INTO action_assignments/.test(sql)))
  assert.ok(writes.some(sql => /INSERT INTO crm_opportunities/.test(sql)))
  assert.ok(writes.some(sql => /UPDATE action_signals SET status/.test(sql)))
})

test('resolve_action writes a verifiable outcome and closes the signal', async () => {
  const DB = fakeDatabase()
  const request = new Request('http://localhost/api/action-center', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      action: 'resolve_action', outcomeType: 'Verified', verifiedBy: 'FSQA Supervisor',
      signal: { id: 'sanitation:atp-1', sourceType: 'sanitation', signalType: 'atp', sourceRecordId: 'atp-1', title: 'ATP failure', score: 100, priority: 'Critical' },
    }),
  })

  const response = await onRequestPost({ request, env: { DB } })
  const writes = DB.calls.filter(call => call.method === 'run').map(call => call.sql)
  assert.equal(response.status, 200)
  assert.ok(writes.some(sql => /INSERT INTO action_outcomes/.test(sql)))
  assert.ok(writes.some(sql => /UPDATE action_signals SET status/.test(sql)))
})
