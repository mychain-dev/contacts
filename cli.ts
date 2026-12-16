import { Contacts } from '@mychain/contacts'
import { connect } from '@mychain/sdk/auth'
import { privateKeyToAccount } from 'viem/accounts'
import { page } from './view'

const usage = 'bun cli.ts <chain-uri> install|list|html|follow <label> <profile-uri>|unfollow <label>'
const [uri, action, ...args] = Bun.argv.slice(2)
const arity = new Map([['install', 0], ['list', 0], ['html', 0], ['follow', 2], ['unfollow', 1]])
if (!uri || !action || arity.get(action) !== args.length) throw Error(usage)
const key = process.env.D8A_KEY
if (!key || !/^0x[\da-f]{64}$/i.test(key)) throw Error('Set D8A_KEY to the local account key')
const connection = await connect(uri, { signer: privateKeyToAccount(key as `0x${string}`) })
try {
  if (!connection.contracts) throw Error('Expected a signed HTTP chain')
  const chain = await connection.contracts()
  if (action === 'html' || action === 'list') {
    const reader = await Contacts.read(chain)
    console.log(action === 'html' ? await page(reader) : JSON.stringify(await reader.list()))
  } else if (action === 'install') {
    console.log(JSON.stringify({ address: (await Contacts.install(chain)).address }))
  } else {
    const book = await Contacts.open(chain)
    if (action === 'follow') console.log(JSON.stringify(await book.follow(args[0]!, args[1]!)))
    else {
      await book.unfollow(args[0]!)
      console.log(JSON.stringify({ unfollowed: args[0] }))
    }
  }
} finally { connection.close() }
