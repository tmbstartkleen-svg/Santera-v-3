import assert from 'node:assert/strict'
import test from 'node:test'
import { onRequestPost } from './index.js'

function fakeDb(){const calls=[];return{calls,prepare(sql){const s={binds:[],bind(...values){s.binds=values;return s},async run(){calls.push({sql,binds:s.binds});return{success:true}}};return s}}}

test('delegated planner task writes a calendar event and work item',async()=>{
  const DB=fakeDb();const request=new Request('http://localhost/api/planner',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'save_task',title:'Review facility',dueAt:'2026-08-10T15:00:00Z',reminderAt:'2026-08-10T14:00:00Z',addToCalendar:true})})
  const response=await onRequestPost({request,env:{DB}});const body=await response.json()
  assert.equal(response.status,201);assert.equal(body.ok,true)
  assert.ok(DB.calls.some(call=>/INSERT INTO calendar_events/.test(call.sql)))
  assert.ok(DB.calls.some(call=>/INSERT INTO work_items/.test(call.sql)))
})
