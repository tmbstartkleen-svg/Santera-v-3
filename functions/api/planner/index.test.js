import assert from 'node:assert/strict'
import test from 'node:test'
import { nextRecurringDate, onRequestPost, workloadHealth } from './index.js'

function fakeDb(){const calls=[];return{calls,prepare(sql){const s={binds:[],bind(...values){s.binds=values;return s},async run(){calls.push({sql,binds:s.binds});return{success:true}},async first(){return null}};return s},async batch(statements){for(const statement of statements)await statement.run();return[]}}}

test('delegated planner task writes a calendar event and work item',async()=>{
  const DB=fakeDb();const request=new Request('http://localhost/api/planner',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'save_task',title:'Review facility',dueAt:'2026-08-10T15:00:00Z',reminderAt:'2026-08-10T14:00:00Z',addToCalendar:true})})
  const response=await onRequestPost({request,env:{DB}});const body=await response.json()
  assert.equal(response.status,201);assert.equal(body.ok,true)
  assert.ok(DB.calls.some(call=>/INSERT INTO calendar_events/.test(call.sql)))
  assert.ok(DB.calls.some(call=>/INSERT INTO work_items/.test(call.sql)))
})

test('recurrence calculates business-safe next dates',()=>{
  assert.equal(nextRecurringDate('2026-08-07T15:00:00.000Z','Weekdays'),'2026-08-10T15:00:00.000Z')
  assert.equal(nextRecurringDate('2026-08-07T15:00:00.000Z','Weekly'),'2026-08-14T15:00:00.000Z')
  assert.equal(nextRecurringDate('bad','Daily'),null)
})

test('workload health totals open effort and overdue work',()=>{
  const result=workloadHealth([{status:'To Do',due_at:'2026-08-01',estimated_minutes:90},{status:'Completed',due_at:'2026-07-01',estimated_minutes:30}],new Date('2026-08-09').getTime())
  assert.deepEqual(result,{open:1,overdue:1,estimatedMinutes:90,hours:1.5})
})
