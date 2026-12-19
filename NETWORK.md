# Who belongs to this network?

Run `bun run start` in the standalone checkout or use the following command from the platform root after `bun install && make apps-install`. The views in `ui/` adapt [network](https://github.com/aaronp/network/tree/24d0c173500ffec3a0165761885a14f5f51d92e3) to live contract rows. The parent relationship supplies each edge.

```sh
bun workspace/contacts/serve.ts
```

Open [the demo](http://127.0.0.1:5193/). Select Alice, then her tablet. Switch between Network, List, Hierarchy and Tree to inspect the same selection. Add a person under Studio, move them to Design with Edit, then delete them. A fresh page starts a fresh in-memory EVM.

## Keep a network in a wallet

1. In a second terminal run `make wallet`. Choose **Use wallet** in the demo and enter `http://localhost:5181` as the trusted wallet.
2. Choose **Connect wallet**. Try Deny first. Connect again, select Create a chain and approve. Keep the wallet window open.
3. Add an entity. Bookmark the resulting page URL. Open that bookmark, enter the same wallet URL and approve the preselected chain. Check that the entities return.
4. **Disconnect** clears the live views. Choose a fresh chain via [Use wallet](http://127.0.0.1:5193/?chainURI=wallet:) to start another network.

| Query value for `chainURI` | Host |
| --- | --- |
| Missing or `memory:` | Disposable local demo with test accounts |
| `wallet:` | Ask the user to choose a wallet chain and replace the URL with its bookmark |
| `http://localhost:5181/#chain=<id>` | Wallet-hosted chain over a MessagePort |
| `https://node.example/chains/team` | Signed HTTP and a live field stream through a compatible wallet |

Use `new URLSearchParams({ chainURI: uri })` to encode the inner URL, including the hash. The user supplies the wallet independently. The app checks the returned destination against the bookmark. A URI identifies a location. It grants no rights and does not pin a history or a specific contract. The wallet chooses the Network instance. The bundled simple wallet serves its own chains. For a remote service use a wallet that grants its HTTP chain, as in the [host fixture](https://github.com/aaronp/mychain.dev/blob/master/scripts/contact-network.ts).

## Bring a contact

Follow the [Contacts installation](README.md). In Bob's terminal run `contacts list --json > book.json`. Choose **Add entity → Choose from Contacts JSON** and pick the file. Select one entry and review its name, local replica address and parent. Saving publishes those fields to network readers. Keep the export private because it includes source URLs. A replica address is meaningful on the originating book's chain. Importing is a one-time copy. It never follows, syncs or changes a contact's permissions.

## Compose the views

[Network.sol](Network.sol) stores up to 128 entities per directory. IDs increase across deletions. Each entity has at most one parent. Cycles, missing parents and deletion of a parent with children revert. Group membership here describes an organisation and carries no ACL authority. Access depends on host policy. Use only test data on open hosts.

[openNetwork](network.ts) requests four contract methods through `MyChain.auth`. Its `changes` stream delivers current snapshots and may coalesce intermediate blocks. The UI needs no block history. Enforced sessions use `watchSession` to close a silent subscription when the session expires, is revoked or fails verification. The server checks each operation.

```ts
import { compose } from './pods'
import { openNetwork } from './network'

const directory = await openNetwork(wallet, { chainURI })
const runtime = await compose(directory).deploy()
const stop = directory.changes.subscribe(rows => { void runtime.graph.display(rows) })
const view = document.querySelector('mychain-contact-graph')
view.bind(runtime.graph)

// An embedding application can also supply IDs through another pod's events.
const selected = runtime.graph.selected()[Symbol.asyncIterator]()
// On teardown
await selected.return?.()
view.bind()
stop()
await runtime.app.close()
directory.close()
```

[The Nano interface](pods.ts) exposes list, read, create, update, remove, select and focus. The built-in connection is `graph.events.selected.andThen(graph.actions.focus)`. Wire another pod's numeric entity IDs to the same action. Calling focus updates the selected view without emitting selected again. The host supplies snapshots via display. A deployment without a writer is read only. Give the writer only to trusted pods.

**Save offline copy** takes a manual snapshot into a private SQL collection scoped by URI, session key and contract. The browser keeps one encrypted copy per URI on this origin. Open it with the passphrase after restarting the UI, even if the chain is down. The UI assets still need to be available. A passphrase holder retains access after revocation. **Forget copy** deletes the saved snapshot. This example uses device storage and has no automatic replication or recovery service.

## Verify

Run from the MyChain platform checkout.

```sh
bun --no-env-file test workspace/contacts/network.test.ts
bun --no-env-file test workspace/contacts/network.e2e.test.ts
bun --no-env-file test examples/simple-wallet/contact-network.e2e.test.ts
bun --no-env-file test packages/d8a/test/pack.e2e.test.ts
make e2e-bun
make e2e-node
```

The packaging test installs this project's declared dependencies in a fresh folder, typechecks, runs its domain tests and builds the browser assets. Both host suites run the same CRUD, field stream and active revocation assertions. The Worker runs locally. Regenerate the contract binding with `bun workspace/contacts/generate.ts` after editing Solidity. Use `bun run --cwd workspace/contacts build` for static files in `dist/`.
