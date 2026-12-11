/**
 * The attributes every suggestion carries, on the suggestion marks and on the
 * proposed block (contract §2.2). `ownerOnly` is separate: it is a boolean
 * (`data-owner-only`), true for a proactive suggestion that only `actedFor` may
 * accept, reject or edit.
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
	attributes.ownerOnly = {
		default: false,
		parseHTML: (element) => {
			const value = element.getAttribute('data-owner-only');
			return value !== null && (value === '' || value.toLowerCase() === 'true');
		},
		renderHTML: (values) => (values.ownerOnly === true ? { 'data-owner-only': 'true' } : {})
	};
	return attributes;
}

module.exports = { SUGGESTION_ATTRIBUTES, suggestionAttributes };
