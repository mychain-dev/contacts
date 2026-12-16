import { page } from './view'
import { zeroHash } from 'viem'

const html = await page({ list: async () => ['alice', 'bob', 'carol'].map((label, i) => ({
  label, profile: ('0x' + String(i + 1).repeat(40)) as `0x${string}`, source: '', number: 0, hash: zeroHash,
})) })
await Bun.write('dist/index.html', html
  .replace('<html lang="en">', '<html lang="en"><head>')
  .replace('<body>', '</head><body><nav style="display:flex;align-items:center;justify-content:space-between;padding:0 1rem;font:14px system-ui"><span>MyChain · Sample address book</span></nav>'))
