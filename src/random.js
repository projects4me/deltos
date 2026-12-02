/**
 * Random bytes from Web Crypto in Node. `globalThis.crypto` is only global
 * from Node 19 and the collab server runs Node 18, so it is taken from
 * `node:crypto`. Bundlers use random.browser.js instead (package.json
 * `browser`).
 */
const { webcrypto } = require('node:crypto');

/**
 * This function fills a typed array with random values.
 *
 * @method getRandomValues
 * @param {Uint8Array} bytes
 * @returns {Uint8Array}
 * @public
 */
function getRandomValues(bytes) {
	return webcrypto.getRandomValues(bytes);
}

module.exports = { getRandomValues };
