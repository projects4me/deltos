/**
 * Random bytes from the browser's Web Crypto (see random.js for Node).
 */

/**
 * This function fills a typed array with random values.
 *
 * @method getRandomValues
 * @param {Uint8Array} bytes
 * @returns {Uint8Array}
 * @public
 */
function getRandomValues(bytes) {
	return globalThis.crypto.getRandomValues(bytes);
}

module.exports = { getRandomValues };
