import type { ArrangementState } from "@graffiti/client/arrange/useArrangement.ts";
import type { Arrangement } from "@graffiti/shared/arrange/arrangement.ts";
import { useDragMonitor } from "@graffiti/ui/arrange/sortable";
import { EyeSlashIcon, PushPinIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { pinActions } from "./sidebarActions.ts";
import { SIDEBAR_ENTRY, SidebarEntry, SidebarEntryAction } from "./SidebarEntry.tsx";
import type { SidebarEntryView } from "./SidebarPinned.tsx";

import classes from "./SidebarEntries.module.css";

/**
 * A sidebar's Recent group: what the person opened lately (`@graffiti/ui/presence`'s visits), leaving
 * out what's pinned in `slot`, up to `limit`. Each can be pinned from its menu, its pin button
 * while customizing, or by dragging it up into `SidebarPinned`, which the heading says while
 * customizing. With nothing pinned above it, it needs no heading to set it apart.
 */
export function SidebarRecent<Entry, Slot extends string, Setting, Stored>({
  arrangement,
  state,
  slot,
  entries,
  limit,
  expanded,
  customizing,
  label = "Recent",
  heading,
  folded = false,
  onForget,
  describe,
}: {
  arrangement: Arrangement<Entry, Slot, Setting, Stored>;
  state: ArrangementState<Entry, Slot, Setting>;
  slot: Slot;
  /** Most recent first. */
  entries: ReadonlyArray<Entry>;
  /** How many it shows once pinned entries are left out. */
  limit?: number | undefined;
  expanded: boolean;
  customizing: boolean;
  label?: string | undefined;
  /**
   * The app's own heading in place of the built-in one, such as a group label that folds. It
   * shows whenever Recent has entries, with the hint under it while customizing.
   */
  heading?: ReactNode;
  /** Folded under `heading`: the heading stays and the entries hide. */
  folded?: boolean | undefined;
  /** Removes one from Recent: its × while customizing, and Remove from Recent in its menu. */
  onForget?: ((entry: Entry) => void) | undefined;
  describe: (entry: Entry) => Pick<SidebarEntryView, "label" | "link" | "open">;
}) {
  const { key } = arrangement.spec;
  const [dragging, setDragging] = useState<string | null>(null);
  useDragMonitor({
    type: SIDEBAR_ENTRY,
    onStart: (source) => setDragging(source.from === "recent" ? source.key : null),
    onDrop: () => setDragging(null),
  });
  if (!state.known) {
    return null;
  }
  const shown = entries
    .filter((entry) => arrangement.placeOf(state.shown, key(entry)) === null)
    .slice(0, limit);
  if (shown.length === 0) {
    return null;
  }
  const pinnedCount = state.shown[slot].length;
  return (
    <nav
      className={classes.recent}
      data-customizing={customizing ? "true" : undefined}
      aria-label={label}
    >
      {heading === undefined ? (
        (pinnedCount > 0 || customizing) && (
          <div className={classes.heading} aria-hidden="true">
            <span className={classes.headingLabel}>{label}</span>
            {customizing && <span className={classes.headingHint}>Pin or drag up to keep</span>}
          </div>
        )
      ) : (
        <>
          {heading}
          {customizing && <div className={classes.headingHint}>Pin or drag up to keep</div>}
        </>
      )}
      {(folded ? [] : shown).map((entry) => {
        const view = describe(entry);
        const entryKey = key(entry);
        const pin = () =>
          state.arrange((slots) =>
            arrangement.insert(slots, entry, { slot, folder: null, index: slots[slot].length }),
          );
        return (
          <SidebarEntry
            key={entryKey}
            label={view.label}
            expanded={expanded}
            customizing={customizing}
            row={{
              "data-dragging": dragging === entryKey ? "true" : undefined,
              dragData: SIDEBAR_ENTRY.wrap({ from: "recent", key: entryKey, entry }),
            }}
            link={view.link}
            open={view.open}
            actions={
              <>
                <SidebarEntryAction label={`Pin ${view.label}`} onClick={pin}>
                  <PushPinIcon size={14} />
                </SidebarEntryAction>
                {onForget && (
                  <SidebarEntryAction
                    label={`Remove ${view.label} from Recent`}
                    onClick={() => onForget(entry)}
                  >
                    <XIcon size={14} />
                  </SidebarEntryAction>
                )}
              </>
            }
            menu={() => [
              ...pinActions(arrangement, state, slot, entry),
              ...(onForget
                ? [
                    {
                      label: "Remove from Recent",
                      icon: EyeSlashIcon,
                      group: "other" as const,
                      onSelect: () => onForget(entry),
                    },
                  ]
                : []),
            ]}
          />
        );
      })}
    </nav>
  );
}
