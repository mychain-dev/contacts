import { book } from './pod'
import { Nano, type Interface } from '@pritzlaff/nano-core'
import { Type } from 'typebox'
import type { Directory, Entity } from './network'

const id = Type.Integer({ minimum: 1, maximum: 4294967295 })
const fields = {
  name: Type.String({ minLength: 1, maxLength: 96 }),
  kind: Type.Union([Type.Literal('person'), Type.Literal('group'), Type.Literal('device')]),
  parent: Type.Integer({ minimum: 0, maximum: 4294967295 }),
  profile: Type.String({ minLength: 42, maxLength: 42 }),
}
// Keep regular expressions out of the cross-origin Nano schema.
function validate(row: { profile: string }) {
  if (!/^0x[0-9a-f]{40}$/i.test(row.profile)) throw Error('Invalid profile address')
}
export const entity = Type.Object({ id, ...fields })
const rows = Type.Array(entity, { maxItems: 128 })
const view = Type.Object({ rows, focus: Type.Integer() })
type Data = { rows: Entity[]; focus: number }
export function directory(writer?: Pick<Directory, 'create' | 'update' | 'remove'>) {
  const edit = () => { if (!writer) throw Error('Read only'); return writer }
  return Nano.create('contacts.Graph')
    .state((): Data => ({ rows: [], focus: 0 }))
    .emit('changed', view)
    .emit('selected', id)
    .action('list', view, ({ state }) => state)
    .action('read', id, Type.Union([entity, Type.Null()]), (key, { state }) => state.rows.find(v => v.id === key) ?? null)
    .action('display', rows, Type.Null(), async (next, { state, publish }) => {
      next.forEach(validate)
      state.rows = next
      if (!next.some(n => n.id === state.focus)) state.focus = next[0]?.id ?? 0
      await publish('changed', state)
      return null
    })
    .action('focus', id, Type.Null(), async (key, { state, publish }) => {
      if (!state.rows.some(n => n.id === key)) throw Error('Unknown entity')
      state.focus = key
      await publish('changed', state)
      return null
    })
    .action('select', id, Type.Null(), async (key, { state, publish }) => {
      if (!state.rows.some(n => n.id === key)) throw Error('Unknown entity')
      await publish('selected', key)
      return null
    })
    .action('create', Type.Object(fields), Type.Null(), async input => { validate(input); await edit().create(input); return null })
    .action('update', entity, Type.Null(), async input => { validate(input); await edit().update(input); return null })
    .action('remove', id, Type.Null(), async key => { await edit().remove(key); return null })
}
export type Client = Interface.Type<ReturnType<typeof directory>['interface']>
export function compose(writer?: Directory) {
  const graph = directory(writer)
  return Nano.app('contacts').use({ book, graph }).subscribe(graph.events.selected.andThen(graph.actions.focus))
}
