'use strict';
const assert = require('node:assert/strict');

// Load our local file as a normal CommonJS module. No eval, VM, remote loader or build step.
function runHook(request, response, options = {}) {
    const script = require.resolve(options.script === 'client' ? '../scripts/locket-client.js' :
        options.script === 'local' ? '../scripts/locket-local.js' : '../scripts/locket.js');
    const calls = [];
    let outbound = 0;
    const forbidden = () => { outbound++; throw new Error('Forbidden host API'); };
    const replacements = {
        $request: request, $response: response, $argument: options.mode || '',
        $done: (value) => { calls.push(value); },
        $httpClient: { get: forbidden, post: forbidden, put: forbidden, delete: forbidden },
        $task: { fetch: forbidden }, fetch: forbidden,
        XMLHttpRequest: forbidden, WebSocket: forbidden,
        $persistentStore: { read: forbidden, write: forbidden },
        $prefs: { valueForKey: forbidden, setValueForKey: forbidden },
        $notification: { post: forbidden },
        console: { log: forbidden, warn: forbidden, error: forbidden },
        ...options.globals
    };
    const previous = new Map();
    try {
        for (const [name, value] of Object.entries(replacements)) {
            previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
            Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
        }
        delete require.cache[script];
        require(script);
    } finally {
        delete require.cache[script];
        for (const [name, descriptor] of previous) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else delete globalThis[name];
        }
    }
    assert.equal(outbound, 0, 'No outbound, storage, notification or logging API calls');
    assert.equal(calls.length, 1, '$done must be called exactly once');
    return calls[0];
}

function requestFor(scenario = 'active') {
    return { method: 'GET', url: `https://locket-lab.test:8443/v1/scenarios/${scenario}` };
}

module.exports = { runHook, requestFor };
