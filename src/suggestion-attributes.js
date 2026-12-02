/**
 * The attributes every suggestion carries, on the suggestion marks and on the
 * proposed block (contract §2.2).
 */

const SUGGESTION_ATTRIBUTES = ['id', 'source', 'authorId', 'actedFor', 'requestId', 'reason', 'createdAt'];

/**
 * This function returns the Tiptap attribute specs of a suggestion. `id`
 * renders as `data-suggestion-id`, the other attributes as
 * `data-suggestion-<name in lower case>`.
 *
 * @method suggestionAttributes
 * @returns {Object}
 * @public
 */
function suggestionAttributes() {
	const attributes = {};
	for (const attribute of SUGGESTION_ATTRIBUTES) {
		const htmlName = attribute === 'id' ? 'data-suggestion-id' : `data-suggestion-${attribute.toLowerCase()}`;
		attributes[attribute] = {
			default: null,
			parseHTML: (element) => element.getAttribute(htmlName),
			renderHTML: (values) => (values[attribute] === null || values[attribute] === undefined
				? {}
				: { [htmlName]: values[attribute] })
		};
	}
	return attributes;
}

module.exports = { SUGGESTION_ATTRIBUTES, suggestionAttributes };
