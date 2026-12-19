# @mychain/nano-contacts

Open **Actions → Deploy to Nano** on the app page, review the provider origin
and confirm the import. The book starts empty. Send an array of records
with a lowercase label and a profile address to `display`. Use `list` or
subscribe to `changed`. The `mychain-contacts` element renders the book.

The graph pod exposes the Network, List, Hierarchy and Tree views in
`mychain-contact-graph`. Send rows with numeric id and parent (0 for a root),
name, kind (person, group or device) and a profile address to `display`.
Use `select` to publish a selection and `focus` to receive it. Imported pods
start empty and read-only. Only the standalone app has a writer after wallet
approval or on its own disposable test chain.
