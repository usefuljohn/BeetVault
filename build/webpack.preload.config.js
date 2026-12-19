const path = require('path');
const FriendlyErrorsWebpackPlugin = require('@soda/friendly-errors-webpack-plugin');
const envName = require('./envName.js');

module.exports = function(env) {
    const name = envName(env);
    const isProd = name === "production";
    return {
        entry: {
            preload: "./src/preload.js",
            preloadModal: "./src/preloadModal.js",
            preloadReceipt: "./src/preloadReceipt.js",
            preloadError: "./src/preloadError.js",
            preloadDoc: "./src/preloadDoc.js",
        },
        output: {
            filename: "[name].js",
            path: path.resolve(__dirname, "../app"),
        },
        target: 'electron-preload',
        mode: isProd ? "production" : "development",
        
        node: {
            __dirname: false,
            __filename: false
        },
            
        externals: [],
        
        resolve: {
            extensions: ['.*', '.js'],
            mainFields: ["preload"],
            alias: {
                env: path.resolve(__dirname, `../config/env_${name}.json`),
                '~': path.resolve(__dirname, '../src/')
            }
        },

        devtool: isProd ? false : "source-map",
    
        plugins: [
            new FriendlyErrorsWebpackPlugin({
                clearConsole: name === "development",
                onErrors: function (severity, errors) {
                    console.log({severity, errors})
                },
            })
        ]
    };
};
