'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { handler, privateAddress, start } = require('../tools/lab-server.cjs');
const { runHook, requestFor } = require('./harness.cjs');
const fixtures = require('./fixtures/scenarios.json');

test('server refuses public and wildcard bind addresses', () => {
    for (const host of ['0.0.0.0', '::', '8.8.8.8', 'example.com', '10.0.0.999', '172.32.0.1']) {
        assert.equal(privateAddress(host), false);
        assert.throws(() => start({ host }), /loopback|private/);
    }
    for (const host of ['127.0.0.1', '10.0.0.2', '172.16.0.2', '172.31.0.2', '192.168.1.2']) {
        assert.equal(privateAddress(host), true);
    }
    assert.throws(() => start({}), /--cert and --key/);
});

test('local HTTPS fixtures, hook integration, TLS validation and faults', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'locket-lab-test-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const config = path.join(__dirname, '../tools/lab-tls.cnf');
    const rootFile = path.join(directory, 'root.pem');
    const rootKey = path.join(directory, 'root.key');
    const csr = path.join(directory, 'server.csr');
    const certFile = path.join(directory, 'cert.pem');
    const keyFile = path.join(directory, 'key.pem');
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
        '-config', config, '-extensions', 'root_ca', '-subj', '/CN=Locket Personal Lab Local CA',
        '-keyout', rootKey, '-out', rootFile], { stdio: 'ignore' });
    execFileSync('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-config', config,
        '-subj', '/CN=locket-lab.test', '-keyout', keyFile, '-out', csr], { stdio: 'ignore' });
    execFileSync('openssl', ['x509', '-req', '-days', '1', '-in', csr, '-CA', rootFile,
        '-CAkey', rootKey, '-CAcreateserial', '-extfile', config, '-extensions', 'lab_server',
        '-out', certFile], { stdio: 'ignore' });
    const cert = fs.readFileSync(certFile);
    const ca = fs.readFileSync(rootFile);
    const server = https.createServer({ cert, key: fs.readFileSync(keyFile), minVersion: 'TLSv1.2' }, handler);
    t.after(() => new Promise(resolve => server.close(resolve)));
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const port = server.address().port;

    function get(route, options = {}) {
        return new Promise((resolve, reject) => {
            const request = https.request({
                host: '127.0.0.1', port, servername: 'locket-lab.test', ca,
                path: route, method: 'GET', headers: { host: 'locket-lab.test:8443' },
                agent: false, ...options
            }, response => {
                let body = '';
                response.setEncoding('utf8');
                response.on('data', chunk => { body += chunk; });
                response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
                response.on('error', reject);
            });
            request.setTimeout(2000, () => request.destroy(new Error('test timeout')));
            request.on('error', reject);
            request.end();
        });
    }

    for (const [scenario, fixture] of Object.entries(fixtures)) {
        await t.test(`HTTPS end to end: ${scenario}`, async () => {
            const response = await get(`/v1/scenarios/${scenario}`);
            assert.equal(response.status, 200);
            assert.equal(response.headers['cache-control'], 'no-store');
            assert.deepEqual(JSON.parse(response.body), fixture);
            const output = JSON.parse(runHook(requestFor(scenario), response).body);
            assert.equal(output.lab_result.scenario, scenario);
            assert.equal(output.lab_result.simulation_only, true);
        });
    }

    await t.test('invalid JSON and HTTP 503 pass through unchanged', async () => {
        for (const [scenario, status] of [['invalid-json', 200], ['unavailable', 503]]) {
            const response = await get(`/v1/scenarios/${scenario}`);
            assert.equal(response.status, status);
            assert.deepEqual(runHook(requestFor(scenario), response), {});
        }
    });
    await t.test('disconnect produces a connection error, no fabricated successful response', async () => {
        await assert.rejects(get('/v1/scenarios/disconnect'), /socket hang up|ECONNRESET/);
    });
    await t.test('unknown paths, queries, hosts and methods are rejected', async () => {
        assert.equal((await get('/v1/scenarios/active?token=CANARY')).status, 404);
        assert.equal((await get('/v1/scenarios/toString')).status, 404);
        assert.equal((await get('/upload')).status, 404);
        assert.equal((await get('/v1/scenarios/active', { method: 'POST' })).status, 405);
        assert.equal((await get('/v1/scenarios/active', { headers: { host: 'other.example' } })).status, 421);
    });
    await t.test('untrusted certificate and wrong hostname are rejected', async () => {
        await assert.rejects(get('/v1/scenarios/active', { ca: undefined }), /self.signed|certificate/i);
        await assert.rejects(get('/v1/scenarios/active', { servername: 'wrong.test' }), /hostname|altnames/i);
    });
});
