import {sha256Url} from '../../_lib/microsoft.js'

const ORG='startkleen'
const now=()=>new Date().toISOString()
const makeId=prefix=>`${prefix}_${crypto.randomUUID()}`
const validation=request=>{const token=new URL(request.url).searchParams.get('validationToken');return token?new Response(token,{status:200,headers:{'content-type':'text/plain;charset=UTF-8','Cache-Control':'no-store'}}):null}

export async function clientStateMatches(value,expectedHash){if(!value||!expectedHash)return false;const actual=await sha256Url(value);if(actual.length!==expectedHash.length)return false;let difference=0;for(let i=0;i<actual.length;i++)difference|=actual.charCodeAt(i)^expectedHash.charCodeAt(i);return difference===0}
export function notificationReviewStatus(notification,linkedQueue){if(notification.lifecycleEvent)return'Lifecycle action required';return linkedQueue?'Conflict review':'Unlinked change'}
export async function onRequestGet({request}){return validation(request)||new Response('Microsoft webhook endpoint',{status:200,headers:{'content-type':'text/plain'}})}

export async function onRequestPost({request,env}){
 const challenge=validation(request);if(challenge)return challenge
 if(!env.DB)return new Response(null,{status:202})
 const body=await request.json().catch(()=>({})),notifications=Array.isArray(body.value)?body.value:[]
 for(const item of notifications){
  const providerId=String(item.subscriptionId||''),subscription=await env.DB.prepare(`SELECT * FROM microsoft_webhook_subscriptions WHERE organization_id=? AND provider_subscription_id=?`).bind(ORG,providerId).first()
  if(!subscription||!await clientStateMatches(item.clientState,subscription.client_state_hash))continue
  const timestamp=now(),notificationId=makeId('ms_notification'),resourceId=String(item.resourceData?.id||String(item.resource||'').split('/').filter(Boolean).at(-1)||''),linked=resourceId?await env.DB.prepare(`SELECT * FROM microsoft_sync_queue WHERE organization_id=? AND external_object_id=? ORDER BY updated_at DESC LIMIT 1`).bind(ORG,resourceId).first():null,reviewStatus=notificationReviewStatus(item,linked),lifecycle=String(item.lifecycleEvent||''),changeType=String(item.changeType||'')
  await env.DB.batch([
   env.DB.prepare(`INSERT INTO microsoft_change_notifications (id,organization_id,subscription_id,provider_subscription_id,tenant_id,change_type,lifecycle_event,resource,resource_id,resource_data_json,review_status,received_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?,?,?)`).bind(notificationId,subscription.id,providerId,String(item.tenantId||''),changeType,lifecycle,String(item.resource||''),resourceId,JSON.stringify(item.resourceData||{}),reviewStatus,timestamp),
   env.DB.prepare(`UPDATE microsoft_webhook_subscriptions SET last_notification_at=?,status=?,error_message=?,updated_at=? WHERE id=?`).bind(timestamp,lifecycle==='subscriptionRemoved'?'Removed':lifecycle==='reauthorizationRequired'?'Reauthorization required':lifecycle==='missed'?'Missed changes':subscription.status,lifecycle?`Lifecycle event: ${lifecycle}`:'',timestamp,subscription.id),
  ])
  if(lifecycle)await env.DB.prepare(`UPDATE microsoft_delta_checkpoints SET status='Full resync required',error_message=?,next_scheduled_at=?,updated_at=? WHERE organization_id=? AND service_key=?`).bind(`Microsoft lifecycle event: ${lifecycle}`,timestamp,timestamp,ORG,subscription.service_key).run()
  if(linked)await env.DB.prepare(`INSERT INTO microsoft_sync_conflicts (id,organization_id,notification_id,queue_item_id,source_entity_type,source_entity_id,source_title,provider_object_id,change_type,local_snapshot_json,provider_change_json,status,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?,?,'Open',?,?)`).bind(makeId('ms_conflict'),notificationId,linked.id,linked.source_entity_type,linked.source_entity_id,linked.source_title,resourceId,changeType||lifecycle,linked.payload_json||'{}',JSON.stringify(item.resourceData||{}),timestamp,timestamp).run()
 }
 return new Response(null,{status:202,headers:{'Cache-Control':'no-store'}})
}
