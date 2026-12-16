import type { Application } from '@pritzlaff/nano-core'
import { app, book, type BookClient } from './pod'

type Target = { app: Application; runtime: string; pod: string }
class ContactsView extends HTMLElement {
  #target?: Target
  #subscription?: AsyncIterator<Awaited<ReturnType<BookClient['list']>>>
  #root = this.attachShadow({ mode: 'open' })
  get target() { return this.#target }
  set target(value: Target | undefined) { this.#target = value; this.#connect() }
  connectedCallback() { this.#connect() }
  disconnectedCallback() { this.#stop() }

  #stop() {
    void this.#subscription?.return?.()
    this.#subscription = undefined
  }

  #connect() {
    this.#stop()
    const target = this.#target
    if (!target || !this.isConnected) { this.#render([]); return }
    const client = target.app.runtime(target.runtime).get(book.interface, { pod: target.pod })
    const sub = this.#subscription = client.changed()[Symbol.asyncIterator]()
    const refresh = async () => {
      const rows = await client.list()
      if (this.#subscription === sub) this.#render(rows)
    }
    void (async () => {
      await refresh()
      while (this.#subscription === sub && !(await sub.next()).done) await refresh()
    })().catch(() => {
      if (this.#subscription === sub) this.#root.textContent = 'Unable to read contacts.'
    })
  }

  #render(rows: Awaited<ReturnType<BookClient['list']>>) {
    this.#root.innerHTML = `<style>
      :host { display:block; font:15px/1.5 system-ui; color:CanvasText; background:Canvas; padding:1rem }
      h2 { font-size:1.2rem; margin:0 0 .8rem } input { box-sizing:border-box; font:inherit; padding:.45rem; width:100% }
      ul { padding:0; list-style:none } li { border-top:1px solid #8885; padding:.75rem 0 }
      code { display:block; opacity:.75; overflow-wrap:anywhere }
    </style><h2>Contacts</h2><input type="search" placeholder="Find a contact" aria-label="Find a contact"><ul></ul>`
    const input = this.#root.querySelector('input')!
    const list = this.#root.querySelector('ul')!
    const filter = () => {
      list.replaceChildren()
      for (const { label, profile } of rows) {
        if (!label.includes(input.value.trim().toLowerCase())) continue
        const item = document.createElement('li')
        const code = document.createElement('code')
        code.textContent = profile
        item.append(label, code)
        list.append(item)
      }
      if (!list.childElementCount) list.textContent = rows.length ? 'No matches.' : 'No contacts shared yet.'
    }
    input.oninput = filter
    filter()
  }
}
export default app.provider
export const views = { 'contacts/book': 'mychain-contacts' }
if (!customElements.get('mychain-contacts')) customElements.define('mychain-contacts', ContactsView)
