import BlockchainAPI from "./BlockchainAPI.js";
import {
    Apis,
    Aes,
    TransactionHelper,
    PrivateKey,
    PublicKey,
    TransactionBuilder,
    Signature,
} from "./bitshares/library";
import net from "net";

import * as Actions from "../Actions.js";

import beautify from "./bitshares/beautify.js";
import { humanReadableFloat } from "../assetUtils.js";

/**
 * Returns the value of a nested property within an object, given a string path.
 * @param {Object} obj - The object to search for the property.
 * @param {string} path - The string path of the property to retrieve.
 * @param {*} defaultValue - The default value to return if the property is not found.
 * @returns {*} The value of the property, or the default value if the property is not found.
 */
const get = (obj, path, defaultValue = undefined) => {
    const result = path
        .split(".")
        .reduce(
            (res, key) => (res !== null && res !== undefined ? res[key] : res),
            obj
        );
    return result !== undefined && result !== obj ? result : defaultValue;
};

/**
 * Splits an array into smaller arrays of a specified size.
 * @param {Array} input - The array to split.
 * @param {number} size - The size of each chunk.
 * @returns {Array} An array of smaller arrays, each of size 'size'.
 */
const chunk = (input, size) => {
    return input.reduce((arr, item, idx) => {
        return idx % size === 0
            ? [...arr, [item]]
            : [...arr.slice(0, -1), [...arr.slice(-1)[0], item]];
    }, []);
};

export default class BitShares extends BlockchainAPI {
    /*
     * Signing a Bitshares NFT with the user's account.
     * @param {string} key
     * @param {String} nft_object
     * @returns {Promise}
     */
    signNFT(key, nft_object) {
        let updatedObject = JSON.parse(nft_object);
        updatedObject.sig_pubkey_or_address = this.getPublicKey(key);
        return {
            key: this.getPublicKey(key),
            signed: updatedObject,
            signature: this._signString(
                key,
                JSON.stringify(updatedObject)
            ),
        };
    }

    /**
     * Tear down the BitShares WebSocket singleton.
     * Called by the factory on chain switch and at app shutdown.
     */
    async disconnect() {
        this._isConnected = false;
        this._isConnectedToNode = null;
        await Apis.destroy();
    }

    /**
     * Recalculate fees after updating the memo
     * @param {Object} operation 
     * @returns transaction object
     */
    calculateFee(operation) {
        return (async () => {
            try {
                await this.ensureConnection();

                let _refOperation = operation[1];
                _refOperation.fee.amount = 0; // force a fee recalculation!

                let tr = new TransactionBuilder();
                tr.add_type_operation("transfer", _refOperation);

                if (!tr) {
                    return null;
                }
                
                try {
                    await tr.set_required_fees();
                } catch (error) {
                    console.log({ error, location: "set_required_fees" });
                }

                return tr.toObject();
            } catch (error) {
                console.log({ error, location: "calculateFee" });
                throw error;
            }
        })();
    }

    /**
     * Returning the list of injectable operations
     * @returns {Array}
     */
    getOperationTypes() {
        // No virtual operations included
        return [
            // Beet based
            {
                id: Actions.INJECTED_CALL,
                from: "",
                method: Actions.INJECTED_CALL,
            },
            // Blockchain based:
            {
                id: 0,
                from: "",
                method: "transfer",
            },
            {
                id: 1,
                from: "seller",
                method: "limit_order_create",
            },
            {
                id: 2,
                from: "fee_paying_account",
                method: "limit_order_cancel",
            },
            {
                id: 3,
                from: "funding_account",
                method: "call_order_update",
            },
            {
                id: 5,
                from: "registrar",
                method: "account_create",
            },
            {
                id: 6,
                from: "account",
                method: "account_update",
            },
            {
                id: 7,
                from: "authorizing_account",
                method: "account_whitelist",
            },
            {
                id: 8,
                from: "account_to_upgrade",
                method: "account_upgrade",
            },
            {
                id: 9,
                from: "account_id",
                method: "account_transfer",
            },
            {
                id: 10,
                from: "issuer",
                method: "asset_create",
            },
            {
                id: 11,
                from: "issuer",
                method: "asset_update",
            },
            {
                id: 12,
                from: "issuer",
                method: "asset_update_bitasset",
            },
            {
                id: 13,
                from: "issuer",
                method: "asset_update_feed_producers",
            },
            {
                id: 14,
                from: "issuer",
                method: "asset_issue",
            },
            {
                id: 15,
                from: "payer",
                method: "asset_reserve",
            },
            {
                id: 16,
                from: "from_account",
                method: "asset_fund_fee_pool",
            },
            {
                id: 17,
                from: "account",
                method: "asset_settle",
            },
            {
                id: 18,
                from: "issuer",
                method: "asset_global_settle",
            },
            {
                id: 19,
                from: "publisher",
                method: "asset_publish_feed",
            },
            {
                id: 20,
                from: "witness_account",
                method: "witness_create",
            },
            {
                id: 21,
                from: "witness_account",
                method: "witness_update",
            },
            {
                id: 22,
                from: "fee_paying_account",
                method: "proposal_create",
            },
            {
                id: 23,
                from: "fee_paying_account",
                method: "proposal_update",
            },
            {
                id: 24,
                from: "fee_paying_account",
                method: "proposal_delete",
            },
            {
                id: 25,
                from: "withdraw_from_account",
                method: "withdraw_permission_create",
            },
            {
                id: 26,
                from: "withdraw_from_account",
                method: "withdraw_permission_update",
            },
            {
                id: 27,
                from: "withdraw_from_account",
                method: "withdraw_permission_claim",
            },
            {
                id: 28,
                from: "withdraw_from_account",
                method: "withdraw_permission_delete",
            },
            {
                id: 29,
                from: "committee_member_account",
                method: "committee_member_create",
            },
            {
                id: 30,
                from: "",
                method: "committee_member_update",
            },
            {
                id: 31,
                from: "committee_member_account",
                method: "committee_member_update_global_parameters",
            },
            {
                id: 32,
                from: "",
                method: "vesting_balance_create",
            },
            {
                id: 33,
                from: "owner",
                method: "vesting_balance_withdraw",
            },
            {
                id: 34,
                from: "owner",
                method: "worker_create",
            },
            {
                id: 35,
                from: "payer",
                method: "custom",
            },
            {
                id: 36,
                from: "fee_paying_account",
                method: "assert",
            },
            {
                id: 37,
                from: "deposit_to_account",
                method: "balance_claim",
            },
            {
                id: 38,
                from: "from",
                method: "override_transfer",
            },
            {
                id: 39,
                from: "from",
                method: "transfer_to_blind",
            },
            {
                id: 40,
                from: "",
                method: "blind_transfer",
            },
            {
                id: 41,
                from: "",
                method: "transfer_from_blind",
            },
            {
                id: 43,
                from: "issuer",
                method: "asset_claim_fees",
            },
            {
                id: 45,
                from: "bidder",
                method: "bid_collateral",
            },
            {
                id: 47,
                from: "issuer",
                method: "asset_claim_pool",
            },
            {
                id: 48,
                from: "issuer",
                method: "asset_update_issuer",
            },
            {
                id: 49,
                from: "from",
                method: "htlc_create",
            },
            {
                id: 50,
                from: "redeemer",
                method: "htlc_redeem",
            },
            {
                id: 52,
                from: "update_issuer",
                method: "htlc_extend",
            },
            {
                id: 54,
                from: "account",
                method: "custom_authority_create",
            },
            {
                id: 55,
                from: "account",
                method: "custom_authority_update",
            },
            {
                id: 56,
                from: "account",
                method: "custom_authority_delete",
            },
            {
                id: 57,
                from: "account",
                method: "ticket_create",
            },
            {
                id: 58,
                from: "account",
                method: "ticket_update",
            },
            {
                id: 59,
                from: "account",
                method: "liquidity_pool_create",
            },
            {
                id: 60,
                from: "account",
                method: "liquidity_pool_delete",
            },
            {
                id: 61,
                from: "account",
                method: "liquidity_pool_deposit",
            },
            {
                id: 62,
                from: "account",
                method: "liquidity_pool_withdraw",
            },
            {
                id: 63,
                from: "account",
                method: "liquidity_pool_exchange",
            },
            {
                id: 64,
                from: "owner_account",
                method: "samet_fund_create",
            },
            {
                id: 65,
                from: "owner_account",
                method: "samet_fund_delete",
            },
            {
                id: 66,
                from: "owner_account",
                method: "samet_fund_update",
            },
            {
                id: 67,
                from: "borrower",
                method: "samet_fund_borrow",
            },
            {
                id: 68,
                from: "account",
                method: "samt_fund_repay",
            },
            {
                id: 69,
                from: "owner_account",
                method: "credit_offer_create",
            },
            {
                id: 70,
                from: "owner_account",
                method: "credit_offer_delete",
            },
            {
                id: 71,
                from: "owner_account",
                method: "credit_offer_update",
            },
            {
                id: 72,
                from: "borrower",
                method: "credit_offer_accept",
            },
            {
                id: 73,
                from: "account",
                method: "credit_deal_repay",
            },
            {
                id: 75,
                from: "account",
                method: "liquidity_pool_update_operation",
            },
            {
                id: 76,
                from: "account",
                method: "credit_deal_update_operation",
            },
            {
                id: 77,
                from: "seller",
                method: "limit_order_update_operation",
            },
        ];
    }

    /**
     * Test a wss url for successful connection.
     * @param {String} url
     * @returns {Object}
     */
    _testConnection(url) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            socket.destroy();
            resolve(null);
        }, 2000);

        let parsed;
        try {
            parsed = new URL(url);
        } catch {
            clearTimeout(timeoutId);
            resolve(null);
            return promise;
        }

        let port = parseInt(parsed.port, 10);
        if (!port || isNaN(port)) {
            port = parsed.protocol === "wss:" ? 443 : 80;
        }

        let before = Date.now();
        let socket = net.createConnection({ host: parsed.hostname, port });

        socket.on("connect", () => {
            let lag = Date.now() - before;
            clearTimeout(timeoutId);
            socket.destroy();
            resolve({ url: url, lag: lag });
        });

        socket.on("error", () => {
            clearTimeout(timeoutId);
            socket.destroy();
            resolve(null);
        });

        return promise;
    }

    /*
     * Fetch account/address list to warn users about
     * List is maintained by the Bitshares committee
     * @returns {Array}
     */
    getBlockedAccounts() {
        if (this._config.identifier === "BTS_TEST") {
            console.log("testnet - no blocked accounts");
            return [];
        }

        return this.getAccount("committee-blacklist-manager")
            .then((committeeAccountDetails) => {
                if (!committeeAccountDetails) {
                    throw "Committee account details not found";
                }
                return committeeAccountDetails.blacklisted_accounts;
            })
            .catch((error) => {
                console.log(error);
                throw error;
            });
    }

    /*
     * Check if the connection needs reestablished (placeholder replacement)
     * @returns {Boolean}
     */
    async _needsNewConnection() {
        if (
            !this._isConnected ||
            !this._isConnectedToNode ||
            !this._nodeLatencies
        ) {
            return true;
        }

        if (this._isTestnet()) {
            let _isConnectedToTestnet =
                Apis.instance().url.indexOf("testnet") !== -1;
            return _isConnectedToTestnet !== this._isTestnet();
        }

        let testConnection = await this._testConnection(
            this._isConnectedToNode
        );
        return testConnection && testConnection.url ? false : true;
    }

    /**
     * Establish a connection
     * @param {String} nodeToConnect
     * @returns {String}
     */
    async _establishConnection(nodeToConnect) {
        if (!nodeToConnect) {
            throw this._connectionFailed("", "No node url");
        }

        try {
            const res = await Apis.instance(
                nodeToConnect,
                true,
                4000,
                { enableCrypto: false, enableOrders: false },
                () => console.log("Initial WSS Connection closed")
            )
                .init_promise;

            // A node on another chain, or a compromised one, must not be used:
            // what it reports would be shown to the user and, before this
            // check, its chain ID was what signatures were made against.
            const nodeChainId = Apis.instance().chain_id;
            if (nodeChainId !== this._config.chainId) {
                await Apis.destroy();
                throw `Node ${nodeToConnect} reports chain ID ${nodeChainId}, expected ${this._config.chainId}`;
            }

            console.log({ msg: "established connection", res });
            return this._connectionEstablished(nodeToConnect);
        } catch (error) {
            console.log(error);
            throw this._connectionFailed(nodeToConnect, error);
        }
    }

    /*
     * Connect to the Bitshares blockchain. (placeholder replacement)
     * @param {String||null} nodeToConnect
     * @returns {String}
     */
    async _connect(nodeToConnect = null) {
        if (nodeToConnect) {
            return this._establishConnection(nodeToConnect);
        }

        if (
            this._isConnected &&
            this._isConnectedToNode &&
            !nodeToConnect
        ) {
            return this._connectionEstablished(
                this._isConnectedToNode
            );
        }

        if (this._node) {
            return this._establishConnection(this._node);
        }

        throw this._connectionFailed("", "No node available");
    }

    /*
     * Returns an array of default import options. (placeholder replacement)
     * @returns {Array}
     */
    getImportOptions() {
        return [
            {
                type: "bitshares/ImportBinFile",
                translate_key: "import_bin",
            },
            {
                type: "bitshares/ImportCloudPass",
                translate_key: "import_pass",
            },
            {
                type: "bitshares/ImportMemo",
                translate_key: "import_only_memo",
            },
        ];
    }

    /*
     * Retrieve the contents of the provided account name from the blockchain API
     * @param {String} accountName
     * @returns {Object} parsedAccount
     */
    async getAccount(accountName) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            resolve(null);
        }, 10000);

        try {
            await this.ensureConnection();
            clearTimeout(timeoutId);
            Apis.instance()
                .db_api()
                .exec("get_full_accounts", [[accountName], false])
                .then((response) => {
                    if (
                        !response ||
                        !response.length ||
                        !response[0].length
                    ) {
                        console.log({
                            error: "Failed to query blockchain",
                            apiURL: Apis.instance().url,
                            response: response,
                            accountName: accountName,
                        });
                        throw "Failed to query BTS blockchain";
                    }

                    let parsedAccount = response[0][1].account;
                    parsedAccount.active.public_keys =
                        parsedAccount.active.key_auths;
                    parsedAccount.owner.public_keys =
                        parsedAccount.owner.key_auths;
                    parsedAccount.memo = {
                        public_key: parsedAccount.options.memo_key,
                    };
                    parsedAccount.balances = response[0][1].balances;
                    resolve(parsedAccount);
                })
                .catch((error) => {
                    resolve(null);
                });
        } catch (error) {
            clearTimeout(timeoutId);
            resolve(null);
        }

        return promise;
    }

    /**
     * Format account details for use in account lookup
     */
    _buildMatrix(account_data, public_key_auths, keypairs) {
        const getAccountDetails = (account, type) => {
            let details = {
                availWeight: 0,
                canPropose: false,
                canTransact: false
            };
            for (let auth of account[type].key_auths) {
                if (public_key_auths.includes(auth[0])) {
                    details.canPropose = true;
                    details.availWeight += auth[1];
                    if (auth[1] >= account[type].weight_threshold) {
                        details.key = keypairs.find(x => x.pub == auth[0]).priv;
                        details.canTransact = true;
                    }
                }
            }
            return details;
        }
    
        return account_data.map(account => {
            let account_details = {
                id: account.id,
                name: account.name
            };
            account_details.active = getAccountDetails(account, 'active');
            account_details.owner = getAccountDetails(account, 'owner');
            account_details.importable = account_details.active.canTransact || account_details.owner.canTransact;
            let memo = {
                canSend: false
            };
            if (public_key_auths.includes(account.options.memo_key)) {
                memo.key = keypairs.find(x => x.pub == account.options.memo_key).priv;
                memo.canSend = true;
            }
            account_details.memo = memo;
            return account_details;
        });
    }

    /**
     * Used for BTS bin file import verification
     */
    async lookupAccounts(public_key_auths, keyPairs) {
        try {
            await this.ensureConnection();

            let account_ids = await Apis.instance()
                .db_api()
                .exec("get_key_references", [public_key_auths]);

            let accounts = new Set(account_ids.flat());

            let refs = Array.from(accounts).map(account =>
                Apis.instance()
                    .db_api()
                    .exec("get_account_references", [account])
                    .then(res => {
                        if (res.length > 0) {
                            res.forEach(ref => accounts.add(ref));
                        }
                    })
            );

            await Promise.all(refs);

            let finalAccounts = Array.from(accounts);

            let account_matrix = await Apis.instance()
                .db_api()
                .exec("get_accounts", [finalAccounts])
                .then(res => this._buildMatrix(res, public_key_auths, keyPairs));

            return account_matrix;
        } catch (error) {
            console.log(error);
            throw error;
        }
    }

    /*
     * Get the associated Bitshares account name from the provided account ID
     * @param {String} accountId
     * @returns {String}
     */
    async _getAccountName(accountId) {
        try {
            await this.ensureConnection();
            const asset_objects = await Apis.instance()
                .db_api()
                .exec("get_objects", [[accountId]]);
            if (asset_objects.length && asset_objects[0]) {
                return asset_objects[0].name;
            }
            return undefined;
        } catch (error) {
            console.log({ error, location: "_getAccountName" });
            return undefined;
        }
    }

    /**
     * Given an array of account IDs, retrieve their account names
     * @param {Array} accountIDs
     * @param {Object}
     */
    async _getMultipleAccountNames(accountIDs) {
        try {
            await this.ensureConnection();
            if (!accountIDs) {
                return [];
            }

            const results = await Apis.instance()
                .db_api()
                .exec("get_objects", [accountIDs, false]);
            if (results && results.length) {
                return results.filter((result) => result !== null);
            }
            return undefined;
        } catch (error) {
            console.error("Error fetching account details:", error);
            throw error;
        }
    }

    /*
     * Retrieve multiple asset objects from an array of asset IDs
     * @param {Array} assetIDs
     * @returns {Object}
     */
    _resolveMultipleAssets(assetIDs) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            console.log("timed out");
            resolve(null);
        }, 3000);

        this.ensureConnection()
            .then(() => Apis.instance()
                .db_api()
                .exec("lookup_asset_symbols", [assetIDs])
                .then((asset_objects) => {
                    clearTimeout(timeoutId);
                    if (asset_objects && asset_objects.length) {
                        resolve(asset_objects);
                    } else {
                        resolve(null);
                    }
                })
                .catch(() => {
                    clearTimeout(timeoutId);
                    resolve(null);
                }))
            .catch(() => {
                clearTimeout(timeoutId);
                resolve(null);
            });

        return promise;
    }

    /*
     * Retrieve an asset object from a provided asset symbol or ID
     * @param {String} assetSymbolOrId
     * @returns {Object}
     */
    _resolveAsset(assetSymbolOrId) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            console.log("timed out");
            resolve(null);
        }, 3000);

        this.ensureConnection()
            .then(() => Apis.instance()
                .db_api()
                .exec("lookup_asset_symbols", [[assetSymbolOrId]])
                .then((asset_objects) => {
                    clearTimeout(timeoutId);
                    if (asset_objects.length && asset_objects[0]) {
                        resolve(asset_objects[0]);
                    } else {
                        resolve(null);
                    }
                })
                .catch(() => {
                    clearTimeout(timeoutId);
                    resolve(null);
                }))
            .catch(() => {
                clearTimeout(timeoutId);
                resolve(null);
            });

        return promise;
    }

    /*
     * Retrieve an asset object from a provided asset symbol or ID
     * @param {String} assetSymbolOrId
     * @returns {Object}
     */
    getAsset(assetSymbolOrId) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            resolve(null);
        }, 3000);

        this.ensureConnection()
            .then(() => Apis.instance()
                .db_api()
                .exec("lookup_asset_symbols", [[assetSymbolOrId]])
                .then((asset_objects) => {
                    clearTimeout(timeoutId);
                    if (!asset_objects.length || !asset_objects[0]) {
                        resolve(null);
                    } else {
                        let retrievedAsset = asset_objects[0];
                        resolve({
                            asset_id: retrievedAsset.id,
                            symbol: retrievedAsset.symbol,
                            precision: retrievedAsset.precision,
                        });
                    }
                })
                .catch(() => {
                    clearTimeout(timeoutId);
                    resolve(null);
                }))
            .catch(() => {
                clearTimeout(timeoutId);
                resolve(null);
            });

        return promise;
    }

    /*
     * Retrieve the Bitshares balances for the provided account name.
     * @param {String} accountName
     * @returns {Array} balances
     */
    getBalances(accountName) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            resolve(null);
        }, 15000);

        this.getAccount(accountName)
            .then((account) => {
                if (!account) {
                    clearTimeout(timeoutId);
                    resolve(null);
                    return;
                }

                let neededAssets = account.balances.map((b) => b.asset_type);
                return Apis.instance()
                    .db_api()
                    .exec("get_objects", [neededAssets])
                    .then((assets) => {
                        let balances = account.balances.map((b, i) => ({
                            asset_type: b.asset_type,
                            asset_name: assets[i].symbol,
                            rawbalance: b.balance,
                            balance: humanReadableFloat(b.balance, assets[i].precision),
                            precision: assets[i].precision,
                            owner: assets[i].issuer,
                            prefix:
                                assets[i].issuer == "1.2.0"
                                    ? "bit"
                                    : "",
                        }));
                        clearTimeout(timeoutId);
                        resolve(balances);
                    });
            })
            .catch(() => {
                clearTimeout(timeoutId);
                resolve(null);
            });

        return promise;
    }

    /*
     * Retrieve the pubkey from a provided BTS private key
     * @param {String} privateKey
     * @returns {String} publicKey
     */
    getPublicKey(privateKey) {
        return PrivateKey.fromWif(privateKey)
            .toPublicKey()
            .toString(this._getCoreSymbol());
    }

    /*
     * Map operational data for incoming Bitshares vote actions
     * Retrieves committee members, witnesses and worker proposal objects.
     * @param {Object} incoming
     * @returns {Object}
     */
    async mapOperationData(incoming) {
        try {
            await this.ensureConnection();
        } catch (error) {
            console.log({ error, location: "mapOperationData.ensureConnection" });
            throw error;
        }

        if (incoming.action == "vote") {
            let entity_id = incoming.params.id.split(".");
            if (entity_id[0] != "1") {
                throw "ID format unknown";
            }
            if (
                entity_id[1] != "5" &&
                entity_id[1] != "6" &&
                entity_id[1] != "14"
            ) {
                throw "Given object does not support voting";
            }

            let objdata;
            try {
                objdata = await Apis.instance()
                    .db_api()
                    .exec("get_objects", [[incoming.params.id]]);
            } catch (error) {
                console.log(error);
                throw error;
            }

            switch (entity_id[1]) {
                case "5": {
                    let objextradata = await Apis.instance()
                        .db_api()
                        .exec("get_objects", [[objdata[0].committee_member_account]]);
                    return {
                        entity: "committee member",
                        description:
                            "Commitee member: " +
                            objextradata[0].name +
                            "\nCommittee Member ID: " +
                            incoming.params.id,
                        vote_id: objdata[0].vote_id,
                    };
                }
                case "6": {
                    let objextradata = await Apis.instance()
                        .db_api()
                        .exec("get_objects", [[objdata[0].witness_account]]);
                    return {
                        entity: "witness",
                        description:
                            "Witness: " +
                            objextradata[0].name +
                            "\nWitness ID: " +
                            incoming.params.id,
                        vote_id: objdata[0].vote_id,
                    };
                }
                case "14": {
                    let objextradata = await Apis.instance()
                        .db_api()
                        .exec("get_objects", [[objdata[0].worker_account]]);
                    let dailyPay =
                        objdata[0].daily_pay /
                        Math.pow(10, 5);
                    return {
                        entity: "worker proposal",
                        description:
                            "Proposal: " +
                            objdata[0].name +
                            "\nProposal ID: " +
                            incoming.params.id +
                            "\nDaily Pay: " +
                            dailyPay +
                            "BTS\nWorker Account: " +
                            objextradata[0].name,
                        vote_id: objdata[0].vote_for,
                    };
                }
            }
        }
    }

    /**
     * Bitshares blockchain implementation of QR code scanning
     * Supported QR codes: Bitshares-ui reference QRs
     * @param {Object} contents
     */
    async handleQR(contents) {
        let parsedTransaction;
        try {
            parsedTransaction = await this._parseTransactionBuilder([
                "signAndBroadcast",
                contents,
                [],
            ]);
        } catch (error) {
            console.log({ error, location: "handleQR" });
        }

        return parsedTransaction;
    }

    /**
     * Bitshares supports QR scanning
     * @returns Boolean
     */
    supportsQR() {
        return true;
    }

    /**
     * Bitshares supports local file processing
     * @returns Boolean
     */
    supportsLocal() {
        return true;
    }

    /**
     * Placeholder for blockchain Web implementation
     * @returns Boolean
     */
    supportsWeb() {
        return true;
    }

    /*
     * Parse incoming and return a readied transaction builder instance
     * @param {Class||Object} incoming
     * @returns {Class} TransactionBuilder
     */
    async _parseTransactionBuilder(incoming) {
        if (incoming instanceof TransactionBuilder) {
            return incoming;
        } else if (
            typeof incoming == "object" &&
            incoming.length > 1 &&
            (incoming[0] == "signAndBroadcast" ||
                incoming[0] == "sign" ||
                incoming[0] == "broadcast")
        ) {
            if (incoming.length <= 3) {
                const _incoming = JSON.parse(incoming[1]);
                const tr = new TransactionBuilder(_incoming);

                return tr;
            }
        } else if (typeof incoming == "object" && incoming.operations) {
            let tr = new TransactionBuilder(incoming);
            return tr;
        } else if (incoming.type) {
            let tr = new TransactionBuilder();
            tr.add_type_operation(incoming.type, incoming.data);
            return tr;
        }
        throw "Reconstruction of TransactionBuilder failed";
    }

    /*
     * Parse incoming and return a readied transaction builder instance
     * @param {Class||Object} operation
     * @param {String} key
     * @returns {Class} TransactionBuilder
     */
    sign(operation, key) {
        return (async () => {
            try {
                await this.ensureConnection();

                let tr;
                try {
                    tr = await this._parseTransactionBuilder(operation);
                } catch (error) {
                    console.log({ error, location: "sign._parseTransactionBuilder" });
                    throw "Failed to parse transaction";
                }

                await Promise.all([
                    tr.set_required_fees(),
                    tr.update_head_block(),
                ]);

                let privateKey = PrivateKey.fromWif(key);
                tr.add_signer(
                    privateKey,
                    privateKey
                        .toPublicKey()
                        .toPublicKeyString(this._getCoreSymbol())
                );
                await tr.finalize();
                // Sign against the chain ID from config.js, never the one the node reports
                tr.sign(this._config.chainId);
                return tr;
            } catch (error) {
                console.log({ error, location: "sign" });
                throw error;
            }
        })();
    }

    /*
     * Broadcast a transaction on the Bitshares blockchain.
     * @param {Class||Object} transaction
     * @returns {Object} broadcastResult
     */
    broadcast(transaction) {
        return (async () => {
            try {
                await this.ensureConnection();

                let tr;
                try {
                    tr = await this._parseTransactionBuilder(transaction);
                } catch (error) {
                    console.log({ error, location: "broadcast._parseTransactionBuilder" });
                    throw "Transaction processing error";
                }

                if (!tr) {
                    throw "Transaction processing error";
                }

                return await tr.broadcast();
            } catch (error) {
                console.log({ error, location: "broadcast" });
                throw error;
            }
        })();
    }

    /*
     * Retrieve operation from input data and account combination
     * @param {Object} data
     * @param {Object} account
     * @returns {Object}
     */
    getOperation(data, account) {
        const { promise, resolve } = Promise.withResolvers();
        let timeoutId = setTimeout(() => {
            resolve(null);
        }, 5000);

        this.ensureConnection()
            .then(() => {
                if (data.action === "vote") {
                    let accountID;
                    try {
                        accountID = account.accountID;
                    } catch (error) {
                        console.log(error);
                    }

                    return Apis.instance()
                        .db_api()
                        .exec("get_objects", [[accountID]])
                        .then((accounts) => {
                            let new_options = accounts[0].options;
                            if (
                                new_options.votes.findIndex(
                                    (item) => item == data.vote_id
                                ) !== -1
                            ) {
                                clearTimeout(timeoutId);
                                resolve({
                                    vote_id: data.vote_id,
                                    nothingToDo: true,
                                });
                                return;
                            }

                            new_options.votes.push(data.vote_id);
                            new_options.votes = new_options.votes.sort((a, b) => {
                                let a_split = a.split(":");
                                let b_split = b.split(":");
                                return (
                                    parseInt(a_split[1], 10) -
                                    parseInt(b_split[1], 10)
                                );
                            });
                            clearTimeout(timeoutId);
                            resolve({
                                data: {
                                    account: accountID,
                                    new_options: new_options,
                                },
                                type: "account_update",
                            });
                        });
                } else {
                    clearTimeout(timeoutId);
                    resolve({ data: data, type: "transfer" });
                }
            })
            .catch(() => {
                clearTimeout(timeoutId);
                resolve(null);
            });

        return promise;
    }

    /*
     * Signs a string using a provided private key.
     * @param {String} key
     * @param {String} string
     * @returns {String} hexString
     */
    _signString(key, string) {
        let signature = Signature.signBuffer(string, PrivateKey.fromWif(key));
        return signature.toHex();
    }

    /*
     * Verifies that the signature is the BTS public key signed string.
     * @param {String} signature (hex)
     * @param {String} publicKey
     * @param {String} string
     * @returns {Boolean}
     */
    _verifyString(signature, publicKey, string) {
        let sig = Signature.fromHex(signature);
        let pkey = PublicKey.fromPublicKeyString(
            publicKey,
            this._getCoreSymbol()
        );
        return sig.verifyBuffer(string, pkey);
    }

    /**
     * Create an encrypted memo for transfer operations
     * @param {Object} from
     * @param {Object} to
     * @param {Object} memo
     * @param {String} optionalNonce
     * @param {Boolean} encryptMemo
     * @returns {Object}
     */
    _createMemoObject(
        from,
        to,
        optionalNonce = null,
        message,
        memoKey,
    ) {
        let processedMessage;
        let nonce = optionalNonce ?? TransactionHelper.unique_nonce_uint64();
        if (
            (from === "BTS1111111111111111111111111111111114T1Anm" && to === "BTS1111111111111111111111111111111114T1Anm") ||
            (from === "TEST1111111111111111111111111111111114T1Anm" && to === "TEST1111111111111111111111111111111114T1Anm")
        ) {
            // The memo has been intentionally left decrypted
            if (Buffer.isBuffer(message)) {
                processedMessage = message.toString("utf-8");
            } else {
                processedMessage = message;
            }
        } else {
            processedMessage = Aes.encrypt_with_checksum(
                PrivateKey.fromWif(memoKey),
                to,
                nonce,
                message
            );
        }
    
        return {
            from,
            to,
            nonce,
            message: processedMessage,
        };
    }

    /*
     * Return an appropriate Bitshares blockchain explorer link.
     * Warning: Opens dangerously, be cautious adding alt explorers.
     * @param {Object} object
     * @returns {String}
     */
    getExplorer(object, chain) {
        if (object.accountName) {
            return `https://blocksights.info/#/accounts/${object.accountName}${
                chain && chain === "BTS_TEST" ? `?network=testnet` : ``
            }`;
        } else if (object.opid) {
            // 1.11.833380474
            return "https://blocksights.info/#/operations/" + object.opid;
        } else if (object.txid) {
            // e94404a94b4bb160601241ffb78ad0e615a9636b
            return "https://blocksights.info/#/txs/" + object.txid;
        } else {
            return false;
        }
    }

    /*
     * Returns the required keys for sign up input forms
     * @returns {Object}
     */
    getSignUpInput() {
        return {
            active: false,
            memo: true,
            owner: false,
        };
    }

    /**
     * Returns the public keys required to sign the given transaction.
     * Authoritative check via `get_required_signatures` RPC with the full
     * `tr_object` (operations array). Handles multi-op transactions where
     * different ops may require different authorities (union).
     * Defined here so both `BTS` and `BTS_TEST` (same class, factory
     * `blockchainFactory.js:70`) inherit automatically.
     *
     * @param {object|Array} operation - Transaction JSON or `["signAndBroadcast", JSON.stringify(tx), []]` envelope.
     * @param {string[]} available_keys - Candidate pubkeys (BTS or TEST prefixed).
     * @returns {Promise<string[]>} Subset of available_keys that are required.
     */
    async getRequiredSignatures(operation, available_keys) {
        await this.ensureConnection();
        let tr;
        try {
            tr = await this._parseTransactionBuilder(operation);
        } catch (error) {
            console.log({ error, location: "getRequiredSignatures._parseTransactionBuilder" });
            throw new Error("Failed to parse transaction for signature check");
        }
        if (!available_keys || !available_keys.length) return [];
        return await tr.get_required_signatures(available_keys);
    }

    /**
     * Returns all potential signing keys for the transaction (union).
     * @param {object|Array} operation
     * @returns {Promise<{pubkeys: string[], addys: string[]}>}
     */
    async getPotentialSignatures(operation) {
        await this.ensureConnection();
        let tr;
        try {
            tr = await this._parseTransactionBuilder(operation);
        } catch (error) {
            console.log({ error, location: "getPotentialSignatures._parseTransactionBuilder" });
            throw new Error("Failed to parse transaction for potential signatures");
        }
        return await tr.get_potential_signatures();
    }

    /*
     * Returns the remaining nodes sorted by asc latency
     * @returns {Array}
     */
    getLatencies() {
        return this._nodeLatencies ?? [];
    }

    /*
     * Returns a visualization for the input data.
     * @param {String||Class||Object} thing
     * @returns {String}
     */
    async visualize(thing) {
        if (typeof thing == "string" && thing.startsWith("1.2.")) {
            return await this._getAccountName(thing);
        }

        if (!thing) {
            console.log("Nothing to visualize");
            return;
        }

        let tr;
        try {
            tr = await this._parseTransactionBuilder(thing);
        } catch (error) {
            console.log(error);
            return;
        }

        // iterate over to get the operations
        // summarize the details we need to query from the blockchain
        // try to reduce duplicate calls
        let accountsToFetch = [];
        let assetsToFetch = [];
        for (let i = 0; i < tr.operations.length; i++) {
            let operation = tr.operations[i];
            const op = operation[1];
            const idKeys = [
                "account_id_type",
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
                "fee_paying_account",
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

            const assetKeys = [
                "amount.asset_id",
                "min_to_receive.asset_id",
                "amount_to_sell.asset_id",
                "delta_collateral.asset_id",
                "delta_debt.asset_id",
                "asset_to_update",
                "new_options.short_backing_asset",
                "asset_to_issue.asset_id",
                "asset_to_reserve.asset_id",
                "asset_id",
                "asset_to_settle",
                "settle_price.base.asset_id",
                "settle_price.quote.asset_id",
                "withdrawal_limit.asset_id",
                "asset_to_withdraw.asset_id",
                "amount_to_claim.asset_id",
                "additional_collateral.asset_id",
                "debtCovered.asset_id",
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

            for (let k = 0; k < idKeys.length; k++) {
                const id = get(op, idKeys[k]);
                if (id && typeof id === 'string' && !accountsToFetch.includes(id)) {
                    accountsToFetch.push(id);
                }
            }

            for (let z = 0; z < assetKeys.length; z++) {
                const id = get(op, assetKeys[z]);
                if (id && !assetsToFetch.includes(id)) {
                    assetsToFetch.push(id);
                }
            }
        }

        let accountResults = [];
        let accountBatches = chunk(accountsToFetch, 100);
        for (let i = 0; i < accountBatches.length; i++) {
            let fetchedAccountNames;
            try {
                fetchedAccountNames = await this._getMultipleAccountNames(
                    accountBatches[i]
                );
            } catch (error) {
                console.log(error);
            }

            if (fetchedAccountNames && fetchedAccountNames.length) {
                let finalNames = fetchedAccountNames.map((user) => {
                    return { id: user.id, accountName: user.name };
                });

                accountResults.push(...finalNames);
            }
        }

        let assetResults = [];
        let assetBatches = chunk(assetsToFetch, this._isTestnet() ? 9 : 49);
        for (let i = 0; i < assetBatches.length; i++) {
            let fetchedAssets;
            try {
                fetchedAssets = await this._resolveMultipleAssets(
                    assetBatches[i]
                );
            } catch (error) {
                console.log(error);
            }

            if (fetchedAssets && fetchedAssets.length) {
                assetResults.push(...fetchedAssets);
            }
        }

        let beautifiedOpPromises = [];
        //  https://github.com/bitshares/bitsharesjs/blob/master/lib/serializer/src/operations.js#L1551
        for (let i = 0; i < tr.operations.length; i++) {
            let operationArray = tr.operations[i]; // extract operation i from transaction
            const opType = operationArray[0]; // type id
            const opContents = operationArray[1]; // operation object
            const btsOperationTypes = this.getOperationTypes();

            let relevantOperationType = btsOperationTypes.find(
                (op) => op.id === opType
            );
            beautifiedOpPromises.push(
                beautify(
                    accountResults, // fetched accounts
                    assetResults, // fetched assets
                    opContents,
                    operationArray,
                    opType,
                    relevantOperationType
                )
            );
        }

        return Promise.all(beautifiedOpPromises)
            .then((operations) => {
                if (
                    operations.some(
                        (op) =>
                            !Object.prototype.hasOwnProperty.call(op, "rows")
                    )
                ) {
                    /*
                console.log({
                    invalid: operations.filter(op => !Object.prototype.hasOwnProperty.call(op, 'rows')),
                    valid: operations.filter(op => Object.prototype.hasOwnProperty.call(op, 'rows'))
                });
                */
                    throw new Error(
                        "There's an issue with the format of an operation!"
                    );
                }
                return operations;
            })
            .catch((error) => {
                console.log(error);
            });
    }
}
