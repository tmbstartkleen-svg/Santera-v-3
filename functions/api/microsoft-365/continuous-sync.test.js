import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeCalendarEvent,normalizeOutlookMessage,normalizeTodoTask,saveCheckpoint,scheduleDue,servicesFromSchedule,upsertWorkItem} from './continuous-sync.js'

function bindingDatabase(){return{prepare(sql){return{bind(...values){assert.equal(values.length,(sql.match(/\?/g)||[]).length,`Binding mismatch in ${sql.trim().slice(0,60)}`);return{run:async()=>({meta:{changes:1}})}}}}}}

test('Outlook message flags become minimal flagged-work records',()=>{
 const item=normalizeOutlookMessage({id:'message-1',subject:'Review plant audit',from:{emailAddress:{name:'Alex',address:'alex@example.com'}},flag:{flagStatus:'flagged',dueDateTime:{dateTime:'2026-08-11T14:00:00Z'}},importance:'high',webLink:'https://outlook.office.com/mail/item-1'})
 assert.equal(item.itemKind,'Flagged email')
 assert.equal(item.flagStatus,'flagged')
 assert.equal(item.senderEmail,'alex@example.com')
 assert.equal(item.dueAt,'2026-08-11T14:00:00Z')
 assert.equal('body' in item,false)
})

test('built-in Microsoft task lists remain distinguishable',()=>{
 const flagged=normalizeTodoTask({id:'task-1',title:'Email follow-up',status:'notStarted',linkedResources:[{webUrl:'https://outlook.office.com/mail/item-1'}]},{id:'list-flagged',wellknownListName:'flaggedEmails'})
 const ordinary=normalizeTodoTask({id:'task-2',title:'Prepare SQF review',status:'inProgress'},{id:'list-default',wellknownListName:'defaultList'})
 assert.equal(flagged.itemKind,'Flagged email task')
 assert.equal(ordinary.itemKind,'Outlook task')
 assert.notEqual(flagged.providerObjectId,ordinary.providerObjectId)
})

test('calendar normalization preserves the Outlook launch link',()=>{
 const item=normalizeCalendarEvent({id:'event-1',subject:'Plant visit',start:{dateTime:'2026-08-12T13:00:00Z'},webLink:'https://outlook.office.com/calendar/item-1'})
 assert.equal(item.itemKind,'Calendar event')
 assert.equal(item.dueAt,'2026-08-12T13:00:00Z')
 assert.match(item.webUrl,/outlook\.office\.com/)
})

test('schedule selects only enabled Outlook services',()=>{
 assert.deepEqual(servicesFromSchedule({sync_mail:1,sync_calendar:0,sync_tasks:1}),['mail','tasks'])
})

test('scheduled calls only run when enabled and due',()=>{
 assert.equal(scheduleDue({enabled:1,next_run_at:'2026-08-09T00:00:00Z'},Date.parse('2026-08-10T00:00:00Z')),true)
 assert.equal(scheduleDue({enabled:1,next_run_at:'2026-08-11T00:00:00Z'},Date.parse('2026-08-10T00:00:00Z')),false)
 assert.equal(scheduleDue({enabled:0,next_run_at:'2026-08-09T00:00:00Z'},Date.parse('2026-08-10T00:00:00Z')),false)
})

test('continuous-sync writes keep D1 placeholders aligned',async()=>{
 const db=bindingDatabase(),timestamp='2026-08-10T00:00:00.000Z',item=normalizeOutlookMessage({id:'message-1',subject:'Review',flag:{flagStatus:'flagged'}})
 assert.equal(await upsertWorkItem(db,item,timestamp),1)
 await saveCheckpoint(db,{MICROSOFT_TOKEN_ENCRYPTION_KEY:'build-36-test-key-with-more-than-32-characters'},{connection:{id:'connection-1'},service:'outlook_mail',scope:'inbox',deltaLink:'https://graph.microsoft.com/v1.0/me/messages/delta?$deltatoken=test',itemsSeen:1,changesApplied:1,startedAt:timestamp})
})
