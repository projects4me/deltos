/**
 * The schema version stored in a Y.Doc (contract §2.4): Y.Map `meta`, key
 * `schemaVersion`. A state without the key is version 0.
 */

/**
 * The version of this schema. A change to what is stored raises it and adds a
 * migration (see migrations.js).
 */
const SCHEMA_VERSION = 2;
const META_MAP = 'meta';
const SCHEMA_VERSION_KEY = 'schemaVersion';

/**
 * This function tells whether a value is a valid schema version.
 *
 * @method isVersion
 * @param {*} value
 * @returns {Boolean}
 * @private
 */
function isVersion(value) {
	return Number.isInteger(value) && value >= 0;
}

/**
 * This function returns the schema version stored in a Y.Doc, 0 when none
 * is stored.
 *
 * @method readSchemaVersion
 * @param {Y.Doc} ydoc
 * @returns {Number}
 * @throws {Error} When the stored value is not a non-negative integer
 * @public
 */
function readSchemaVersion(ydoc) {
	const stored = ydoc.getMap(META_MAP).get(SCHEMA_VERSION_KEY);
	if (stored === undefined) {
		return 0;
	}
	if (!isVersion(stored)) {
		throw new Error(`invalid ${META_MAP}.${SCHEMA_VERSION_KEY}: ${JSON.stringify(stored)}`);
	}
	return stored;
}

/**
 * This function stores the schema version in a Y.Doc. An unchanged version is
 * not written, so it creates no update.
 *
 * @method writeSchemaVersion
 * @param {Y.Doc} ydoc
 * @param {Number} version
 * @throws {Error} When the version is not a non-negative integer
 * @public
 */
function writeSchemaVersion(ydoc, version) {
	if (!isVersion(version)) {
		throw new Error(`invalid schema version: ${JSON.stringify(version)}`);
	}
	const meta = ydoc.getMap(META_MAP);
	if (meta.get(SCHEMA_VERSION_KEY) !== version) {
		meta.set(SCHEMA_VERSION_KEY, version);
	}
}

module.exports = { META_MAP, SCHEMA_VERSION, SCHEMA_VERSION_KEY, readSchemaVersion, writeSchemaVersion };
