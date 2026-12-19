import { buildProvider } from '@mychain/dapp/build'
import { join } from 'node:path'

await buildProvider(import.meta.dir, 'contacts', [join(import.meta.dir, 'dist')])
