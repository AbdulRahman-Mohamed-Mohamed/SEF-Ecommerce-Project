import { defineConfig, globalIgnores } from "eslint/config";
import js from "@eslint/js";
import globals from "globals";

export default defineConfig([
    globalIgnores(["coverage/", "dist/", "build/"]),

    {
        files: ["**/*.js"],

        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: globals.node,
        },

        plugins: {
            js,
        },

        extends: ["js/recommended"],
    },
]);
