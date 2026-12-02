/**
 * Builders for test documents: Y.Docs with an editor fragment, and
 * ProseMirror states on the editor schema.
 */
const Y = require('yjs');
const { getSchema } = require('@tiptap/core');
const { EditorState } = require('@tiptap/pm/state');
const { EDITOR_FIELD, editorExtensions } = require('../../index');

const schema = getSchema(editorExtensions());

/**
 * This function builds a Y.XmlElement. `children` are elements or strings
 * (a string becomes a Y.XmlText).
 *
 * @method element
 * @param {String} name
 * @param {Object} [attributes]
 * @param {Array} [children]
 * @returns {Y.XmlElement}
 */
function element(name, attributes = {}, children = []) {
	const node = new Y.XmlElement(name);
	for (const [key, value] of Object.entries(attributes)) {
		node.setAttribute(key, value);
	}
	node.insert(0, children.map((child) => {
		if (typeof child !== 'string') {
			return child;
		}
		const text = new Y.XmlText();
		text.insert(0, child);
		return text;
	}));
	return node;
}

/**
 * This function builds a Y.Doc whose editor fragment holds the elements.
 *
 * @method ydocWith
 * @param {...Y.XmlElement} elements
 * @returns {Y.Doc}
 */
function ydocWith(...elements) {
	const ydoc = new Y.Doc();
	ydoc.getXmlFragment(EDITOR_FIELD).insert(0, elements);
	return ydoc;
}

/**
 * This function counts the Yjs updates `action` creates on a Y.Doc.
 *
 * @method countUpdates
 * @param {Y.Doc} ydoc
 * @param {Function} action
 * @returns {Number}
 */
function countUpdates(ydoc, action) {
	let updates = 0;
	const onUpdate = () => {
		updates += 1;
	};
	ydoc.on('update', onUpdate);
	try {
		action();
	} finally {
		ydoc.off('update', onUpdate);
	}
	return updates;
}

/**
 * This function returns the block ids of a Y.Doc's editor fragment in
 * document order, as `<nodeName>:<id>`.
 *
 * @method ydocBlockIds
 * @param {Y.Doc} ydoc
 * @returns {Array<String>}
 */
function ydocBlockIds(ydoc) {
	const ids = [];
	const walk = (parent) => {
		for (const child of parent.toArray()) {
			if (typeof child.nodeName !== 'string') {
				continue;
			}
			const id = child.getAttribute('blockId');
			ids.push(id === undefined ? child.nodeName : `${child.nodeName}:${id}`);
			walk(child);
		}
	};
	walk(ydoc.getXmlFragment(EDITOR_FIELD));
	return ids;
}

/**
 * This function returns an editor state for ProseMirror JSON content.
 *
 * @method stateWith
 * @param {Array<Object>} content
 * @returns {EditorState}
 */
function stateWith(content) {
	return EditorState.create({ doc: schema.nodeFromJSON({ type: 'doc', content }) });
}

/**
 * This function returns the block ids of a ProseMirror document in document
 * order, as `<type>:<id>`, and the other nodes' types.
 *
 * @method pmBlockIds
 * @param {Node} doc
 * @returns {Array<String>}
 */
function pmBlockIds(doc) {
	const ids = [];
	doc.descendants((node) => {
		if (node.isText) {
			return false;
		}
		ids.push('blockId' in node.attrs ? `${node.type.name}:${node.attrs.blockId}` : node.type.name);
		return true;
	});
	return ids;
}

/**
 * This function returns an id generator that hands out `id1`, `id2`, ….
 *
 * @method sequence
 * @returns {Function}
 */
function sequence() {
	let next = 0;
	return () => {
		next += 1;
		return `id${next}`;
	};
}

module.exports = { countUpdates, element, pmBlockIds, schema, sequence, stateWith, ydocBlockIds, ydocWith };
