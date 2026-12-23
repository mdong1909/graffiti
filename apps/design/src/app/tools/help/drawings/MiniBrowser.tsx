import { ThemeIcon } from "@mantine/core";
import { LockSimpleIcon, PlusIcon } from "@phosphor-icons/react";

import { SEARCH_PLACEHOLDER, tools as allTools } from "../../registry.ts";
import { MiniSearchBox } from "./MiniSearchBox.tsx";

import classes from "./drawings.module.css";

const TILES = ["/wiki", "/people", "/services", "/news"];

/**
 * A browser drawn small with Graffiti's new tab page open: Graffiti's tab, the page's address,
 * Graffiti's mark, the search box, and a few tools.
 */
export function MiniBrowser({ address }: { address: string }) {
  const tools = TILES.flatMap((href) => {
    const tool = allTools().find((each) => each.href === href);
    return tool ? [tool] : [];
  });
  return (
    <div className={classes.browser}>
      <div className={classes.browserTabs}>
        <div className={classes.browserTab}>
          <img src="/graffiti.svg" alt="" width={12} height={12} />
          Graffiti
        </div>
        <PlusIcon size={12} className={classes.browserNewTab} />
      </div>
      <div className={classes.browserAddress}>
        <LockSimpleIcon size={11} style={{ flex: "none" }} />
        {address}
      </div>
      <div className={classes.browserPage}>
        <img src="/graffiti.svg" alt="" height={18} />
        <MiniSearchBox text={SEARCH_PLACEHOLDER} maxWidth={300} />
        <div style={{ display: "flex", gap: 6 }}>
          {tools.map((tool) => (
            <ThemeIcon
              key={tool.href}
              variant="light"
              {...(tool.color !== undefined && { color: tool.color })}
              size={26}
            >
              <tool.icon size={14} />
            </ThemeIcon>
          ))}
        </div>
      </div>
    </div>
  );
}
