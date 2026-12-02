'use strict';
// Only serves fixed synthetic data. No proxying, uploads, access logs or outbound requests.
const https = require('node:https');
const fs = require('node:fs');
const net = require('node:net');
const fixtures = require('../tests/fixtures/scenarios.json');

function handler(request, response) {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Connection', 'close');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status, body) => { response.writeHead(status); response.end(body); };
    if (request.method !== 'GET') return send(405, '{"error":"GET only"}');
    if (request.headers.host !== 'locket-lab.test:8443') return send(421, '{"error":"Lab host only"}');
    if (request.url === '/v1/scenarios/invalid-json') return send(200, '{');
    if (request.url === '/v1/scenarios/unavailable') return send(503, '{"error":"Simulated unavailable"}');
    if (request.url === '/v1/scenarios/disconnect') return request.socket.destroy();
    const match = /^\/v1\/scenarios\/([a-z-]+)$/.exec(request.url);
    if (!match || !Object.hasOwn(fixtures, match[1])) return send(404, '{"error":"Unknown lab route"}');
    send(200, JSON.stringify(fixtures[match[1]]));
}

function privateAddress(host) {
    if (net.isIP(host) !== 4) return false;
    const [a, b] = host.split('.').map(Number);
    return host === '127.0.0.1' || a === 10 || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168);
}

function start({ host = '127.0.0.1', cert, key }) {
    if (!privateAddress(host)) throw new Error('Bind to loopback or an explicit private LAN IPv4 address');
    if (!cert || !key) throw new Error('Supply --cert and --key; TLS verification must stay enabled');
    const server = https.createServer({
        cert: fs.readFileSync(cert), key: fs.readFileSync(key), minVersion: 'TLSv1.2'
    }, handler);
    server.requestTimeout = 5000;
    server.headersTimeout = 5000;
    server.timeout = 5000;
    server.maxHeadersCount = 32;
    server.on('tlsClientError', () => {}); // Never log connection metadata.
    server.on('error', () => {
        console.error('Lab server failed to listen or encountered a server error.');
        process.exitCode = 1;
    });
    server.listen(8443, host, () => console.log('Synthetic HTTPS lab ready on port 8443. Ctrl+C to stop.'));
    return server;
}

if (require.main === module) {
    try {
        const options = {};
        const args = process.argv.slice(2);
        for (let i = 0; i < args.length; i += 2) {
            const key = args[i].slice(2);
            if (!args[i].startsWith('--') || !['host', 'cert', 'key'].includes(key) ||
                    !args[i + 1] || Object.hasOwn(options, key)) {
                throw new Error('Usage: node tools/lab-server.cjs --cert FILE --key FILE [--host PRIVATE_IP]');
            }
            options[key] = args[i + 1];
        }
        start(options);
    } catch (error) {
        console.error('Unable to start lab. Check arguments, local TLS files and bind address.');
        process.exitCode = 1;
    }
}

module.exports = { handler, privateAddress, start };
