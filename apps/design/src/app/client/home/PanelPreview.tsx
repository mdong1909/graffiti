import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Mark } from "@graffiti/ui/Mark";
import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode, Ref } from "react";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "../services/serviceLook.ts";
import type { HomePanelCopy } from "./defineHomePanel.ts";
import { useZoomToFit } from "./useZoomToFit.ts";

import classes from "./PanelPreview.module.css";
import card from "./PickCard.module.css";

/** A column panel's width on the page, which the preview draws its body at before zooming. */
const PANEL_WIDTH = 520;

/**
 * One homepage panel as a tile, the same in Add panel and wherever panels are picked: its mark and
 * title, its line, and its body drawn from its simulated `preview` at a column's width, zoomed to
 * fit, so it previews alike whether or not its source has anything. With `onSelect` a click
 * anywhere on it adds it or removes it, and a plus or check says which. `needs`, a service the
 * viewer hasn't connected, fades the body and says so the way the header does.
 */
export function PanelPreview({
  panel,
  selected,
  needs = null,
  onSelect,
  ref,
}: {
  panel: {
    title: HomePanelCopy;
    description: HomePanelCopy;
    icon: Icon;
    color: ToolColor;
    preview: () => ReactNode;
  };
  selected: boolean;
  needs?: ServiceId | null;
  onSelect?: () => void;
  ref?: Ref<HTMLLIElement>;
}) {
  const { frame, zoom } = useZoomToFit(PANEL_WIDTH);
  return (
    <li
      ref={ref}
      className={`${card.card} ${classes.tile}`}
      data-selected={selected || undefined}
      data-needs={needs ?? undefined}
      data-pickable={onSelect ? true : undefined}
    >
      {onSelect && (
        <button
          type="button"
          className={classes.hit}
          aria-pressed={selected}
          aria-label={selected ? `Remove ${panel.title()}` : `Add ${panel.title()}`}
          onClick={onSelect}
        />
      )}
      <span className={classes.head}>
        <Mark color={panel.color} icon={panel.icon} size="xs" />
        <span className={classes.title}>{panel.title()}</span>
        {onSelect && (
          <span className={classes.state} aria-hidden>
            {selected ? (
              <CheckIcon size={14} weight="bold" />
            ) : (
              <PlusIcon size={14} weight="bold" />
            )}
          </span>
        )}
      </span>
      <p className={classes.line}>{panel.description()}</p>
      <div className={classes.body}>
        <div ref={frame} className={classes.frame} aria-hidden inert>
          <div className={classes.drawing} style={{ zoom }}>
            {panel.preview()}
          </div>
        </div>
        {needs && <NeedsService service={needs} />}
      </div>
    </li>
  );
}

/** Needs a service the viewer hasn't connected: the header's dashed mark and orange words. */
function NeedsService({ service }: { service: ServiceId }) {
  const look = serviceLook(service);
  return (
    <span className={classes.needs}>
      <span className={classes.needsMark}>
        <look.icon size={12} color={`var(--mantine-color-${look.color}-6)`} />
      </span>
      Connect {look.name} to use it
    </span>
  );
}
