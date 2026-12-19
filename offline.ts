import { memoryStorage } from '@mychain/browser'
import { collections } from '@mychain/store'
import type { Entity } from './network'

type Scope = { uri: string; address: string; key: string }
const text = new TextEncoder()
// Keep existing encrypted offline copies readable after the app consolidation.
const slot = (uri: string) => 'contact-network.v1/' + uri
async function cipher(password: string, salt: Uint8Array<ArrayBuffer>) {
  const secret = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, secret,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
function records(db: Awaited<ReturnType<typeof memoryStorage>>, scope: Scope) {
  return collections(db.sql).namespace(scope.uri).namespace(scope.key).namespace(scope.address).collection<Entity[]>('network')
}
// One explicitly saved, encrypted snapshot per URI. No wallet secrets or session tokens.
export async function save({ uri, address, key }: Scope, rows: Entity[], password: string) {
  const db = await memoryStorage()
  try {
    const scope = { uri, address, key }
    records(db, scope).put('entities', rows)
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(JSON.stringify(scope)) },
      await cipher(password, salt), new Uint8Array(db.export()))
    localStorage.setItem(slot(uri), JSON.stringify({ scope, salt: [...salt], iv: [...iv], bytes: [...new Uint8Array(bytes)] }))
  } finally { db.close() }
}
export async function load(uri: string, password: string) {
  const snapshot = localStorage.getItem(slot(uri))
  if (!snapshot) throw Error('No offline copy for this chain')
  const { scope, salt, iv, bytes } = JSON.parse(snapshot)
  if (scope.uri !== uri) throw Error('Wrong chain')
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv), additionalData: text.encode(JSON.stringify(scope)) },
    await cipher(password, new Uint8Array(salt)), new Uint8Array(bytes))
  const db = await memoryStorage(new Uint8Array(data))
  try { return records(db, scope).get('entities')! } finally { db.close() }
}
export const forget = (uri: string) => localStorage.removeItem(slot(uri))
