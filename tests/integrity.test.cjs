'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

test('integrity verifier detects modified, missing, extra files and symlinks', t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'locket-integrity-test-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    fs.mkdirSync(path.join(directory, 'tools'));
    const verifier = path.join(directory, 'tools/integrity.cjs');
    fs.copyFileSync(path.join(__dirname, '../tools/integrity.cjs'), verifier);
    const sample = path.join(directory, 'sample.txt');
    fs.writeFileSync(sample, 'audited source\n');
    const baseline = ['sample.txt', 'tools/integrity.cjs'].map(file =>
        crypto.createHash('sha256').update(fs.readFileSync(path.join(directory, file))).digest('hex') + '  ' + file
    ).join('\n') + '\n';
    fs.writeFileSync(path.join(directory, 'SHA256SUMS'), baseline);
    const run = () => spawnSync(process.execPath, [verifier], { encoding: 'utf8' });
    assert.equal(run().status, 0);
    fs.writeFileSync(sample, 'tampered\n');
    assert.equal(run().status, 1);
    fs.unlinkSync(sample);
    assert.equal(run().status, 1);
    fs.writeFileSync(sample, 'audited source\n');
    fs.writeFileSync(path.join(directory, 'extra.js'), 'unexpected\n');
    assert.equal(run().status, 1);
    fs.unlinkSync(path.join(directory, 'extra.js'));
    fs.symlinkSync(sample, path.join(directory, 'linked.txt'));
    assert.equal(run().status, 1);
    fs.unlinkSync(path.join(directory, 'linked.txt'));
    assert.equal(run().status, 0);
    assert.equal(spawnSync(process.execPath, [verifier, '--write']).status, 1);
});
