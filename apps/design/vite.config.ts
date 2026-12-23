import { copyPlugins, stylePlugins } from "@graffiti/tooling/vite.ts";
import { voidReact } from "@void/react/plugin";
import { defineConfig } from "vite-plus";
import { voidPlugin } from "void";

import { emojibasePlugin } from "./src/app/emojibase-plugin.ts";

export default defineConfig({
  // Beside the app on 3000, so both can run at once.
  server: {
    port: 3001,
  },
  // This app is on a newer React than the packages it shares, and a page can only have one.
  resolve: {
    dedupe: [
      "react",
      "react-dom",
      "react-fate",
      "@void/react",
      "@mantine/core",
      "@mantine/hooks",
      "@phosphor-icons/react",
    ],
  },
  // Finds what the pages use before the first one is drawn. Otherwise the dev server finds more with each
  // page, and reloads itself while one is drawing, which fails it.
  environments: {
    void_worker: {
      optimizeDeps: {
        entries: ["pages/**/*.{ts,tsx}", "middleware/*.ts"],
      },
    },
  },
  css: {
    postcss: {
      plugins: stylePlugins(),
    },
  },
  plugins: [
    copyPlugins(),
    emojibasePlugin(),
    voidPlugin(),
    voidReact({ react: { compiler: true } }),
  ],
});
