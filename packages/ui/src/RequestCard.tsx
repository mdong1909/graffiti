import type { RowStatusKind } from "@graffiti/shared/rowStatuses.ts";
import { ASKS_COLOR } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { ThemeIcon } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  HandPalmIcon,
  LockSimpleIcon,
  ProhibitIcon,
  ShieldIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AccountAvatar } from "./AccountAvatar.tsx";
import type { Action } from "./actions.ts";
import { ContextMenu } from "./ContextMenu.tsx";
import { ControlNote } from "./ControlNote.tsx";
import { Mark } from "./Mark.tsx";
import { permalinkMenu, PermalinkTime } from "./permalink.ts";
import type { Permalink } from "./permalink.ts";
import { RedactedText } from "./RedactedSecret.tsx";
import { RowStatus } from "./RowStatus.tsx";
import { StatusIcon } from "./StatusIcon.tsx";

import classes from "./RequestCard.module.css";

/**
 * One thing the request names, as a chip: "In ~/repos/x", "Network localhost only". `warning` is
 * for one that whoever answers mustn't miss.
 */
export type RequestCardFact = {
  label?: string;
  value: ReactNode;
  icon?: Icon;
  tone?: "warning";
};

/** Whether what's asked can be taken back, and how: "Revert it from the thread’s changes." */
export type RequestCardUndo = { possible: boolean; how?: ReactNode };

/**
 * Someone other than its owner looking at a request: a coordinator, who may only deny it with a
 * reason; a maintainer of the project it runs in, who may answer it in full, as its owner; or a
 * viewer, who may not answer at all. Or its owner, a member of the project who doesn't maintain it,
 * looking at what only a maintainer allows.
 */
export type RequestCardAnswering =
  | {
      role: "coordinator" | "viewer";
      /** Who may answer it: "Sam Okafor". */
      owner: string;
      /** Their photo, at 20px; their initials without. None for `null`, when it's no one person. */
      ownerAvatar?: ReactNode | undefined;
    }
  | {
      /** Whose thread it is, who may only deny what a maintainer of `project` has to allow. */
      role: "member";
      project: string;
    }
  | {
      /** The viewer may read it and say what they think, and only its owner goes ahead. */
      role: "lands";
      owner: string;
      /** Their photo, at 20px; their initials without. */
      ownerAvatar?: ReactNode | undefined;
    }
  | {
      role: "maintainer";
      /** The project the viewer maintains, which lets them answer: "mobile-api". */
      project: string;
      /** Whether that's only to refuse it, where saying yes is its owner's alone. */
      denies?: boolean | undefined;
    };

/**
 * Something an agent or a person can't go on without you: an approval (a command, an edit, a
 * network call, a setting), a question, or a form, in the transcript or page where it was asked.
 *
 * The head leads with the kind's mark (`icon` and `color`, its own per kind) or the asker's
 * photo (`author`), the action as `title`, who's asking as `from` ("Claude in Retry uploads", or
 * a face and a name), and whose turn it is (`waiting`) beside a hand: filled and yellow when it's the
 * viewer's, hollow and gray when it's someone else's (`yours`). It's washed in the request's tone, never a colored edge: red with a Destructive
 * badge when `cautious` (no answer is picked first), orange when `undo` says it can't be undone,
 * and neutral otherwise, questions and forms included. Nothing new is scored: the tone comes from
 * what's already sent.
 * Beside the title, one `status` from the shared vocabulary (`RowStatus`) says why it's yours
 * ("Handed to you"); a cautious request's Destructive badge takes its place.
 *
 * The body says what it does: the `reason` it asks, the command or diff whole as `children`,
 * `facts` as chips, a line on whether it can be undone, a `chain` of approvals
 * (`ApprovalChain`, for a change more than one person signs off on), the `note` field, and the
 * `actions` (`AgentRequestButton`s, Enter and Esc on the main two). Each answer that widens what
 * the asker may do says so in `warnings`, one `ControlNote` each. `answering` says when the
 * viewer isn't its owner: a coordinator gets only Deny with a reason, a maintainer of its project
 * the full buttons, and a viewer none. Once answered, show a `StepRow` with the outcome in its
 * place.
 *
 * A page that opens one card at a time sets `--request-card-actions-bottom: 0px` around it, so the
 * answers of one taller than the window stay in view until its end.
 */
export function RequestCard({
  title,
  from,
  reason,
  waiting,
  yours,
  time,
  cautious = false,
  status,
  undo,
  facts,
  warnings,
  chain,
  note,
  quote,
  actions,
  answering,
  label = "Approval needed",
  permalink,
  menu,
  children,
  ...mark
}: (
  | {
      /** The kind's mark: a terminal for a command, a pencil for an edit, a globe for the network. */
      icon: Icon;
      color: ToolColor | "gray";
      author?: never | undefined;
    }
  | {
      /** Who asks, when it's a person: their photo, at 36px. */
      author: ReactNode;
      icon?: never | undefined;
      color?: never | undefined;
    }
) & {
  /** The action: "Run a shell command", "Edit wrangler.jsonc". */
  title: ReactNode;
  /**
   * Who's asking, under the title: a mark or a face, then one phrase ("Claude in Retry uploads").
   * Its parts are gapped apart, so wrap a phrase of several nodes ("From <PersonName />") in one
   * `<span>`.
   */
  from?: ReactNode | undefined;
  /** Why it asks: "It pushes to a remote.", "Adds the R2 binding the tests need." */
  reason?: ReactNode | undefined;
  /**
   * Whose turn it is and when it lapses, as one sentence with a `RelativeTime` in it: "Waiting on
   * you, expires in 24 minutes".
   */
  waiting?: ReactNode | undefined;
  /** Whether `waiting` is on the viewer. By default, when `answering` names nobody else. */
  yours?: boolean | undefined;
  /** When it was asked, dimmed, for a request with no clock, like a proposed message: "3m". */
  time?: ReactNode | undefined;
  /** Destructive: no answer is picked first, and the head is red. */
  cautious?: boolean | undefined;
  /**
   * Why it's yours, beside the title: a kind from the shared vocabulary (`RowStatus`), never free
   * text. One at most: `cautious` draws Destructive in its place.
   */
  status?: RowStatusKind | undefined;
  /** Whether it can be taken back. One that can't washes the head orange. */
  undo?: RequestCardUndo | undefined;
  facts?: ReadonlyArray<RequestCardFact> | undefined;
  /** What each widening answer unlocks: "Always allow aube lets Claude run any aube command…". */
  warnings?: ReadonlyArray<ReactNode> | undefined;
  /** Who proposed it and who still has to approve: an `ApprovalChain`. */
  chain?: ReactNode | undefined;
  /** A field for a word to the asker with the answer, or a reason an admin gives. */
  note?: ReactNode | undefined;
  /** A message to send, quoted on a quiet wash: what a viewer proposes. */
  quote?: ReactNode | undefined;
  actions?: ReactNode | undefined;
  answering?: RequestCardAnswering | undefined;
  /** Read out for the card's region. */
  label?: string | undefined;
  /**
   * Its link, from `usePermalink`: the card carries the id, lights up when the address names it,
   * has Copy link in its right-click menu, and a `RelativeTime` in `time` links to it.
   */
  permalink?: Permalink | null | undefined;
  /** Its right-click menu's own items, after Copy link. */
  menu?: (() => ReadonlyArray<Action>) | undefined;
  children?: ReactNode | undefined;
}) {
  const tone = cautious ? "danger" : undo?.possible === false ? "caution" : undefined;
  const badge = cautious ? "destructive" : status;
  const onViewer = yours ?? answering === undefined;
  const lit = permalink?.target;
  const menuActions = permalinkMenu(permalink, menu);
  const card = (
    <section
      id={lit?.id}
      ref={lit?.ref}
      className={lit ? `${classes.card} ${lit.className}` : classes.card}
      data-permalink-target={lit?.["data-permalink-target"]}
      data-tone={tone}
      aria-label={label}
    >
      <div className={classes.head}>
        {mark.icon ? (
          <ThemeIcon
            size={36}
            radius="md"
            color={mark.color}
            variant={tone ? "filled" : "light"}
            aria-hidden
          >
            <mark.icon size={20} weight="bold" />
          </ThemeIcon>
        ) : (
          mark.author
        )}
        <div className={classes.headText}>
          <div className={classes.titleLine}>
            <span className={classes.title}>
              <RedactedText text={title} />
            </span>
            {badge && <RowStatus kind={badge} />}
          </div>
          {from && <div className={classes.from}>{from}</div>}
          {waiting && (
            <span className={classes.waiting}>
              <StatusIcon
                icon={HandPalmIcon}
                color={onViewer ? ASKS_COLOR : "gray"}
                weight={onViewer ? "fill" : "bold"}
                size={12}
              />
              <span>{waiting}</span>
            </span>
          )}
        </div>
        {!waiting && time && (
          <span className={classes.time}>
            <PermalinkTime value={permalink?.href}>{time}</PermalinkTime>
          </span>
        )}
      </div>
      <div className={classes.body}>
        {reason && (
          <div className={classes.reason}>
            <ShieldIcon size={14} weight="bold" aria-hidden />
            <span>
              <RedactedText text={reason} />
            </span>
          </div>
        )}
        {children}
        {quote && <div className={classes.quote}>{quote}</div>}
        {facts && facts.length > 0 && (
          <div className={classes.facts}>
            {facts.map(({ label: name, value, icon: FactIcon, tone: factTone }, index) => (
              <span key={name ?? index} className={classes.fact} data-tone={factTone}>
                {FactIcon && <FactIcon size={13} weight="bold" aria-hidden />}
                {name && <span className={classes.factLabel}>{name}</span>}
                <span>
                  <RedactedText text={value} />
                </span>
              </span>
            ))}
          </div>
        )}
        {undo && (
          <div className={classes.undo} data-possible={undo.possible}>
            <Mark color={undo.possible ? "positive" : "red"} size="xs">
              {undo.possible ? (
                <ArrowCounterClockwiseIcon size={12} weight="bold" />
              ) : (
                <ProhibitIcon size={12} weight="bold" />
              )}
            </Mark>
            <span>
              <span className={classes.undoLead}>
                {undo.possible ? "Can be undone." : "Can’t be undone."}
              </span>
              {undo.how && <> {undo.how}</>}
            </span>
          </div>
        )}
        {chain}
        {note}
        {actions && (
          <div className={classes.actions} data-after-note={note ? "" : undefined}>
            {actions}
          </div>
        )}
        {warnings?.map((text, index) => (
          <ControlNote key={index} tone="warning">
            {text}
          </ControlNote>
        ))}
        {answering && (
          <div className={classes.footer}>
            {answering.role === "viewer" && (
              <ThemeIcon size={20} radius="xl" variant="default" aria-hidden>
                <LockSimpleIcon size={12} weight="bold" />
              </ThemeIcon>
            )}
            {"owner" in answering &&
              answering.ownerAvatar !== null &&
              (answering.ownerAvatar ?? <AccountAvatar size={20} name={answering.owner} />)}
            <span>{answeringNote(answering)}</span>
          </div>
        )}
      </div>
    </section>
  );
  return menuActions ? (
    <ContextMenu actions={menuActions} label={label}>
      {card}
    </ContextMenu>
  ) : (
    card
  );
}

function answeringNote(answering: RequestCardAnswering): string {
  switch (answering.role) {
    case "coordinator":
      return `Only ${answering.owner} can allow it. As the coordinator, you can deny it with a reason.`;
    case "maintainer":
      return `You can ${answering.denies === true ? "deny" : "answer"} it as a maintainer of ${answering.project}.`;
    case "member":
      return `Only a maintainer of ${answering.project} can allow it. You can deny it.`;
    case "lands":
      return `Only ${answering.owner} can land it.`;
    case "viewer":
      return `Only ${answering.owner} can answer it. You’re viewing this thread.`;
  }
}
