'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runHook, requestFor } = require('./harness.cjs');
const fixtures = require('./fixtures/scenarios.json');
const clone = value => JSON.parse(JSON.stringify(value));
const responseFor = value => ({ status: 200, body: JSON.stringify(value) });
const evaluate = value => JSON.parse(runHook(requestFor(value.lab.scenario), responseFor(value)).body).lab_result;

// Expected behavior specified independently of the implementation.
const expected = {
    free: [false, 'no_entitlement', 'subscription_inactive'],
    active: [true, 'entitled', 'allowed_in_lab'],
    trial: [true, 'entitled', 'allowed_in_lab'],
    cancelled: [true, 'entitled', 'allowed_in_lab'],
    expired: [false, 'expired', 'subscription_inactive'],
    'billing-grace': [true, 'billing_grace', 'allowed_in_lab'],
    'billing-expired': [false, 'expired', 'subscription_inactive'],
    lifetime: [true, 'entitled', 'allowed_in_lab'],
    unverified: [false, 'unverified_lab_data', 'subscription_inactive'],
    'server-denied': [true, 'entitled', 'server_denied'],
    'client-disabled': [true, 'entitled', 'client_capability_missing']
};

for (const [scenario, [active, reason, featureReason]] of Object.entries(expected)) {
    test(`synthetic subscription: ${scenario}`, () => {
        const snapshot = JSON.stringify(fixtures[scenario]);
        const result = evaluate(fixtures[scenario]);
        assert.equal(result.version, '1.0.1');
        assert.equal(result.simulation_only, true);
        assert.equal(result.scenario, scenario);
        assert.deepEqual(result.gold, { active, reason });
        for (const feature of Object.values(result.features)) {
            assert.equal(feature.reason, featureReason);
            assert.equal(feature.usable_in_lab, featureReason === 'allowed_in_lab');
            assert.equal(feature.client_available, active && scenario !== 'client-disabled');
            assert.equal(feature.server_allowed, scenario !== 'server-denied');
        }
        assert.equal(JSON.stringify(fixtures[scenario]), snapshot);
    });
}

test('feature policy is independent for each capability', () => {
    const data = clone(fixtures.active);
    data.lab.server_policy.video60 = false;
    data.lab.client_capabilities.audio = false;
    const result = evaluate(data);
    assert.deepEqual(Object.keys(result.features).sort(), ['audio', 'video60']);
    assert.equal(result.features.video60.reason, 'server_denied');
    assert.equal(result.features.audio.reason, 'client_capability_missing');
});

test('expiry boundary is inactive and future purchase is rejected', () => {
    const data = clone(fixtures.active);
    data.subscriber.entitlements.lab_gold.expires_date = data.request_date;
    assert.equal(evaluate(data).gold.active, false);
    data.subscriber.entitlements.lab_gold.purchase_date = '2026-12-03T00:00:00.000Z';
    assert.deepEqual(runHook(requestFor(), responseFor(data)), {});
});

test('missing/failed verification never activates lab access', () => {
    for (const verification of ['failed', 'not_requested']) {
        const data = clone(fixtures.active);
        data.lab.verification = verification;
        assert.equal(evaluate(data).gold.active, false);
    }
});

const mutations = {
    'production sandbox flag': d => { d.subscriber.subscriptions.lab_gold_monthly.is_sandbox = false; },
    'wrong user': d => { d.subscriber.original_app_user_id = 'not-a-lab-user'; },
    'missing marker': d => { delete d.lab; },
    'wrong schema': d => { d.lab.schema = 2; },
    'simulation disabled': d => { d.lab.simulation_only = false; },
    'scenario mismatch': d => { d.lab.scenario = 'free'; },
    'unknown verification': d => { d.lab.verification = 'forged'; },
    'string capability': d => { d.lab.client_capabilities.video60 = 'true'; },
    'missing server policy': d => { delete d.lab.server_policy; },
    'unknown entitlement': d => { d.subscriber.entitlements.gold = {}; },
    'unknown product': d => { d.subscriber.entitlements.lab_gold.product_identifier = 'real_product'; },
    'extra subscription': d => { d.subscriber.subscriptions.real_product = {}; },
    'missing subscription': d => { d.subscriber.subscriptions = {}; },
    'inconsistent free data': d => { d.subscriber.entitlements = {}; },
    'bad period': d => { d.subscriber.subscriptions.lab_gold_monthly.period_type = 'unexpected'; },
    'bad expiry': d => { d.subscriber.entitlements.lab_gold.expires_date = 'yesterday'; },
    'normalized invalid date': d => { d.request_date = '2026-02-30T00:00:00.000Z'; },
    'invalid grace': d => { d.subscriber.subscriptions.lab_gold_monthly.grace_period_expires_date = 'bad'; },
    'expiry before purchase': d => { d.subscriber.entitlements.lab_gold.expires_date = '2026-11-01T00:00:00.000Z'; },
    'array subscriber': d => { d.subscriber = []; }
};
for (const [name, mutate] of Object.entries(mutations)) {
    test(`preserves invalid input: ${name}`, () => {
        const data = clone(fixtures.active);
        mutate(data);
        assert.deepEqual(runHook(requestFor(), responseFor(data)), {});
    });
}

test('malformed/large/binary/empty JSON is preserved', () => {
    for (const body of ['{', '', 'null', '[]', 'true', '"text"', ' '.repeat(16385), new Uint8Array([1]), undefined]) {
        assert.deepEqual(runHook(requestFor(), { status: 200, body }), {});
    }
});

test('connection errors and non-200 responses are preserved without retries', () => {
    for (const response of [undefined, null, {}, { status: 503 }, { status: 401 }, { status: 304 }]) {
        assert.deepEqual(runHook(requestFor(), response), {});
    }
    assert.equal(JSON.parse(runHook(requestFor(), {
        status: '200', body: JSON.stringify(fixtures.active)
    }).body).lab_result.gold.active, true);
    assert.deepEqual(runHook(undefined, undefined), {});
});

test('does not access request body, credentials, cookies or response headers', () => {
    const request = requestFor();
    const response = responseFor(fixtures.active);
    for (const key of ['headers', 'body']) {
        Object.defineProperty(request, key, { get() { throw new Error('Sensitive request field accessed'); } });
    }
    Object.defineProperty(response, 'headers', { get() { throw new Error('Sensitive response headers accessed'); } });
    assert.ok(runHook(request, response).body);
});

test('unknown fields and canary data never appear in derived output', () => {
    const data = clone(fixtures.active);
    data.private = 'SYNTHETIC_SECRET_CANARY';
    data.subscriber.private = 'SYNTHETIC_SECRET_CANARY';
    const result = runHook(requestFor(), responseFor(data));
    assert.doesNotMatch(result.body, /SYNTHETIC_SECRET_CANARY/);
    assert.deepEqual(Object.keys(JSON.parse(result.body)), ['lab_result']);
});

module.exports = { expected };
