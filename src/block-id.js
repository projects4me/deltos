/**
 * Block ids (contract §2.1): which nodes carry one, how a new one is made, the
 * `blockId` attribute and the rule that decides when a block needs a new id.
 * The ProseMirror and Y.Doc normalize steps both use this rule and block list.
 */
const { Extension } = require('@tiptap/core');
const { getRandomValues } = require('./random');

const BLOCK_ID_ATTRIBUTE = 'blockId';

/**
 * The node types that carry a block id. List items, task items, table rows
 * and cells have none: intents work on whole blocks.
 */
const BLOCK_TYPES = Object.freeze([
	'paragraph',
	'heading',
	'bulletList',
	'orderedList',
	'taskList',
	'blockquote',
	'codeBlock',
	'diagram',
	'horizontalRule',
	'table',
	'proposedBlock'
]);

const BLOCK_TYPE_SET = new Set(BLOCK_TYPES);
const ID_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const ID_LENGTH = 12;
const MAX_GENERATE_ATTEMPTS = 100;

/**
 * This function returns a new random block id: 12 characters `[0-9a-z]`.
 * Bytes at or above 252 are drawn again so every character is equally likely.
 *
 * @method newBlockId
 * @returns {String}
 * @public
 */
function newBlockId() {
	let id = '';
	const bytes = new Uint8Array(ID_LENGTH * 2);
	while (id.length < ID_LENGTH) {
		getRandomValues(bytes);
		for (const byte of bytes) {
			if (byte < 252 && id.length < ID_LENGTH) {
				id += ID_ALPHABET[byte % ID_ALPHABET.length];
			}
		}
	}
	return id;
}

/**
 * This function tells whether a node type carries a block id.
 *
 * @method isBlockType
 * @param {String} typeName
 * @returns {Boolean}
 * @public
 */
function isBlockType(typeName) {
	return BLOCK_TYPE_SET.has(typeName);
}

/**
 * This function returns the normalize rule for one pass over a document in
 * document order: called with each block's current id, it returns the id the
 * block should have. A block keeps its id unless it has none or the id
 * already appeared earlier in the pass, in which case it gets a new one.
 *
 * @method blockIdRule
 * @param {Function} [generate] Id generator, `newBlockId` by default
 * @returns {Function} `(currentId) => id`
 * @throws {Error} From the returned function, when the generator keeps returning ids already used
 * @public
 */
function blockIdRule(generate = newBlockId) {
	const seen = new Set();
	return (currentId) => {
		let id = typeof currentId === 'string' && currentId !== '' && !seen.has(currentId) ? currentId : null;
		for (let attempt = 0; id === null || seen.has(id); attempt += 1) {
			if (attempt === MAX_GENERATE_ATTEMPTS) {
				throw new Error(`blockIdRule: no unused id after ${MAX_GENERATE_ATTEMPTS} attempts`);
			}
			id = generate();
		}
		seen.add(id);
		return id;
	};
}

/**
 * The `blockId` attribute on every block type, rendered as `data-block-id`
 * and parsed back from it.
 */
const BlockId = Extension.create({
	name: 'blockId',

	addGlobalAttributes() {
		return [{
			types: [...BLOCK_TYPES],
			attributes: {
				[BLOCK_ID_ATTRIBUTE]: {
					default: null,
					keepOnSplit: false,
					parseHTML: (element) => element.getAttribute('data-block-id'),
					renderHTML: (values) => (values[BLOCK_ID_ATTRIBUTE]
						? { 'data-block-id': values[BLOCK_ID_ATTRIBUTE] }
						: {})
				}
			}
		}];
	}
});

module.exports = { BLOCK_ID_ATTRIBUTE, BLOCK_TYPES, BlockId, blockIdRule, isBlockType, newBlockId };
