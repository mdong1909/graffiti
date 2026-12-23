import {
  collectionPages,
  collectionReview,
  isLeftToReview,
  sketchReview,
} from "@graffiti/shared/sketches/review.ts";
import type { SketchMarks, SketchReview } from "@graffiti/shared/sketches/review.ts";
import {
  SKETCH_STATUSES,
  sketchCount,
  sketchDayTime,
  sketchIsStale,
  sketchProblems,
} from "@graffiti/shared/sketches/sketch.ts";
import type {
  SketchCollectionEntry,
  SketchCommit,
  SketchDay,
  SketchEntry,
  SketchListing,
  SketchProblem,
} from "@graffiti/shared/sketches/sketch.ts";
import { Text, Tooltip } from "@mantine/core";
import {
  ArrowsClockwiseIcon,
  ArrowUUpLeftIcon,
  FileCodeIcon,
  HammerIcon,
  HourglassIcon,
  PauseCircleIcon,
  PencilRulerIcon,
  QuotesIcon,
  StackIcon,
  WarningIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { Action } from "../actions.ts";
import { CalendarDate } from "../CalendarDate.tsx";
import { EmptyNote } from "../EmptyNote.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { Sections } from "../Sections.tsx";
import { StatusDot } from "../StatusDot.tsx";
import { useNow } from "../TimeProvider.tsx";
import { SketchIcon } from "./SketchIcon.tsx";
import { SKETCH_STATUS_LOOKS } from "./status.ts";

import classes from "./SketchIndex.module.css";

/**
 * The sketches index: every sketch under its status, what waits on a decision first, newest first
 * within each. Each row shows the mark its sketch picked, its summary, the approval it quotes, and
 * its date, with a right-click menu and a ⋯ button, always shown, to copy its approval or its file's
 * path. Titles and summaries wrap rather than being cut off beside the date on a narrow screen.
 * A collection is one row, under its most open sketch's status, counting its sketches. A sketch
 * whose `sketch` export breaks a rule comes first, under Needs fixing, saying what's wrong. No
 * group carries a count, since each shows all its rows. Given the reader's seen `marks`, a row
 * bolds what's left for them, with a red dot beside the title of what they've never opened or a
 * blue arrow, its latest commit on hover, beside what changed since, and a collection's count
 * starts with a pip per page. A sketch being built says what's still to build, a deferred one why
 * and what would bring it back, and an approved one whose build hasn't started a week after its
 * approval reads Not started, as a collection holding one does.
 */
export function SketchIndex({
  sketches,
  marks,
}: {
  sketches: ReadonlyArray<SketchListing>;
  marks?: SketchMarks | undefined;
}) {
  if (sketches.length === 0) {
    return (
      <EmptyNote icon={PencilRulerIcon}>
        No sketches yet. Add one as a file in src/sketches/ and it shows here.
      </EmptyNote>
    );
  }
  const problems = sketchProblems(sketches);
  return (
    <Sections>
      {problems.length > 0 && (
        <Section title="Needs fixing" icon={WarningIcon}>
          <RowList bordered>
            {problems.map((sketch) => (
              <SketchProblemRow key={sketch.name} sketch={sketch} />
            ))}
          </RowList>
        </Section>
      )}
      {SKETCH_STATUSES.map((status) => {
        const group = sketches.filter(
          (sketch): sketch is SketchEntry | SketchCollectionEntry =>
            sketch.kind !== "problem" && sketch.status === status,
        );
        if (group.length === 0) {
          return null;
        }
        const look = SKETCH_STATUS_LOOKS[status];
        return (
          <Section key={status} title={look.label} icon={look.icon}>
            <RowList bordered>
              {group.map((sketch) =>
                sketch.kind === "collection" ? (
                  <CollectionRow key={sketch.name} collection={sketch} marks={marks} />
                ) : (
                  <SketchRow key={sketch.name} sketch={sketch} marks={marks} />
                ),
              )}
            </RowList>
          </Section>
        );
      })}
    </Sections>
  );
}

function SketchRow({ sketch, marks }: { sketch: SketchEntry; marks: SketchMarks | undefined }) {
  const review = marks && sketchReview(sketch, marks);
  return (
    <ListRow
      href={sketch.href}
      mark={
        <Mark color={sketch.color}>
          <SketchIcon name={sketch.icon} />
        </Mark>
      }
      title={<ReviewTitle title={sketch.title} review={review} latest={sketch.commits[0]} />}
      summary={<span className={classes.wraps}>{sketch.summary}</span>}
      extra={<SketchFacts sketch={sketch} />}
      unread={isLeftToReview(review)}
      time={<SketchTime sketch={sketch} />}
      dim={sketch.status === "declined" || sketch.status === "deferred"}
      label={sketch.title}
      actions={() => sketchActions(sketch)}
    />
  );
}

/**
 * A collection as one row, in the group of its most open sketch, counting its sketches by status
 * after a pip per page for a reader with marks.
 */
function CollectionRow({
  collection,
  marks,
}: {
  collection: SketchCollectionEntry;
  marks: SketchMarks | undefined;
}) {
  const { review, latest } = marks
    ? collectionReview(collection, marks)
    : { review: undefined, latest: undefined };
  const now = useNow();
  const stale =
    now === null ? 0 : collection.sketches.filter((sketch) => sketchIsStale(sketch, now)).length;
  return (
    <ListRow
      href={collection.href}
      mark={
        <Mark color={collection.color}>
          <SketchIcon name={collection.icon} />
        </Mark>
      }
      title={<ReviewTitle title={collection.title} review={review} latest={latest} />}
      summary={<span className={classes.wraps}>{collection.summary}</span>}
      extra={
        <Text span inherit className={classes.wraps}>
          {marks ? (
            <ReviewPips
              pages={collectionPages(collection).map((page) => sketchReview(page, marks))}
            />
          ) : (
            <StackIcon size={12} aria-hidden />
          )}{" "}
          {sketchCount(collection)}
          {stale > 0 && (
            <>
              {" "}
              <NotStarted>{stale} not started</NotStarted>
            </>
          )}
        </Text>
      }
      unread={isLeftToReview(review)}
      time={<SketchDate date={collection.date} verb="Updated" />}
      label={collection.title}
      actions={() => [
        { group: "copy", label: "Copy file path", icon: FileCodeIcon, copy: collection.file },
      ]}
    />
  );
}

/** What's new or changed for the reader, beside a row's title; nothing once they've seen it. */
function ReviewTitle({
  title,
  review,
  latest,
}: {
  title: string;
  review: SketchReview | undefined;
  /** The newest commit they haven't seen, named on hover. */
  latest: SketchCommit | undefined;
}) {
  return (
    <span className={classes.wraps}>
      {title}
      {review === "new" && (
        <span className={classes.review}>
          <StatusDot color="red" size={7} label="New to you" />
        </span>
      )}
      {review === "changed" && (
        <Tooltip label={latest?.subject ?? "Changed since you looked"} withArrow position="right">
          <span className={classes.review}>
            <ArrowsClockwiseIcon
              size={13}
              weight="bold"
              color="var(--mantine-color-blue-6)"
              aria-label="Changed since you looked"
            />
          </span>
        </Tooltip>
      )}
    </span>
  );
}

/** A collection's pages as pips: gray seen, red new, blue changed. */
function ReviewPips({ pages }: { pages: ReadonlyArray<SketchReview | undefined> }) {
  const left = pages.filter(isLeftToReview).length;
  return (
    <Tooltip label={`${left} of ${pages.length} left to review`} withArrow>
      <span className={classes.pips} aria-label={`${left} of ${pages.length} left to review`}>
        {pages.map((page, at) => (
          // The pages' order is fixed, so their places are their keys.
          <span key={at} className={classes.pip} data-review={page} />
        ))}
      </span>
    </Tooltip>
  );
}

/** A sketch to fix: red when its module threw as it loaded, with the reference it was logged with. */
function SketchProblemRow({ sketch }: { sketch: SketchProblem }) {
  const { reference } = sketch;
  return (
    <ListRow
      href={sketch.href}
      mark={
        reference ? (
          <Mark color="red" icon={XCircleIcon} />
        ) : (
          <Mark color="orange" icon={WarningIcon} />
        )
      }
      title={sketch.name}
      summary={sketch.problem}
      extra={
        reference && (
          <Text span inherit>
            Ref <code>{reference}</code>
          </Text>
        )
      }
      label={sketch.name}
      actions={() => [
        ...(reference
          ? [{ group: "copy", label: "Copy reference", icon: QuotesIcon, copy: reference } as const]
          : []),
        { group: "copy", label: "Copy file path", icon: FileCodeIcon, copy: sketch.file },
      ]}
    />
  );
}

/**
 * The day a sketch is dated, never after today: a sketch is written on or before the day it says,
 * and an app whose clock is held back (a demo's) would otherwise list it as "Tomorrow".
 */
function SketchDate({ date, verb }: { date: SketchDay; verb: string }) {
  const now = useNow();
  return <CalendarDate at={Math.min(sketchDayTime(date), now ?? Infinity)} verb={verb} />;
}

/** When an approved or building sketch was approved, and when anything else was put up. */
function SketchTime({ sketch }: { sketch: SketchEntry }) {
  if (sketch.status === "draft") {
    return <SketchDate date={sketch.date} verb="Drafted" />;
  }
  if (sketch.status === "approved" || sketch.status === "building") {
    return <SketchDate date={sketch.approval.date} verb="Approved" />;
  }
  return <SketchDate date={sketch.date} verb="Proposed" />;
}

/**
 * What a row says about where its sketch stands, a line each: Not started, what's still to build,
 * or why it's deferred and what would bring it back, then the approval it quotes.
 */
function SketchFacts({ sketch }: { sketch: SketchEntry }) {
  const now = useNow();
  const stale = now !== null && sketchIsStale(sketch, now);
  return (
    <span className={classes.facts}>
      {stale && (
        <span>
          <NotStarted>Not started</NotStarted>
        </span>
      )}
      {sketch.status === "building" && (
        <FactWithIcon icon={HammerIcon}>Still to build: {sketch.building.left}</FactWithIcon>
      )}
      {sketch.status === "deferred" && (
        <>
          <FactWithIcon icon={PauseCircleIcon}>{sketch.deferred.why}</FactWithIcon>
          <FactWithIcon icon={ArrowUUpLeftIcon}>
            Returns when: {sketch.deferred.returnsWhen}
          </FactWithIcon>
        </>
      )}
      {sketch.approval && <ApprovalLine approval={sketch.approval} />}
    </span>
  );
}

/** An approved sketch, or a count of them, whose build hasn't started a week after approval. */
function NotStarted({ children }: { children: ReactNode }) {
  return (
    <Text span inherit c="yellow" fw={600}>
      <HourglassIcon size={12} weight="bold" aria-hidden /> {children}
    </Text>
  );
}

function FactWithIcon({ icon: FactIcon, children }: { icon: Icon; children: ReactNode }) {
  return (
    <Text span inherit className={classes.wraps}>
      <FactIcon size={12} aria-hidden /> {children}
    </Text>
  );
}

function ApprovalLine({ approval }: { approval: NonNullable<SketchEntry["approval"]> }) {
  return (
    <Text span inherit className={classes.wraps}>
      <QuotesIcon size={12} aria-hidden /> Approved by @{approval.by}: “{approval.quote}”
    </Text>
  );
}

/** A sketch's own menu items; its row adds Open in new tab and Copy link for its page. */
function sketchActions(sketch: SketchEntry): Array<Action> {
  const actions: Array<Action> = [];
  if (sketch.approval) {
    actions.push({
      group: "copy",
      label: "Copy approval",
      icon: QuotesIcon,
      copy: `Approved by @${sketch.approval.by}: “${sketch.approval.quote}”`,
    });
  }
  actions.push({ group: "copy", label: "Copy file path", icon: FileCodeIcon, copy: sketch.file });
  return actions;
}
