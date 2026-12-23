import { fileURLToPath } from "node:url";

import { motionSetting } from "@graffiti/shared/motionSetting.js";
import fbtee from "@nkzw/vite-plugin-fbtee";
import presetMantine from "postcss-preset-mantine";
import type { Plugin } from "vite-plus";

type PostcssPlugin = { postcssPlugin: string };

const COPY_SETUP = fileURLToPath(import.meta.resolve("@graffiti/shared/copy/setup.ts"));

/**
 * The shared components word their text with fbtee, which has to be compiled, and set up before the first
 * text is made. This imports the setup first in every module that uses it.
 */
export const copyPlugins = (): Array<Plugin> => [
  fbtee(),
  {
    name: "graffiti:fbtee-setup",
    transform: {
      filter: { code: /["']fbtee["']/, id: { exclude: "**/node_modules/**" } },
      handler: (code, id) =>
        id.split("?", 1)[0] === COPY_SETUP
          ? null
          : { code: `import ${JSON.stringify(COPY_SETUP)};${code}`, map: null },
    },
  },
];

/** The PostCSS plugins the shared components' stylesheets are written for. */
export const stylePlugins = (): Array<PostcssPlugin> => [presetMantine(), motionSetting()];
