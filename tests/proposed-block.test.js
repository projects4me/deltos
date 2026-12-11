const test = require('node:test');
const assert = require('node:assert/strict');
const { generateHTML, generateJSON } = require('@tiptap/html');
const { editorExtensions } = require('../index');
const { schema } = require('./support/docs');

const extensions = editorExtensions();

function proposed(attrs, content) {
	return { type: 'doc', content: [{ type: 'proposedBlock', attrs, content }] };
}

const paragraph = (text, blockId) => ({ type: 'paragraph', attrs: { blockId }, content: [{ type: 'text', text }] });

test('proposedBlock is a block node holding blocks', () => {
	const type = schema.nodes.proposedBlock;
	assert.ok(type.isInGroup('block'));
	assert.equal(type.spec.content, 'block+');
	assert.throws(() => schema.nodeFromJSON(proposed({ op: 'insert' }, [])).check());
});

test('proposedBlock renders as a section with its op, block id and suggestion attributes', () => {
	const html = generateHTML(proposed({
		blockId: 'pb0000000001',
		op: 'insert',
		id: 's_1',
		source: 'agent',
		authorId: 'agent-1',
		actedFor: 'user-1',
		requestId: 'r-1',
		reason: 'Add a summary',
		createdAt: '2026-12-03T10:00:00Z'
	}, [paragraph('new', 'p00000000001')]), extensions);

	assert.equal(html, '<section data-proposed-block="" data-block-id="pb0000000001" data-op="insert" '
		+ 'data-suggestion-id="s_1" data-suggestion-source="agent" data-suggestion-authorid="agent-1" '
		+ 'data-suggestion-actedfor="user-1" data-suggestion-requestid="r-1" data-suggestion-reason="Add a summary" '
		+ 'data-suggestion-createdat="2026-12-03T10:00:00Z"><p data-block-id="p00000000001">new</p></section>');
});

test('proposedBlock parses back from section[data-proposed-block]', () => {
	const attrs = {
		blockId: 'pb0000000001',
		op: 'delete',
		streaming: true,
		ownerOnly: false,
		id: 's_2',
		source: 'agent',
		authorId: 'agent-1',
		actedFor: 'user-1',
		requestId: 'r-2',
		reason: 'Outdated',
		createdAt: '2026-12-03T10:00:00Z'
	};
	const content = [paragraph('old', 'p00000000001'), { type: 'horizontalRule', attrs: { blockId: 'r00000000001' } }];
	const html = generateHTML(proposed(attrs, content), extensions);

	assert.match(html, /data-streaming="true"/);
	assert.deepEqual(JSON.parse(JSON.stringify(generateJSON(html, extensions))), proposed(attrs, content));
});

test('proposedBlock defaults: streaming false, not rendered; a missing or unknown op reads as insert', () => {
	const json = generateJSON('<section data-proposed-block data-op="replace" data-suggestion-id="s_3"><p>x</p></section>',
		extensions);
	const node = json.content[0];
	assert.equal(node.type, 'proposedBlock');
	assert.equal(node.attrs.op, 'insert');
	assert.equal(node.attrs.streaming, false);
	assert.equal(node.attrs.id, 's_3');
	assert.equal(node.attrs.blockId, null);

	const html = generateHTML(json, extensions);
	assert.doesNotMatch(html, /data-streaming/);
});

test('an unknown op set through the API renders as insert', () => {
	const html = generateHTML(proposed({ op: 'bogus' }, [paragraph('x', null)]), extensions);
	assert.match(html, /data-op="insert"/);
});

test('a plain section is not a proposed block', () => {
	const json = generateJSON('<section><p>x</p></section>', extensions);
	assert.equal(json.content[0].type, 'paragraph');
});

test('ownerOnly round-trips through HTML and JSON and defaults to false', () => {
	const block = (attrs) => proposed({ op: 'insert', id: 's_4', ...attrs }, [paragraph('x', 'p00000000001')]);
	const html = generateHTML(block({ ownerOnly: true }), extensions);
	assert.match(html, /data-owner-only="true"/);
	assert.equal(generateJSON(html, extensions).content[0].attrs.ownerOnly, true);

	const plain = generateHTML(block({}), extensions);
	assert.doesNotMatch(plain, /data-owner-only/);
	assert.equal(generateJSON(plain, extensions).content[0].attrs.ownerOnly, false);

	const mark = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [{ type: 'suggestionInsert', attrs: { id: 's_5', ownerOnly: true } }] }] }] };
	const markHtml = generateHTML(mark, extensions);
	assert.match(markHtml, /data-owner-only="true"/);
	assert.equal(generateJSON(markHtml, extensions).content[0].content[0].marks[0].attrs.ownerOnly, true);
});

test('ownerOnly parses a bare or upper-case true and treats other values as false', () => {
	const parse = (value) => generateJSON(`<section data-proposed-block data-suggestion-id="s_6" data-suggestion-op="insert" ${value}><p>x</p></section>`, extensions).content[0].attrs.ownerOnly;
	assert.equal(parse('data-owner-only="TRUE"'), true);
	assert.equal(parse('data-owner-only'), true);
	assert.equal(parse('data-owner-only="false"'), false);
});
