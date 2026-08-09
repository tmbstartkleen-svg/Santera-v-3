const encoder=new TextEncoder(),decoder=new TextDecoder()
const bytesToBase64=bytes=>{let value='';for(const byte of bytes)value+=String.fromCharCode(byte);return btoa(value)}
const base64ToBytes=value=>Uint8Array.from(atob(value),char=>char.charCodeAt(0))
export const base64Url=bytes=>bytesToBase64(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export const randomUrlToken=(length=48)=>base64Url(crypto.getRandomValues(new Uint8Array(length)))
export async function sha256Url(value){return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(String(value))))) }
async function encryptionKey(secret){if(String(secret||'').length<32)throw new Error('MICROSOFT_TOKEN_ENCRYPTION_KEY must contain at least 32 characters.');const digest=await crypto.subtle.digest('SHA-256',encoder.encode(secret));return crypto.subtle.importKey('raw',digest,{name:'AES-GCM'},false,['encrypt','decrypt'])}
export async function encryptTokenBundle(bundle,secret){const iv=crypto.getRandomValues(new Uint8Array(12)),key=await encryptionKey(secret),encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(bundle)));return{ciphertext:bytesToBase64(new Uint8Array(encrypted)),iv:bytesToBase64(iv)}}
export async function decryptTokenBundle(ciphertext,iv,secret){const key=await encryptionKey(secret),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:base64ToBytes(iv)},key,base64ToBytes(ciphertext));return JSON.parse(decoder.decode(plain))}
export function tokenExpiry(seconds,from=Date.now()){return new Date(from+Math.max(0,Number(seconds||0))*1000).toISOString()}
export function microsoftRuntimeReady(env={}){return Boolean(env.MICROSOFT_CLIENT_ID&&env.MICROSOFT_TENANT_ID&&env.MICROSOFT_CLIENT_SECRET&&env.MICROSOFT_TOKEN_ENCRYPTION_KEY)}
