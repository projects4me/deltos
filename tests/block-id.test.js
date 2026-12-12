const test = require('node:test');
const assert = require('node:assert/strict');
const { generateHTML, generateJSON } = require('@tiptap/html');
const { BLOCK_TYPES, blockIdRule, editorExtensions, isBlockType, newBlockId } = require('../index');
const { schema, sequence } = require('./support/docs');

const extensions = editorExtensions();

test('newBlockId returns 12 characters [0-9a-z]', () => {
	for (let i = 0; i < 200; i += 1) {
		assert.match(newBlockId(), /^[0-9a-z]{12}$/);
	}
});

test('newBlockId does not repeat', () => {
	const ids = new Set(Array.from({ length: 1000 }, () => newBlockId()));
	assert.equal(ids.size, 1000);
});

test('the block types are the ones of contract §2.1, and all exist in the schema', () => {
	assert.deepEqual([...BLOCK_TYPES].sort(), [
		'blockquote', 'bulletList', 'codeBlock', 'diagram', 'heading', 'horizontalRule', 'orderedList', 'paragraph',
		'proposedBlock', 'table', 'taskList'
	]);
	for (const type of BLOCK_TYPES) {
		assert.ok(schema.nodes[type], type);
		assert.ok('blockId' in schema.nodes[type].spec.attrs, `${type} has blockId`);
	}
});

test('list items, task items, table rows and cells have no block id', () => {
	for (const type of ['listItem', 'taskItem', 'tableRow', 'tableCell', 'tableHeader']) {
		assert.equal(isBlockType(type), false, type);
		assert.equal('blockId' in (schema.nodes[type].spec.attrs || {}), false, type);
	}
});

test('blockIdRule keeps a first id, replaces a missing or repeated one', () => {
	const rule = blockIdRule(sequence());
	assert.equal(rule('a'), 'a');
	assert.equal(rule(null), 'id1');
	assert.equal(rule(undefined), 'id2');
	assert.equal(rule(''), 'id3');
	assert.equal(rule('a'), 'id4');
	assert.equal(rule('b'), 'b');
});

test('blockIdRule never hands out an id already used in the pass', () => {
	const ids = ['id1', 'x', 'id2', 'id3'];
	const rule = blockIdRule(sequence());
	assert.equal(rule('id1'), 'id1');
	assert.equal(rule(null), 'id2');
	assert.deepEqual(ids.slice(1).map(rule), ['x', 'id3', 'id4']);
});

test('blockIdRule stops when the generator keeps returning used ids', () => {
	const rule = blockIdRule(() => 'same');
	assert.equal(rule(null), 'same');
	assert.throws(() => rule(null), /no unused id after 100 attempts/);
});

test('the browser build reads Web Crypto from globalThis', () => {
	const browser = require('../src/random.browser');
	const bytes = browser.getRandomValues(new Uint8Array(16));
	assert.equal(bytes.length, 16);
	assert.equal(require('../package.json').browser['./src/random.js'], './src/random.browser.js');
});

test('blockId renders as data-block-id and parses back on every block type', () => {
	const text = (value) => [{ type: 'text', text: value }];
	const content = [
		{ type: 'paragraph', attrs: { blockId: 'p00000000001' }, content: text('p') },
		{ type: 'heading', attrs: { level: 2, blockId: 'h00000000001' }, content: text('h') },
		{ type: 'bulletList', attrs: { blockId: 'b00000000001' }, content: [
			{ type: 'listItem', content: [{ type: 'paragraph', attrs: { blockId: 'p00000000002' }, content: text('li') }] }
		] },
		{ type: 'orderedList', attrs: { start: 1, blockId: 'o00000000001' }, content: [
			{ type: 'listItem', content: [{ type: 'paragraph', attrs: { blockId: 'p00000000003' } }] }
		] },
		{ type: 'taskList', attrs: { blockId: 't00000000001' }, content: [
			{ type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph', attrs: { blockId: 'p00000000004' } }] }
		] },
		{ type: 'blockquote', attrs: { blockId: 'q00000000001' }, content: [
			{ type: 'paragraph', attrs: { blockId: 'p00000000005' }, content: text('q') }
		] },
		{ type: 'codeBlock', attrs: { language: null, blockId: 'c00000000001' }, content: text('code') },
		{ type: 'horizontalRule', attrs: { blockId: 'r00000000001' } },
		{ type: 'table', attrs: { blockId: 'a00000000001' }, content: [
			{ type: 'tableRow', content: [{ type: 'tableCell', content: [{ type: 'paragraph', attrs: { blockId: 'p00000000006' } }] }] }
		] }
	];
	const html = generateHTML({ type: 'doc', content }, extensions);
	for (const id of ['p00000000001', 'h00000000001', 'b00000000001', 'o00000000001', 't00000000001',
		'q00000000001', 'c00000000001', 'r00000000001', 'a00000000001']) {
		assert.match(html, new RegExp(`data-block-id="${id}"`));
	}

	const parsed = generateJSON(html, extensions);
	const ids = [];
	const walk = (node) => {
		if (node.attrs && node.attrs.blockId) {
			ids.push(`${node.type}:${node.attrs.blockId}`);
		}
		(node.content || []).forEach(walk);
	};
	walk(parsed);
	assert.deepEqual(ids, [
		'paragraph:p00000000001', 'heading:h00000000001', 'bulletList:b00000000001', 'paragraph:p00000000002',
		'orderedList:o00000000001', 'paragraph:p00000000003', 'taskList:t00000000001', 'paragraph:p00000000004',
		'blockquote:q00000000001', 'paragraph:p00000000005', 'codeBlock:c00000000001', 'horizontalRule:r00000000001',
		'table:a00000000001', 'paragraph:p00000000006'
	]);
});

test('a block without an id renders no data-block-id', () => {
	const html = generateHTML({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }] },
		extensions);
	assert.equal(html, '<p>x</p>');
});
