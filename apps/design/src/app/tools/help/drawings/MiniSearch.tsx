import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { ThemeIcon } from "@mantine/core";

import { remoteSearchSources } from "../../registry.ts";
import { MiniSearchBox } from "./MiniSearchBox.tsx";
import { ScopeChip } from "./ScopeChip.tsx";

import classes from "./drawings.module.css";

const SCOPES = ["/people", "/wiki", "/services", "/teams"];
const QUERY = "Rate limit";
const RESULTS = ["Rate limits for the edge config API", "Rate limiting runbook"];

/**
 * Search drawn small: the box scoped to Wiki, ← and → moving between tools, and two results with
 * the match in bold and Enter on the first.
 */
export function MiniSearch() {
  const sources = SCOPES.flatMap((href) => {
    const source = remoteSearchSources().find((each) => each.tool.href === href);
    return source ? [source] : [];
  });
  const wiki = sources.find((source) => source.tool.href === "/wiki");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", maxWidth: 360 }}>
      <MiniSearchBox
        scope={wiki && <ScopeChip icon={wiki.icon} label={wiki.label()} color={wiki.tool.color} />}
        text="rate limits"
        end={<KeyCaps keys={["mod", "K"]} />}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
        <KeyCaps keys={["←"]} />
        {sources.map((source) => (
          <ScopeChip
            key={source.id}
            icon={source.icon}
            label={source.label()}
            color={source.tool.color}
            selected={source === wiki}
          />
        ))}
        <KeyCaps keys={["→"]} />
      </div>
      {wiki && (
        <div className={classes.window} style={toolColorVars(wiki.tool.color)}>
          {RESULTS.map((title, index) => (
            <div key={title} className={classes.result} data-selected={index === 0 || undefined}>
              <ThemeIcon
                variant="light"
                {...(wiki.tool.color && { color: wiki.tool.color })}
                size={18}
              >
                <wiki.icon size={11} />
              </ThemeIcon>
              <span style={{ flex: 1, minWidth: 0 }}>
                <mark>{QUERY}</mark>
                {title.slice(QUERY.length)}
              </span>
              {index === 0 && <KeyCaps keys={["Enter"]} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
