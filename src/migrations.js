/**
 * The ordered schema migrations of a Y.Doc (contract §2.4). Step N takes a
 * state from version N to N + 1; there is one step for every version below
 * SCHEMA_VERSION.
 */
const { SCHEMA_VERSION, readSchemaVersion, writeSchemaVersion } = require('./schema-version');
const { normalizeYDoc } = require('./normalize-ydoc');
const { codeBlocksToDiagrams } = require('./code-block-diagrams');

const MIGRATIONS = Object.freeze([
	Object.freeze({ from: 0, description: 'give every block a unique block id', run: (ydoc) => normalizeYDoc(ydoc) }),
	Object.freeze({
		from: 1,
		description: 'turn code blocks in a diagram language (mermaid) into diagram blocks',
		run: (ydoc) => codeBlocksToDiagrams(ydoc)
	})
]);

/**
 * This function brings a Y.Doc up to SCHEMA_VERSION: it runs every step from
 * the stored version up, in one Yjs transaction, and stores the new version.
 * A Yjs transaction does not roll back: if a step throws after another step
 * wrote, those writes stay and the version is not stored, so the caller
 * discards the Y.Doc (each step is idempotent, so a new load can migrate
 * again).
 * A state at SCHEMA_VERSION is not written. A state above it (written by a
 * newer schema) is left untouched and reported as `too_new`.
 *
 * @method migrate
 * @param {Y.Doc} ydoc
 * @returns {{status: String, from: Number, to: Number}} status `current`, `migrated` or `too_new`
 * @throws {Error} When the stored version is invalid
 * @public
 */
function migrate(ydoc) {
	const from = readSchemaVersion(ydoc);
	if (from > SCHEMA_VERSION) {
		return { status: 'too_new', from, to: from };
	}
	if (from === SCHEMA_VERSION) {
		return { status: 'current', from, to: from };
	}
	ydoc.transact(() => {
		for (const step of MIGRATIONS.filter((candidate) => candidate.from >= from)) {
			step.run(ydoc);
		}
		writeSchemaVersion(ydoc, SCHEMA_VERSION);
	});
	return { status: 'migrated', from, to: SCHEMA_VERSION };
}

module.exports = { MIGRATIONS, migrate };
