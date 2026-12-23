/**
 * Graffiti's Help store (`createHelpStore` from `@graffiti/shell/help/index.ts`): one for the whole page, so
 * `?`, the account menu, the `@` picker's footer, and `?help=` all open the same panel.
 */
import { createHelpStore } from "@graffiti/shell/help/index.ts";

import type { HelpTopicSlug } from "../../tools/help/topics.ts";

export const GRAFFITI_HELP = createHelpStore<HelpTopicSlug>();

export const { openHelp, closeHelp, toggleHelp, useHelpPanel } = GRAFFITI_HELP;
