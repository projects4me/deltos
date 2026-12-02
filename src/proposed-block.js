/**
 * The proposed block (contract §2.3): whole blocks an agent suggests inserting
 * or deleting. Definition and HTML only; accept and reject live in the editor.
 * Its `blockId` comes from the BlockId extension, like every block type.
 */
const { Node, mergeAttributes } = require('@tiptap/core');
const { suggestionAttributes } = require('./suggestion-attributes');

const PROPOSED_BLOCK_OPS = Object.freeze(['insert', 'delete']);

/**
 * This function returns a known op, `insert` for anything else.
 *
 * @method knownOp
 * @param {*} op
 * @returns {String}
 * @private
 */
function knownOp(op) {
	return PROPOSED_BLOCK_OPS.includes(op) ? op : 'insert';
}

const ProposedBlock = Node.create({
	name: 'proposedBlock',
	group: 'block',
	content: 'block+',

	addAttributes() {
		return {
			op: {
				default: 'insert',
				parseHTML: (element) => knownOp(element.getAttribute('data-op')),
				renderHTML: (values) => ({ 'data-op': knownOp(values.op) })
			},
			streaming: {
				default: false,
				parseHTML: (element) => element.getAttribute('data-streaming') === 'true',
				renderHTML: (values) => (values.streaming === true ? { 'data-streaming': 'true' } : {})
			},
			...suggestionAttributes()
		};
	},

	parseHTML() {
		return [{ tag: 'section[data-proposed-block]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['section', mergeAttributes({ 'data-proposed-block': '' }, HTMLAttributes), 0];
	}
});

module.exports = { PROPOSED_BLOCK_OPS, ProposedBlock };
