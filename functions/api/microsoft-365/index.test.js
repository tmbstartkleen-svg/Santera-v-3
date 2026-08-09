import test from 'node:test'
import assert from 'node:assert/strict'
import {connectionState,queuedSyncStatus} from './index.js'

test('Microsoft connection state never claims a connection from metadata alone',()=>{
 assert.equal(connectionState({tenantId:'tenant',clientId:'client'}),'Runtime credentials required')
 assert.equal(connectionState({tenantId:'tenant',clientId:'client',runtimeConfigured:true}),'Ready to authorize')
 assert.equal(connectionState({tenantId:'tenant',clientId:'client',runtimeConfigured:true,authorized:true}),'Connected')
 assert.equal(connectionState({tenantId:'tenant',clientId:'client',authorized:true}),'Connected · runtime unavailable')
})

test('approved sync work is held until the tenant is connected',()=>{
 assert.equal(queuedSyncStatus(false),'Held for connection')
 assert.equal(queuedSyncStatus(true),'Queued')
})
