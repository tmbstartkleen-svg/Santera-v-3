import test from 'node:test'
import assert from 'node:assert/strict'
import { parseUSDAImportFile } from './usdaNrImport.js'

test('parses quoted USDA NR CSV descriptions', () => {
  const records = parseUSDAImportFile('Establishment Number,NR Number,Description\nM123,NR-1,"Sanitation, observation"', 'text/csv')
  assert.equal(records[0]['Establishment Number'], 'M123')
  assert.equal(records[0].Description, 'Sanitation, observation')
})

test('accepts authorized PHIS-style JSON exports', () => {
  const records = parseUSDAImportFile(JSON.stringify({ records: [{ nr_number: 'NR-2' }] }), 'application/json')
  assert.equal(records[0].nr_number, 'NR-2')
})
