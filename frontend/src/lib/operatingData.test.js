import assert from 'node:assert/strict'
import test from 'node:test'
import {
  countOperatingRecords,
  shouldUseServerList,
  shouldUseServerRecords,
} from './operatingData.js'

test('countOperatingRecords totals only array-backed modules', () => {
  assert.equal(countOperatingRecords({
    environmental: [{ id: 'em-1' }],
    atp: [{ id: 'atp-1' }, { id: 'atp-2' }],
    metadata: { ignored: true },
  }), 3)
})

test('server records replace local fallback when the server has records', () => {
  assert.equal(
    shouldUseServerRecords(2, { atp: [{ id: 'local-atp' }] }),
    true
  )
})

test('empty server records do not erase existing local fallback data', () => {
  assert.equal(
    shouldUseServerRecords(0, { atp: [{ id: 'local-atp' }] }),
    false
  )
})

test('empty server lists only replace local lists when local fallback is empty', () => {
  assert.equal(shouldUseServerList([], [{ id: 'local' }]), false)
  assert.equal(shouldUseServerList([], []), true)
  assert.equal(shouldUseServerList([{ id: 'server' }], [{ id: 'local' }]), true)
})
