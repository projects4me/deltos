# deltos

The editor schema of Projects4Me Docs, shared by the Prometheus Docs editor and the Hermes collab server so the two
never drift (Hermes D-029). The contract is Part 2 of `hermes/collab/docs/agent-intents-contract.md` (§2.1 to §2.4).

## Install

Consume it as a git dependency pinned to a tag:

```json
"dependencies": {
  "deltos": "github:projects4me/deltos#v1.1.0"
}
```

Tiptap and Yjs are **peer dependencies**, so the consumer's single copy is used (two Yjs copies break `instanceof`
checks and sync). The consumer installs them at the versions below:

| Package | Version |
|---|---|
| `@tiptap/core`, `@tiptap/html`, `@tiptap/pm`, `@tiptap/starter-kit` | 2.27.3 |
| `@tiptap/extension-link`, `-underline`, `-table`, `-table-row`, `-table-header`, `-table-cell`, `-task-list`, `-task-item` | 2.27.3 |
| `yjs` | 13.6.33 |

The pins are exact on purpose: the editor and the server must run the same schema code. The package is CommonJS
(`require('deltos')`) and runs on Node 18 and later (random bytes from `node:crypto`'s Web Crypto) and in the
browser (the `browser` field swaps in `globalThis.crypto`).

## Exports

### Schema

| Export | What it is |
|---|---|
| `editorExtensions()` | The Tiptap extensions: StarterKit (history off, Collaboration owns undo), Underline, Link, tables, task lists, the suggestion marks `suggestionInsert` / `suggestionDelete`, `proposedBlock`, `diagram` and `BlockId` |
| `EDITOR_FIELD` | `'default'`: the Y.XmlFragment that holds the editor content |
| `SUGGESTION_ATTRIBUTES` | The suggestion attributes (§2.2): `id`, `source`, `authorId`, `actedFor`, `requestId`, `reason`, `createdAt`, rendered as `data-suggestion-id` and `data-suggestion-<name in lower case>`. `ownerOnly` (boolean, default `false`) is also on marks and `proposedBlock`: `true` for a proactive suggestion that only `actedFor` may accept, reject or edit; it renders as `data-owner-only="true"` (omitted when `false`) and is parsed back |

### Rendering

| Export | What it does |
|---|---|
| `editorJson(ydoc)` | The editor fragment of a Y.Doc as ProseMirror JSON |
| `renderContent(ydoc)` | `{html, plainText}` of the editor fragment; throws when the content does not fit the schema |

### Block ids (§2.1)

| Export | What it is |
|---|---|
| `BLOCK_TYPES` | The node types with a `blockId`: `paragraph`, `heading`, `bulletList`, `orderedList`, `taskList`, `blockquote`, `codeBlock`, `diagram`, `horizontalRule`, `table`, `proposedBlock`. List items, task items, table rows and cells have none |
| `BLOCK_ID_ATTRIBUTE`, `BlockId` | The `blockId` attribute and the extension that adds it to the block types; it renders as `data-block-id` and is parsed back from it. It is not copied on a split |
| `newBlockId()` | A new id: 12 random characters `[0-9a-z]` from `crypto.getRandomValues` |
| `isBlockType(name)` | Whether a node type carries a block id |
| `blockIdRule([generate])` | The normalize rule for one pass in document order: a block keeps its id unless it has none or the id appeared earlier in the pass |
| `normalizeTransaction(tr, [generate])` | Adds the needed id changes to a ProseMirror transaction; returns whether it changed anything |
| `blockIdChanges(doc, [generate])` | The changes a ProseMirror doc needs, as `[{pos, id}]` |
| `normalizeYDoc(ydoc, [generate])` | Normalizes the editor fragment of a Y.Doc in one transaction; returns how many blocks changed. A doc that needs nothing is not written (no Yjs update) |
| `normalizeFragment(fragment, [generate])` | The same on any Y.XmlFragment of a Y.Doc |

Both forms use the same rule and block list, so the editor and the server give the same result. In the editor, the
normalize step is an `appendTransaction` plugin:

```js
const { Plugin } = require('@tiptap/pm/state');
const { normalizeTransaction } = require('deltos');

new Plugin({
  appendTransaction(transactions, oldState, newState) {
    if (!transactions.some((tr) => tr.docChanged)) return null;
    const tr = newState.tr;
    return normalizeTransaction(tr) ? tr : null;
  }
});
```

### Proposed block (§2.3)

`ProposedBlock` (`PROPOSED_BLOCK_OPS` = `insert`, `delete`) is the node `proposedBlock`: group `block`, content
`block+`, attributes `blockId`, `op` (default `insert`), `streaming` (default `false`) and the suggestion
attributes. It renders as `<section data-proposed-block data-op="…" data-block-id="…" data-suggestion-id="…" …>` and
is parsed from `section[data-proposed-block]`. Only the definition and the HTML live here: accept and reject, the
node view and the no-nesting rule (no proposed block or suggestion marks inside) belong to the editor and the
server.

### Diagram block

`Diagram` (`DIAGRAM_LANGUAGES` = `mermaid`) is the node `diagram`: a diagram kept as its source text. Group `block`,
content `text*` with no marks (like a code block), attributes `blockId` and `language` (default `mermaid`; an unknown
language reads as `mermaid`). It renders as `<pre data-type="diagram" data-block-id="…" data-language="mermaid">source</pre>`
and is parsed back from `pre[data-type="diagram"]` with its whitespace; a plain `<pre>` stays a code block.
`renderContent` puts the source in `plainText`, so search and AI read it. Only the definition and the HTML live here:
the editor renders the diagram and the collab server stores it.

### Schema version and migrations (§2.4)

| Export | What it is |
|---|---|
| `SCHEMA_VERSION` | `2` |
| `META_MAP`, `SCHEMA_VERSION_KEY` | Where the version is stored (`meta`, `schemaVersion`), for a caller that observes that key; read and write it through the functions below |
| `readSchemaVersion(ydoc)` | `meta.schemaVersion` of a Y.Doc; `0` when missing; throws on a value that is not a non-negative integer |
| `writeSchemaVersion(ydoc, version)` | Stores it (not written when unchanged) |
| `MIGRATIONS` | The ordered steps; step `N` takes a state from version `N` to `N + 1`. Step 0 → 1 normalizes block ids; step 1 → 2 turns code blocks whose `language` is `mermaid` into `diagram` blocks (language matched ignoring case and surrounding whitespace), keeping their block id and source. A code block holding anything but text is left as it is |
| `migrate(ydoc)` | Runs every step from the stored version up to `SCHEMA_VERSION` in one Yjs transaction and stores the version. Returns `{status, from, to}`: `migrated`, `current` (nothing written) or `too_new` (a state from a newer schema, left untouched; the caller refuses to load it). A Yjs transaction does not roll back: when `migrate` throws, the caller discards the Y.Doc and does not save it. Only one writer (the collab server, holding the doc) may run it: a step that replaces nodes loses concurrent edits inside them, and clients on an older schema are refused (`too_new` on their side) |

## Versioning rule

A change to what is stored in the Y.Doc (a new node or attribute whose absence old content cannot handle, a renamed
type, a changed attribute format) **raises `SCHEMA_VERSION` and adds a migration** to `MIGRATIONS`. The collab
server and Prometheus deploy the new package together. Each release is a git tag (`vMAJOR.MINOR.PATCH`) and the
consumers pin it.

## Tests

```sh
npm install
npm test
```

`package-lock.json` is not committed, as in the hermes repo: a consumer's own lockfile decides the transitive
versions, and the tests run against the same pinned direct versions as the consumers.
