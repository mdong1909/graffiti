import { Button, defaultLoaders, Loader, mergeThemeOverrides } from "@mantine/core";

import { theme } from "./theme.ts";
import { TreeLoader } from "./TreeLoader.tsx";

/**
 * The theme with what needs CSS of its own, which `/theme` can't import: the swaying tree as the default
 * `Loader`. A loading button keeps its label, with the tree before it in its own text color
 * (`loading.css`).
 */
export const appTheme = mergeThemeOverrides(theme, {
  components: {
    Loader: Loader.extend({
      defaultProps: {
        loaders: { ...defaultLoaders, tree: TreeLoader },
        type: "tree",
      },
    }),
    Button: Button.extend({
      // About the label's cap height or a little over: 12px on an xs button, 16px on md.
      defaultProps: { loaderProps: { size: "calc(var(--button-height) / 2.6)" } },
    }),
  },
});
