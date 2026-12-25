// Regression tests for the BitShares approval prompt: every account and asset
// an operation shows must be fetched first (bitshares/opIds.js), or
// beautify() gives the operation no rows and the request is rejected with
// "There's an issue with the format of an operation!".
//
// Run with `npm test` (Node 22+). No network: account and asset data are fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { collectIds, ACCOUNT_ID_KEYS, ASSET_ID_KEYS } from '../src/lib/blockchains/bitshares/opIds.js';
import beautify from '../src/lib/blockchains/bitshares/beautify.js';

const source = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

// What the node would return for the IDs visualize() asks for
const ACCOUNTS = { '1.2.100': 'alice', '1.2.200': 'bob' };
const ASSETS = {
    '1.3.0': { id: '1.3.0', symbol: 'BTS', precision: 5 },
    '1.3.121': { id: '1.3.121', symbol: 'USD', precision: 4 },
};

/**
 * Does what BitShares.visualize() does after parsing: fetch only the
 * collected IDs, then describe each operation.
 */
async function describe(operations, method) {
    const ids = collectIds(operations);
    const accountResults = ids.accounts
        .filter((id) => ACCOUNTS[id])
        .map((id) => ({ id, accountName: ACCOUNTS[id] }));
    const assetResults = ids.assets.filter((id) => ASSETS[id]).map((id) => ASSETS[id]);
    return Promise.all(
        operations.map(([opType, opContents], i) =>
            beautify(accountResults, assetResults, opContents, operations[i], opType, { method })
        )
    );
}

const fee = { amount: '0', asset_id: '1.3.0' };

test('asset_reserve on its own fetches the burned asset and gets rows', async () => {
    const operations = [[15, {
        fee,
        payer: '1.2.100',
        amount_to_reserve: { amount: '50000', asset_id: '1.3.121' },
        extensions: [],
    }]];
    assert.ok(collectIds(operations).assets.includes('1.3.121'));
    const [op] = await describe(operations, 'asset_reserve');
    assert.ok(op.rows, 'asset_reserve has no rows');
    const amountRow = op.rows.find((row) => row.key === 'amount_to_reserve');
    assert.match(amountRow.params.amount_to_reserve, /USD/);
});

test('withdraw_permission_claim on its own fetches the withdrawn asset and gets rows', async () => {
    const operations = [[27, {
        fee,
        withdraw_permission: '1.12.5',
        withdraw_from_account: '1.2.100',
        withdraw_to_account: '1.2.200',
        amount_to_withdraw: { amount: '1000', asset_id: '1.3.121' },
    }]];
    assert.ok(collectIds(operations).assets.includes('1.3.121'));
    const [op] = await describe(operations, 'withdraw_permission_claim');
    assert.ok(op.rows, 'withdraw_permission_claim has no rows');
});

test('bid_collateral fetches the covered debt asset and gets rows', async () => {
    const operations = [[45, {
        fee,
        bidder: '1.2.100',
        additional_collateral: { amount: '100000', asset_id: '1.3.0' },
        debt_covered: { amount: '1000', asset_id: '1.3.121' },
        extensions: [],
    }]];
    assert.ok(collectIds(operations).assets.includes('1.3.121'));
    const [op] = await describe(operations, 'bid_collateral');
    assert.ok(op.rows, 'bid_collateral has no rows');
});

// Field names of every operation serializer, read from the source text
// (the vendored library's extensionless imports only load through webpack).
function serializerFields() {
    const text = source('../src/lib/blockchains/bitshares/library/serializer/operations.js');
    const fields = new Map();
    for (const block of text.matchAll(/new Serializer\(\s*"(\w+)",\s*\{([\s\S]*?)\n\}\);/g)) {
        for (const field of block[2].matchAll(/^\s*(\w+):\s*(.+?),?\s*$/gm)) {
            if (!fields.has(field[1])) fields.set(field[1], []);
            fields.get(field[1]).push(field[2]);
        }
    }
    return fields;
}

test('every scanned path names a real serializer field of the right type', () => {
    const fields = serializerFields();
    assert.ok(fields.size > 100, `parsed only ${fields.size} field names`);
    const problems = [];
    for (const key of ACCOUNT_ID_KEYS) {
        const types = fields.get(key);
        if (!types) problems.push(`${key}: no such field`);
        else if (!types.some((t) => t.includes('protocol_id_type("account")'))) problems.push(`${key}: not an account ID`);
    }
    for (const key of ASSET_ID_KEYS) {
        const [first, ...rest] = key.split('.');
        const types = fields.get(first);
        if (!types) problems.push(`${key}: no such field`);
        else if (rest.length === 0 && !types.some((t) => t.includes('protocol_id_type("asset")'))) problems.push(`${key}: not an asset ID`);
        else if (rest.join('.') === 'asset_id' && !types.some((t) => /^(optional\()?asset\)?$/.test(t))) problems.push(`${key}: not an asset amount`);
    }
    assert.deepEqual(problems, []);
});

test('every account and asset beautify() looks up is in the scan', () => {
    const text = source('../src/lib/blockchains/bitshares/beautify.js');
    const missing = new Set();
    const lookups = /(assetResults|accountResults)\.find\(\s*\(?(\w+)\)?\s*=>\s*\2\.id\s*===\s*opContents\.([\w.]+)/g;
    let count = 0;
    for (const [, results, , path] of text.matchAll(lookups)) {
        count++;
        const keys = results === 'assetResults' ? ASSET_ID_KEYS : ACCOUNT_ID_KEYS;
        if (!keys.includes(path)) missing.add(`${results}: ${path}`);
    }
    assert.ok(count > 100, `found only ${count} lookups`);
    assert.deepEqual([...missing], []);
});
