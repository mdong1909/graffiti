import { usePartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import type { ReactionGroup } from "@graffiti/shared/reactions.ts";
import { toggleGroups } from "@graffiti/shared/reactions.ts";
import { ROW_STATUS_KINDS, ROW_STATUS_LOOKS } from "@graffiti/shared/rowStatuses.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import type { Action } from "@graffiti/ui/actions";
import { ActivityLog, ActivityLogLine, RecentActivity } from "@graffiti/ui/ActivityLog";
import { Badge } from "@graffiti/ui/Badge";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { DayGroup } from "@graffiti/ui/DayGroup";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EventLine, LineFace } from "@graffiti/ui/EventLine";
import { IconCount } from "@graffiti/ui/IconCount";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { MissingSources } from "@graffiti/ui/MissingSources";
import { PartlyLoadedRow } from "@graffiti/ui/PartlyLoadedRow";
import { PersonLog } from "@graffiti/ui/PersonLog";
import { POST_FACE_SIZE, PostCard } from "@graffiti/ui/posts/PostCard";
import { PostList } from "@graffiti/ui/posts/PostList";
import { PostTalk } from "@graffiti/ui/posts/PostTalk";
import type { PostComment } from "@graffiti/ui/posts/PostTalk";
import { PriorityMark } from "@graffiti/ui/PriorityMark";
import { ProgressLabel } from "@graffiti/ui/ProgressLabel";
import { QuotedNote } from "@graffiti/ui/QuotedNote";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { RowStatus } from "@graffiti/ui/RowStatus";
import { RowSummary } from "@graffiti/ui/RowSummary";
import { RowSwatch } from "@graffiti/ui/RowSwatch";
import { Section } from "@graffiti/ui/Section";
import { SentenceRow } from "@graffiti/ui/SentenceRow";
import { ShowMoreRow } from "@graffiti/ui/ShowMoreRow";
import { SlowServiceRow } from "@graffiti/ui/SlowServiceRow";
import { SplitView } from "@graffiti/ui/SplitView";
import { StoryByline } from "@graffiti/ui/StoryByline";
import { useNow } from "@graffiti/ui/TimeProvider";
import { UnreachableServiceRow } from "@graffiti/ui/UnreachableServiceRow";
import {
  Anchor,
  Box,
  Button,
  Checkbox,
  Group,
  Highlight,
  NavLink,
  Paper,
  Stack,
  Text,
} from "@mantine/core";
import {
  ArrowUpRightIcon,
  BookOpenTextIcon,
  BugIcon,
  ChatCircleIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  FilePdfIcon,
  FolderSimpleIcon,
  GitMergeIcon,
  GavelIcon,
  GearSixIcon,
  KanbanIcon,
  NewspaperIcon,
  PlugsConnectedIcon,
  ProhibitIcon,
  PushPinIcon,
  RocketLaunchIcon,
  ShieldStarIcon,
  SirenIcon,
  ThumbsUpIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { PersonName } from "../../app/client/identity/PersonName.tsx";
import { UnreachableService } from "../../app/client/services/UnreachableService.tsx";
import { NEWS_SOURCE_LABELS } from "../../app/tools/news/item.ts";
import { SOURCE_LOOKS } from "../../app/tools/news/looks.ts";
import { getPdfPath } from "../../sketches/files/parts/filed-contracts";
import { PdfPage } from "../../sketches/files/parts/pdf-page";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** A retry that takes a moment, so the demo shows Retrying… while it waits. */
/** The shared row for deploys that never load, however often they're asked for. */
function UnreachableDeploys(what: { service: string } | { missing: string }) {
  return (
    <UnreachableServiceRow {...what} mark={DEPLOY_MARK} retry={usePartRetry(() => wait(1500))} />
  );
}

function PartlyLoadedDemo() {
  return (
    <PartlyLoadedRow
      mark={DEPLOY_MARK}
      title="7 of 9 sources loaded"
      reading="Reading 1 more source"
      missing={[
        {
          id: "gitlab",
          mark: <Mark color="orange" size="xs" icon={GitMergeIcon} />,
          name: "GitLab",
          why: "Didn’t answer",
        },
        {
          id: "sentry",
          mark: <Mark color="grape" size="xs" icon={BugIcon} />,
          name: "Sentry",
          why: "You can’t read its projects",
          again: false,
        },
      ]}
      retry={usePartRetry(() => wait(1500))}
    />
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const TICKET_MARK = (
  <Mark color="violet" label="Ticket">
    <KanbanIcon size={16} />
  </Mark>
);

const DEPLOY_MARK = (
  <Mark color="orange" label="Deploy">
    <RocketLaunchIcon size={16} />
  </Mark>
);

const WIKI_MARK = (
  <Mark color="blue" label="Wiki page">
    <BookOpenTextIcon size={16} />
  </Mark>
);

/** A list that shows two of its rows until it's asked for the rest. */
function ShortList({ now }: { now: number }) {
  const [all, setAll] = useState(false);
  const titles = ["Example wiki page", "Another example page", "A third page", "A fourth page"];
  const shown = all ? titles : titles.slice(0, 2);
  return (
    <RowList bordered>
      {shown.map((title, index) => (
        <ListRow
          key={title}
          href="#"
          mark={WIKI_MARK}
          title={title}
          summary="Edited by Namey McFakerson"
          time={<RelativeTime at={now - (index + 1) * HOUR} verb="Edited" />}
        />
      ))}
      {!all && <ShowMoreRow count={titles.length - shown.length} onShow={() => setAll(true)} />}
    </RowList>
  );
}

/** Bordered lists of things, each row a link: ListRow in a RowList, and the parts around it. */
export function Rows() {
  // Times are offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Rows"
        description="Bordered lists of things, each row a link."
        entries={[
          "ListRow",
          "ShowMoreRow",
          "RowStatus",
          "RowList",
          "EmptyNote",
          "RowSummary",
          "IconCount",
          "StoryByline",
          "DayDivider",
          "DayGroup",
          "ActivityLog",
          "EventLine",
          "PostList",
          "PersonLog",
          "SentenceRow",
          "RowList in a menu",
          "Highlight",
          "SplitView",
        ]}
      />

      {now !== null && (
        <>
          <Entry
            name="ListRow"
            from="@graffiti/ui/ListRow"
            purpose="A mark, a title, a line or two under it, and a time. The whole row is the link."
            props={[
              ["mark", "Mark, RowSwatch, or an avatar"],
              ["start", "a control before the mark, outside the link: a Checkbox"],
              ["end", "a control beside the link"],
              ["detail", "what opens under the row"],
              ["actions", "its right-click menu, and a ⋯ for the keyboard and touch screens"],
              ["dim", "past or less relevant"],
              ["selected", "the one you’re on, among its siblings"],
              ["onClick", "a button instead of a link, for rows that open beside the list"],
              ["unread", "not seen yet: the title bold"],
              ["under", "a small control at the end of the summary’s line, left out on a phone"],
              ["status", "why it’s listed, as a RowStatus kind, or unread for a dot"],
            ]}
            insteadOf="a hover-highlight row with CSS of its own"
          >
            <Variant label="Default">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Edited by Namey McFakerson"
                  time={<RelativeTime at={now - 12 * MINUTE} verb="Edited" />}
                />
              </RowList>
            </Variant>
            <Variant label="Title too long for its line">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={
                    <Mark color="green" label="Bug">
                      <BugIcon size={16} />
                    </Mark>
                  }
                  title="Example bug with a title long enough to be cut off at the end"
                  hint="Example bug with a title long enough to be cut off at the end"
                  summary="FAKE-1234"
                  time={<RelativeTime at={now - 3 * HOUR} verb="Opened" />}
                />
              </RowList>
            </Variant>
            <Variant label="Only a title">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  time={<RelativeTime at={now - 12 * MINUTE} verb="Edited" />}
                />
              </RowList>
            </Variant>
            <Variant label="With a control">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={
                    <Mark color="indigo" label="Service">
                      <PlugsConnectedIcon size={16} />
                    </Mark>
                  }
                  title="Example service"
                  summary="Not connected"
                  end={
                    <Button variant="light" size="compact-sm">
                      Connect
                    </Button>
                  }
                />
              </RowList>
            </Variant>
            <Variant label="With a small control at the end of the summary">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={
                    <Mark color="teal" label="Project">
                      <FolderSimpleIcon size={16} />
                    </Mark>
                  }
                  title="Example change"
                  summary="Ready to merge"
                  time={<RelativeTime at={now - 6 * MINUTE} verb="Active" />}
                  under={
                    <Button
                      variant="subtle"
                      color="gray"
                      size="compact-xs"
                      px={4}
                      mr={-4}
                      aria-label="Merge 3 commits"
                    >
                      3
                    </Button>
                  }
                />
              </RowList>
            </Variant>
            <Variant label="With actions">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={
                    <Mark color="teal" label="Project">
                      <FolderSimpleIcon size={16} />
                    </Mark>
                  }
                  title="Example project"
                  summary="3 pages"
                  time={<RelativeTime at={now - 2 * DAY} verb="Edited" />}
                  label="Example project"
                  actions={exampleRowActions}
                />
              </RowList>
            </Variant>
            <Variant label="Dimmed">
              <RowList bordered>
                <ListRow
                  href="#"
                  dim
                  mark={
                    <Mark color="orange" label="News">
                      <NewspaperIcon size={16} />
                    </Mark>
                  }
                  title="Example story"
                  summary="Company news"
                  time={<RelativeTime at={now - 9 * DAY} verb="Posted" />}
                />
              </RowList>
            </Variant>
            <Variant label="Selected">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Edited by Namey McFakerson"
                />
                <ListRow
                  href="#"
                  selected
                  mark={WIKI_MARK}
                  title="Another example page"
                  summary="Edited by Fakey McFakeface"
                />
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="A third example page"
                  summary="Edited by Namey McFakerson"
                />
              </RowList>
            </Variant>
            <Variant label="Opening beside the list, unread">
              <RowList bordered>
                <ListRow
                  onClick={() => {}}
                  unread
                  mark={
                    <Mark color="green" label="Bug">
                      <BugIcon size={16} />
                    </Mark>
                  }
                  title="Example bug assigned to you"
                  summary="Namey McFakerson assigned it to you"
                  time={<RelativeTime at={now - 12 * MINUTE} />}
                />
                <ListRow
                  onClick={() => {}}
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Fakey McFakeface commented"
                  time={<RelativeTime at={now - 3 * HOUR} />}
                />
              </RowList>
            </Variant>
            <Variant label="With a status at the end of the summary, which leaves the title its room">
              <RowList bordered>
                <ListRow
                  onClick={() => {}}
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Namey McFakerson asked for your review"
                  time={<RelativeTime at={now - 40 * MINUTE} />}
                  status="review"
                />
                <ListRow
                  onClick={() => {}}
                  unread
                  mark={WIKI_MARK}
                  title="Another example page"
                  summary="Fakey McFakeface commented"
                  time={<RelativeTime at={now - 2 * HOUR} />}
                  status="unread"
                />
                <ListRow
                  onClick={() => {}}
                  mark={WIKI_MARK}
                  title="A third example page"
                  summary="Edited by Namey McFakerson"
                  time={<RelativeTime at={now - 5 * HOUR} />}
                />
              </RowList>
            </Variant>
            <Variant label="A long title and name with a time and a status, a badge in the title, and one line: the time stays level with the title">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Example page with a title long enough to be cut off before its time"
                  summary={
                    <PersonName
                      person={{
                        name: "Namey Middlename McFakerson-McFakeface the Second of Exampleton",
                        email: null,
                        hasPhoto: false,
                      }}
                      size="xs"
                    />
                  }
                  time={<RelativeTime at={now - 40 * MINUTE} />}
                  status="review"
                />
                <ListRow
                  href="#"
                  mark={DEPLOY_MARK}
                  title={
                    <>
                      example-worker{" "}
                      <Badge tone="warning" size="xs">
                        Canary
                      </Badge>
                    </>
                  }
                  summary="Rolling out to 2 regions"
                  time={<RelativeTime at={now - 3 * HOUR} />}
                />
                <ListRow
                  href="#"
                  title="Example row with only a title"
                  time={<RelativeTime at={now - 2 * DAY} />}
                />
              </RowList>
            </Variant>
            <Variant label="With a swatch">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={<RowSwatch color="grape" />}
                  title="Example account"
                  summary="2 of 5 seats"
                />
              </RowList>
            </Variant>
            <Variant label="With a checkbox, in a list to pick from">
              <RowList bordered>
                <ListRow
                  href="#"
                  start={<Checkbox aria-label="Select Example wiki page" defaultChecked />}
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Edited by Namey McFakerson"
                  time={<RelativeTime at={now - 2 * HOUR} />}
                />
                <ListRow
                  href="#"
                  start={<Checkbox aria-label="Select Another example page" />}
                  mark={<Mark icon={BookOpenTextIcon} color="cyan" />}
                  title="Another example page"
                  summary="Edited by Namey McFakerson"
                  time={<RelativeTime at={now - 5 * HOUR} />}
                />
                <ListRow
                  href="#"
                  start={<Checkbox aria-label="Select Example page with only a title" />}
                  mark={<Mark icon={BookOpenTextIcon} color="cyan" />}
                  title="Example page with only a title"
                  time={<RelativeTime at={now - 2 * DAY} />}
                />
              </RowList>
            </Variant>
            <Variant label="With its detail open">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={<RowSwatch color="orange" />}
                  title="Example quota"
                  summary="Resets monthly"
                  detail={<ProgressLabel label="Requests" value={72} />}
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="PartlyLoadedRow"
            from="@graffiti/ui/PartlyLoadedRow"
            wide
            purpose="First in a list that’s here only in part: how much of it loaded, then what didn’t and why, with Retry for what asking again can bring. One row however many are missing. For a list with nothing in it because its one service is down, use UnreachableServiceRow."
            props={[
              ["mark", "the list’s own mark at 28px"],
              [
                "title, reading",
                "how much loaded: “7 of 9 sources loaded”; the same while it retries",
              ],
              [
                "missing",
                "each one’s id, name, and why, with its own mark at xs; again: false when retrying can’t help",
              ],
              ["retry", "asks again, by itself too: usePartRetry(refetch)"],
            ]}
            insteadOf="a row for each one that’s down"
          >
            <Variant label="2 of 9 missing">
              <RowList bordered>
                <PartlyLoadedDemo />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="MissingSources"
            from="@graffiti/ui/MissingSources"
            wide
            purpose="A PartlyLoadedRow for a list drawn from several sources, such as search results or the Inbox, when some of them didn’t answer. It words the row and counts the sources itself."
            props={[
              ["mark", "the list’s own mark at 28px"],
              ["missing", "each source’s id and name, with its own mark at xs"],
              ["of", "how many sources the list reads"],
              ["onRetry", "reads them again"],
            ]}
          >
            <Variant label="1 of 5 missing">
              <RowList bordered>
                <MissingSources
                  mark={DEPLOY_MARK}
                  missing={[
                    {
                      id: "gitlab",
                      name: "GitLab",
                      mark: <Mark color="orange" size="xs" icon={GitMergeIcon} />,
                    },
                  ]}
                  of={5}
                  onRetry={() => wait(1500)}
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="SlowServiceRow"
            from="@graffiti/ui/SlowServiceRow"
            wide
            purpose="First in a list drawn from several services, while one hasn’t answered and the rest have: which one, and that its lines join the list when they arrive. When it doesn’t answer at all, use UnreachableServiceRow."
            props={[
              ["mark", "the service’s own mark at 28px"],
              ["service", "its name: “Jira”"],
            ]}
            insteadOf="holding the whole list back for its slowest service"
          >
            <RowList bordered>
              <SlowServiceRow mark={TICKET_MARK} service="Jira" />
              <ListRow
                href="#"
                mark={DEPLOY_MARK}
                title="example-worker to production"
                summary="Health checks passed"
                time={<RelativeTime at={now - 3 * HOUR} />}
              />
            </RowList>
          </Entry>

          <Entry
            name="UnreachableServiceRow"
            from="@graffiti/ui/UnreachableServiceRow"
            wide
            purpose="Where a section’s rows go when the service they come from didn’t answer: the service’s mark with a warning badge, “{Service} is down”, Offline, when it last tried, and Retry, washed in the warning color. It asks again by itself while the tab is in view, once a minute at first, and Retry asks at once, for that section alone. At either end of a list it runs to the card’s edges. Where no heading says what’s missing, the row does: “Silences didn’t load”. Graffiti’s UnreachableService takes a service id. PagePart draws the row when reading a part throws."
            props={[
              ["mark", "the service’s own mark at 28px; a warning when left out"],
              ["service", "its name: “Changelog”; left out when the service isn’t what failed"],
              ["missing", "what didn’t load, a plural, where no heading says: “Silences”"],
              ["retry", "asks again, by itself too: usePartRetry(refetch), with fate’s useRefetch"],
              ["triedAt", "when the failed answer was asked for; when it first showed by default"],
            ]}
            insteadOf="a Notice tone=“warning” saying “Couldn’t reach …”"
          >
            <Variant label="Instead of a section’s rows">
              <RowList bordered>
                <UnreachableService service="changelog" onRetry={() => wait(1500)} />
              </RowList>
            </Variant>
            <Variant label="First in a list, above the rows from services that answered">
              <RowList bordered>
                <UnreachableService service="jira" onRetry={() => wait(1500)} />
                <ListRow
                  onClick={() => {}}
                  mark={DEPLOY_MARK}
                  title="example-worker to production"
                  summary="Health checks didn’t pass in 2 regions"
                  time={<RelativeTime at={now - 3 * HOUR} />}
                  status="failed"
                />
              </RowList>
            </Variant>
            <Variant label="Where no heading says what’s missing">
              <RowList bordered>
                <UnreachableService service="karma" missing="Silences" onRetry={() => wait(1500)} />
              </RowList>
            </Variant>
            <Variant label="When the service answered and the app failed">
              <RowList bordered>
                <UnreachableDeploys missing="Deploys" />
              </RowList>
            </Variant>
            <Variant label="The shared row, given any mark and name">
              <RowList bordered>
                <UnreachableDeploys service="Deploys" />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="ShowMoreRow"
            from="@graffiti/ui/ShowMoreRow"
            purpose="The last row of a list cut short, which shows the rest in place. While more loads it reads “Loading more…”, and after a failure it offers to try again. A list whose rest is on another page ends in a ListRow with an href and only a summary."
            props={[
              ["count", "how many more there are, when that’s known"],
              ["onShow", "shows them, or loads them: return the promise, as fate’s loadNext does"],
            ]}
            insteadOf="a Show more button under the list"
          >
            <Variant label="The rest is here already">
              <ShortList now={now} />
            </Variant>
            <Variant label="The rest has to load">
              <RowList bordered>
                <ShowMoreRow onShow={() => wait(1500)} />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="RowStatus"
            from="@graffiti/ui/RowStatus"
            wide
            purpose="Why a row is listed, from one vocabulary every app shares: an icon, its words, and a tone."
            props={[
              [
                "kind",
                "one of ROW_STATUS_KINDS, each with its meaning; pass it to ListRow’s or RequestCard’s status",
              ],
              ["size", "xs in a row; sm beside a heading"],
            ]}
            insteadOf="a Badge of free text in a row, or a time drawn as a badge"
          >
            <Variant label="Every kind, with when to use it">
              <Stack gap={8}>
                {ROW_STATUS_KINDS.map((kind) => (
                  <Group key={kind} gap="sm" wrap="nowrap" align="center">
                    <Box w={128}>
                      <RowStatus kind={kind} />
                    </Box>
                    <Text size="sm" c="dimmed">
                      {ROW_STATUS_LOOKS[kind].meaning}
                    </Text>
                  </Group>
                ))}
              </Stack>
            </Variant>
            <Variant label="In a row, one at most, with its time at the end">
              <RowList bordered>
                <ListRow
                  onClick={() => {}}
                  mark={TICKET_MARK}
                  title="EXAMPLE-3920 Retry uploads when storage is busy"
                  summary="Fakey McFakeface handed it over"
                  time={<RelativeTime at={now - HOUR} />}
                  status="handed"
                />
                <ListRow
                  onClick={() => {}}
                  mark={DEPLOY_MARK}
                  title="example-worker to production"
                  summary="Health checks didn’t pass in 2 regions"
                  time={<RelativeTime at={now - 3 * HOUR} />}
                  status="failed"
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="RowList"
            from="@graffiti/ui/RowList"
            purpose="The list ListRows and DayDividers go in, its rows divided by hairlines. On a page, bordered draws it as a card of its own; leave it off inside a Paper that already draws one. A list that has more ends in a View all row."
            props={[
              ["bordered", "a card of its own, on a page"],
              ["variant", "card or menu"],
            ]}
            insteadOf="a plain ul, or a list borrowing the homepage’s card CSS"
          >
            <Variant label="With a status and no time: the status is centered">
              <RowList bordered>
                <ListRow
                  title="Up Example"
                  summary="up@example.com"
                  status={
                    <Badge tone="positive" size="xs">
                      Bid sent
                    </Badge>
                  }
                />
              </RowList>
            </Variant>
            <Variant label="With View all">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Edited by Namey McFakerson"
                  time={<RelativeTime at={now - 2 * HOUR} verb="Edited" />}
                />
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Another example page"
                  summary="Edited by Fakey McFakeface"
                  time={<RelativeTime at={now - 5 * HOUR} verb="Edited" />}
                />
                <ListRow href="#" summary="View all" />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="EmptyNote"
            from="@graffiti/ui/EmptyNote"
            wide
            purpose="What a section or list says in its place when it has nothing: a row with a mark saying what’s empty, the line dimmed, and a link to the next step at its end, as tall as a one-line row. Gray by default; teal with a check when empty is good news."
            props={[
              ["icon", "what’s empty, in a row’s mark"],
              ["color", "tints the mark; gray by default, teal for good news"],
              ["action", "the next step, as an Anchor"],
              ["bordered", "in the list’s card, on a page"],
              [
                "flush",
                "no side inset, so the mark lines up with the headings and cards around it",
              ],
            ]}
            insteadOf="a dimmed Text of your own"
          >
            <Variant label="In a section, with the next step">
              <EmptyNote
                icon={ChatCircleTextIcon}
                action={
                  <Anchor href="#" size="sm" style={{ whiteSpace: "nowrap" }}>
                    Comment in Jira <ArrowUpRightIcon size={12} style={{ display: "inline" }} />
                  </Anchor>
                }
              >
                No comments yet.
              </EmptyNote>
            </Variant>
            <Variant label="Instead of a list, when empty is good news">
              <EmptyNote bordered icon={CheckCircleIcon} color="teal">
                Nothing waiting on you.
              </EmptyNote>
            </Variant>
            <Variant label="On the page, lined up with what’s around it">
              <EmptyNote flush icon={CheckCircleIcon} color="teal">
                Nothing is firing right now.
              </EmptyNote>
            </Variant>
          </Entry>

          <Entry
            name="RowSummary"
            from="@graffiti/ui/RowSummary"
            purpose="A row’s second line when it says more than one thing. Each slot holds one kind of fact, always in this order, and each looks like what it is, so nothing separates them. There’s one slot for words. A row that says one thing passes it to summary as it is."
            props={[
              ["mark", "what needs someone, drawn small: a PriorityMark, a state’s icon"],
              ["id", "the ID people paste, in monospace"],
              ["who", "a PersonName or a TeamName with its mark, at size xs"],
              ["text", "the one fact in words; last, and cut short first"],
            ]}
            insteadOf="two gray phrases side by side, or facts joined with a middle dot or a pipe"
          >
            <Variant label="A ticket, a change, and an incident line up">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={<Mark color="grape" icon={BugIcon} />}
                  title="Checkout retries a declined card twice"
                  summary={
                    <RowSummary
                      mark={<PriorityMark priority={2} size={13} />}
                      id="EXAMPLE-412"
                      who={<NewsAuthorDemo />}
                    />
                  }
                  time={<RelativeTime at={now - 40 * MINUTE} verb="Updated" />}
                />
                <ListRow
                  href="#"
                  mark={<Mark color="violet" icon={GitMergeIcon} />}
                  title="invoices 4.18.0"
                  summary={
                    <RowSummary
                      id="CHG-1202"
                      who={<NewsAuthorDemo />}
                      text="Itemize usage by product on invoices"
                    />
                  }
                  time={<RelativeTime at={now - 4 * 60 * MINUTE} verb="Deployed" />}
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="IconCount"
            from="@graffiti/ui/IconCount"
            purpose="A small icon with how many: likes, comments, votes. The number sits on the line of the words beside it. Goes in a RowSummary’s counts, or in a line of text."
            props={[
              ["icon", "what’s counted"],
              ["count", "how many; leave the whole thing out at zero"],
              ["label", "the count in words, for screen readers"],
            ]}
            insteadOf="an icon and a number in a centered Group, which lifts the number off the line"
          >
            <Variant label="On a row, beside a name and words">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={<Mark color="grape" icon={BugIcon} />}
                  title="Checkout retries a declined card twice"
                  summary={
                    <RowSummary
                      who={<NewsAuthorDemo />}
                      counts={
                        <>
                          <IconCount icon={ThumbsUpIcon} count={12} label="12 votes" />
                          <IconCount icon={ChatCircleIcon} count={3} label="3 comments" />
                        </>
                      }
                      text="Payments"
                    />
                  }
                  time={<RelativeTime at={now - 40 * MINUTE} verb="Updated" />}
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="StoryByline"
            from="@graffiti/ui/StoryByline"
            purpose="The line under a news story’s title and summary: where it was posted, who wrote it, and when. Each part looks different, so nothing separates them, and the source is a mark named only on hover."
            props={[
              [
                "source",
                "the source’s look and name; left out where the row’s mark already says it",
              ],
              ["place", "the space, product, or section it was posted in"],
              ["authors", "the app’s PersonName at size xs, dimmed"],
              ["outlet", "the site a link to someone else’s page is on, with an arrow"],
              ["time", "when it was published: a RelativeTime, or a CalendarDate for a day alone"],
            ]}
            insteadOf="the source’s name, the author’s team, and the space written out in a row"
          >
            <Variant label="Under a story on /news">
              <Stack gap={4} maw={520}>
                <Text fw={600}>Weighted failover is live in every region</Text>
                <Text size="sm" c="dimmed">
                  Origin pools can now shift traffic by weight when an origin fails, instead of all
                  at once.
                </Text>
                <StoryByline
                  source={{ ...SOURCE_LOOKS.wiki, label: NEWS_SOURCE_LABELS.wiki }}
                  place="Traffic Flow"
                  authors={<NewsAuthorDemo />}
                  time={<RelativeTime at={now - 9 * HOUR} verb="Published" />}
                />
              </Stack>
            </Variant>
            <Variant label="A homepage row, whose mark names the source">
              <RowList bordered>
                <ListRow
                  href="#"
                  mark={
                    <Mark
                      color={SOURCE_LOOKS.wiki.color}
                      icon={SOURCE_LOOKS.wiki.icon}
                      label={NEWS_SOURCE_LABELS.wiki}
                    />
                  }
                  title="Weighted failover is live in every region"
                  summary={<StoryByline place="Traffic Flow" authors={<NewsAuthorDemo />} />}
                  time={<RelativeTime at={now - 9 * HOUR} verb="Published" />}
                />
                <ListRow
                  href="#"
                  mark={
                    <Mark
                      color={SOURCE_LOOKS.announcement.color}
                      icon={SOURCE_LOOKS.announcement.icon}
                      label={NEWS_SOURCE_LABELS.announcement}
                    />
                  }
                  title="Open enrollment closes December 19"
                  summary={<StoryByline outlet="Benefits portal" />}
                  time={<RelativeTime at={now - 120 * HOUR} verb="Published" />}
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="DayDivider"
            from="@graffiti/ui/DayDivider"
            purpose="A label between groups in a long list. For groups that are days, use DayGroup, which draws this and has the times under it leave out the day. heading makes it a heading over a card of its own, outside the list, in the same look."
            props={[
              ["heading", "2 or 3: the heading over a day’s own card, outside a list"],
              ["count", "how many are under it, only when that’s news, as a Section’s count"],
            ]}
            insteadOf="a Title or a dimmed heading of your own over each day"
            wide
          >
            <Variant label="Between groups">
              <RowList bordered>
                <DayDivider>Ongoing</DayDivider>
                <ListRow
                  href="#"
                  tint="red"
                  mark={
                    <Mark color="red" label="P1">
                      P1
                    </Mark>
                  }
                  title="Example incident"
                  summary="INCIDENT-0000"
                  time={<RelativeTime at={now - 42 * MINUTE} verb="Opened" />}
                />
                <DayDivider>Resolved in the last day</DayDivider>
                <ListRow
                  href="#"
                  mark={
                    <Mark color="gray" label="P2">
                      P2
                    </Mark>
                  }
                  title="Another example incident"
                  summary="INCIDENT-0001"
                  time={<RelativeTime at={now - 5 * HOUR} verb="Resolved" />}
                />
              </RowList>
            </Variant>
            <Variant label="count, when how many is news">
              <RowList bordered>
                <DayDivider count={1}>Waiting on review</DayDivider>
                <ListRow
                  href="#"
                  mark={WIKI_MARK}
                  title="Example wiki page"
                  summary="Namey McFakerson asked for your review"
                  time={<RelativeTime at={now - 40 * MINUTE} />}
                  status="review"
                />
              </RowList>
            </Variant>
          </Entry>

          <Entry
            name="DayGroup"
            from="@graffiti/ui/DayGroup"
            purpose="One day of a list grouped by day: its heading, then its rows. Rows under an earlier day say the time of day, since the heading has the day; Today keeps 6m and 3h. Only for a list that spans more than one day: splitByDay in @graffiti/shared/time/time.ts gives the days."
            props={[
              ["at", "any moment in the day, or null for rows with no time"],
              ["heading", "2 or 3: a heading over the day’s own card, outside a list"],
              ["undated", "what rows with no time go under, when not “Earlier”"],
            ]}
            insteadOf="a DayDivider over rows that each say the day again"
            wide
          >
            <Variant label="In a list">
              <RowList bordered>
                <DayGroup at={now}>
                  <ListRow
                    href="#"
                    mark={WIKI_MARK}
                    title="Example wiki page"
                    summary="Edited by Namey McFakerson"
                    time={<RelativeTime at={now - 6 * MINUTE} verb="Edited" />}
                  />
                </DayGroup>
                <DayGroup at={now - DAY}>
                  <ListRow
                    href="#"
                    mark={WIKI_MARK}
                    title="Another example page"
                    summary="Edited by Namey McFakerson"
                    time={<RelativeTime at={now - DAY} verb="Edited" />}
                  />
                </DayGroup>
              </RowList>
            </Variant>
            <Variant label="heading, over a day’s own card">
              <Stack gap="xs">
                <DayGroup heading={2} at={now - 2 * DAY}>
                  <RowList bordered>
                    <ListRow
                      href="#"
                      mark={WIKI_MARK}
                      title="Example wiki page"
                      summary="Edited by Namey McFakerson"
                      time={<RelativeTime at={now - 2 * DAY} verb="Edited" />}
                    />
                  </RowList>
                </DayGroup>
              </Stack>
            </Variant>
          </Entry>

          <Entry
            name="ActivityLog"
            from="@graffiti/ui/ActivityLog"
            purpose="What has happened to one thing, a line each with the latest last, in its Details: a file’s request for signatures, a tender."
          >
            <ActivityLog>
              <ActivityLogLine icon={GavelIcon} color="teal" time="3d">
                Namey McFakerson opened a tender
              </ActivityLogLine>
              <ActivityLogLine icon={ProhibitIcon} color="red" time="2h">
                Up Example declined to bid
              </ActivityLogLine>
            </ActivityLog>
            <Variant label="RecentActivity, the section in a file’s or a tender’s details">
              <RecentActivity
                activity={[
                  {
                    id: "opened",
                    icon: GavelIcon,
                    color: "teal",
                    text: "Namey McFakerson opened a tender",
                    at: now - 2 * DAY,
                  },
                  {
                    id: "declined",
                    icon: ProhibitIcon,
                    color: "red",
                    text: "Up Example declined to bid",
                    at: now - DAY,
                  },
                ]}
              />
            </Variant>
          </Entry>

          <Entry
            name="EventLine"
            from="@graffiti/ui/EventLine"
            purpose="One thing that happened, as a sentence: a catch-up list or activity, rather than titled rows. On a phone the sentence wraps to two lines and the face moves into it, as a LineFace."
            props={[
              ["mark", "what kind of thing happened, a Mark at xs"],
              ["face", "who did it, an avatar at 20px"],
              ["time", "how long ago, short"],
              ["quiet", "a feed's look: smaller, and dimmed but for what it's about"],
            ]}
            insteadOf="a Group with a truncated Text that cuts the sentence off on a phone"
          >
            <Variant label="Default">
              <Stack gap={8}>
                <EventLine
                  mark={<Mark color="grape" size="xs" icon={GitMergeIcon} />}
                  face={
                    <PersonAvatar
                      person={{ name: "Namey McFakerson", email: null, hasPhoto: false }}
                      size={20}
                    />
                  }
                  time="18m"
                >
                  <b>Landed:</b> namey/retry-uploads-when-storage-is-busy into main
                </EventLine>
                <EventLine
                  mark={<Mark color="teal" size="xs" icon={CheckCircleIcon} />}
                  face={
                    <PersonAvatar
                      person={{ name: "Fakey McFakeface", email: null, hasPhoto: false }}
                      size={20}
                    />
                  }
                  time="2h"
                >
                  <b>Decided:</b>{" "}
                  <LineFace>
                    <PersonAvatar
                      person={{ name: "Fakey McFakeface", email: null, hasPhoto: false }}
                      size={16}
                    />
                  </LineFace>
                  Fakey chose “Allow once” for Run git push origin example-branch
                </EventLine>
              </Stack>
            </Variant>
            <Variant label="Quiet, in a feed">
              <EventLine
                quiet
                mark={
                  <PersonAvatar
                    person={{ name: "Namey McFakerson", email: null, hasPhoto: false }}
                    size={20}
                  />
                }
                time="18m"
              >
                <strong>Namey McFakerson</strong> landed{" "}
                <InlineReference
                  mark={<GitMergeIcon weight="bold" />}
                  markColor="var(--mantine-color-grape-text)"
                  label="namey/retry-uploads"
                />
              </EventLine>
            </Variant>
          </Entry>

          <Entry
            name="PostList"
            from="@graffiti/ui/posts/PostList"
            purpose="A feed of what happened, as posts to react to and comment on. Each is a PostCard, with a PostTalk under it, where each comment takes reactions too. A line shows where the reader left off, and until they get there a pill over the page says how many posts are new, and goes to it. Rest the pointer on a post’s picture or the row under it, or press one, and it says so, for what it opens to start loading."
            props={[
              ["posts", "the last active first; isOwn ones aren’t news to the reader"],
              ["readAt", "up to when they had read as the page opened, where the line goes"],
              ["newCount", "how many are new, the ones that haven’t loaded included"],
              ["onRead", "told once they get to the line"],
              ["loadMore", "loads earlier posts, null once there are none"],
              ["first", "a post the reader came for, before the rest"],
            ]}
            insteadOf="a line for every event, with nowhere to answer"
          >
            <PostsDemo now={now} />
          </Entry>

          <Entry
            name="PersonLog"
            from="@graffiti/ui/PersonLog"
            purpose="Everything one person did, in one card: a line for each thing, what they did it to in bold behind its colored icon, and how long ago. Nothing is folded, and no line names them. A long log labels its days. Earlier events load as it's scrolled."
            props={[
              ["events", "the latest first"],
              ["loadMore", "loads earlier events, null once there are none"],
            ]}
            insteadOf="a PostList, which is what everyone did, to react to and comment on"
          >
            <Variant label="One day">
              <PersonLog
                label="Example log"
                loadMore={null}
                events={["Example report", "Example plan"].map((title, index) => ({
                  id: title,
                  at: now - (5 + index) * 60_000,
                  icon: GitMergeIcon,
                  color: "orange",
                  title,
                  sentence: "{actor} uploaded {target}",
                  detail: null,
                  href: null,
                }))}
              />
            </Variant>
          </Entry>

          <Entry
            name="SentenceRow"
            from="@graffiti/ui/SentenceRow"
            purpose="One thing that happened, as a sentence that wraps, with lines under it saying why: a note, the rule and who set it. In a Section card, which divides its rows."
            props={[
              ["mark", "what kind of thing it is, a Mark"],
              ["lines", "small icon and text lines under the sentence"],
              ["end", "small marks before the time, such as who can read it"],
              ["actions", "its ⋯ and right-click menu"],
            ]}
            insteadOf="a ListRow whose summary cuts off the sentence and its note"
          >
            <Variant label="In a Section card">
              <Section title="Today" card>
                <SentenceRow
                  mark={<Mark color="green" icon={GitMergeIcon} />}
                  sentence="Namey McFakerson landed fix-uploads-when-storage-is-busy into main on example-project"
                  lines={<QuotedNote size="xs">Checked the retries by hand.</QuotedNote>}
                  end={
                    <Group gap={2} c="dimmed" aria-label="Who can read it">
                      <ShieldStarIcon size={13} />
                    </Group>
                  }
                  time={<RelativeTime at={now - 80 * MINUTE} />}
                  actions={exampleRowActions}
                />
                <SentenceRow
                  mark={<Mark color="grape" icon={GearSixIcon} />}
                  sentence="Fakey McFakeface changed the example setting"
                  time={<RelativeTime at={now - 5 * HOUR} />}
                  actions={exampleRowActions}
                />
              </Section>
            </Variant>
          </Entry>

          <Entry
            name="RowList in a menu"
            from="@graffiti/ui/RowList"
            imports={`<RowList variant="menu">`}
            purpose="Rows with a summary line inside a menu, lined up with the menu’s own items. A row’s actions open on right-click alone here, with no ⋯ button."
          >
            <Variant label="In a Menu.Dropdown">
              <Paper withBorder radius="md" shadow="md" p={4} w={300} maw="100%">
                <RowList variant="menu">
                  <ListRow
                    href="#"
                    mark={
                      <Mark color="blue" label="Wiki">
                        <BookOpenTextIcon size={16} />
                      </Mark>
                    }
                    title="Wiki"
                    summary="Pages and comments"
                  />
                  <ListRow
                    href="#"
                    mark={
                      <Mark color="red" label="Alerts">
                        <SirenIcon size={16} />
                      </Mark>
                    }
                    title="Alerts"
                    summary="Firing alerts"
                  />
                </RowList>
              </Paper>
            </Variant>
          </Entry>
        </>
      )}

      <Entry
        name="Highlight"
        from="@mantine/core"
        purpose="Marks the words a search matched in a result’s title and summary. Search results get it from ResultRow under a SearchHighlight, which matches each word on its own. The theme keeps Mantine’s yellow with inline code’s corner."
        props={[
          ["highlight", "the search’s words"],
          ["truncate", "on a row’s single line"],
        ]}
        insteadOf="splitting the string and wrapping matches in a mark yourself"
      >
        <Variant label="Matching a search">
          <Stack gap={2}>
            <Highlight highlight={["example"]} size="sm" fw={500}>
              Example wiki page
            </Highlight>
            <Highlight highlight={["example"]} size="xs" c="dimmed">
              Notes on the example service
            </Highlight>
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="SplitView"
        from="@graffiti/ui/SplitView"
        purpose="A list at full height beside the item open from it, for a page that fills the space under the header, like Inbox. With nothing open the space beside the list stays empty, with no prompt. On a phone only one shows, so the open item needs a Back of its own. What an app puts in SplitViewListLead around a page leads its list, like what’s new from the tool."
        props={[
          ["open", "whether a phone shows the pane instead of the list"],
          ["pane", "what fills the space beside the list; left out, it stays empty"],
          ["listWidth", "the list’s width beside the item"],
          ["listTop", "what sits above the list"],
        ]}
        insteadOf="a grid of two panes built by hand"
        wide
      >
        <Variant label="An item open beside its list">
          <SplitViewDemo initial="a" />
        </Variant>
        <Variant label="Nothing open">
          <SplitViewDemo initial={null} />
        </Variant>
      </Entry>
    </Stack>
  );
}

/** The demo row's actions, in its ⋯ menu and its right-click menu alike. */
/** A story’s author as News names them in a byline. */
function NewsAuthorDemo() {
  return (
    <PersonName
      person={{ name: "Namey McFakerson", email: null, hasPhoto: false }}
      size="xs"
      c="dimmed"
      truncate
    />
  );
}

function exampleRowActions(): ReadonlyArray<Action> {
  return [
    { label: "Pin", icon: PushPinIcon, group: "other", onSelect: () => undefined },
    { label: "Settings", icon: GearSixIcon, group: "other", asks: true, onSelect: () => undefined },
  ];
}

const SPLIT_ITEMS = [
  { id: "a", title: "Example wiki page", body: "Namey McFakerson mentioned you on it." },
  { id: "b", title: "FAKE-1234 Example bug", body: "Fakey McFakeface assigned it to you." },
  { id: "c", title: "Example app", body: "Waiting for your review." },
];

function SplitViewDemo({ initial }: { initial: string | null }) {
  const [open, setOpen] = useState<string | null>(initial);
  const item = SPLIT_ITEMS.find((entry) => entry.id === open) ?? null;
  return (
    <Paper withBorder radius="lg" h={260} style={{ display: "flex", overflow: "hidden" }}>
      <SplitView
        open={item !== null}
        listWidth={240}
        listLabel="Example list"
        listTop={
          <Text size="xs" fw={600} c="dimmed" p="sm">
            Example list
          </Text>
        }
        list={
          <Stack gap={2} px={6}>
            {SPLIT_ITEMS.map((entry) => (
              <NavLink
                key={entry.id}
                component="button"
                label={entry.title}
                active={entry.id === open}
                onClick={() => setOpen(entry.id)}
              />
            ))}
          </Stack>
        }
        pane={
          item && (
            <Box p="md">
              <Group hiddenFrom="xs" mb="xs">
                <Button size="compact-sm" variant="subtle" onClick={() => setOpen(null)}>
                  Back
                </Button>
              </Group>
              <Text fw={600}>{item.title}</Text>
              <Text size="sm" c="dimmed">
                {item.body}
              </Text>
            </Box>
          )
        }
      />
    </Paper>
  );
}

const DEMO_VIEWER = "Namey McFakerson";

function FilePostDemo({ at }: { at: number }) {
  const [pointedAt, setPointedAt] = useState<"picture" | "row" | null>(null);

  return (
    <PostCard
      face={<AccountAvatar name="Casey Example" size={POST_FACE_SIZE} />}
      title="Casey Example uploaded a file"
      at={at}
      icon={FilePdfIcon}
      words={
        pointedAt === null
          ? "Rest the pointer on the picture or the row under it"
          : `Starts loading, from the ${pointedAt}`
      }
      pictures={[
        {
          id: "file",
          label: "Lift maintenance",
          picture: <PdfPage path={getPdfPath({ id: "lifts" })} pageNumber={1} pixelsPerPoint={2} />,
          onOpen: () => {},
          onAboutToOpen: () => setPointedAt("picture"),
        },
      ]}
      thing={{
        icon: FilePdfIcon,
        color: "blue",
        title: "Lift maintenance",
        lines: [],
        state: null,
        href: null,
        onOpen: () => {},
        onAboutToOpen: () => setPointedAt("row"),
      }}
    />
  );
}

function PostsDemo({ now }: { now: number }) {
  const [reactions, setReactions] = useState<ReadonlyArray<ReactionGroup>>([
    { emoji: "👍", count: 1, mine: false, people: [{ username: "casey", name: "Casey Example" }] },
  ]);
  const [comments, setComments] = useState<ReadonlyArray<PostComment>>([
    {
      id: "1",
      authorName: "Casey Example",
      text: "They come on Tuesday.",
      at: now - 5 * 60_000,
      canDelete: false,
      reactions: [
        {
          emoji: "🎉",
          count: 1,
          mine: false,
          people: [{ username: "fakey", name: "Fakey McFakeface" }],
        },
      ],
    },
  ]);
  const [draft, setDraft] = useState("");

  return (
    <PostList
      label="Example posts"
      posts={[
        { id: "issue", activeAt: now - 5 * 60_000, isOwn: false },
        { id: "file", activeAt: now - 2 * 60 * 60_000, isOwn: false },
        { id: "photo", activeAt: now - 3 * 60 * 60_000, isOwn: false },
      ]}
      loadMore={null}
      readAt={now - 60 * 60_000}
      newCount={1}
      onRead={() => {}}
    >
      {({ id, activeAt }) =>
        id === "file" ? (
          <FilePostDemo at={activeAt} />
        ) : id === "issue" ? (
          <PostCard
            face={<AccountAvatar name="Fakey McFakeface" size={POST_FACE_SIZE} />}
            title="Fakey McFakeface opened an issue"
            at={activeAt}
            icon={CheckCircleIcon}
            thing={{
              icon: CheckCircleIcon,
              color: "indigo",
              title: "Example issue",
              lines: [],
              state: { label: "To do", tone: "neutral" },
              href: null,
            }}
          >
            <PostTalk
              viewer={{ username: DEMO_VIEWER, name: DEMO_VIEWER }}
              reactions={reactions}
              emoji={["👍", "👀", "🎉"]}
              onReact={async (emoji) =>
                setReactions((groups) =>
                  toggleGroups(groups, emoji, { username: DEMO_VIEWER, name: DEMO_VIEWER }),
                )
              }
              comments={comments}
              onReactToComment={async (id, emoji) =>
                setComments((all) =>
                  all.map((comment) =>
                    comment.id === id
                      ? {
                          ...comment,
                          reactions: toggleGroups(comment.reactions, emoji, {
                            username: DEMO_VIEWER,
                            name: DEMO_VIEWER,
                          }),
                        }
                      : comment,
                  ),
                )
              }
              draft={draft}
              onDraftChange={setDraft}
              onComment={async (text) =>
                setComments((all) => [
                  ...all,
                  {
                    id: crypto.randomUUID(),
                    authorName: DEMO_VIEWER,
                    text,
                    at: now,
                    canDelete: true,
                    reactions: [],
                  },
                ])
              }
              onDeleteComment={async (deleted) =>
                setComments((all) => all.filter((comment) => comment.id !== deleted))
              }
              maxLength={500}
            />
          </PostCard>
        ) : (
          <PostCard
            face={<Mark icon={GitMergeIcon} color="orange" size="md" />}
            title="A post about nothing that opens"
            at={activeAt}
            words="What someone typed goes here."
          />
        )
      }
    </PostList>
  );
}
