import { createRoot } from 'react-dom/client'
import type { Application } from '@pritzlaff/nano-core'
import type { Entity } from '../network'
import { emptyProfile } from '../profile'
import { directory, type Client } from '../pods'
import { App } from './App'
import type { NetworkData } from './graph'
import css from '../dist/contacts.css' with { type: 'text' }

type Target = { app: Application; runtime: string; pod: string }
const graph = directory().interface

function network(rows: Entity[]): NetworkData {
  const ids = new Set(rows.map(row => row.id))
  const root = rows.find(row => !ids.has(row.parent)) ?? rows[0]!
  return {
    rootId: String(root.id),
    nodes: rows.map(({ id, name, kind, parent }) => ({
      id: String(id), name, kind, parentId: ids.has(parent) ? String(parent) : null,
    })),
    edges: rows.filter(row => ids.has(row.parent)).map(row => ({
      from: String(row.parent), to: String(row.id), kind: 'association',
    })),
  }
}

/** One view for the wallet-backed editor and read-only Nano imports. */
export class ContactGraph extends HTMLElement {
  #target?: Target
  #stop?: () => void
  #shadow = this.attachShadow({ mode: 'open' })
  edit?: (row: Entity) => void
  onRemove?: (row: Entity) => void
  get target() { return this.#target }
  set target(value: Target | undefined) { this.#target = value; this.connectedCallback() }
  connectedCallback() {
    const t = this.#target
    if (this.isConnected) this.bind(t?.app.runtime(t.runtime).get(graph, { pod: t.pod }))
  }
  disconnectedCallback() { this.bind() }

  bind(client?: Client, editable = false) {
    this.#stop?.()
    this.#stop = undefined
    if (!client) return
    const style = document.createElement('style')
    style.textContent = css
    const container = document.createElement('div')
    container.id = 'root'
    this.#shadow.replaceChildren(style, container)
    const root = createRoot(container)
    const changes = client.changed()[Symbol.asyncIterator]()
    let active = true
    this.#stop = () => { active = false; void changes.return?.(); root.unmount() }
    void (async () => {
      do {
        const { rows, focus } = await client.list()
        if (!active) return
        const row = rows.find(r => r.id === focus)
        if (!row) {
          root.render(<p className="p-4">{editable ? 'Add your first contact.' : 'No contacts shared yet.'}</p>)
          continue
        }
        root.render(<div className="flex h-full flex-col">
          <div className="min-h-0 flex-1">
            <App data={network(rows)} focusId={String(focus)} onSelect={id => void client.select(Number(id))} />
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t px-4 py-2 text-sm">
            <h2 className="font-semibold">{row.name}</h2>
            {row.profile !== emptyProfile && <code className="break-all">{row.profile}</code>}
            {editable && <>
              <button className="ml-auto rounded-lg border px-3 py-1" onClick={() => this.edit?.(row)}>Edit</button>
              <button className="rounded-lg border px-3 py-1" onClick={() => this.onRemove?.(row)}>Delete</button>
            </>}
          </div>
        </div>)
      } while (active && !(await changes.next()).done)
    })().catch(() => { if (active) root.render(<p>View disconnected</p>) })
  }
}
if (!customElements.get('mychain-contact-graph')) customElements.define('mychain-contact-graph', ContactGraph)
