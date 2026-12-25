/**
 * The account and asset IDs a BitShares transaction refers to.
 *
 * visualize() fetches these before beautify() describes each operation for
 * the approval prompt. beautify() can only show accounts and assets that
 * were fetched, so a path below that does not match the operation's field
 * name (see library/serializer/operations.js) fetches nothing: the
 * operation then gets no rows and the whole request is rejected with
 * "There's an issue with the format of an operation!".
 * test/bitshares-op-ids.test.mjs checks these paths against the serializer
 * and against the lookups in beautify.js.
 *
 * @module bitshares/opIds
 */

/** Paths to fields that hold an account ID (1.2.x). */
export const ACCOUNT_ID_KEYS = [
    "from",
    "from_account",
    "to",
    "witness_account",
    "fee_paying_account",
    "funding_account",
    "seller",
    "registrar",
    "referrer",
    "account",
    "authorizing_account",
    "account_to_list",
    "account_to_upgrade",
    "account_id",
    "issuer",
    "issue_to_account",
    "payer",
    "publisher",
    "authorized_account",
    "withdraw_from_account",
    "withdraw_to_account",
    "committee_member_account",
    "creator",
    "owner",
    "owner_account",
    "new_owner",
    "deposit_to_account",
    "bidder",
    "new_issuer",
    "redeemer",
    "update_issuer",
    "borrower",
];

/** Paths to fields that hold an asset ID (1.3.x). */
export const ASSET_ID_KEYS = [
    "amount.asset_id",
    "min_to_receive.asset_id",
    "amount_to_sell.asset_id",
    "delta_collateral.asset_id",
    "delta_debt.asset_id",
    "asset_to_update",
    "new_options.short_backing_asset",
    "asset_to_issue.asset_id",
    "amount_to_reserve.asset_id",
    "asset_id",
    "asset_to_settle",
    "settle_price.base.asset_id",
    "settle_price.quote.asset_id",
    "withdrawal_limit.asset_id",
    "amount_to_withdraw.asset_id",
    "amount_to_claim.asset_id",
    "additional_collateral.asset_id",
    "debt_covered.asset_id",
    "amount_for_new_target.asset_id",
    "asset_a",
    "asset_b",
    "share_asset",
    "amount_a.asset_id",
    "amount_b.asset_id",
    "share_amount.asset_id",
    "delta_amount.asset_id",
    "borrow_amount.asset_id",
    "repay_amount.asset_id",
    "fund_fee.asset_id",
    "collateral.asset_id",
    "credit_fee.asset_id",
    "delta_amount_to_sell.asset_id",
    "fee.asset_id",
];

/**
 * Returns the value at a dot-separated path, or undefined.
 * @param {Object} obj
 * @param {string} path - e.g. "amount_to_reserve.asset_id"
 * @returns {*}
 */
function get(obj, path) {
    const result = path
        .split(".")
        .reduce(
            (res, key) => (res !== null && res !== undefined ? res[key] : res),
            obj
        );
    return result !== obj ? result : undefined;
}

/**
 * Lists the account and asset IDs that a transaction's operations refer to.
 *
 * @param {Array<[number, Object]>} operations - Transaction operations, each [opType, opContents].
 * @returns {{accounts: string[], assets: string[]}} IDs in first-seen order, without duplicates.
 */
export function collectIds(operations) {
    const accounts = [];
    const assets = [];
    for (const operation of operations) {
        const op = operation[1];
        for (const key of ACCOUNT_ID_KEYS) {
            const id = get(op, key);
            if (id && typeof id === "string" && !accounts.includes(id)) {
                accounts.push(id);
            }
        }
        for (const key of ASSET_ID_KEYS) {
            const id = get(op, key);
            if (id && !assets.includes(id)) {
                assets.push(id);
            }
        }
    }
    return { accounts, assets };
}
