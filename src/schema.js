/**
 * The editor schema of the Prometheus Docs editor and the collab server:
 * StarterKit, Underline, Link, tables, task lists, the two suggestion marks,
 * block ids, the proposed block and the diagram block.
 */
const { Mark, mergeAttributes } = require('@tiptap/core');
const StarterKit = require('@tiptap/starter-kit').default;
const Underline = require('@tiptap/extension-underline').default;
const Link = require('@tiptap/extension-link').default;
const Table = require('@tiptap/extension-table').default;
const TableRow = require('@tiptap/extension-table-row').default;
const TableHeader = require('@tiptap/extension-table-header').default;
const TableCell = require('@tiptap/extension-table-cell').default;
const TaskList = require('@tiptap/extension-task-list').default;
const TaskItem = require('@tiptap/extension-task-item').default;
const { EDITOR_FIELD } = require('./editor-field');
const { SUGGESTION_ATTRIBUTES, suggestionAttributes } = require('./suggestion-attributes');
const { BlockId } = require('./block-id');
const { ProposedBlock } = require('./proposed-block');
const { Diagram } = require('./diagram');

/**
 * This function builds a suggestion mark. `id` renders as
 * `data-suggestion-id`, the other attributes as `data-suggestion-<name>`.
 *
 * @method suggestionMark
 * @param {String} name Mark name
 * @param {String} tag HTML tag (`ins` or `del`)
 * @returns {Mark}
 * @private
 */
function suggestionMark(name, tag) {
	return Mark.create({
		name,
		inclusive: false,
		excludes: '',

		addAttributes() {
			return suggestionAttributes();
		},

		parseHTML() {
			return [{ tag: `${tag}[data-suggestion-id]` }];
		},

		renderHTML({ HTMLAttributes }) {
			return [tag, mergeAttributes(HTMLAttributes), 0];
		}
	});
}

const SuggestionInsert = suggestionMark('suggestionInsert', 'ins');
const SuggestionDelete = suggestionMark('suggestionDelete', 'del');

/**
 * This function returns the editor extensions. Collaboration takes over
 * undo history, so StarterKit's history is off, as in the browser editor.
 *
 * @method editorExtensions
 * @returns {Array<Object>}
 * @public
 */
function editorExtensions() {
	return [
		StarterKit.configure({ history: false }),
		Underline,
		Link.configure({ openOnClick: false }),
		Table,
		TableRow,
		TableHeader,
		TableCell,
		TaskList,
		TaskItem.configure({ nested: true }),
		SuggestionInsert,
		SuggestionDelete,
		ProposedBlock,
		Diagram,
		BlockId
	];
}

module.exports = { EDITOR_FIELD, SUGGESTION_ATTRIBUTES, editorExtensions };
