import js from "@eslint/js";
import globals from "globals";
import eslintConfigPrettier from "eslint-config-prettier/flat";


export default [
    {
        ignores: [
            "node_modules/**",
            "uploads/**",
            "public/**"
        ]
    },
    js.configs.recommended,
    {
        files: ["**/*.js"],

        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: globals.nodeBuiltin
        },

        rules: {
            "no-unused-vars": "warn",
            "no-undef": "error",
            "prefer-const": "warn",
            "no-var": "error"
        }
    },
    eslintConfigPrettier
];