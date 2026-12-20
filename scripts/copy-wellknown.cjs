#!/usr/bin/env node

const path = require('node:path');
const fs = require('node:fs');

const wellKnownPath = path.join(__dirname, '../.well-known');

console.log('Copying .well-known/ contents to apps');
fs.cpSync(wellKnownPath, path.join(__dirname, '../apps/graffiti/public/.well-known'), {
  recursive: true,
});
