const test = require('node:test');
const assert = require('node:assert/strict');
const Y = require('yjs');
const {
	MIGRATIONS, SCHEMA_VERSION, migrate, readSchemaVersion, writeSchemaVersion
} = require('../index');
const { countUpdates, element, ydocBlockIds, ydocWith } = require('./support/docs');

const ID = /^[0-9a-z]{12}$/;

test('the schema is version 1, with one migration step per version below it', () => {
	assert.equal(SCHEMA_VERSION, 1);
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

test('migrate 0 → 1 normalizes block ids and sets the version, in one transaction', () => {
	const ydoc = ydocWith(
		element('paragraph', {}, ['a']),
		element('paragraph', { blockId: 'dup000000000' }, ['b']),
		element('paragraph', { blockId: 'dup000000000' }, ['c'])
	);
	let result;

	assert.equal(countUpdates(ydoc, () => {
		result = migrate(ydoc);
	}), 1);
	assert.deepEqual(result, { status: 'migrated', from: 0, to: 1 });
	assert.equal(readSchemaVersion(ydoc), 1);
	const ids = ydocBlockIds(ydoc).map((entry) => entry.split(':')[1]);
	assert.match(ids[0], ID);
	assert.equal(ids[1], 'dup000000000');
	assert.match(ids[2], ID);
	assert.equal(new Set(ids).size, 3);
});

test('migrate on an empty doc only sets the version', () => {
	const ydoc = new Y.Doc();
	assert.deepEqual(migrate(ydoc), { status: 'migrated', from: 0, to: 1 });
	assert.equal(readSchemaVersion(ydoc), 1);
});

test('migrate is idempotent: a second run changes nothing and creates no update', () => {
	const ydoc = ydocWith(element('paragraph', {}, ['a']), element('table', {}, []));
	migrate(ydoc);
	const before = Y.encodeStateAsUpdate(ydoc);
	let result;

	assert.equal(countUpdates(ydoc, () => {
		result = migrate(ydoc);
	}), 0);
	assert.deepEqual(result, { status: 'current', from: 1, to: 1 });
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
	assert.deepEqual(result, { status: 'too_new', from: 2, to: 2 });
	assert.deepEqual(Y.encodeStateAsUpdate(ydoc), before);
	assert.deepEqual(ydocBlockIds(ydoc), ['paragraph']);
});
