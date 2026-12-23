import { isElement } from "@graffiti/shared/dom.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { CaretRightIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { MouseEvent, ReactNode } from "react";

import type { Action } from "./actions.ts";
import { Badge } from "./Badge.tsx";
import { useClosedStep } from "./closedSteps.ts";
import { ContextMenu } from "./ContextMenu.tsx";
import { permalinkMenu, rowTarget } from "./permalink.ts";
import type { Permalink } from "./permalink.ts";
import { RedactedText } from "./RedactedSecret.tsx";
import { StatusDot } from "./StatusDot.tsx";
import { StatusIcon } from "./StatusIcon.tsx";
import { StepMark } from "./StepMark.tsx";

import classes from "./Steps.module.css";

/** Where a step stands, shown at its row's end. */
export type StepStatus =
  | "running"
  | "done"
  | "failed"
  | "waiting"
  | "denied"
  | "timedOut"
  | "background"
  | "unfinished";

/**
 * One step an agent took, on one line: its kind's mark, its name, a monospace summary (the
 * command, the path), and one status at the end, so problems are found down one edge: how long it
 * took, a spinner while it runs, Failed, Waiting on you, Denied, Timed out, In the background, or
 * Not finished, for one whose turn ended or was cut off before it did.
 * With `children` it opens in place to what it did (output, a diff, a screenshot). Put rows in a
 * `StepGroup`, which draws the lines between them.
 *
 * A row that opens is a native `details`, so its body stays in the page while closed: the
 * browser's find and the CSS Highlight API see a closed step's output, and setting `open` on the
 * element opens it. A page with hundreds of rows draws each body only once it opens, with
 * `DrawClosedSteps`. Buttons in `note` and `action` work without toggling the row.
 *
 * Give it `permalink` (from `usePermalink`) and it can be linked to: it carries the id, lights up
 * and starts open when the address names it, and has Copy link in its line's right-click menu,
 * with `menu`'s items after. The menu is drawn inside the row, so rows in a `StepGroup` stay
 * siblings.
 */
export function StepRow({
  id,
  permalink,
  icon,
  color,
  name,
  from,
  summary,
  status,
  took,
  note,
  action,
  open = false,
  menu,
  menuLabel,
  children,
}: {
  /** The row's element id, when it has no `permalink`. */
  id?: string | undefined;
  /** Its link, from `usePermalink`. */
  permalink?: Permalink | null | undefined;
  icon: Icon;
  /** The kind's color: give each kind its own. */
  color: ToolColor | "gray";
  /** What it is: Shell, Read, Edit, or an MCP tool in words, "Take screenshot". */
  name: string;
  /** After the name, dimmed: the MCP server a tool came from. */
  from?: string | undefined;
  /** The command, the path, the query. Left out for steps that have none, like Thought. */
  summary?: string | undefined;
  status: StepStatus;
  /** How long it took ("0.2s", "18s"), or while it runs, an `Elapsed` counting up. */
  took?: ReactNode | undefined;
  /** Before the status: an exit code, a diff's size, an outcome badge, a link out. */
  note?: ReactNode | undefined;
  /** After the status: Stop, Background. */
  action?: ReactNode | undefined;
  /** Starts open, for a step whose output matters, like a failure. */
  open?: boolean | undefined;
  /** Its line's right-click menu's own items, after Copy link. */
  menu?: (() => ReadonlyArray<Action>) | undefined;
  /** What the menu names it, when it follows an inner surface's: "Step". */
  menuLabel?: string | undefined;
  /** What it opens to. */
  children?: ReactNode | undefined;
}) {
  const opens = children !== undefined && children !== null;
  const lit = rowTarget(permalink);
  const named = lit?.["data-permalink-target"] === true;
  const target = {
    id,
    ...lit,
    className: lit ? `${classes.step} ${lit.className}` : classes.step,
  };
  const actions = permalinkMenu(permalink, menu);
  const { drawn, onToggle, onOpen } = useClosedStep(open || named);
  const parts = (
    <>
      <StepMark icon={icon} color={color} />
      <span className={classes.name}>{name}</span>
      {from && <span className={classes.from}>{from}</span>}
      {summary && (
        <span className={classes.summary}>
          <RedactedText text={summary} />
        </span>
      )}
      <span className={classes.end}>
        {note && <span>{note}</span>}
        <Status status={status} took={took} />
        {action}
        {opens && (
          <span className={classes.caret} aria-hidden>
            <CaretRightIcon size={12} />
          </span>
        )}
      </span>
    </>
  );
  const line = actions ? (
    <ContextMenu actions={actions} label={menuLabel}>
      {parts}
    </ContextMenu>
  ) : (
    parts
  );
  if (!opens) {
    return (
      <div {...target}>
        <div className={classes.line}>{line}</div>
      </div>
    );
  }
  return (
    <details {...target} open={open || named || undefined} onToggle={onToggle}>
      <summary
        className={classes.line}
        data-opens
        onClick={(event) => {
          keepControlsFromToggling(event);
          if (!event.defaultPrevented) {
            onOpen();
          }
        }}
      >
        {line}
      </summary>
      {drawn && <div className={classes.body}>{children}</div>}
    </details>
  );
}

/**
 * A click on a control in the line (Stop, Background, a menu) is the control's, not the row's:
 * its own handler has run by now, so this only keeps the `details` from toggling too.
 */
function keepControlsFromToggling(event: MouseEvent<HTMLElement>) {
  const target = event.target;
  if (
    isElement(target) &&
    target.closest("button, [role=button], input, select, textarea") !== null
  ) {
    event.preventDefault();
  }
}

function Status({ status, took }: { status: StepStatus; took?: ReactNode | undefined }) {
  switch (status) {
    case "running":
      // The orbit the thread's header and its rows turn while it works, so a step running reads
      // as the same thing.
      return (
        <>
          <StatusIcon color="blue" live size={16} label="Running" />
          {took && <span>{took}</span>}
        </>
      );
    case "failed":
      return <Badge tone="danger">Failed</Badge>;
    case "waiting":
      return (
        <span className={classes.waiting}>
          <StatusDot color="yellow" pulse size={8} />
          Waiting on you
        </span>
      );
    case "denied":
      return (
        <Badge tone="danger" variant="outline">
          Denied
        </Badge>
      );
    case "timedOut":
      return <Badge>Timed out</Badge>;
    case "unfinished":
      return <Badge>Not finished</Badge>;
    case "background":
      return (
        <>
          <StatusDot color="blue" pulse size={8} />
          <span>In the background{took && <> for {took}</>}</span>
        </>
      );
    case "done":
      return took ? <span>{took}</span> : null;
  }
}
