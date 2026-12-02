'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runHook } = require('./harness.cjs');
const fixtures = require('./fixtures/client.json');
const ids = ['local_ai_watercolor', 'local_ai_ink', 'local_pb_strip4', 'local_pb_grid4'];
const token = 'A'.repeat(43); // Synthetic test token only.
const outputUrl = 'https://locket-local.test:9443/output/' + 'B'.repeat(43) + '.png';
const source = 'https://storage.googleapis.com/synthetic/input.png?synthetic=true';

function request(data = { filterId: 'local_ai_ink', imageUrl: source }) {
    return { method: 'POST', url: 'https://api.locketcamera.com/generateFilteredImage', body: JSON.stringify(data) };
}

function hook(input, options = {}) {
    const calls = [];
    const result = runHook(input, undefined, {
        script: 'local', mode: options.token === undefined ? token : options.token,
        globals: { $httpClient: { post(settings, callback) {
            calls.push(settings);
            if (options.post) return options.post(settings, callback);
            callback(null, { status: 200 }, JSON.stringify({ outputUrl, local_only: true, expiresIn: 120 }));
        } }, ...options.globals }
    });
    return { result, calls };
}

test('local catalog adds four own presets while retaining client video configuration', () => {
    const input = { method: 'POST', url: 'https://firebaseremoteconfig.googleapis.com/v1/projects/locket-4252a/namespaces/firebase:fetch' };
    const response = { status: 200, body: JSON.stringify(fixtures.firebase) };
    const result = runHook(input, response, { script: 'client', mode: 'response-local' });
    const entries = JSON.parse(result.body).entries;
    const catalog = JSON.parse(entries.camera_filter_config);
    assert.deepEqual(catalog.filters.map(item => item.id), ids);
    assert.equal(catalog.filters[2].captureCountHint, 4);
    assert.equal(catalog.filters[2].ptbFrameId, 'local_pb_strip4');
    assert.equal(entries.video_max_duration, '60.0');
    assert.doesNotMatch(JSON.stringify(catalog), /https?:\/\//);
    const base = JSON.parse(runHook(input, response, { script: 'client', mode: 'response' }).body);
    assert.equal(base.entries.camera_filter_config, undefined, 'Base module does not enable the local image flow');
});

test('local catalog enables its picker gates while the base module preserves them', () => {
    const data = JSON.parse(JSON.stringify(fixtures.firebase));
    data.entries.feature_gates = JSON.stringify({ camera_filter_sheet: 'disabled',
        camera_filters: 'disabled', ai_filters: 'disabled', unrelated_feature: 'disabled' });
    const input = { method: 'POST', url: 'https://firebaseremoteconfig.googleapis.com/v1/projects/locket-4252a/namespaces/firebase:fetch' };
    const response = { status: 200, body: JSON.stringify(data) };
    for (const mode of ['response', 'response-local']) {
        const entries = JSON.parse(runHook(input, response, { script: 'client', mode }).body).entries;
        const gates = JSON.parse(entries.feature_gates);
        for (const name of ['camera_filter_sheet', 'camera_filters', 'ai_filters']) {
            assert.equal(gates[name], mode === 'response-local' ? 'enabled' : 'disabled');
        }
        assert.equal(gates.unrelated_feature, 'disabled');
    }
});

test('Firebase project-number route applies both cache cleanup and local catalog', () => {
    const input = { method: 'POST',
        url: 'https://firebaseremoteconfig.googleapis.com/v1/projects/641029076083/namespaces/firebase:fetch?key=SYNTHETIC',
        headers: { 'If-None-Match': 'synthetic', 'User-Agent': 'Firebase/Synthetic' } };
    assert.deepEqual(runHook(input, undefined, { script: 'client', mode: 'request' }), {
        headers: { 'User-Agent': 'Firebase/Synthetic' }
    });
    const result = runHook(input, { status: 200, body: JSON.stringify(fixtures.firebase) },
        { script: 'client', mode: 'response-local' });
    assert.deepEqual(JSON.parse(JSON.parse(result.body).entries.camera_filter_config).pickerFilters, ids);
});

test('local image request sends selected fields only to the fixed private processor', () => {
    const input = request({ filterId: 'local_ai_ink', imageUrl: source, userId: 'SYNTHETIC_PRIVATE_ID',
        secret: 'SYNTHETIC_APP_TOKEN', prompt: 'should not be forwarded' });
    Object.defineProperty(input, 'headers', { get() { assert.fail('Locket headers read'); } });
    const { result, calls } = hook(input);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://locket-local.test:9443/v1/images/edit');
    assert.deepEqual(JSON.parse(calls[0].body), { presetId: 'local_ai_ink', imageUrl: source });
    assert.deepEqual(calls[0].headers, { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' });
    assert.equal(calls[0]['auto-redirect'], false);
    assert.equal(calls[0]['auto-cookie'], false);
    assert.equal(result.response.status, 200);
    assert.equal(JSON.parse(result.response.body).result.imageUrl, outputUrl);
    assert.doesNotMatch(result.response.body, /SYNTHETIC_PRIVATE_ID|SYNTHETIC_APP_TOKEN|input\.png/);
});

test('local image hook supports callable data wrappers and own prompt ID', () => {
    const input = request({ data: { prompt: 'local_ai_watercolor', image_url: source } });
    input.url = 'https://us-central1-locket-4252a.cloudfunctions.net/generateFilteredImage';
    assert.equal(hook(input).result.response.status, 200);
});

test('Photobooth sends four inputs in order and never repeats a single photo', () => {
    const images = [1, 2, 3, 4].map(index => source + '&index=' + index);
    const { result, calls } = hook(request({ filterId: 'local_pb_strip4', imageUrls: images }));
    assert.equal(result.response.status, 200);
    assert.equal(calls[0].url, 'https://locket-local.test:9443/v1/images/compose');
    assert.deepEqual(JSON.parse(calls[0].body).imageUrls, images);
    const rejected = hook(request({ filterId: 'local_pb_strip4', imageUrl: source }));
    assert.equal(rejected.result.response.status, 400);
    assert.equal(rejected.calls.length, 0);
});

test('missing/private token configuration blocks matched requests without cloud fallback', () => {
    for (const value of ['', 'UNCONFIGURED', 'short', 'X'.repeat(44)]) {
        const { result, calls } = hook(request(), { token: value });
        assert.equal(result.response.status, 503);
        assert.equal(calls.length, 0);
    }
});

test('unknown presets, ambiguous aliases and malformed inputs are blocked', () => {
    for (const data of [{ filterId: 'cloud_ai', imageUrl: source },
        { filterId: 'local_ai_ink', filter_id: 'local_ai_watercolor', prompt: 'local_ai_ink', imageUrl: source },
        { filterId: 'local_ai_ink', imageUrl: source, image_url: source },
        { filterId: 'local_ai_ink', imageUrl: 'https://evil.example/image.png' },
        { filterId: 'local_ai_ink', imageUrl: 'https://storage.googleapis.com.evil.example/image.png' },
        { filterId: 'local_ai_ink', imageUrls: [source, source] },
        { filterId: 'local_ai_ink', imageUrl: source + '#fragment' }, []]) {
        const { result, calls } = hook(request(data));
        assert.equal(result.response.status, 400);
        assert.equal(calls.length, 0);
    }
    const broken = request(); broken.body = '{';
    assert.equal(hook(broken).result.response.status, 400);
    broken.body = ' '.repeat(65537);
    assert.equal(hook(broken).result.response.status, 400);
});

test('local backend errors cannot send the original image request to cloud AI', () => {
    for (const post of [
        (settings, callback) => callback(new Error('local network failed')),
        (settings, callback) => callback(null, { status: 503 }, '{}'),
        (settings, callback) => callback(null, { status: 200 }, '{'),
        (settings, callback) => callback(null, { status: 200 }, JSON.stringify({ outputUrl: 'https://evil.example/changed.png', local_only: true, expiresIn: 120 })),
        (settings, callback) => callback(null, { status: 200 }, JSON.stringify({ outputUrl, local_only: false, expiresIn: 120 }))
    ]) {
        const { result, calls } = hook(request(), { post });
        assert.equal(result.response.status, 503);
        assert.equal(calls.length, 1);
        assert.deepEqual(Object.keys(result), ['response']);
    }
});

test('timeout wins over late/duplicate callbacks and completes once', () => {
    let timeout;
    const { result } = hook(request(), {
        globals: { setTimeout(callback) { timeout = callback; return 1; }, clearTimeout() {} },
        post(settings, callback) {
            timeout();
            callback(null, { status: 200 }, JSON.stringify({ outputUrl, local_only: true, expiresIn: 120 }));
            callback(new Error('late failure'));
        }
    });
    assert.equal(result.response.status, 504);
});

test('out-of-scope URLs pass through before reading image body', () => {
    for (const url of ['https://bank.example/generateFilteredImage',
        'https://api.locketcamera.com/generateFilteredImage/extra',
        'https://api.locketcamera.com.evil.example/generateFilteredImage',
        'http://api.locketcamera.com/generateFilteredImage',
        'https://api.locketcamera.com/generateFilteredImage#fragment']) {
        let reads = 0;
        const input = { method: 'POST', url };
        Object.defineProperty(input, 'body', { get() { reads++; return '{}'; } });
        const { result, calls } = hook(input);
        assert.deepEqual(result, {});
        assert.equal(calls.length, 0);
        assert.equal(reads, 0);
    }
    assert.equal(hook({ ...request(), method: 'GET' }).result.response.status, 405);
});

test('local module is complete, uses one Firebase response hook and no backend MITM', () => {
    const text = fs.readFileSync(path.join(__dirname, '../LocketLocal.module'), 'utf8');
    assert.match(text, /^#!arguments=token:UNCONFIGURED$/m);
    assert.match(text, /argument=response-local/);
    assert.match(text, /argument=\{\{\{token\}\}\}/);
    const hosts = text.match(/^hostname = (.+)$/m)[1];
    assert.equal(hosts, '%APPEND% api.revenuecat.com, firebaseremoteconfig.googleapis.com, api.locketcamera.com, us-central1-locket-4252a.cloudfunctions.net');
    assert.doesNotMatch(hosts, /\*|locket-local\.test/);
    assert.equal(text.split('\n').filter(line => /type=http-response/.test(line)).length, 1);
    for (const line of text.split('\n').filter(line => /^LocketClient(?:Cache|Response) = /.test(line))) {
        const pattern = new RegExp(line.match(/pattern=([^,]+),argument=/)[1]);
        assert.equal(pattern.test('https://firebaseremoteconfig.googleapis.com/v1/projects/641029076083/namespaces/firebase:fetch'), true);
        assert.equal(pattern.test('https://firebaseremoteconfig.googleapis.com/v1/projects/6410290760830/namespaces/firebase:fetch'), false);
    }
    assert.doesNotMatch(text, /\[Proxy|\[Host|\[Map Local|skip.*verify|youtube|openai|trycloudflare/i);
    for (const match of text.matchAll(/script-path=([^,\n]+)/g)) {
        assert.match(match[1], /^(?:locket-client-1\.2\.1\.js|locket-local-1\.2\.0\.js|https:\/\/raw\.githubusercontent\.com\/dovandat2006-beep\/LocketGoldv2\/[0-9a-f]{40}\/scripts\/locket-(?:client|local)\.js)$/);
    }
});

test('local hook contains no remote loader, storage, log or dynamic execution', () => {
    const text = fs.readFileSync(path.join(__dirname, '../scripts/locket-local.js'), 'utf8');
    assert.doesNotMatch(text, /\b(?:eval|Function|require|import|console|process|globalThis)\b|\$(?:persistentStore|prefs|notification)\b/);
    assert.doesNotMatch(text, /\b(?:const|let|async|await|class)\b|=>|`|\?\.|\?\?/);
    assert.equal((text.match(/\$httpClient\.post\(/g) || []).length, 1);
    assert.match(text, /url: "https:\/\/locket-local\.test:9443\/v1\/images\/"/);
});
