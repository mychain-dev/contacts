import { contract, newKey, type Node, type WriteResult } from '@mychain/sdk'
import { MyChain, watchSession, type Wallet } from '@mychain/sdk/auth'
import type { ContactRecord } from '@mychain/contacts'
import artifact from './artifact'

export const Network = contract(artifact)
export const kinds = ['person', 'group', 'device'] as const
export type Fields = { name: string; kind: typeof kinds[number]; parent: number; profile: string }
export type Entity = Fields & { id: number }
export { emptyProfile } from './profile'
export const fromContact = ({ label, profile }: Pick<ContactRecord, 'label' | 'profile'>, parent = 0): Fields =>
  ({ name: label, profile, parent, kind: 'person' })

function args(input: Fields) {
  const name = input.name.trim()
  if (!name || new TextEncoder().encode(name).length > 96 || !/^0x[\da-f]{40}$/i.test(input.profile)) throw Error('Invalid name or profile')
  return [name, kinds.indexOf(input.kind), input.parent, input.profile as `0x${string}`] as const
}
async function mined(result: Promise<WriteResult>) {
  const r = await result
  if (r.status !== 'mined') throw Error('reason' in r ? r.reason : r.status)
}

export async function openNetwork(wallet: Wallet | string | Node, options: {
  chainURI?: string; local?: Node; key?: ReturnType<typeof newKey>; checkMs?: number
} = {}) {
  if (options.chainURI && options.chainURI !== 'memory:') {
    const url = new URL(options.chainURI)
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    const port = url.pathname === '/' && /^#chain=[a-z0-9_.-]+$/i.test(url.hash)
    const hosted = !url.hash && /\/chains\/[a-z0-9_.-]+$/i.test(url.pathname)
    if ((!local && url.protocol !== 'https:') || url.username || url.password || url.search || !(port || hosted))
      throw Error('Expected a wallet bookmark or a chain URL')
    if (port && typeof wallet === 'string' && url.origin !== new URL(wallet).origin)
      throw Error('The bookmark belongs to a different wallet')
  }
  const request = Network.request({ purpose: 'Read and edit the contact network', allow: ['entities', 'create', 'update', 'remove'] })
  const grant = await MyChain.auth(wallet, { app: { name: 'contacts' }, contracts: { network: request },
    key: options.key ?? newKey(), chain: options.chainURI, expiresIn: '1h' }, { chain: options.local })
  const client = grant.contracts.network
  const binding = grant.response.contracts.network
  const chain = binding && grant.chains[binding.chain]
  const close = () => { if (grant.fetch && 'close' in grant.fetch && typeof grant.fetch.close === 'function') grant.fetch.close() }
  if (!client || !binding || !chain || !request.allow.every(k => typeof Reflect.get(client, k) === 'function')) {
    close()
    throw Error(grant.error?.message ?? 'Network access denied')
  }
  const uri = chain.url === 'port:' ? chain.uri : chain.url === 'local:' ? 'memory:' : chain.url.replace(/\/+$/, '') + '/chains/' + chain.chain
  if (!uri || (options.chainURI && options.chainURI !== uri) ||
    (chain.url === 'port:' && (new URL(uri).hash !== '#chain=' + chain.chain ||
      (typeof wallet === 'string' && new URL(uri).origin !== new URL(wallet).origin)))) {
    close()
    throw Error('Wallet answered for a different chain')
  }
  const decode = (rows: readonly { id: number; name: string; kind: number; parent: number; profile: string }[]): Entity[] =>
    rows.map(row => ({ ...row, kind: kinds[row.kind]! })).sort((a, b) => a.id - b.id)
  const check = async () => (await grant.check())[binding.chain]!
  const changes = client.entities.watch().map(decode).distinct()
  return {
    uri, address: client.address, key: grant.key, access: chain.access, close, check,
    changes: chain.access === 'open' ? changes : watchSession(changes, check, options.checkMs),
    async list() {
      const r = await client.entities()
      if (r.status !== 'ok') throw Error(r.reason)
      return decode(r.value)
    },
    create: (value: Fields) => mined(client.create(...args(value))),
    update: (value: Entity) => mined(client.update(value.id, ...args(value))),
    remove: (id: number) => mined(client.remove(id)),
  }
}
export type Directory = Awaited<ReturnType<typeof openNetwork>>
