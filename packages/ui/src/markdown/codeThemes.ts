import { codeThemes } from "@graffiti/shared/theme/appearance.ts";
import type { CodeThemePair } from "@graffiti/shared/theme/appearance.ts";

import { useAppearance } from "../theme/useAppearance.tsx";

export {
  CODE_THEME_LOADERS,
  PIERRE_HIGHLIGHTER,
  codeThemesKey,
  loadCodeThemes,
} from "@graffiti/shared/markdown/highlighter.ts";

/** The light and dark themes code is colored in for the person viewing the page. */
export function useCodeThemes(): CodeThemePair {
  return codeThemes(useAppearance().appearance.code.highlight);
}
