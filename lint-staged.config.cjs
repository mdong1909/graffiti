/** @type {import('lint-staged').Config} */
module.exports = {
  '**/*.{ts,tsx,cts,mts,js,jsx,cjs,mjs,json,css}': 'pnpm run lint:staged',
  '**/*/package.json': 'pnpm run precommit',
};
