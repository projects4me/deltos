/**
 * Deltos: the editor schema shared by the Prometheus Docs editor and the
 * Hermes collab server (Hermes D-029, contract Part 2).
 */
const { EDITOR_FIELD } = require('./src/editor-field');
const { SUGGESTION_ATTRIBUTES } = require('./src/suggestion-attributes');
const { editorExtensions } = require('./src/schema');
const { editorJson, renderContent } = require('./src/render');
const { BLOCK_ID_ATTRIBUTE, BLOCK_TYPES, BlockId, blockIdRule, isBlockType, newBlockId } = require('./src/block-id');
const { blockIdChanges, normalizeTransaction } = require('./src/normalize-prosemirror');
const { normalizeFragment, normalizeYDoc } = require('./src/normalize-ydoc');
const { PROPOSED_BLOCK_OPS, ProposedBlock } = require('./src/proposed-block');
const { DIAGRAM_LANGUAGES, Diagram } = require('./src/diagram');
const { META_MAP, SCHEMA_VERSION, SCHEMA_VERSION_KEY, readSchemaVersion, writeSchemaVersion } = require('./src/schema-version');
const { MIGRATIONS, migrate } = require('./src/migrations');

module.exports = {
	EDITOR_FIELD,
	SUGGESTION_ATTRIBUTES,
	editorExtensions,
	editorJson,
	renderContent,
	BLOCK_ID_ATTRIBUTE,
	BLOCK_TYPES,
	BlockId,
	blockIdRule,
	isBlockType,
	newBlockId,
	blockIdChanges,
	normalizeTransaction,
	normalizeFragment,
	normalizeYDoc,
	PROPOSED_BLOCK_OPS,
	ProposedBlock,
	DIAGRAM_LANGUAGES,
	Diagram,
	META_MAP,
	SCHEMA_VERSION,
	SCHEMA_VERSION_KEY,
	readSchemaVersion,
	writeSchemaVersion,
	MIGRATIONS,
	migrate
};
