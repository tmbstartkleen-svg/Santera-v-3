import test from 'node:test'
import assert from 'node:assert/strict'
import {subscriptionExpiration} from './subscriptions.js'
test('subscription renewal requests a conservative 24-hour lifetime',()=>assert.equal(subscriptionExpiration(0),'1970-01-02T00:00:00.000Z'))
