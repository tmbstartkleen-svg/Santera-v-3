import assert from 'node:assert/strict'
import test from 'node:test'
import { fsqaReadiness, preopReleaseStatus } from './index.js'

test('pre-op release requires every control to pass',()=>{
 assert.equal(preopReleaseStatus({sanitation_result:'Pass',allergen_result:'Pass',foreign_material_result:'Pass'}),'Released')
 assert.equal(preopReleaseStatus({sanitation_result:'Pass',allergen_result:'Fail',foreign_material_result:'Pass'}),'Hold')
 assert.equal(preopReleaseStatus({sanitation_result:'Pass',allergen_result:'Pending',foreign_material_result:'Pass'}),'Hold')
})

test('FSQA readiness falls for critical open controls and positive samples',()=>{
 const score=fsqaReadiness({controls:[{status:'Open',severity:'Critical'}],samples:[{result:'Positive'}],preops:[],audits:[],suppliers:[],effectiveDocuments:1})
 assert.equal(score,78)
 assert.equal(fsqaReadiness({controls:[],samples:[],preops:[],audits:[],suppliers:[],effectiveDocuments:1}),100)
})
