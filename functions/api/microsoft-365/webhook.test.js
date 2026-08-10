import test from 'node:test'
import assert from 'node:assert/strict'
import {clientStateMatches,notificationReviewStatus} from './webhook.js'
import {sha256Url} from '../../_lib/microsoft.js'
test('webhook client state comparison accepts only the stored secret',async()=>{const hash=await sha256Url('webhook-secret');assert.equal(await clientStateMatches('webhook-secret',hash),true);assert.equal(await clientStateMatches('wrong-secret',hash),false)})
test('linked provider changes require conflict review',()=>{assert.equal(notificationReviewStatus({changeType:'updated'},{id:'queue'}),'Conflict review');assert.equal(notificationReviewStatus({changeType:'created'},null),'Unlinked change');assert.equal(notificationReviewStatus({lifecycleEvent:'missed'},null),'Lifecycle action required')})
