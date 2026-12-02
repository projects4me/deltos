/**
 * The block id normalize step on a Y.Doc's editor fragment (contract §2.1),
 * for the collab server: before it applies an intent and when it loads a doc.
 */
const { BLOCK_ID_ATTRIBUTE, blockIdRule, isBlockType } = require('./block-id');
const { EDITOR_FIELD } = require('./editor-field');

/**
 * This function collects the block id changes under `parent`, in document
 * order (an element before its children), without writing anything.
 *
 * @method collectChanges
 * @param {Y.XmlFragment|Y.XmlElement} parent
 * @param {Function} rule
 * @param {Array<{element: Y.XmlElement, id: String}>} changes Collected into
 * @returns {Array<{element: Y.XmlElement, id: String}>}
 * @private
 */
function collectChanges(parent, rule, changes = []) {
	for (const child of parent.toArray()) {
		if (typeof child.getAttribute !== 'function' || typeof child.nodeName !== 'string') {
			continue;
		}
		if (isBlockType(child.nodeName)) {
			const current = child.getAttribute(BLOCK_ID_ATTRIBUTE);
			const id = rule(current);
			if (id !== current) {
				changes.push({ element: child, id });
			}
		}
		collectChanges(child, rule, changes);
	}
	return changes;
}

/**
 * This function normalizes the block ids of a Y.XmlFragment in one Yjs
 * transaction (or in the caller's, when one is open). All changes are worked
 * out before the first write, so a failure writes nothing. A fragment that
 * needs no change is not written, so it creates no update.
 *
 * @method normalizeFragment
 * @param {Y.XmlFragment} fragment A fragment of a Y.Doc
 * @param {Function} [generate] Id generator
 * @returns {Number} Blocks whose id changed
 * @throws {Error} When the fragment is not in a Y.Doc
 * @public
 */
function normalizeFragment(fragment, generate) {
	if (!fragment.doc) {
		throw new Error('normalizeFragment: the fragment is not in a Y.Doc');
	}
	const changes = collectChanges(fragment, blockIdRule(generate));
	if (changes.length > 0) {
		fragment.doc.transact(() => {
			for (const { element, id } of changes) {
				element.setAttribute(BLOCK_ID_ATTRIBUTE, id);
			}
		});
	}
	return changes.length;
}

/**
 * This function normalizes the block ids of a Y.Doc's editor fragment.
 *
 * @method normalizeYDoc
 * @param {Y.Doc} ydoc
 * @param {Function} [generate] Id generator
 * @returns {Number} Blocks whose id changed
 * @public
 */
function normalizeYDoc(ydoc, generate) {
	return normalizeFragment(ydoc.getXmlFragment(EDITOR_FIELD), generate);
}

module.exports = { normalizeFragment, normalizeYDoc };
