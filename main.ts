import { mychain } from '@mychain/sdk'
import '@mychain/sdk/local'
import { compose } from './pods'
import { fromContact, emptyProfile, openNetwork, type Directory, type Entity } from './network'
import type { ContactGraph } from './ui/view'
import './ui/view'
import { save, load, forget } from './offline'

const get = (id: string) => document.getElementById(id)!
const map = document.querySelector('mychain-contact-graph') as ContactGraph
let chainURI = new URL(location.href).searchParams.get('chainURI') ?? 'memory:'
const memory = chainURI === 'memory:'
const wallet = get('wallet') as HTMLInputElement
let runtime: Awaited<ReturnType<ReturnType<typeof compose>['deploy']>> | undefined
let source: Directory | undefined
let stop: (() => void) | undefined
let dispose: (() => Promise<void>) | undefined
let generation = 0
function error(e: unknown) { get('error').textContent = e instanceof Error ? e.message : String(e) }
function show(status: string) {
  get('status').textContent = status
  const mode = get('mode') as HTMLAnchorElement
  mode.textContent = memory ? 'Use wallet' : 'Try demo'
  mode.href = memory ? '?chainURI=wallet:' : '?chainURI=memory:'
  get('add').hidden = get('save').hidden = !source
  get('switch').hidden = !runtime
  get('connect').hidden = !!runtime
  wallet.hidden = memory
  get('open').hidden = false
  get('open').textContent = memory ? 'Start demo' : 'Connect wallet'
}
function disconnect(reason = 'Disconnected') {
  generation++
  stop?.(); stop = undefined
  map.bind()
  get('error').textContent = ''
  form.reset()
  field('parent').replaceChildren()
  contacts.replaceChildren()
  document.querySelectorAll('dialog').forEach(dialog => dialog.close())
  void runtime?.app.close(); runtime = undefined
  source?.close(); source = undefined
  void dispose?.(); dispose = undefined
  show(reason)
}
async function open(offline?: string) {
  disconnect('Opening ' + chainURI)
  const token = generation
  const current = () => token === generation
  get('error').textContent = ''
  get('open').hidden = true
  try {
    let data: Entity[] = []
    let directory: Directory | undefined
    if (offline !== undefined) data = await load(chainURI, offline)
    else if (memory) {
      const r = await mychain().local({ wasm: new Uint8Array(await (await fetch('./revm.wasm')).arrayBuffer()) })
      if (r.status !== 'running') throw Error(r.reason)
      if (!current()) return r.node.close()
      dispose = () => r.node.close()
      directory = await openNetwork(r.node)
      for (const [name, kind, parent] of [['Studio', 'group', 0], ['Alice', 'person', 1], ['Bob', 'person', 1],
        ['Design', 'group', 1], ['Tablet', 'device', 2], ['Mina', 'person', 4]] as const)
        await directory.create({ name, kind, parent, profile: emptyProfile })
    } else {
      const url = new URL(wallet.value)
      if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) throw Error('Use a trusted HTTPS wallet')
      directory = await openNetwork(url.href, { chainURI: chainURI === 'wallet:' ? undefined : chainURI })
      if (current() && chainURI === 'wallet:') {
        chainURI = directory.uri
        const bookmark = new URL(location.href)
        bookmark.searchParams.set('chainURI', chainURI)
        history.replaceState(null, '', bookmark)
      }
    }
    if (!current()) return directory?.close()
    source = directory
    const deployed = await compose(directory).deploy()
    if (!current()) return deployed.app.close()
    runtime = deployed
    const { graph } = deployed
    map.bind(graph, !!source)
    const fail = (e: unknown) => { if (current()) { disconnect('Connection closed'); error(e) } }
    if (directory) {
      show((memory ? 'In-memory demo' : directory.access + ' · ' + chainURI) + ' · ' + directory.address)
      stop = directory.changes.subscribe(rows => { void graph.display(rows).catch(fail) }, fail)
    } else {
      await graph.display(data)
      if (current()) show('Offline · read only · ' + chainURI)
    }
  } catch (e) {
    if (current()) { disconnect(); error(offline === undefined ? e : 'Could not unlock this offline copy') }
  }
}
const dialog = document.querySelector('dialog')!
const form = dialog.querySelector('form')!
const field = (key: string) => form.elements.namedItem(key) as HTMLInputElement
const file = get('book') as HTMLInputElement
const contacts = get('contact') as HTMLSelectElement
file.onchange = async () => {
  const book = file.files?.[0]
  contacts.replaceChildren(new Option('Select a contact', ''))
  if (!book) return
  try {
    if (book.size > 1000000) throw Error()
    const records = JSON.parse(await book.text())
    if (book !== file.files?.[0]) return
    if (!Array.isArray(records) || !records.every(r => typeof r?.label === 'string' && /^[a-z0-9-]{1,32}$/.test(r.label)
      && typeof r.profile === 'string' && /^0x[0-9a-fA-F]{40}$/.test(r.profile))) throw Error()
    for (const { label, profile } of records) contacts.add(new Option(label, profile))
  } catch { contacts.replaceChildren(new Option('Invalid Contacts export', '')) }
}
contacts.onchange = () => {
  if (!contacts.value) return
  const input = fromContact({ label: contacts.selectedOptions[0].text, profile: contacts.value as `0x${string}` })
  field('title').value = input.name
  field('profile').value = input.profile
  field('kind').value = input.kind
}
dialog.onclose = () => { file.value = ''; contacts.replaceChildren(); form.reset(); form.onsubmit = null }
async function edit(row?: Entity) {
  const graph = runtime!.graph
  const { rows, focus } = await graph.list()
  if (graph !== runtime?.graph) return
  get('import').hidden = !!row
  const parent = field('parent')
  parent.replaceChildren(new Option('No parent', '0'), ...rows.filter(n => n.id !== row?.id).map(n => new Option(n.name, String(n.id))))
  parent.value = String(row?.parent ?? focus)
  field('title').value = row?.name ?? ''
  field('kind').value = row?.kind ?? 'person'
  field('profile').value = row && row.profile !== emptyProfile ? row.profile : ''
  form.onsubmit = e => {
    e.preventDefault()
    const data = { name: field('title').value, kind: field('kind').value as Entity['kind'], parent: Number(parent.value), profile: field('profile').value || emptyProfile }
    dialog.close()
    get('error').textContent = ''
    void (row ? graph.update({ ...data, id: row.id }) : graph.create(data)).catch(error)
  }
  dialog.showModal()
}
map.edit = edit
map.onRemove = row => { if (confirm('Delete ' + row.name + '?')) void runtime!.graph.remove(row.id).catch(error) }
get('cancel').onclick = () => dialog.close()
get('add').onclick = () => void edit()
window.addEventListener('pagehide', () => disconnect())
get('switch').onclick = () => disconnect()
get('open').onclick = () => void open()
const modal = get('password') as HTMLDialogElement
const pwd = modal.querySelector('input')!
modal.onclose = () => { pwd.value = ''; modal.querySelector('form')!.onsubmit = null }
modal.querySelector('button')!.onclick = () => modal.close()
function password(run: (value: string) => Promise<unknown>) {
  pwd.value = ''
  modal.querySelector('form')!.onsubmit = e => {
    e.preventDefault(); modal.close()
    void run(pwd.value).catch(error)
    pwd.value = ''
  }
  modal.showModal()
}
get('save').onclick = () => password(async value => {
  const d = source!
  await save(d, await d.list(), value)
  if (d === source) show('Encrypted copy saved · ' + chainURI)
})
get('load').onclick = () => password(open)
get('forget').onclick = () => { forget(chainURI); if (!source) disconnect('Offline copy removed') }
show('Choose a trusted wallet for ' + chainURI)
if (memory) void open()
