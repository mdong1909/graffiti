import { ToolHomeEmpty } from "@graffiti/shell/layouts/index.ts";
import { useShownPage } from "@graffiti/shell/navigation.ts";
import { ProhibitIcon } from "@phosphor-icons/react";

import { toolForPage } from "../tools/registry.ts";

/**
 * What a page says in place of its content when the services it needs can't be used here, like
 * deployed Graffiti before a provider allows its sign-in: its tool's description and that it isn't
 * available yet. It never names the missing service; Integrations says what's missing and why.
 */
export function UnavailableHere() {
  const tool = toolForPage(useShownPage());
  return tool ? (
    <ToolHomeEmpty tool={tool}>It isn’t available here yet.</ToolHomeEmpty>
  ) : (
    <ToolHomeEmpty icon={ProhibitIcon}>This page isn’t available here yet.</ToolHomeEmpty>
  );
}
