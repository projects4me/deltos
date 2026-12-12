/**
 * Schema migration 1 → 2 on a Y.Doc's editor fragment: code blocks whose
 * language is a diagram language become diagram blocks, keeping their block id
 * and source text.
 */
const Y = require('yjs');
const { BLOCK_ID_ATTRIBUTE } = require('./block-id');
const { diagramLanguage } = require('./diagram');
const { EDITOR_FIELD } = require('./editor-field');

/**
 * This function tells whether a Y.Xml node is a code block holding a diagram:
 * its language names a diagram language (any case) and it holds only text, so
 * the source moves over without loss.
 *
 * @method isDiagramCodeBlock
 * @param {Y.XmlElement|Y.XmlText} node
 * @returns {Boolean}
 * @private
 */
function isDiagramCodeBlock(node) {
	return node.nodeName === 'codeBlock'
		&& diagramLanguage(node.getAttribute('language')) !== null
		&& node.toArray().every((child) => child instanceof Y.XmlText);
}

/**
 * This function collects the diagram code blocks under `parent`, in document
 * order, without writing anything.
 *
 * @method collectDiagramCodeBlocks
 * @param {Y.XmlFragment|Y.XmlElement} parent
 * @param {Array<Y.XmlElement>} found Collected into
 * @returns {Array<Y.XmlElement>}
 * @private
 */
function collectDiagramCodeBlocks(parent, found = []) {
	for (const child of parent.toArray()) {
		if (typeof child.nodeName !== 'string') {
			continue;
		}
		if (isDiagramCodeBlock(child)) {
			found.push(child);
		} else {
			collectDiagramCodeBlocks(child, found);
		}
	}
	return found;
}

/**
 * This function returns the source text of a code block: its text without
 * formatting (a code block holds no marks).
 *
 * @method sourceText
 * @param {Y.XmlElement} codeBlock
 * @returns {String}
 * @private
 */
function sourceText(codeBlock) {
	let text = '';
	for (const child of codeBlock.toArray()) {
		for (const part of child.toDelta()) {
			if (typeof part.insert === 'string') {
				text += part.insert;
			}
		}
	}
	return text;
}

/**
 * This function builds the diagram element that replaces a code block.
 *
 * @method diagramFor
 * @param {Y.XmlElement} codeBlock
 * @returns {Y.XmlElement}
 * @private
 */
function diagramFor(codeBlock) {
	const diagram = new Y.XmlElement('diagram');
	diagram.setAttribute('language', diagramLanguage(codeBlock.getAttribute('language')));
	const blockId = codeBlock.getAttribute(BLOCK_ID_ATTRIBUTE);
	if (blockId !== undefined && blockId !== null) {
		diagram.setAttribute(BLOCK_ID_ATTRIBUTE, blockId);
	}
	const source = sourceText(codeBlock);
	if (source !== '') {
		const text = new Y.XmlText();
		text.insert(0, source);
		diagram.insert(0, [text]);
	}
	return diagram;
}

/**
 * This function turns the diagram code blocks of a Y.Doc's editor fragment
 * into diagram blocks, in one Yjs transaction (nested in `migrate`'s). A doc
 * without any is not written. Each block is replaced (insert, then delete),
 * so only one writer may run it on a doc: an edit made concurrently inside the
 * old code block is lost, and two writers would each insert a diagram.
 *
 * @method codeBlocksToDiagrams
 * @param {Y.Doc} ydoc
 * @returns {Number} Code blocks replaced
 * @public
 */
function codeBlocksToDiagrams(ydoc) {
	const codeBlocks = collectDiagramCodeBlocks(ydoc.getXmlFragment(EDITOR_FIELD));
	if (codeBlocks.length > 0) {
		ydoc.transact(() => {
			for (const codeBlock of codeBlocks) {
				const parent = codeBlock.parent;
				const index = parent.toArray().indexOf(codeBlock);
				parent.insert(index, [diagramFor(codeBlock)]);
				parent.delete(index + 1, 1);
			}
		});
	}
	return codeBlocks.length;
}

module.exports = { codeBlocksToDiagrams };
