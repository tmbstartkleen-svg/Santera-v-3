import test from 'node:test'
import assert from 'node:assert/strict'
import {decryptTokenBundle,encryptTokenBundle,microsoftRuntimeReady,sha256Url,tokenExpiry} from '../../_lib/microsoft.js'

test('Microsoft token bundles round-trip through AES-GCM encryption',async()=>{const secret='a-secure-build-34-test-key-with-32-characters',bundle={access_token:'access',refresh_token:'refresh',scope:'Tasks.ReadWrite'},sealed=await encryptTokenBundle(bundle,secret);assert.notEqual(sealed.ciphertext,JSON.stringify(bundle));assert.deepEqual(await decryptTokenBundle(sealed.ciphertext,sealed.iv,secret),bundle)})
test('OAuth state hashes are deterministic without preserving the raw state',async()=>{const hash=await sha256Url('state-value');assert.equal(hash,await sha256Url('state-value'));assert.notEqual(hash,'state-value')})
test('Microsoft execution runtime requires token encryption as well as OAuth credentials',()=>{assert.equal(microsoftRuntimeReady({MICROSOFT_CLIENT_ID:'c',MICROSOFT_TENANT_ID:'t',MICROSOFT_CLIENT_SECRET:'s'}),false);assert.equal(microsoftRuntimeReady({MICROSOFT_CLIENT_ID:'c',MICROSOFT_TENANT_ID:'t',MICROSOFT_CLIENT_SECRET:'s',MICROSOFT_TOKEN_ENCRYPTION_KEY:'12345678901234567890123456789012'}),true)})
test('token expiry uses the provider lifetime',()=>assert.equal(tokenExpiry(60,0),'1970-01-01T00:01:00.000Z'))
