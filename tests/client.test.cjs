'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { runHook } = require('./harness.cjs');
const fixtures = require('./fixtures/client.json');
const clone = value => JSON.parse(JSON.stringify(value));
const rcRequest = () => ({ method: 'GET', url: 'https://api.revenuecat.com/v1/subscribers/synthetic-client-user',
    headers: { 'User-Agent': 'Locket/1.0 CFNetwork/Synthetic' } });
const firebaseRequest = () => ({ method: 'POST',
    url: 'https://firebaseremoteconfig.googleapis.com/v1/projects/locket-4252a/namespaces/firebase:fetch',
    headers: { 'User-Agent': 'Firebase/Synthetic' } });
const responseFor = data => ({ status: 200, body: JSON.stringify(data) });
const run = (request, response, mode = 'response', globals = {}) =>
    runHook(request, response, { script: 'client', mode, globals });

test('client injects Gold and retains other products and metadata', () => {
    const original = clone(fixtures.revenuecat);
    const output = run(rcRequest(), responseFor(original));
    assert.deepEqual(Object.keys(output), ['body']);
    const data = JSON.parse(output.body);
    const entitlement = data.subscriber.entitlements.Gold;
    assert.equal(entitlement.product_identifier, 'locket_1600_1y');
    assert.equal(entitlement.expires_date, '2099-12-31T23:59:59.000Z');
    assert.ok(Number.isFinite(Date.parse(entitlement.purchase_date)));
    assert.equal(data.subscriber.subscriptions.locket_1600_1y.is_sandbox, true);
    assert.equal(data.subscriber.subscriptions.locket_1600_1y.store_transaction_id, undefined);
    assert.equal(data.subscriber.subscriptions.locket_1600_1y.price, undefined);
    delete data.subscriber.entitlements.Gold;
    delete data.subscriber.subscriptions.locket_1600_1y;
    assert.deepEqual(data, fixtures.revenuecat);
    assert.deepEqual(original, fixtures.revenuecat);
    assert.deepEqual(run(rcRequest(), { status: 200, body: output.body }), {}, 'Active override is left intact');
});

test('client accepts POST receipts and preserves request body without reading it', () => {
    const request = { ...rcRequest(), method: 'POST', url: 'https://api.revenuecat.com/v1/receipts' };
    let reads = 0;
    Object.defineProperty(request, 'body', { get() { reads++; throw new Error('Receipt body read'); } });
    assert.ok(run(request, responseFor(fixtures.revenuecat)).body);
    assert.equal(reads, 0);
});

test('client preserves currently active and lifetime Gold byte for byte', () => {
    for (const expires of [null, '2098-01-01T00:00:00.000Z']) {
        const data = clone(fixtures.revenuecat);
        data.subscriber.entitlements.Gold = { expires_date: expires, product_identifier: 'paid_product' };
        assert.deepEqual(run(rcRequest(), responseFor(data)), {});
    }
});

test('client replaces expired Gold without removing other subscriber fields', () => {
    const data = clone(fixtures.revenuecat);
    data.subscriber.entitlements.Gold = { expires_date: '2000-01-01T00:00:00.000Z', product_identifier: 'old_product' };
    data.subscriber.subscriptions.locket_1600_1y = { custom_metadata: 'preserve-me' };
    const result = JSON.parse(run(rcRequest(), responseFor(data)).body);
    assert.equal(result.subscriber.entitlements.Gold.expires_date, '2099-12-31T23:59:59.000Z');
    assert.equal(result.subscriber.subscriptions.locket_1600_1y.custom_metadata, 'preserve-me');
});

test('client can initialize missing subscription maps on recognized subscriber data', () => {
    const data = { subscriber: { original_app_user_id: 'synthetic-client-user' } };
    assert.ok(JSON.parse(run(rcRequest(), responseFor(data)).body).subscriber.entitlements.Gold);
});

test('client applies 60-second and audio flags while preserving unrelated Firebase settings', () => {
    const result = JSON.parse(run(firebaseRequest(), responseFor(fixtures.firebase)).body);
    const entries = result.entries;
    assert.equal(result.templateVersion, fixtures.firebase.templateVersion);
    assert.equal(result.state, 'UPDATE');
    assert.deepEqual(JSON.parse(entries.camera), {
        max_duration: 60, quality_mbps: 2.5, unknown_camera_setting: true,
        gold_max_duration: 60, goldMaxDuration: 60, maxDuration: 60
    });
    assert.equal(JSON.parse(entries.camera_roll).max_duration, 60);
    assert.equal(JSON.parse(entries.camera_roll).quality_mbps, 3);
    assert.equal(JSON.parse(entries.feature_gates).longer_video, 'enabled');
    assert.equal(JSON.parse(entries.feature_gates).unrelated_feature, 'enabled');
    assert.equal(entries.video_max_duration, '60.0');
    for (const name of ['video_sound_enabled', 'microphone_enabled', 'camera_microphone_enabled']) {
        assert.equal(entries[name], 'true');
    }
    assert.equal(entries.unrelated_entry, 'leave-me-alone');
    assert.equal(entries.paywall_presentation_config, fixtures.firebase.entries.paywall_presentation_config);
    assert.deepEqual(fixtures.firebase, require('./fixtures/client.json').firebase);
});

test('video-only configuration preserves every unrelated gate and the native filter catalog', () => {
    const original = clone(fixtures.firebase);
    const gates = { video: 'disabled', camera_roll: 'disabled', longer_video: 'disabled',
        app_icon_picker: 'disabled', camera_theme: 'disabled', long_captions: 'disabled',
        unlimited_friends: 'disabled', profile_badge: 'disabled', remove_ads: 'disabled',
        custom_widget_frames: 'disabled', streak_recovery: 'disabled', locket_views: 'disabled',
        camera_filter_sheet: 'disabled', camera_filters: 'disabled', ai_filters: 'disabled' };
    original.entries.feature_gates = JSON.stringify(gates);
    original.entries.camera_filter_config = '{"filters":[{"id":"native-filter"}]}';
    const result = JSON.parse(run(firebaseRequest(), responseFor(original)).body).entries;
    const expected = { ...gates, video: 'enabled', camera_roll: 'enabled', longer_video: 'enabled' };
    assert.deepEqual(JSON.parse(result.feature_gates), expected);
    assert.equal(result.camera_filter_config, original.entries.camera_filter_config);
    const minimal = JSON.parse(run(firebaseRequest(), responseFor({entries: {camera: '{}'}})).body).entries;
    assert.equal(minimal.camera_filter_config, undefined);
    assert.deepEqual(Object.keys(JSON.parse(minimal.feature_gates)).sort(), ['camera_roll', 'longer_video', 'video']);
});

test('retired image endpoints and local mode perform no reads or network activity', () => {
    const response = {status: 200};
    Object.defineProperty(response, 'body', { get() { assert.fail('Unexpected image/body access'); } });
    for (const url of ['https://api.locketcamera.com/generateFilteredImage',
        'https://us-central1-locket-4252a.cloudfunctions.net/generateFilteredImage',
        'https://locket-local.test:9443/v1/images/compose']) {
        assert.deepEqual(run({method: 'POST', url}, response), {});
    }
    assert.deepEqual(run(firebaseRequest(), response, 'response-local'), {});
});

test('client accepts Firebase API-key query without reading or exporting credentials', () => {
    for (const project of ['locket-4252a', '641029076083']) {
        const request = firebaseRequest();
        request.url = request.url.replace('locket-4252a', project) + '?key=SYNTHETIC_PUBLIC_FIREBASE_KEY';
        const output = run(request, responseFor(fixtures.firebase));
        assert.ok(output.body);
        assert.equal(output.body.includes('SYNTHETIC_PUBLIC_FIREBASE_KEY'), false);
        request.headers['X-Goog-If-None-Match'] = 'synthetic';
        assert.deepEqual(run(request, undefined, 'request'), {headers: {'User-Agent': 'Firebase/Synthetic'}});
    }
});

test('client cache hook removes validators case-insensitively and preserves other headers', () => {
    for (const request of [rcRequest(), firebaseRequest()]) {
        const original = { ...request.headers, Authorization: 'SYNTHETIC_TOKEN', Cookie: 'SYNTHETIC_COOKIE',
            'If-None-Match': 'synthetic', 'IF-MODIFIED-SINCE': 'synthetic',
            'x-revenuecat-etag': 'rc', 'X-Goog-If-None-Match': 'firebase', 'X-Signature': 'leave-intact' };
        request.headers = { ...original };
        let reads = 0;
        Object.defineProperty(request, 'body', { get() { reads++; throw new Error('Body read'); } });
        const output = run(request, undefined, 'request');
        const expected = { ...original };
        delete expected['If-None-Match']; delete expected['IF-MODIFIED-SINCE'];
        delete expected[request.url.includes('revenuecat') ? 'x-revenuecat-etag' : 'X-Goog-If-None-Match'];
        assert.deepEqual(output, { headers: expected });
        assert.deepEqual(request.headers, original);
        assert.equal(reads, 0);
    }
});

test('cache hook is a no-op when validators are absent', () => {
    assert.deepEqual(run(rcRequest(), undefined, 'request'), {});
    assert.deepEqual(run(firebaseRequest(), undefined, 'request'), {});
});

test('response hook never reads authentication headers, request body or response headers', () => {
    const request = rcRequest();
    const response = responseFor(fixtures.revenuecat);
    for (const key of ['Authorization', 'Cookie']) {
        Object.defineProperty(request.headers, key, { enumerable: true, get() { assert.fail('Sensitive header read'); } });
    }
    Object.defineProperty(request, 'body', { get() { assert.fail('Request body read'); } });
    Object.defineProperty(response, 'headers', { get() { assert.fail('Response headers read'); } });
    assert.ok(run(request, response).body);
});

const otherAgents = [undefined, '', 'BankApp/1.0', 'OtherRevenueCatApp/1.0', 'NotLocket/1.0', 'My Locket App', 'LocketBank/1.0'];
for (const agent of otherAgents) {
    test(`client leaves other RevenueCat consumers untouched: ${String(agent)}`, () => {
        const request = rcRequest();
        request.headers = agent === undefined ? {} : { 'User-Agent': agent };
        let reads = 0;
        const response = { status: 200 };
        Object.defineProperty(response, 'body', { get() { reads++; return JSON.stringify(fixtures.revenuecat); } });
        assert.deepEqual(run(request, response), {});
        assert.deepEqual(run(request, undefined, 'request'), {});
        assert.equal(reads, 0);
    });
}

test('duplicate User-Agent headers are rejected; lower-case header is supported', () => {
    const request = rcRequest();
    request.headers['user-agent'] = 'Other/1.0';
    assert.deepEqual(run(request, responseFor(fixtures.revenuecat)), {});
    request.headers = { 'user-agent': 'Locket/1.0' };
    assert.ok(run(request, responseFor(fixtures.revenuecat)).body);
});

const rejectedURLs = [
    'https://api.revenuecat.com.evil.example/v1/subscribers/synthetic',
    'https://api.revenuecat.com:444/v1/subscribers/synthetic',
    'http://api.revenuecat.com/v1/subscribers/synthetic',
    'https://api.revenuecat.com/v2/subscribers/synthetic',
    'https://api.revenuecat.com/v1/subscribers/synthetic/attributes',
    'https://api.revenuecat.com/v1/subscribers/synthetic?other=true',
    'https://api.revenuecat.com/v1/subscribers/synthetic#fragment',
    'https://api.revenuecat.com/v1/subscribers/synthetic\n',
    'https://firebaseremoteconfig.googleapis.com/v1/projects/other-app/namespaces/firebase:fetch',
    'https://firebaseremoteconfig.googleapis.com/v1/projects/6410290760830/namespaces/firebase:fetch',
    'https://firebaseremoteconfig.googleapis.com/v1/projects/0641029076083/namespaces/firebase:fetch',
    'https://firebaseremoteconfig.googleapis.com/v1/projects/locket-4252a/namespaces/other:fetch',
    'https://firebaseremoteconfig.googleapis.com/v1/projects/locket-4252a/namespaces/firebase:fetch#fragment',
    'https://bank.example/v1/subscribers/synthetic',
    'https://api.locketcamera.com/generateFilteredImage'
];
for (const url of rejectedURLs) {
    test(`client rejects unrelated URL: ${JSON.stringify(url)}`, () => {
        let reads = 0;
        const response = { status: 200 };
        Object.defineProperty(response, 'body', { get() { reads++; return '{}'; } });
        for (const method of ['GET', 'POST']) {
            assert.deepEqual(run({ ...rcRequest(), method, url }, response), {});
        }
        assert.equal(reads, 0);
    });
}

test('client rejects incompatible methods and unknown/missing hook mode', () => {
    for (const request of [rcRequest(), firebaseRequest()]) {
        for (const method of ['PUT', 'PATCH', 'DELETE', 'HEAD']) {
            assert.deepEqual(run({ ...request, method }, responseFor(fixtures.revenuecat)), {});
        }
        for (const mode of ['', 'unknown', 'response-local']) {
            assert.deepEqual(run(request, responseFor(fixtures.revenuecat), mode), {});
        }
    }
    assert.deepEqual(run({ ...rcRequest(), method: 'POST' }, responseFor(fixtures.revenuecat)), {});
    assert.deepEqual(run({ ...firebaseRequest(), method: 'GET' }, responseFor(fixtures.firebase)), {});
});

test('client preserves network errors and HTTP failures without parsing bodies', () => {
    for (const response of [undefined, null, {}, { status: 401 }, { status: 429 }, { status: 503 }, { status: 304 }]) {
        assert.deepEqual(run(rcRequest(), response), {});
        assert.deepEqual(run(firebaseRequest(), response), {});
    }
    assert.deepEqual(run(undefined, undefined), {});
});

test('client preserves malformed JSON and oversized/binary responses', () => {
    for (const body of ['', '{', '[]', 'null', 'true', ' '.repeat(524289), new Uint8Array([1])]) {
        assert.deepEqual(run(rcRequest(), { status: 200, body }), {});
        assert.deepEqual(run(firebaseRequest(), { status: 200, body }), {});
    }
});

test('client preserves unexpected subscriber maps and special prototype properties', () => {
    for (const data of [{}, { subscriber: [] }, { subscriber: { original_app_user_id: '' } },
        { subscriber: { original_app_user_id: 'synthetic', entitlements: [] } },
        { subscriber: { original_app_user_id: 'synthetic', subscriptions: null } },
        { subscriber: { original_app_user_id: 'synthetic', entitlements: { Gold: [] } } },
        { subscriber: { original_app_user_id: 'synthetic', subscriptions: { locket_1600_1y: null } } },
        JSON.parse('{"subscriber":{"original_app_user_id":"synthetic","entitlements":{"__proto__":{}}}}')]) {
        assert.deepEqual(run(rcRequest(), responseFor(data)), {});
    }
    assert.equal({}.polluted, undefined);
});

test('client preserves NO_CHANGE, missing entries and invalid nested Firebase JSON', () => {
    for (const data of [{ state: 'NO_CHANGE' }, { entries: {} }, { entries: [] },
        { ...fixtures.firebase, state: 'NO_CHANGE' },
        { entries: { camera: '{' } }, { entries: { camera: '[]' } },
        { entries: { feature_gates: 'null' } },
        JSON.parse('{"entries":{"__proto__":{},"camera":"{}"}}')]) {
        assert.deepEqual(run(firebaseRequest(), responseFor(data)), {});
    }
});

test('host callback is invoked once even if it throws', () => {
    let count = 0;
    assert.throws(() => run(rcRequest(), responseFor(fixtures.revenuecat), 'response', {
        $done() { count++; throw new Error('host failure'); }
    }), /host failure/);
    assert.equal(count, 1);
});

test('client module has exact host scope, bounded scripts and owned pinned/local source', () => {
    const text = fs.readFileSync(path.join(__dirname, '../Locket.module'), 'utf8');
    const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '../scripts/locket-client.js'))).digest('hex');
    assert.match(text, new RegExp('^# Script-SHA256=' + digest + '$', 'm'));
    assert.deepEqual([...text.matchAll(/^\[(.+)\]$/gm)].map(x => x[1]), ['Rule', 'Script', 'MITM']);
    assert.deepEqual(text.match(/^hostname\s*=.*$/gm), [
        'hostname = %APPEND% api.revenuecat.com, firebaseremoteconfig.googleapis.com'
    ]);
    assert.doesNotMatch(text, /\[Proxy|\[Host|\[Map Local|skip.*verify|ca-p12|youtube|googlevideo|generateFilteredImage|cloudfunctions/i);
    const scripts = text.split('\n').filter(x => /^LocketClient(?:Cache|Response) = /.test(x));
    assert.equal(scripts.length, 2);
    const paths = [];
    for (const line of scripts) {
        const fields = Object.fromEntries(line.split(' = ')[1].split(',').map(item => {
            const index = item.indexOf('='); return [item.slice(0, index), item.slice(index + 1)];
        }));
        const pattern = new RegExp(fields.pattern);
        assert.equal(pattern.test(rcRequest().url), true);
        assert.equal(pattern.test(firebaseRequest().url), true);
        assert.equal(pattern.test(firebaseRequest().url + '?key=SYNTHETIC'), true);
        assert.equal(pattern.test(firebaseRequest().url.replace('locket-4252a', '641029076083')), true);
        for (const url of rejectedURLs) assert.equal(pattern.test(url), false, url);
        assert.equal(fields.timeout, '3');
        if (fields.type === 'http-response') {
            assert.equal(fields.argument, 'response');
            assert.equal(fields['requires-body'], '1');
            assert.equal(fields['max-size'], '524288');
        } else {
            assert.equal(fields.type, 'http-request');
            assert.equal(fields.argument, 'request');
            assert.equal(fields['requires-body'], undefined);
        }
        assert.match(fields['script-path'], /^(?:locket-client-1\.3\.0\.js|https:\/\/raw\.githubusercontent\.com\/dovandat2006-beep\/LocketGoldv2\/[0-9a-f]{40}\/scripts\/locket-client\.js)$/);
        paths.push(fields['script-path']);
    }
    assert.equal(paths[0], paths[1]);
});

test('client runtime has no I/O, storage, logs, dynamic execution or recent-only syntax', () => {
    const source = fs.readFileSync(path.join(__dirname, '../scripts/locket-client.js'), 'utf8');
    assert.doesNotMatch(source, /\b(?:eval|Function|require|import|XMLHttpRequest|WebSocket|setTimeout|setInterval|console|globalThis|process|Buffer)\b/);
    assert.doesNotMatch(source, /(?:^|[^\w:])fetch\s*\(|\$(?:httpClient|task|notification|persistentStore|prefs)\b/m);
    assert.doesNotMatch(source, /\b(?:const|let|async|await|class)\b|=>|`|\?\.|\?\?/);
    assert.doesNotMatch(source, /\\u[0-9a-f]{4}|fromCharCode|atob|btoa/);
});
