const test = require('node:test');
const assert = require('node:assert/strict');
const Y = require('yjs');
const {
	MIGRATIONS, SCHEMA_VERSION, editorJson, migrate, readSchemaVersion, renderContent, writeSchemaVersion
} = require('../index');
const { countUpdates, element, ydocBlockIds, ydocWith } = require('./support/docs');

const ID = /^[0-9a-z]{12}$/;

test('the schema is version 2, with one migration step per version below it', () => {
	assert.equal(SCHEMA_VERSION, 2);
	assert.equal(MIGRATIONS.length, SCHEMA_VERSION);
	MIGRATIONS.forEach((step, index) => assert.equal(step.from, index));
});

test('a state without meta.schemaVersion is version 0', () => {
	assert.equal(readSchemaVersion(new Y.Doc()), 0);
});

test('writeSchemaVersion stores the version in meta and readSchemaVersion reads it back', () => {
	const ydoc = new Y.Doc();
	writeSchemaVersion(ydoc, 3);
	assert.equal(ydoc.getMap('meta').get('schemaVersion'), 3);
	assert.equal(readSchemaVersion(ydoc), 3);
	assert.equal(countUpdates(ydoc, () => writeSchemaVersion(ydoc, 3)), 0);
});

test('an invalid stored or written version is an error', () => {
	const ydoc = new Y.Doc();
	ydoc.getMap('meta').set('schemaVersion', '1');
	assert.throws(() => readSchemaVersion(ydoc), /invalid meta\.schemaVersion/);
	assert.throws(() => migrate(ydoc), /invalid meta\.schemaVersion/);
	assert.throws(() => writeSchemaVersion(new Y.Doc(), -1), /invalid schema version/);
	assert.throws(() => writeSchemaVersion(new Y.Doc(), 1.5), /invalid schema version/);
});

test('migrate from 0 normalizes block ids and sets the version, in one transaction', () => {
	const ydoc = ydocWith(
		element('paragraph', {}, ['a']),
		element('paragraph', { blockId: 'dup000000000' }, ['b']),
		element('paragraph', { blockId: 'dup000000000' }, ['c'])
	);
	let result;

	assert.equal(countUpdates(ydoc, () => {
		result = migrate(ydoc);
	}), 1);
	assert.deepEqual(result, { status: 'migrated', from: 0, to: 2 });
	assert.equal(readSchemaVersion(ydoc), 2);
	const ids = ydocBlockIds(ydoc).map((entry) => entry.split(':')[1]);
	assert.match(ids[0], ID);
	assert.equal(ids[1], 'dup000000000');
	assert.match(ids[2], ID);
	assert.equal(new Set(ids).size, 3);
});

test('migrate on an empty doc only sets the version', () => {
	const ydoc = new Y.Doc();
	assert.deepEqual(migrate(ydoc), { status: 'migrated', from: 0, to: 2 });
	assert.equal(readSchemaVersion(ydoc), 2);
});

test('migrate is idempotent: a second run changes nothing and creates no update', () => {
	const ydoc = ydocWith(element('paragraph', {}, ['a']), element('table', {}, []));
	migrate(ydoc);
	const before = Y.encodeStateAsUpdate(ydoc);
	let result;

	assert.equal(countUpdates(ydoc, () => {
		result = migrate(ydoc);
	}), 0);
	assert.deepEqual(result, { status: 'current', from: 2, to: 2 });
	assert.deepEqual(Y.encodeStateAsUpdate(ydoc), before);
});

test('migrate leaves a state written by a newer schema untouched and reports it', () => {
	const ydoc = ydocWith(element('paragraph', {}, ['no id']));
	writeSchemaVersion(ydoc, SCHEMA_VERSION + 1);
	const before = Y.encodeStateAsUpdate(ydoc);
	let result;

	assert.equal(countUpdates(ydoc, () => {
		result = migrate(ydoc);
	}), 0);
	assert.deepEqual(result, { status: 'too_new', from: 3, to: 3 });
	assert.deepEqual(Y.encodeStateAsUpdate(ydoc), before);
	assert.deepEqual(ydocBlockIds(ydoc), ['paragraph']);
});

test('migrate 1 → 2 turns mermaid code blocks into diagram blocks, keeping block id and source, at any depth', () => {
	const source = 'graph TD\n  A-->B';
	const ydoc = ydocWith(
		element('codeBlock', { blockId: 'c00000000001', language: 'mermaid' }, [source]),
		element('codeBlock', { blockId: 'c00000000002', language: 'js' }, ['x = 1']),
		element('blockquote', { blockId: 'q00000000001' }, [
			element('codeBlock', { blockId: 'c00000000003', language: 'mermaid' }, ['flowchart LR'])
		]),
		element('codeBlock', { blockId: 'c00000000004', language: 'mermaid' }, [])
	);
	writeSchemaVersion(ydoc, 1);
	let result;

	assert.equal(countUpdates(ydoc, () => {
		result = migrate(ydoc);
	}), 1);
	assert.deepEqual(result, { status: 'migrated', from: 1, to: 2 });
	assert.deepEqual(editorJson(ydoc).content, [
		{ type: 'diagram', attrs: { language: 'mermaid', blockId: 'c00000000001' }, content: [{ type: 'text', text: source }] },
		{ type: 'codeBlock', attrs: { blockId: 'c00000000002', language: 'js' }, content: [{ type: 'text', text: 'x = 1' }] },
		{ type: 'blockquote', attrs: { blockId: 'q00000000001' }, content: [
			{ type: 'diagram', attrs: { language: 'mermaid', blockId: 'c00000000003' }, content: [{ type: 'text', text: 'flowchart LR' }] }
		] },
		{ type: 'diagram', attrs: { language: 'mermaid', blockId: 'c00000000004' } }
	]);
	assert.match(renderContent(ydoc).plainText, /graph TD\n {2}A-->B/);
});

test('migrate from 0 gives a converted diagram the block id the code block got', () => {
	const ydoc = ydocWith(element('codeBlock', { language: 'mermaid' }, ['graph TD']));

	assert.deepEqual(migrate(ydoc), { status: 'migrated', from: 0, to: 2 });
	assert.deepEqual(ydocBlockIds(ydoc).map((entry) => entry.split(':')[0]), ['diagram']);
	assert.match(ydocBlockIds(ydoc)[0].split(':')[1], ID);
});

test('migrate 1 → 2 on a doc without mermaid code blocks only sets the version', () => {
	const ydoc = ydocWith(element('codeBlock', { blockId: 'c00000000001', language: 'js' }, ['x']));
	writeSchemaVersion(ydoc, 1);
	const content = editorJson(ydoc);

	assert.deepEqual(migrate(ydoc), { status: 'migrated', from: 1, to: 2 });
	assert.deepEqual(editorJson(ydoc), content);
	assert.equal(readSchemaVersion(ydoc), 2);
});

test('migrate 1 → 2 matches the language ignoring case and whitespace, and converts siblings in one parent', () => {
	const ydoc = ydocWith(
		element('codeBlock', { blockId: 'c00000000001', language: 'Mermaid' }, ['a']),
		element('codeBlock', { blockId: 'c00000000002', language: ' MERMAID ' }, ['b'])
	);
	writeSchemaVersion(ydoc, 1);

	migrate(ydoc);

	assert.deepEqual(editorJson(ydoc).content.map((node) => [node.type, node.attrs.blockId, node.attrs.language]), [
		['diagram', 'c00000000001', 'mermaid'],
		['diagram', 'c00000000002', 'mermaid']
	]);
});

test('migrate 1 → 2 leaves a mermaid code block holding anything but text as it is', () => {
	const ydoc = ydocWith(element('codeBlock', { blockId: 'c00000000001', language: 'mermaid' },
		[element('paragraph', {}, ['x'])]));
	writeSchemaVersion(ydoc, 1);

	migrate(ydoc);

	const fragment = ydoc.getXmlFragment('default');
	assert.equal(fragment.get(0).nodeName, 'codeBlock');
	assert.equal(readSchemaVersion(ydoc), 2);
});
