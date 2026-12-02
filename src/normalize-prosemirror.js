/**
 * The block id normalize step on a ProseMirror document (contract §2.1), for
 * the editor's `appendTransaction` plugin.
 */
const { BLOCK_ID_ATTRIBUTE, blockIdRule, isBlockType } = require('./block-id');

/**
 * This function returns the block id changes a ProseMirror document needs, in
 * document order: blocks with no id, or with an id already seen earlier.
 *
 * @method blockIdChanges
 * @param {Node} doc ProseMirror document
 * @param {Function} [generate] Id generator
 * @returns {Array<{pos: Number, id: String}>}
 * @public
 */
function blockIdChanges(doc, generate) {
	const rule = blockIdRule(generate);
	const changes = [];
	doc.descendants((node, pos) => {
		if (!isBlockType(node.type.name)) {
			return true;
		}
		const current = node.attrs[BLOCK_ID_ATTRIBUTE];
		const id = rule(current);
		if (id !== current) {
			changes.push({ pos, id });
		}
		return true;
	});
	return changes;
}

/**
 * This function adds the block id changes the transaction's document needs to
 * the transaction. Attribute steps do not move positions, so the positions
 * found on `tr.doc` stay valid while they are applied.
 *
 * @method normalizeTransaction
 * @param {Transaction} tr
 * @param {Function} [generate] Id generator
 * @returns {Boolean} Whether any id was changed
 * @public
 */
function normalizeTransaction(tr, generate) {
	const changes = blockIdChanges(tr.doc, generate);
	for (const { pos, id } of changes) {
		tr.setNodeAttribute(pos, BLOCK_ID_ATTRIBUTE, id);
	}
	return changes.length > 0;
}

module.exports = { blockIdChanges, normalizeTransaction };
