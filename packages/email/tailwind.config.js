const baseConfig = require("@graffiti/tailwind-config");

module.exports = {
  ...baseConfig,
  content: [`templates/**/*.{ts,tsx}`],
};
