import test from 'node:test'
import assert from 'node:assert/strict'
import {canActOnOutlookWork,canTriage,connectionState,queuedSyncStatus} from './index.js'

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

test('Outlook triage is limited to owners, security managers, and task delegates',()=>{
 assert.equal(canTriage({role_key:'owner',permissions:[]}),true)
 assert.equal(canTriage({role_key:'member',permissions:['security.manage']}),true)
 assert.equal(canTriage({role_key:'member',permissions:['tasks.delegate']}),true)
 assert.equal(canTriage({role_key:'member',permissions:['tasks.view']}),false)
})

test('assigned users can act on their Outlook work without team triage permission',()=>{
 const actor={id:'user_assignee',role_key:'member',permissions:['tasks.view']}
 assert.equal(canActOnOutlookWork(actor,{assigned_to_user_id:'user_assignee'}),true)
 assert.equal(canActOnOutlookWork(actor,{assigned_to_user_id:'user_other'}),false)
 assert.equal(canActOnOutlookWork(actor,{assigned_to_user_id:null}),false)
})
