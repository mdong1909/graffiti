import { DotsSixVerticalIcon, SlidersHorizontalIcon } from "@phosphor-icons/react";
import { Fragment } from "react";

import { useDefaultPins } from "../../../client/sidebar/prefs.ts";
import { useToolsContext } from "../../../client/tools-overview/context.ts";
import { tools } from "../../registry.ts";
import type { Tool } from "../../registry.ts";
import { MiniRow } from "./MiniRow.tsx";

import classes from "./drawings.module.css";

const SHOWN = 7;
const CURRENT = 1;
const LIFTED = 5;
const DROP_BEFORE = 3;

/** The first pinned tools: the viewer's own, or the default pins outside the shell. */
function firstPins(hrefs: ReadonlyArray<string>): Array<Tool> {
  return hrefs
    .flatMap((href) => {
      const tool = tools().find((each) => each.href === href);
      return tool ? [tool] : [];
    })
    .slice(0, SHOWN);
}

/**
 * The sidebar drawn small, from the viewer's own pins: one tool open, another picked up mid-drag
 * with the line where it lands, and Customize at the foot, the controls pinning uses.
 */
export function MiniSidebar() {
  const { prefs } = useToolsContext();
  const defaultPins = useDefaultPins();
  const hrefs = prefs
    ? prefs.pinned.flatMap((item) => (item.kind === "tool" ? [item.href] : []))
    : defaultPins;
  const tools = firstPins(hrefs.length >= SHOWN ? hrefs : defaultPins);
  return (
    <div className={classes.window} style={{ width: 170, padding: 6 }}>
      {tools.map((tool, index) => (
        <Fragment key={tool.name()}>
          {index === DROP_BEFORE && <div className={classes.dropLine} />}
          <MiniRow
            icon={tool.icon}
            label={tool.name()}
            color={tool.color}
            state={index === CURRENT ? "current" : index === LIFTED ? "lifted" : undefined}
            lead={index === LIFTED ? <DotsSixVerticalIcon size={12} /> : undefined}
          />
        </Fragment>
      ))}
      <div style={{ marginTop: 4 }}>
        <MiniRow icon={SlidersHorizontalIcon} label="Customize" />
      </div>
    </div>
  );
}
