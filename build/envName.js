/**
 * Returns the build environment name for the webpack configs:
 * "production", "development" or "test".
 *
 * build/start.js passes the name as a string. The webpack CLI (webpack-cli 4
 * and later) passes `--env=production` as the object `{ production: true }`,
 * so comparing `env === "production"` never matched and every packaged build
 * came out as a development build.
 *
 * @param {string|object|undefined} env - What webpack passed to the config function.
 * @returns {string}
 */
module.exports = function envName(env) {
    if (typeof env === "string") {
        return env;
    }
    if (env && env.production) {
        return "production";
    }
    if (env && env.test) {
        return "test";
    }
    return "development";
};
