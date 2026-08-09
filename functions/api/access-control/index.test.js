import assert from 'node:assert/strict'
import test from 'node:test'
import { permissionAllows, providerRuntimeState, requestIdentityEmail } from './index.js'

test('manage permission satisfies view but not unrelated access', () => {
  assert.equal(permissionAllows(['security.manage'], 'security.view'), true)
  assert.equal(permissionAllows(['security.manage'], 'facility.view'), false)
  assert.equal(permissionAllows(['facility.assigned'], 'facility.all'), false)
})

test('identity providers require the full runtime credential set', () => {
  assert.equal(providerRuntimeState('microsoft', { MICROSOFT_CLIENT_ID: 'id', MICROSOFT_TENANT_ID: 'tenant' }), 'Credentials required')
  assert.equal(providerRuntimeState('microsoft', { MICROSOFT_CLIENT_ID: 'id', MICROSOFT_TENANT_ID: 'tenant', MICROSOFT_CLIENT_SECRET: 'secret' }), 'Runtime configured')
  assert.equal(providerRuntimeState('apple', { APPLE_CLIENT_ID: 'id', APPLE_TEAM_ID: 'team', APPLE_KEY_ID: 'key', APPLE_PRIVATE_KEY: 'private' }), 'Runtime configured')
})

test('local requests use the owner fallback while deployed requests require an identity header', () => {
  assert.equal(requestIdentityEmail(new Request('http://127.0.0.1/api/access-control')), 'travis@startkleen.local')
  assert.equal(requestIdentityEmail(new Request('https://santera.example/api/access-control')), '')
  assert.equal(requestIdentityEmail(new Request('https://santera.example/api/access-control', { headers: { 'x-santera-user-email': 'spoof@example.com' } })), '')
  assert.equal(requestIdentityEmail(new Request('https://santera.example/api/access-control', { headers: { 'cf-access-authenticated-user-email': 'USER@EXAMPLE.COM' } })), 'user@example.com')
})
