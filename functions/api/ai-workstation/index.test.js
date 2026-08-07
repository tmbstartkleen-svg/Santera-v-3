import assert from 'node:assert/strict'
import test from 'node:test'
import { onRequestPost } from './index.js'

function fakeDb(){const calls=[];return{calls,prepare(sql){const s={binds:[],bind(...values){s.binds=values;return s},async run(){calls.push({sql,binds:s.binds});return{success:true}}};return s}}}

test('shared AI workstation persists grounded discussion history',async()=>{
  const DB=fakeDb();const request=new Request('http://localhost/api/ai-workstation',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'post_message',workspaceId:'ai_workspace_startkleen',authorName:'Santera AI',messageType:'assistant',body:'Grounded answer',sourceContext:'10 facilities'})})
  const response=await onRequestPost({request,env:{DB}});const body=await response.json()
  assert.equal(response.status,201);assert.equal(body.ok,true)
  assert.ok(DB.calls.some(call=>/INSERT INTO ai_workspace_messages/.test(call.sql)))
  assert.ok(DB.calls.some(call=>/UPDATE ai_workspaces/.test(call.sql)))
})
