import path from 'node:path';

// oxlint-disable-next-line typescript/no-unsafe-assignment -- The shared config is CommonJS with no type declarations.
const baseConfig = require('@graffiti/ui/tailwind.config.cjs');

module.exports = {
  presets: [baseConfig],
  content: [
    './app/**/*.{ts,tsx}',
    './pages/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
    `${path.join(require.resolve('@graffiti/ui'), '..')}/components/**/*.{ts,tsx}`,
    `${path.join(require.resolve('@graffiti/ui'), '..')}/icons/**/*.{ts,tsx}`,
    `${path.join(require.resolve('@graffiti/ui'), '..')}/lib/**/*.{ts,tsx}`,
    `${path.join(require.resolve('@graffiti/ui'), '..')}/primitives/**/*.{ts,tsx}`,
    `${path.join(require.resolve('@graffiti/email'), '..')}/templates/**/*.{ts,tsx}`,
    `${path.join(require.resolve('@graffiti/email'), '..')}/template-components/**/*.{ts,tsx}`,
    `${path.join(require.resolve('@graffiti/email'), '..')}/providers/**/*.{ts,tsx}`,
  ],
};
