/**
 * The diagram block: a diagram kept as its source text (Mermaid for now).
 * Definition and HTML only; the editor renders it and the collab server
 * stores it. Its `blockId` comes from the BlockId extension, like every block
 * type.
 */
const { Node, mergeAttributes } = require('@tiptap/core');

const DIAGRAM_LANGUAGES = Object.freeze(['mermaid']);

/**
 * This function returns the diagram language `language` names, ignoring case
 * and surrounding whitespace, or null when it names none.
 *
 * @method diagramLanguage
 * @param {*} language
 * @returns {String|null}
 * @public
 */
function diagramLanguage(language) {
	const name = typeof language === 'string' ? language.trim().toLowerCase() : '';
	return DIAGRAM_LANGUAGES.includes(name) ? name : null;
}

/**
 * This function returns a known diagram language, `mermaid` for anything else.
 *
 * @method knownLanguage
 * @param {*} language
 * @returns {String}
 * @private
 */
function knownLanguage(language) {
	return diagramLanguage(language) || DIAGRAM_LANGUAGES[0];
}

const Diagram = Node.create({
	name: 'diagram',
	group: 'block',
	content: 'text*',
	marks: '',
	code: true,
	defining: true,

	addAttributes() {
		return {
			language: {
				default: DIAGRAM_LANGUAGES[0],
				parseHTML: (element) => knownLanguage(element.getAttribute('data-language')),
				renderHTML: (values) => ({ 'data-language': knownLanguage(values.language) })
			}
		};
	},

	parseHTML() {
		// Above the code block's plain `pre` rule (priority 50), so a diagram is not read as code
		return [{ tag: 'pre[data-type="diagram"]', preserveWhitespace: 'full', priority: 60 }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['pre', mergeAttributes({ 'data-type': 'diagram' }, HTMLAttributes), 0];
	}
});

module.exports = { DIAGRAM_LANGUAGES, Diagram, diagramLanguage };
