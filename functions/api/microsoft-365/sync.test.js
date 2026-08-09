import test from 'node:test'
import assert from 'node:assert/strict'
import {buildGraphRequest} from './sync.js'
const item=(service,payload={})=>({target_service:service,source_entity_type:'work_item',source_entity_id:'work_1',source_title:'Verify sanitation release',payload_json:JSON.stringify({title:'Verify sanitation release',description:'Review the pre-op record.',due:'2026-08-10T15:00:00Z',...payload})})
test('Teams adapter creates a calendar-backed online meeting',()=>{const request=buildGraphRequest(item('teams'),{});assert.equal(request.url,'/me/events');assert.equal(request.body.isOnlineMeeting,true);assert.equal(request.body.onlineMeetingProvider,'teamsForBusiness')})
test('Outlook mail adapter creates a draft rather than sending',()=>{const request=buildGraphRequest(item('outlook_mail',{assignee:'owner@example.com'}),{});assert.equal(request.url,'/me/messages');assert.equal(request.method,'POST');assert.equal(request.body.toRecipients[0].emailAddress.address,'owner@example.com')})
test('Planner adapter refuses to run without a configured plan',()=>assert.throws(()=>buildGraphRequest(item('planner'),{}),/plan ID is required/))
test('Calendar adapter updates a linked event instead of creating a duplicate',()=>{const request=buildGraphRequest({...item('outlook_calendar'),external_object_id:'event-1'},{});assert.equal(request.method,'PATCH');assert.equal(request.url,'/me/events/event-1')})
