import { loadSol } from '@mychain/daisy/plugin'
const [type] = await loadSol(import.meta.dir + '/Network.sol')
await Bun.write(import.meta.dir + '/artifact.ts', '// Generated with bun generate.ts from Network.sol\nexport default ' + JSON.stringify(type) + ' as const\n')
