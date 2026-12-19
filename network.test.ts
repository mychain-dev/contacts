import { compose } from './pods'
import { expect, test } from 'bun:test'
import { mychain } from '@mychain/sdk'
import '@mychain/sdk/local'
import { autoApprove } from '@mychain/sdk/auth'
import { openNetwork, emptyProfile, fromContact } from './network'

test('wallet refusal, hierarchy integrity, profile links and a live snapshot', async () => {
  const r = await mychain().local()
  if (r.status !== 'running') throw Error(r.reason)
  const { node } = r
  try {
    await expect(openNetwork(autoApprove({ chain: node, decline: ['network'] }), { local: node })).rejects.toThrow()
    await expect(openNetwork(node, { chainURI: 'https://example.org/chains/other' })).rejects.toThrow('different chain')
    await expect(openNetwork(node, { chainURI: 'file:///chains/team' })).rejects.toThrow()
    const d = await openNetwork(node)
    const it = d.changes[Symbol.asyncIterator]()
    try {
      expect((await it.next()).value).toEqual([])
      await d.create({ name: 'Team', kind: 'group', parent: 0, profile: emptyProfile })
      expect((await it.next()).value[0].name).toBe('Team')
      await d.create(fromContact({ label: 'alice', profile: d.address }, 1))
      const [team, alice] = await d.list()
      expect(alice.profile).toBe(d.address)
      await expect(d.update({ ...team, parent: alice.id })).rejects.toThrow()
      await expect(d.remove(team.id)).rejects.toThrow()
      await d.update({ ...alice, name: 'Alice' })
      expect((await d.list())[1].name).toBe('Alice')
      await d.remove(alice.id)
      await d.remove(team.id)
      expect(await d.list()).toEqual([])
    } finally { await it.return?.(); d.close() }
  } finally { await node.close() }
})

test('selection connects to focus and offline mutation is refused', async () => {
  const runtime = await compose().deploy()
  try {
    const { graph } = runtime
    await graph.display([1,2].map(id => ({ id, kind: 'person', name: 'Test', profile: emptyProfile, parent: 0 })))
    await graph.select(2)
    expect((await graph.list()).focus).toBe(2)
    await expect(graph.remove(1)).rejects.toThrow()
  } finally { await runtime.app.close() }
})
