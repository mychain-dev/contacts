import { join } from 'node:path'
const dir = import.meta.dir
export async function build() {
  const styles = Bun.spawn(['bun', 'run', 'styles'], { cwd: dir, stderr: 'inherit', stdout: 'ignore' })
  if (await styles.exited !== 0) throw Error('Building Contacts styles failed')
  const result = await Bun.build({ entrypoints: [join(dir, 'main.ts')], target: 'browser', conditions: ['bun'], minify: true })
  if (!result.success) throw new AggregateError(result.logs)
  const worker = await Bun.build({ entrypoints: [join(dir, 'compiler.ts')], target: 'browser', minify: true })
  if (!worker.success) throw new AggregateError(worker.logs)
  // Workspace sources refer to worker.ts. Installed packages already refer to worker.js.
  const js = (await result.outputs[0]!.text()).replaceAll('./worker.ts', './worker.js')
  return new Map<string, Blob>([
    ['/main.js', new Blob([js], { type: 'text/javascript' })],
    ['/worker.js', worker.outputs[0]!],
    ['/solc/soljson.js', Bun.file(Bun.resolveSync('solc/soljson.js', dir))],
    ['/index.html', Bun.file(join(dir, 'index.html'))],
    ['/revm.wasm', Bun.file(Bun.resolveSync('revm-wasm/revm.wasm', dir))],
    ...['sql-wasm.wasm', 'sql-wasm-browser.wasm'].map(name =>
      ['/' + name, Bun.file(Bun.resolveSync('sql.js/dist/sql-wasm.wasm', dir))] as [string, Blob]),
  ])
}
export async function serve(port = 0) {
  const files = await build()
  return Bun.serve({ hostname: '127.0.0.1', port, fetch(req) {
    const path = new URL(req.url).pathname
    const file = files.get(path === '/' ? '/index.html' : path)
    return file ? new Response(file) : new Response(null, { status: 404 })
  } })
}
if (import.meta.main) {
  if (process.argv[2] === 'build') {
    for (const [path, file] of await build()) await Bun.write((process.argv[3] ?? join(dir, 'dist')) + path, file)
  } else console.log((await serve(Number(process.env.PORT ?? 5193))).url.href)
}
