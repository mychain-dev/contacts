import { join } from 'node:path'
import { app } from './pod'

const outdir = join(import.meta.dir, 'dist')
const result = await Bun.build({
  entrypoints: [join(import.meta.dir, 'module.ts')], outdir, target: 'browser', format: 'esm',
  external: ['@pritzlaff/nano-core', 'typebox'],
})
if (!result.success) throw new AggregateError(result.logs)
await Bun.write(join(outdir, 'nano.json'), JSON.stringify({ ...app.deployment, modules: { contacts: './module.js' } }, null, 2) + '\n')
