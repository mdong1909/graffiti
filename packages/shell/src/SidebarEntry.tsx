import { isExternalHref } from "@graffiti/shared/links.ts";
import type { Action } from "@graffiti/ui/actions";
import { dragType, useDraggable, useDropTarget } from "@graffiti/ui/arrange/sortable";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { Tooltip } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useRef } from "react";
import type { ComponentPropsWithRef, HTMLAttributes, ReactNode } from "react";

import { SidebarEntryContext } from "./sidebarEntryContext.ts";

import classes from "./SidebarEntries.module.css";

/** What dragging a sidebar entry carries: one already pinned, or one from Recent. */
export type SidebarDragSource =
  | { from: "pinned"; key: string; folder: boolean }
  | { from: "recent"; key: string; entry: unknown };

/** A row being dropped on: where it is, the folder it is, and whether it can make one. */
export interface SidebarRowTarget {
  slot: string;
  folder: string | null;
  index: number;
  /** The folder's key, when the row is a folder. */
  folderKey?: string | undefined;
  /** Its key, when it's a top-level entry that can make a folder with what's dropped on it. */
  groupKey?: string | undefined;
}

const isDragSource = (value: unknown): value is SidebarDragSource =>
  typeof value === "object" &&
  value !== null &&
  "from" in value &&
  "key" in value &&
  typeof value.key === "string" &&
  (value.from === "pinned" || (value.from === "recent" && "entry" in value));

const isRowTarget = (value: unknown): value is SidebarRowTarget =>
  typeof value === "object" &&
  value !== null &&
  "slot" in value &&
  typeof value.slot === "string" &&
  "index" in value &&
  typeof value.index === "number";

/** A sidebar entry being dragged. */
export const SIDEBAR_ENTRY = dragType("sidebarEntry", isDragSource);
/** A row being dropped on. */
export const SIDEBAR_ROW = dragType("sidebarRow", isRowTarget);
/** A list itself, for drops below its rows. */
export const SIDEBAR_LIST = dragType(
  "sidebarList",
  (value): value is string => typeof value === "string",
);

/** How the list an entry is in drags and drops it, set by `SidebarPinned` and `SidebarRecent`. */
export interface SidebarEntryRow extends HTMLAttributes<HTMLDivElement> {
  "data-drop"?: "before" | "after" | "into" | "group" | undefined;
  "data-dragging"?: "true" | undefined;
  "data-child"?: "true" | undefined;
  /** What dragging the row carries; without it the row doesn't drag. */
  dragData?: ReturnType<typeof SIDEBAR_ENTRY.wrap> | undefined;
  /** Where the row is, for dropping on it; without it nothing drops on it. */
  dropTarget?: SidebarRowTarget | undefined;
  /** Where the pointer is over the row while something is dragged over it. */
  onOver?: ((at: number) => void) | undefined;
}

/**
 * One sidebar entry an app arranges: a pin, a folder, a recent visit. Right-clicking it opens
 * Open and its actions, then the sidebar's; while customizing it becomes a card to pick up, with
 * its buttons (`SidebarEntryAction`) at its end. `link` is the entry itself: a drag on it picks up
 * the whole row, and while customizing it's inert, so a click never navigates.
 */
export function SidebarEntry({
  label,
  expanded,
  customizing,
  link,
  open,
  menu,
  actions,
  row,
}: {
  /** Its name, for the tooltip on the collapsed rail. */
  label: string;
  expanded: boolean;
  customizing: boolean;
  link: ReactNode;
  /** Where it goes and its icon, for the menu's Open, Open in new tab, and Copy link. */
  open?: { href: string; icon: Icon } | undefined;
  /** Its own actions in its right-click menu, after Open. */
  menu: () => ReadonlyArray<Action>;
  /** Buttons at its end while customizing. */
  actions: ReactNode;
  row?: SidebarEntryRow | undefined;
}) {
  const router = useRouter();
  const { dragData, dropTarget, onOver, ...divProps } = row ?? {};
  const ref = useRef<HTMLDivElement>(null);
  // A row in a list that can't be dragged is a folder being named, whose field is typed in.
  const inert = customizing && (row === undefined || dragData !== undefined);
  useDraggable({ ref, data: dragData ?? {}, enabled: dragData !== undefined });
  useDropTarget({
    ref,
    data: dropTarget ? SIDEBAR_ROW.wrap(dropTarget) : {},
    enabled: dropTarget !== undefined,
    accepts: (source) => SIDEBAR_ENTRY.read(source.data) !== null,
    onOver: (at, _source, innermost) => {
      if (at !== null && innermost) {
        onOver?.(at);
      }
    },
  });

  const rowActions = (): ReadonlyArray<Action> => [
    ...(open
      ? [
          isExternalHref(open.href)
            ? ({
                label: "Open",
                icon: open.icon,
                group: "primary",
                href: open.href,
              } satisfies Action)
            : ({
                label: "Open",
                icon: open.icon,
                group: "primary",
                onSelect: () => void router.visit(new URL(open.href, window.location.origin)),
              } satisfies Action),
        ]
      : []),
    ...menu(),
  ];

  return (
    <ContextMenu actions={rowActions} href={open?.href} enabled={!customizing}>
      <div
        ref={ref}
        className={classes.row}
        data-customizing={customizing ? "true" : undefined}
        {...divProps}
      >
        <Tooltip label={label} position="right" offset={10} openDelay={120} disabled={expanded}>
          {/*
          The tooltip needs an element that takes its ref and hover handlers; the link
          components don't pass them on, so it hangs off this wrapper instead.
        */}
          <div className={classes.link} inert={inert}>
            <SidebarEntryContext value>{link}</SidebarEntryContext>
          </div>
        </Tooltip>
        {customizing && <span className={classes.actions}>{actions}</span>}
      </div>
    </ContextMenu>
  );
}

/** A button at a sidebar entry's end while customizing: remove, pin, edit. */
export function SidebarEntryAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  /** Its 14px icon. */
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} openDelay={300}>
      <button
        type="button"
        className={classes.action}
        aria-label={label}
        // Starting a drag on a button would pick up the row instead of clicking.
        draggable={false}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

/**
 * The dashed button at the end of a sidebar's pins while customizing, opening the menu that adds
 * one ("Add to sidebar", "Add a pin…"). Pass it to `Menu.Target` as is.
 */
export function SidebarAddButton({
  children,
  ...props
}: Omit<ComponentPropsWithRef<"button">, "className" | "type">) {
  return (
    <button type="button" {...props} className={classes.addButton}>
      <PlusIcon size={14} />
      {children}
    </button>
  );
}
