import { expect, test } from 'bun:test'
import { zeroHash } from 'viem'
import { book, displayBook } from './pod'

test('a pod receives just the shared labels and replica addresses', async () => {
  const pod = await book.deploy()
  try {
    const entry = { label: 'mum', profile: '0x1111111111111111111111111111111111111111' } as const
    const reader = { list: async () => [{ ...entry, number: 0, hash: zeroHash, source: 'private' }] }
    await displayBook(pod, reader)
    expect(await pod.list()).toEqual([entry])
    await expect(pod.display([{ ...entry, label: 'not valid' }])).rejects.toThrow()
    await expect(pod.display([{ ...entry, profile: 'a'.repeat(42) }])).rejects.toThrow()
    expect(await pod.list()).toEqual([entry])
    await displayBook(pod, { list: async () => [] })
    expect(await pod.list()).toEqual([])
  } finally { await pod.app.close() }
})
