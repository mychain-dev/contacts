import { Nano, type Interface } from '@pritzlaff/nano-core'
import { Type } from 'typebox'
import type { Contacts } from '@mychain/contacts'

// Only the labels and addresses explicitly shared with this pod leave the host.
const entries = Type.Array(Type.Object({
  label: Type.String({ minLength: 1, maxLength: 32 }),
  profile: Type.String({ minLength: 42, maxLength: 42 }),
}))
type Entry = { label: string; profile: string }
export const book = Nano.create('contacts.Book')
  .state(() => ({ rows: [] as Entry[] }))
  .emit('changed', entries)
  .action('display', entries, Type.Null(), async (rows, { state, publish }) => {
    // Nano's sandbox accepts length bounds. Validate formats inside the action.
    if (rows.some(r => !/^[a-z0-9-]{1,32}$/.test(r.label) || !/^0x[0-9a-f]{40}$/i.test(r.profile))) throw Error('Invalid contact')
    state.rows = rows.map(({ label, profile }) => ({ label, profile }))
    await publish('changed', state.rows)
    return null
  })
  .action('list', entries, ({ state }) => state.rows)
export const app = Nano.app('contacts').use({ book })
export type BookClient = Interface.Type<typeof book.interface>

export async function displayBook(client: BookClient, reader: Pick<Awaited<ReturnType<typeof Contacts.read>>, 'list'>) {
  await client.display((await reader.list()).map(({ label, profile }) => ({ label, profile })))
}
