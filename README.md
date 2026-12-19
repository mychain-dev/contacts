# Contacts

Run `bun run start` here for the [interactive network](NETWORK.md). The four
views share one contract-backed selection. The book pod and CLI below
provide the private address book. Importing a contact into the network
shares only its chosen name and profile address.

## Try Contacts locally

From the MyChain platform checkout, run `make apps-install` with Bun 1.3.13. Use a fresh directory for
each scenario. The optional last argument is Alice's port. Bob uses the next
one. Keep Alice's port stable across restarts.

```sh
bun packages/d8a/scripts/install-contacts.ts /tmp/mychain-contacts 8790
```

The generated SUMMARY.md gives the two listener commands. The operator keys
are test credentials under each actor's .d8a directory. The laptop is a
device key on Alice's identity. Alice and Bob have separate persisted chains.
The in-memory vaults and optional Counter fixture are ephemeral.

With the listeners running, in a third terminal from the repository root:

```sh
repo="$PWD"
cd /tmp/mychain-contacts/bob
export D8A_KEY="$(cat .d8a/scenario.key)"
contacts() { bun "$repo/packages/d8a/src/main.ts" contacts "$@"; }
contacts list
contacts follow mum http://127.0.0.1:8790/u/alice
contacts get mum
contacts sync mum
contacts list --json | bun "$repo/workspace/contacts/view.ts" > contacts.html
```

Open contacts.html locally. This offline snapshot includes only labels and
replica addresses. Regenerate it to refresh. Stop Alice and try listing again.
Restart her on the same port to sync. Use `contacts unfollow mum` to remove
the row. A fresh hosted root can run `contacts install` before its first follow.

## Standalone CLI

Run these commands in the exported Contacts directory with Bob's listener
running. Replace the port with Bob's port from the scenario. With a
different account, use a signer authorized for the target chain.

```sh
bun install
export D8A_KEY="$(cat /tmp/mychain-contacts/bob/.d8a/scenario.key)"
uri=http://127.0.0.1:8791/chains/root
bun cli.ts "$uri" list
bun cli.ts "$uri" html > contacts.html
```

The CLI uses public package exports. The `install`, `follow <label> <profile-uri>`
and `unfollow <label>` commands change the chain. Only the labels and replica
addresses are included in the HTML snapshot.

## Nano host

`bun run build` emits dist/nano.json and module.js.
The host provides nano-core and typebox via its import map. The deployment
starts empty. An authorised host calls `displayBook(client, reader)` from
pod.ts with a client for the book pod and the result of `Contacts.read(chain)`.
Only the projected rows enter the pod. Call it again to refresh, or display an
empty list to clear the view. The view has no chain signer or write operations.
