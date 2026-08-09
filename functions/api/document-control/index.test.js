import assert from 'node:assert/strict'
import test from 'node:test'
import { documentNextState, storageRuntimeState } from './index.js'

test('document lifecycle only permits governed transitions', () => {
  assert.equal(documentNextState('submit','Draft'),'In Review')
  assert.equal(documentNextState('approve','In Review'),'Effective')
  assert.equal(documentNextState('approve','Draft'),null)
  assert.equal(documentNextState('supersede','Effective'),'Superseded')
})

test('durable storage readiness requires a runtime binding', () => {
  assert.equal(storageRuntimeState({}),'Metadata only')
  assert.equal(storageRuntimeState({DOCUMENTS_BUCKET:{}}),'Cloudflare R2 connected')
  assert.equal(storageRuntimeState({SHAREPOINT_SITE_ID:'site',MICROSOFT_CLIENT_ID:'client'}),'SharePoint ready')
})
