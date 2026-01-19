// jest.polyfills.js
const { TextEncoder, TextDecoder } = require('util');
const { TransformStream } = require('stream/web');

Object.assign(global, { TextDecoder, TextEncoder, TransformStream });

if (typeof global.BroadcastChannel === 'undefined') {
  global.BroadcastChannel = class {
    constructor(name) {}
    postMessage(message) {}
    close() {}
    onmessage = null;
    onmessageerror = null;
    addEventListener(type, listener) {}
    removeEventListener(type, listener) {}
    dispatchEvent(event) {}
  };
}

require('whatwg-fetch');