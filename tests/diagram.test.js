const test = require('node:test');
const assert = require('node:assert/strict');
const { generateHTML, generateJSON } = require('@tiptap/html');
const {
	BLOCK_TYPES, DIAGRAM_LANGUAGES, blockIdChanges, editorExtensions, isBlockType, normalizeYDoc, renderContent
} = require('../index');
const { element, schema, sequence, stateWith, ydocBlockIds, ydocWith } = require('./support/docs');

const extensions = editorExtensions();
const SOURCE = 'graph TD\n  A-->B';

const diagram = (attrs, text = SOURCE) => ({ type: 'diagram', attrs, content: [{ type: 'text', text }] });

test('diagram is a block node holding plain text, with a language and a block id', () => {
	const type = schema.nodes.diagram;
	assert.ok(type.isInGroup('block'));
	assert.equal(type.spec.content, 'text*');
	assert.equal(type.spec.marks, '');
	assert.ok(type.spec.code);
	assert.deepEqual(DIAGRAM_LANGUAGES, ['mermaid']);
	assert.equal(schema.node('diagram').attrs.language, 'mermaid');
	assert.ok(isBlockType('diagram'));
	assert.ok(BLOCK_TYPES.includes('diagram'));
});

test('diagram renders as a pre with its type, language and block id', () => {
	const html = generateHTML({ type: 'doc', content: [diagram({ blockId: 'd00000000001', language: 'mermaid' })] },
		extensions);

	assert.equal(html, '<pre data-type="diagram" data-block-id="d00000000001" data-language="mermaid">'
		+ 'graph TD\n  A--&gt;B</pre>');
});

test('diagram HTML parses back to the same node, keeping whitespace', () => {
	const doc = { type: 'doc', content: [diagram({ blockId: 'd00000000001', language: 'mermaid' })] };

	const parsed = generateJSON(generateHTML(doc, extensions), extensions);
	assert.deepEqual(JSON.parse(JSON.stringify(parsed)), doc);
});

test('a plain pre still parses as a code block, and an unknown language as mermaid', () => {
	const json = generateJSON('<pre><code>x</code></pre><pre data-type="diagram" data-language="dot">y</pre>',
		extensions);

	assert.deepEqual(json.content.map((node) => node.type), ['codeBlock', 'diagram']);
	assert.equal(json.content[1].attrs.language, 'mermaid');
});

test('a diagram with an unknown or missing language renders as mermaid', () => {
	const html = generateHTML({ type: 'doc', content: [diagram({ language: 'dot' }), diagram({ language: null })] },
		extensions);

	assert.equal(html.match(/data-language="mermaid"/g).length, 2);
});

test('renderContent puts the diagram source in the plain text', () => {
	const ydoc = ydocWith(
		element('paragraph', { blockId: 'p00000000001' }, ['Flow']),
		element('diagram', { blockId: 'd00000000001', language: 'mermaid' }, [SOURCE])
	);

	assert.deepEqual(renderContent(ydoc), {
		html: '<p data-block-id="p00000000001">Flow</p>'
			+ '<pre data-type="diagram" data-block-id="d00000000001" data-language="mermaid">graph TD\n  A--&gt;B</pre>',
		plainText: `Flow\n\n${SOURCE}`
	});
});

test('block ids: a diagram without one or with a duplicate gets a new id, in both normalize forms', () => {
	const state = stateWith([
		diagram({ blockId: 'same' }),
		diagram({ blockId: 'same' }),
		diagram({})
	]);
	assert.deepEqual(blockIdChanges(state.doc, sequence()), [{ pos: 18, id: 'id1' }, { pos: 36, id: 'id2' }]);

	const ydoc = ydocWith(
		element('diagram', { blockId: 'same', language: 'mermaid' }, ['a']),
		element('diagram', { blockId: 'same', language: 'mermaid' }, ['b']),
		element('diagram', { language: 'mermaid' }, ['c'])
	);
	assert.equal(normalizeYDoc(ydoc, sequence()), 2);
	assert.deepEqual(ydocBlockIds(ydoc), ['diagram:same', 'diagram:id1', 'diagram:id2']);
});
