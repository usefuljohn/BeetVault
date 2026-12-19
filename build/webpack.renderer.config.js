const path = require('path');
const webpack = require('webpack');
const nodeExternals = require('webpack-node-externals');
const FriendlyErrorsWebpackPlugin = require('@soda/friendly-errors-webpack-plugin');
const { VueLoaderPlugin } = require('vue-loader');
const sass = require('sass');
const envName = require('./envName.js');

module.exports = function(env) {
    const name = envName(env);
    const isProd = name === "production";
    return {
        entry: {
            modal: "./src/modal.js",
            receipt: "./src/receipt.js",
            error: "./src/error.js",
            doc: "./src/doc.js",
            app: "./src/app.js",
        },
        output: {
            filename: "[name].js",
            path: path.resolve(__dirname, "../app"),
        },
        target: "electron-renderer",
        mode: isProd ? "production" : "development",

        externals: [],
        
        resolve: {
            extensions: ['.*', '.js', '.mjs', '.ts', '.vue', '.json', '.css', '.scss'],
            mainFields: ["browser", "module", "main"],
            alias: {
                // Bundler builds: they follow `mode` through process.env.NODE_ENV.
                // The esm-browser builds are always development builds.
                vue$: "vue/dist/vue.runtime.esm-bundler.js",
                "vue-router$": "vue-router/dist/vue-router.js",
                env: path.resolve(__dirname, `../config/env_${name}.json`),
                '~': path.resolve(__dirname, '../src/'),
                '@/registry/new-york/ui': path.resolve(__dirname, '../src/components/ui/ui'),
                'lucide-vue-next': '@lucide/vue',
                '@': path.resolve(__dirname, '../src/')
            }
        },

        devtool: isProd ? false : "source-map",
        
        module: {
        rules: [
            {
                test: /\.vue$/,
                loader: 'vue-loader'
            },
            {
                test: /\.(js|ts)$/,
                exclude: /node_modules/,
                use: {
                    loader: 'babel-loader'
                }
            },
            {
                test: /\.css$/i,
                use: ["style-loader", "css-loader", "postcss-loader"]
            },
            {
                test: /\.s[ac]ss$/i,
                use: [
                    // Creates `style` nodes from JS strings
                    "style-loader",
                    // Translates CSS into CommonJS
                    "css-loader",
                    // Compiles Sass to CSS
                    {
                    loader: "sass-loader",
                    options: {
                        implementation: sass,
                        api: "modern-compiler",
                        sassOptions: {
                            silenceDeprecations: ["global-builtin", "color-functions"],
                        },
                    },
                    },
                ]
            },
            {
                test: /\.(woff(2)?|ttf|eot|svg)(\?v=\d+\.\d+\.\d+)?$/,
                type: 'asset/resource',
                dependency: { not: ['url'] }
            }
        ]
        },
    
        plugins: [
            new VueLoaderPlugin(),
            // Compile-time feature flags of the Vue and vue-i18n bundler builds
            new webpack.DefinePlugin({
                __VUE_OPTIONS_API__: JSON.stringify(true),
                __VUE_PROD_DEVTOOLS__: JSON.stringify(false),
                __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: JSON.stringify(false),
                __INTLIFY_PROD_DEVTOOLS__: JSON.stringify(false),
                __INTLIFY_DROP_MESSAGE_COMPILER__: JSON.stringify(false),
            }),
            new FriendlyErrorsWebpackPlugin({
                clearConsole: name === "development",
                onErrors: function (severity, errors) {
                    console.log({severity, errors})
                },
            })
        ]
    };
};
