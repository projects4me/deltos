const test = require('node:test');
const assert = require('node:assert/strict');
const Y = require('yjs');
const { EditorState, Plugin } = require('@tiptap/pm/state');
const { blockIdChanges, normalizeFragment, normalizeTransaction, normalizeYDoc } = require('../index');
const {
	countUpdates, element, pmBlockIds, sequence, stateWith, ydocBlockIds, ydocWith
} = require('./support/docs');

const text = (value) => [{ type: 'text', text: value }];

// --- ProseMirror form -------------------------------------------------------

test('ProseMirror: a block without an id gets a new one', () => {
	const state = stateWith([
		{ type: 'paragraph', content: text('a') },
		{ type: 'heading', attrs: { level: 1, blockId: 'keep' }, content: text('b') }
	]);
	const tr = state.tr;

	assert.equal(normalizeTransaction(tr, sequence()), true);
	assert.deepEqual(pmBlockIds(tr.doc), ['paragraph:id1', 'heading:keep']);
});

test('ProseMirror: a repeated id is replaced, the first occurrence keeps it', () => {
	const state = stateWith([
		{ type: 'paragraph', attrs: { blockId: 'dup' }, content: text('first') },
		{ type: 'blockquote', attrs: { blockId: 'q' }, content: [
			{ type: 'paragraph', attrs: { blockId: 'dup' }, content: text('second') }
		] },
		{ type: 'paragraph', attrs: { blockId: 'dup' }, content: text('third') }
	]);
	const tr = state.tr;

	normalizeTransaction(tr, sequence());
	assert.deepEqual(pmBlockIds(tr.doc), ['paragraph:dup', 'blockquote:q', 'paragraph:id1', 'paragraph:id2']);
	assert.equal(tr.doc.textContent, 'firstsecondthird');
});

test('ProseMirror: list items, task items, rows and cells get no id; their blocks do', () => {
	const state = stateWith([
		{ type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: text('li') }] }] },
		{ type: 'taskList', content: [{ type: 'taskItem', content: [{ type: 'paragraph' }] }] },
		{ type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [{ type: 'paragraph' }] }] }] },
		{ type: 'proposedBlock', attrs: { op: 'insert', id: 's_1' }, content: [{ type: 'horizontalRule' }] }
	]);
	const tr = state.tr;

	normalizeTransaction(tr, sequence());
	assert.deepEqual(pmBlockIds(tr.doc), [
		'bulletList:id1', 'listItem', 'paragraph:id2',
		'taskList:id3', 'taskItem', 'paragraph:id4',
		'table:id5', 'tableRow', 'tableCell', 'paragraph:id6',
		'proposedBlock:id7', 'horizontalRule:id8'
	]);
});

test('ProseMirror: a normalized doc needs no change (idempotent)', () => {
	const state = stateWith([
		{ type: 'paragraph', content: text('a') },
		{ type: 'paragraph', attrs: { blockId: 'x' }, content: text('b') },
		{ type: 'paragraph', attrs: { blockId: 'x' }, content: text('c') }
	]);
	const tr = state.tr;
	normalizeTransaction(tr);
	const normalized = state.apply(tr);

	assert.deepEqual(blockIdChanges(normalized.doc), []);
	const again = normalized.tr;
	assert.equal(normalizeTransaction(again), false);
	assert.equal(again.docChanged, false);
	assert.equal(again.steps.length, 0);
});

test('ProseMirror: the step keeps content, marks and other attributes', () => {
	const state = stateWith([
		{ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'bold', marks: [{ type: 'bold' }] }] }
	]);
	const tr = state.tr;
	normalizeTransaction(tr, sequence());
	const heading = tr.doc.firstChild;

	assert.equal(heading.attrs.level, 3);
	assert.equal(heading.attrs.blockId, 'id1');
	assert.equal(heading.firstChild.marks[0].type.name, 'bold');
});

test('ProseMirror: as an appendTransaction plugin, a split keeps the first id and gives the second a new one', () => {
	const plugin = new Plugin({
		appendTransaction(transactions, oldState, newState) {
			if (!transactions.some((tr) => tr.docChanged)) {
				return null;
			}
			const tr = newState.tr;
			return normalizeTransaction(tr) ? tr : null;
		}
	});
	const start = stateWith([{ type: 'paragraph', attrs: { blockId: 'first0000000' }, content: text('ab') }]);
	const state = EditorState.create({ doc: start.doc, plugins: [plugin] });

	const { state: split } = state.applyTransaction(state.tr.split(2));
	const [first, second] = pmBlockIds(split.doc).map((entry) => entry.split(':')[1]);
	assert.equal(first, 'first0000000');
	assert.match(second, /^[0-9a-z]{12}$/);

	const { state: typed, transactions } = split.applyTransaction(split.tr.insertText('c', 2));
	assert.equal(transactions.length, 1, 'no normalize step after a text edit');
	assert.deepEqual(pmBlockIds(typed.doc), pmBlockIds(split.doc));
});

// --- Y.Doc form -------------------------------------------------------------

test('Y.Doc: a block without an id gets a new one', () => {
	const ydoc = ydocWith(element('paragraph', {}, ['a']), element('heading', { level: 1, blockId: 'keep' }, ['b']));

	assert.equal(normalizeYDoc(ydoc, sequence()), 1);
	assert.deepEqual(ydocBlockIds(ydoc), ['paragraph:id1', 'heading:keep']);
});

test('Y.Doc: a repeated id is replaced, the first occurrence keeps it', () => {
	const ydoc = ydocWith(
		element('paragraph', { blockId: 'dup' }, ['first']),
		element('blockquote', { blockId: 'q' }, [element('paragraph', { blockId: 'dup' }, ['second'])]),
		element('paragraph', { blockId: 'dup' }, ['third'])
	);

	assert.equal(normalizeYDoc(ydoc, sequence()), 2);
	assert.deepEqual(ydocBlockIds(ydoc), ['paragraph:dup', 'blockquote:q', 'paragraph:id1', 'paragraph:id2']);
});

test('Y.Doc: list items, task items, rows and cells get no id; their blocks do', () => {
	const ydoc = ydocWith(
		element('bulletList', {}, [element('listItem', {}, [element('paragraph', {}, ['li'])])]),
		element('taskList', {}, [element('taskItem', { checked: false }, [element('paragraph')])]),
		element('table', {}, [element('tableRow', {}, [element('tableCell', {}, [element('paragraph')])])]),
		element('proposedBlock', { op: 'insert', id: 's_1' }, [element('horizontalRule')])
	);

	assert.equal(normalizeYDoc(ydoc, sequence()), 8);
	assert.deepEqual(ydocBlockIds(ydoc), [
		'bulletList:id1', 'listItem', 'paragraph:id2',
		'taskList:id3', 'taskItem', 'paragraph:id4',
		'table:id5', 'tableRow', 'tableCell', 'paragraph:id6',
		'proposedBlock:id7', 'horizontalRule:id8'
	]);
});

test('Y.Doc: normalizing writes one update; a second run changes nothing and creates no update', () => {
	const ydoc = ydocWith(
		element('paragraph', {}, ['a']),
		element('paragraph', { blockId: 'x' }, ['b']),
		element('paragraph', { blockId: 'x' }, ['c'])
	);

	assert.equal(countUpdates(ydoc, () => normalizeYDoc(ydoc)), 1);
	const before = Y.encodeStateAsUpdate(ydoc);
	assert.equal(countUpdates(ydoc, () => assert.equal(normalizeYDoc(ydoc), 0)), 0);
	assert.deepEqual(Y.encodeStateAsUpdate(ydoc), before);
});

test('Y.Doc: a failure while working out the ids writes nothing', () => {
	const ydoc = ydocWith(element('paragraph', {}, ['a']), element('paragraph', {}, ['b']));
	let calls = 0;
	const failing = () => {
		calls += 1;
		if (calls === 2) {
			throw new Error('generator failed');
		}
		return `id${calls}`;
	};

	assert.equal(countUpdates(ydoc, () => assert.throws(() => normalizeYDoc(ydoc, failing), /generator failed/)), 0);
	assert.deepEqual(ydocBlockIds(ydoc), ['paragraph', 'paragraph']);
});

test('Y.Doc: text and marks are kept', () => {
	const paragraph = element('paragraph');
	const xmlText = new Y.XmlText();
	paragraph.insert(0, [xmlText]);
	const ydoc = ydocWith(paragraph);
	xmlText.insert(0, 'bold', { bold: true });

	normalizeYDoc(ydoc, sequence());
	assert.deepEqual(xmlText.toDelta(), [{ insert: 'bold', attributes: { bold: true } }]);
});

test('normalizeFragment refuses a fragment that is not in a Y.Doc', () => {
	assert.throws(() => normalizeFragment(new Y.XmlFragment()), /not in a Y\.Doc/);
});

test('normalizeFragment works on any fragment of the doc and joins an open transaction', () => {
	const ydoc = new Y.Doc();
	const fragment = ydoc.getXmlFragment('other');
	fragment.insert(0, [element('paragraph'), element('paragraph')]);

	assert.equal(countUpdates(ydoc, () => ydoc.transact(() => {
		assert.equal(normalizeFragment(fragment, sequence()), 2);
		ydoc.getMap('meta').set('touched', true);
	})), 1);
	assert.deepEqual(fragment.toArray().map((child) => child.getAttribute('blockId')), ['id1', 'id2']);
});

test('both forms give the same result for the same document', () => {
	const content = [
		{ type: 'paragraph', attrs: { blockId: 'a' }, content: text('1') },
		{ type: 'bulletList', attrs: { blockId: 'a' }, content: [
			{ type: 'listItem', content: [{ type: 'paragraph', attrs: { blockId: 'b' }, content: text('2') }] }
		] },
		{ type: 'paragraph', attrs: { blockId: 'b' }, content: text('3') },
		{ type: 'codeBlock', content: text('4') }
	];
	const tr = stateWith(content).tr;
	normalizeTransaction(tr, sequence());

	const ydoc = ydocWith(
		element('paragraph', { blockId: 'a' }, ['1']),
		element('bulletList', { blockId: 'a' }, [element('listItem', {}, [element('paragraph', { blockId: 'b' }, ['2'])])]),
		element('paragraph', { blockId: 'b' }, ['3']),
		element('codeBlock', {}, ['4'])
	);
	normalizeYDoc(ydoc, sequence());

	assert.deepEqual(ydocBlockIds(ydoc), pmBlockIds(tr.doc));
});
