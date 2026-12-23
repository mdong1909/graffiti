import { Button, defaultLoaders, Loader, mergeThemeOverrides } from "@mantine/core";

import { OrbitLoader } from "./OrbitLoader.tsx";
import { theme } from "./theme.ts";

/**
 * The theme with what needs CSS of its own, which `/theme` can't import: the orbit as the default
 * `Loader`. A loading button keeps its label, with the orbit before it in its own text color
 * (`loading.css`).
 */
export const appTheme = mergeThemeOverrides(theme, {
  components: {
    Loader: Loader.extend({
      defaultProps: {
        loaders: { ...defaultLoaders, orbit: OrbitLoader },
        type: "orbit",
      },
    }),
    Button: Button.extend({
      // About the label's cap height or a little over: 12px on an xs button, 16px on md.
      defaultProps: { loaderProps: { size: "calc(var(--button-height) / 2.6)" } },
    }),
  },
});
