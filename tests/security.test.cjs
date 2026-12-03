'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runHook, requestFor } = require('./harness.cjs');
const fixtures = require('./fixtures/scenarios.json');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'scripts/locket.js'), 'utf8');
const moduleText = fs.readFileSync(path.join(root, 'LocketLab.module'), 'utf8');
const line = moduleText.split('\n').find(line => line.startsWith('LocketPersonalLab = '));
const parameters = Object.fromEntries(line.split(' = ')[1].split(',').map(item => {
    const index = item.indexOf('=');
    return [item.slice(0, index), item.slice(index + 1)];
}));
const modulePattern = new RegExp(parameters.pattern);

const rejected = [
    'https://api.revenuecat.com/v1/subscribers/lab-user',
    'https://api.rc-backup.com/v1/subscribers/lab-user',
    'https://api.locketcamera.com/v1/scenarios/active',
    'https://locket.com/v1/scenarios/active',
    'https://bank.example/v1/scenarios/active',
    'https://other-app.example/v1/scenarios/active',
    'https://locket-lab.test.evil.example:8443/v1/scenarios/active',
    'https://locket-lab.test@evil.example:8443/v1/scenarios/active',
    'https://evil.example@locket-lab.test:8443/v1/scenarios/active',
    'https://sub.locket-lab.test:8443/v1/scenarios/active',
    'http://locket-lab.test:8443/v1/scenarios/active',
    'https://locket-lab.test/v1/scenarios/active',
    'https://locket-lab.test:9443/v1/scenarios/active',
    'https://locket-lab.test:8443/v1/scenarios/active?token=CANARY',
    'https://locket-lab.test:8443/v1/scenarios/active#CANARY',
    'https://locket-lab.test:8443/v1/scenarios/%61ctive',
    'https://locket-lab.test:8443/v1/scenarios/active/extra',
    'https://locket-lab.test:8443/v1/scenarios/unknown',
    'https://locket-lab.test:8443/upload',
    'https://locket-lab.test:8443/v1/scenarios/active\n',
    'https://locket-lab.test:8443/v1/scenarios/active\r\n'
];

for (const url of rejected) {
    test(`rejects scope: ${url}`, () => {
        assert.equal(modulePattern.test(url), false);
        // Even if a hook were accidentally invoked, it must not read the body.
        const response = { status: 200 };
        let reads = 0;
        Object.defineProperty(response, 'body', { get() { reads++; throw new Error('Foreign body access'); } });
        assert.deepEqual(runHook({ method: 'GET', url }, response), {});
        assert.equal(reads, 0, 'Foreign body must never be read, including inside a caught exception');
    });
}

test('module has exact MITM scope, direct lab route and versioned local script', () => {
    assert.deepEqual([...moduleText.matchAll(/^\[(.+)\]$/gm)].map(match => match[1]), ['Rule', 'Script', 'MITM']);
    assert.deepEqual(moduleText.match(/^hostname\s*=.*$/gm), ['hostname = %APPEND% locket-lab.test']);
    assert.match(moduleText, /^DOMAIN,locket-lab\.test,DIRECT$/m);
    assert.equal(moduleText.includes('*'), false);
    assert.equal(parameters['script-path'], 'locket-personal-1.0.1.js');
    assert.equal(parameters.type, 'http-response');
    assert.equal(parameters['requires-body'], '1');
    assert.equal(parameters['max-size'], '16384');
    assert.equal(parameters.timeout, '3');
    assert.deepEqual(Object.keys(parameters).sort(), ['max-size', 'pattern', 'requires-body', 'script-path', 'timeout', 'type']);
    assert.doesNotMatch(moduleText, /\[Proxy|FINAL,|skip.*verify|ca-p12|ca-passphrase|https:\/\/raw\./i);
    for (const name of [...Object.keys(fixtures), 'invalid-json', 'unavailable', 'disconnect']) {
        assert.equal(modulePattern.test(requestFor(name).url), true);
    }
});

test('runtime contains no outbound, persistence, logging, dynamic execution or modern-only syntax', () => {
    assert.doesNotMatch(source, /\b(?:eval|Function|require|import|fetch|XMLHttpRequest|WebSocket|setTimeout|setInterval|console|globalThis|process|Buffer)\b/);
    assert.doesNotMatch(source, /\$(?:httpClient|task|notification|persistentStore|prefs)\b/);
    assert.doesNotMatch(source, /\b(?:const|let|async|await|class)\b|=>|`|\?\.|\?\?/);
    assert.doesNotMatch(source, /\\u[0-9a-f]{4}|fromCharCode|atob|btoa/);
});

test('method guard rejects POST/PUT and missing method', () => {
    for (const method of ['POST', 'PUT', 'DELETE', 'HEAD', 'get', undefined]) {
        assert.deepEqual(runHook({ ...requestFor(), method }, { status: 200, body: JSON.stringify(fixtures.active) }), {});
    }
});

test('host callback exception cannot cause a second callback', () => {
    let count = 0;
    assert.throws(() => runHook(requestFor(), { status: 200, body: JSON.stringify(fixtures.active) }, {
        globals: { $done() { count++; throw new Error('host failure'); } }
    }), /host failure/);
    assert.equal(count, 1);
});
