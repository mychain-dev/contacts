import './book-view'
import { app } from './provider'

const client = await app.deploy()
const rows = JSON.parse(document.querySelector('#rows')!.textContent!)
await client.book.display(rows)
const view = document.createElement('mychain-contacts')
Object.assign(view, { target: { app: client.app, runtime: 'main', pod: 'book' } })
document.body.append(view)
