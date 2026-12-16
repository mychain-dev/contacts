// d8a contacts list --json | bun examples/contacts/view.ts > contacts.html
// Generate an offline page. No signer, source URL or connection to a node in the browser.
import { join } from 'node:path'
import { book, displayBook } from './pod'

export async function page(reader: Parameters<typeof displayBook>[1]) {
  const client = await book.deploy()
  try {
    await displayBook(client, reader)
    const rows = JSON.stringify(await client.list()).replaceAll('<', '\\u003c')
    const result = await Bun.build({ entrypoints: [join(import.meta.dir, 'standalone.ts')], target: 'browser', minify: true })
    if (!result.success) throw new AggregateError(result.logs)
    const script = (await result.outputs[0]!.text()).replace(/<\/script/gi, '<\\/script')
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Contacts</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{max-width:36rem;margin:3rem auto;color-scheme:light dark;background:Canvas}</style>
<body><script type="application/json" id="rows">${rows}</script><script type="module">${script}</script></body></html>`
  } finally { await client.app.close() }
}

if (import.meta.main) {
  const rows = JSON.parse(await Bun.stdin.text())
  if (!Array.isArray(rows)) throw new Error('Expected d8a contacts list --json')
  console.log(await page({ list: async () => rows }))
}
