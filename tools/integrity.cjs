'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const ignored = new Set(['.git', '.lab-tls', '.local-ai', '__pycache__', 'dist', 'node_modules', '.DS_Store', 'SHA256SUMS']);

function files(directory = root, prefix = '') {
    const result = [];
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        if (ignored.has(entry.name)) continue;
        const relative = prefix + entry.name;
        if (entry.isSymbolicLink()) throw new Error('Symlinks are not allowed in audited sources');
        if (entry.isDirectory()) result.push(...files(path.join(directory, entry.name), relative + '/'));
        else if (entry.isFile()) result.push(relative);
        else throw new Error('Unexpected source file type');
    }
    return result.sort();
}

function manifest() {
    return files().map(file => crypto.createHash('sha256')
        .update(fs.readFileSync(path.join(root, file))).digest('hex') + '  ' + file).join('\n') + '\n';
}

try {
    if (process.argv.length !== 2) throw new Error('Verifier takes no arguments; never resets the trusted baseline');
    const expected = fs.readFileSync(path.join(root, 'SHA256SUMS'), 'utf8');
    if (expected !== manifest()) throw new Error('Source set or SHA-256 mismatch');
    console.log('Integrity OK: source set and SHA-256 digests match SHA256SUMS.');
} catch (error) {
    console.error('Integrity FAILED. Restore audited files and baseline from a trusted commit; do not auto-regenerate.');
    process.exitCode = 1;
}
