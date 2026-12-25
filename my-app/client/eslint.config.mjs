import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

// The browser tests are TypeScript, which `npm run typecheck` covers.
export default [
    { ignores: ['dist', 'node_modules', 'playwright-report', 'test-results'] },
    js.configs.recommended,
    {
        files: ['src/**/*.{js,jsx}'],
        plugins: reactHooks.configs.flat.recommended.plugins,
        rules: {
            ...reactHooks.configs.flat.recommended.rules,
            // For the React Compiler, which this app does not use. They reject
            // loading data when a page opens, which is what these effects do.
            'react-hooks/set-state-in-effect': 'off',
            'react-hooks/preserve-manual-memoization': 'off',
        },
        languageOptions: {
            globals: { ...globals.browser, google: 'readonly' },
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
    },
    { files: ['vite.config.js'], languageOptions: { globals: globals.node } },
    { files: ['public/service-worker.js'], languageOptions: { globals: globals.serviceworker } },
];
