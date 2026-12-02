const test = require('node:test');
const assert = require('node:assert/strict');
const Y = require('yjs');
const { editorJson, renderContent } = require('../index');
const { element, ydocWith } = require('./support/docs');

test('editorJson converts the editor fragment to ProseMirror JSON, with attributes and marks', () => {
	const paragraph = element('paragraph', { blockId: 'p00000000001' });
	const xmlText = new Y.XmlText();
	paragraph.insert(0, [xmlText]);
	const ydoc = ydocWith(paragraph, element('horizontalRule'));
	xmlText.insert(0, 'plain ');
	xmlText.insert(6, 'new', { suggestionInsert: { id: 's_1', source: 'agent' } });

	assert.deepEqual(editorJson(ydoc), {
		type: 'doc',
		content: [
			{ type: 'paragraph', attrs: { blockId: 'p00000000001' }, content: [
				{ type: 'text', text: 'plain ' },
				{ type: 'text', text: 'new', marks: [{ type: 'suggestionInsert', attrs: { id: 's_1', source: 'agent' } }] }
			] },
			{ type: 'horizontalRule' }
		]
	});
});

test('renderContent renders html and plain text, with block ids and proposed blocks', () => {
	const ydoc = ydocWith(
		element('heading', { level: 1, blockId: 'h00000000001' }, ['Title']),
		element('proposedBlock', { blockId: 'pb0000000001', op: 'insert', id: 's_1' }, [
			element('paragraph', { blockId: 'p00000000001' }, ['Proposed'])
		])
	);

	assert.deepEqual(renderContent(ydoc), {
		html: '<h1 data-block-id="h00000000001">Title</h1>'
			+ '<section data-proposed-block="" data-block-id="pb0000000001" data-op="insert" data-suggestion-id="s_1">'
			+ '<p data-block-id="p00000000001">Proposed</p></section>',
		// generateText puts a separator at each block boundary, so a nested block adds one, as in a blockquote
		plainText: 'Title\n\n\n\nProposed'
	});
});

test('renderContent throws on content that does not fit the schema', () => {
	const ydoc = ydocWith(element('unknownBlock', {}, ['x']));
	assert.throws(() => renderContent(ydoc));
});
